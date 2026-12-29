import { getFrontMatterInfo } from "obsidian";
import { webUrl } from "./links";

interface Fence {
  marker: string;
  containers: (">" | number)[];
}

// Expand tabs only for block detection. Match actual URLs on the original line.
function blockLine(line: string): string {
  if (!line.includes("\t")) return line;
  let extra = 0;
  return line.replace(/^[ \t>+*\d.)-]+/, (prefix) =>
    prefix.replace(/\t/g, (_, index: number) => {
      const width = 4 - ((index + extra) % 4);
      extra += width - 1;
      return " ".repeat(width);
    }),
  );
}

function codeStart(line: string): Fence | "indented" | undefined {
  const containers: Fence["containers"] = [];
  let rest = line;
  while (rest) {
    if (rest.startsWith("    ")) return "indented";
    const marker = /^ {0,3}(\x60{3,}|~{3,})/.exec(rest)?.[1];
    if (marker) return { marker, containers };
    const prefix = /^ {0,3}(?:> ?|(?:[-+*]|\d{1,9}[.)]) +)/.exec(rest)?.[0];
    if (!prefix) return;
    // With five or more spaces, only the first belongs to the list marker.
    if (prefix.endsWith("     ")) return "indented";
    containers.push(prefix.includes(">") ? ">" : prefix.length);
    rest = rest.slice(prefix.length);
  }
  return;
}

// A quote or list can end before its closing fence.
function fenceContent(line: string, fence: Fence): string | undefined {
  let rest = line;
  for (const container of fence.containers) {
    if (container === ">") {
      const quote = /^ {0,3}> ?/.exec(rest)?.[0];
      if (!quote) return;
      rest = rest.slice(quote.length);
    } else {
      if (!rest.trim()) return "";
      if (!rest.startsWith(" ".repeat(container))) return;
      rest = rest.slice(container);
    }
  }
  return rest;
}

export interface BodyImage {
  offset: number;
  url: string;
}

// Accept single-line Markdown images outside code and comments. Bare
// destinations allow one level of balanced parentheses. Angle brackets
// also allow deeper parentheses. Keep URL validation independent of markup.
export function externalImages(text: string): BodyImage[] {
  const result: BodyImage[] = [];
  let fence: Fence | undefined;
  let comment = "";
  let ticks = 0;
  let offset = getFrontMatterInfo(text).contentStart;
  for (const raw of text.slice(offset).split("\n")) {
    // Count original UTF-16 code units, including both halves of CRLF.
    const start = offset;
    offset += raw.length + 1;
    const line = raw.replace(/\r$/, "");
    const block = blockLine(line);
    if (fence) {
      const content = fenceContent(block, fence);
      if (content !== undefined) {
        const closing = /^ {0,3}(\x60{3,}|~{3,})[ \t]*$/.exec(content)?.[1];
        if (closing?.startsWith(fence.marker)) fence = undefined;
        continue;
      }
      fence = undefined;
    }
    if (!line.trim()) ticks = 0;
    if (!comment) {
      const code = codeStart(block);
      if (code === "indented") continue;
      if (code) {
        fence = code;
        ticks = 0;
        continue;
      }
    }
    const image =
      /!\[(?:[^[\]\\]|\\.)*\]\([ \t]*(?:<(https:\/\/[^\s\\\p{Cc}<>]+)>|(https:\/\/(?:[^()\s\\\p{Cc}<>]|\([^()\s\\\p{Cc}<>]*\))+))(?:[ \t]+(?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\([^()]*\)))?[ \t]*\)/iuy;
    for (let i = 0; i < line.length; i++) {
      if (comment) {
        const end = line.indexOf(comment, i);
        if (end < 0) break;
        i = end + comment.length - 1;
        comment = "";
      } else if (line[i] === "\x60") {
        const first = i;
        while (line[i + 1] === "\x60") i++;
        const size = i - first + 1;
        if (!ticks || ticks === size) ticks = ticks ? 0 : size;
      } else if (ticks) continue;
      else if (line[i] === "\\") i++;
      else if (line.startsWith("<!--", i) || line.startsWith("%%", i)) {
        comment = line[i] === "%" ? "%%" : "-->";
        i += comment === "%%" ? 1 : 3;
      } else if (line.startsWith("![", i)) {
        image.lastIndex = i;
        const match = image.exec(line);
        const target = match?.[1] ?? match?.[2];
        if (!target) continue;
        const url = webUrl(target);
        if (url) result.push({ offset: start + i, url });
        i = image.lastIndex - 1;
      }
    }
  }
  return result;
}
