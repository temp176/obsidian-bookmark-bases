import { readFile } from "node:fs/promises";
import { build } from "esbuild";

const license = await readFile("LICENSE", "utf8");
await build({
  entryPoints: ["src/main.ts"],
  bundle: true,
  external: ["obsidian"],
  format: "cjs",
  target: "es2021",
  outfile: "main.js",
  banner: { js: "/*! Bookmark Bases, including code adapted from Post Bases\n" + license + "*/" },
});
