# Manual verification pending

Use the synthetic examples in a disposable vault. Enable Editing for the three controls in each view. Duplicate sample notes with unique filenames for a long list.

- [ ] Desktop, iPhone and iPad separately. Open standalone Base and Markdown embeds in reading mode and Live Preview. From middle and end edit status, clear it, save/cancel tags and toggle favorite. Verify parent and internal scroll stay near the item, including when filtered out.
- [ ] On both iOS devices ensure the status picker stays dismissed. Rotate, resize, regroup, sort, switch views and empty results. Verify no leftover minimum height. Check slow and broken images.
- [ ] Desktop Tab/Shift+Tab, Enter/Space, Escape, tag suggestions, focus return after redraw. Check dark/light themes, touch targets, narrow panes, coexistence with Post Bases.
- [ ] Confirm network silence by default and trusted HTTPS opt-in. Check unsaved editor changes, body and unrelated keys during conflicts and sync. Disable with a dialog open and reopen. Review YAML changes.
- [ ] Confirm artifact installation and compatibility on the minimum and current app versions. No public release or submission is part of this check.
- [ ] Copy examples to the root of a test vault. With external images set to Never, check Garden shows herbs.png on the right in Reading list and above the text in Cards. Hide images, then re-enable them. The other two examples should reserve no image space.
- [ ] Keep Show site on and turn Show domain off. Garden should show example.org. Add a domain, then a site, and verify each takes precedence.
- [ ] Enable status editing in a copy of Reading list. With Custom and no choices, clear an existing value using No status. Verify an empty field stays absent and preset None prevents edits.

## Footer alignment regression

Both the favorite and note buttons previously claimed the remaining inline space. Tag length moved the star. Only the actions group now has an automatic start margin. List rows use separators and tighter spacing. Card borders and presets are unchanged.

The built-plugin DOM tests check grouping, CSS auto margins, control order, visibility and focus in list and cards. A separate static WeasyPrint render with synthetic data at 1200 px showed three different star positions before the fix and one consistent position after it. At 360 px the simulated touch buttons measured 44 px. This approximation uses explicit column counts and mock icons. It can wrap short labels differently from Obsidian. Firefox could not start its content process in Cloud (read-only uid_map). Browser and app checks below remain pending.

- [ ] In a wide list, vary tag counts and status lengths. Verify status, star and note stay adjacent on the right and the stars align across rows. Check keyboard focus after editing.
- [ ] In 260–360 px panes and cards, try many tags, an unbroken long tag and status, missing images and hidden fields. Check wrapping, no horizontal scrolling, touch targets and the 1–4 column transitions. Repeat in embeds after editing.

## Card column limits

- [ ] Verify the custom group order begins with Properties, then Layout. Maximum columns is hidden in List. Switch to Cards, choose four, switch to List and back. Confirm the control returns immediately with four selected.
- [ ] The existing 580/870/1160 CSS px breakpoints remain unchanged. Use four notes in one group and a wide pane to verify the saved cap.
- [ ] Compare with the grouped example. Two inbox notes and one organized note leave empty slots even when three columns fit. Check column width and group counts separately. Recheck image fit, long tags/status, footer controls, focus and scroll after edits at the narrowest card size.

## Layout and image sources

- [ ] In light and dark themes, switch List between Normal and Compact, with Compact spacing on and off. Check title order, long linked titles, note fallback, multiline site labels, globe and favicon alignment, dates and the right thumbnail. Verify all five Description lines options and hidden descriptions.
- [ ] Compare Equal and Natural on an ungrouped row of different heights. Verify no masonry, saved settings after switching, unchanged column thresholds, no overflow at narrow widths, 44 px touch controls and keyboard order.
- [ ] With Never selected, compare the four sample views. Garden has a property image and local icon, 図書室 has a body embed, Offline has neither. Check local Markdown images, missing paths, corrupt images, custom mappings, hidden favicon and the globe fallback.
- [ ] In a disposable vault with trusted test hosts only, verify HTTPS opt-in and revocation for property, body and favicon. Check network traffic, redirects, slow loads, errors and code/comment exclusions. Scroll while changing filters, moving windows and unloading. Confirm no stale results, unexpected writes, persistent blank slots or jumps in embeds.

Static comparison with a mock theme and fixed columns (WeasyPrint, synthetic DOM only) measured three equal-height cards at 424 CSS px versus 424/264/264 in Natural. The 340 px compact and 380 px normal list fixtures used different themes. Icon stand-ins, line clamping, wrapping of short status labels and actual touch behavior still need in-app verification.

## Mixed body image order

- [ ] With trusted fixtures, alternate an inline HTTPS image and indexed local Markdown/wiki embeds. In Automatic, verify the first working image wins in both orders and a failed load advances in order. In Never, verify only local images appear with zero external requests.
- [ ] In Property or note body, verify a valid property avoids body scanning, then break the property and check ordered fallback. Check angle brackets, optional titles, CRLF, non-ASCII text, comments and code. Verify the note remains unchanged.

## Distribution gate for 0.1.0

- Automated coverage includes a failed redraw during image permission revocation, a stale thumbnail failure after a note edit, manifest/version consistency and the MIT notice in the built bundle.
- The README illustration uses the built view with simulated Bases entries and a static PDF renderer, forced grid width, substitute icons and fonts. Native select controls are omitted. Replace or supplement it with synthetic screenshots only after actual device testing.
- [ ] Resolve repository privacy and attribution review before any publication. Verify authorization and credits separately before community submission.
- [ ] After separate approval, verify the intended commit and rerun checks on that exact revision. Compare SHA-256 values with the CI log for each extracted file. Verify the manifest version, package version, versions.json and minimum app version.
- [ ] With release authorization and Contents write access, prepare a draft with tag and title `0.1.0` (no v), exact target commit and [notes](docs/0.1.0.md). Attach main.js, manifest.json and styles.css individually. Review the downloaded assets again. Publishing requires a separate decision.
- [ ] After release, test BRAT installation pinned to that version, reload, upgrade and removal. Check the examples on desktop, iPhone and iPad, including offline mode, actual network requests, native controls, focus and scroll restoration. Never include credentials or personal notes in captures.
