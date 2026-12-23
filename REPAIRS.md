# Outside Lands 2026 · Classic repairs

This branch keeps the original one-file festival app, the map and the existing data format. It is separate from the Cloudflare group planner. GitHub Pages serves main. This branch does not publish a replacement.

## Local checks

Start in the repository root on Node 24. Run `npm install`, `npx playwright install chromium`, `npm run check`, `node tools/check-lineup.mjs template/index.html` and `npm test`. For interactive local testing run `npm run dev` and visit the printed localhost address. The local server uses a temporary in-memory crew. Never test by opening the HTML file directly. Its production database URL is real.

## What changed

- Viewing works before the first successful read. Edits wait for valid crew data and an ETag.
- Each write reads the current server copy, applies one intended change and submits it only if that copy is still current. A conflict triggers a new read. A failed response cannot double-toggle a set.
- The queue preserves subsequent taps while the tab is open. A notice warns when unsaved edits are waiting. Keep the tab open during an outage.
- Remote updates preserve typing, selection, horizontal schedule position and map pan. Editing colors keeps a rename in progress. Adding a profile can finish the first tap.
- Four stages fit across the tested phone widths. Short sets have separate tap areas. Search accepts common artist spellings. All 155 previous act IDs remain. Friday's Hyperbeam is at SOMA and Sunday has both Marlon Funaki appearances.
- The template has the same fixes. Configure a different database and browser storage key before using it for another event.

## Before publishing

The tests use fake Firebase responses. Check ETag visibility and conditional write support in a disposable Firebase project and check long presses on real iOS and Android devices. Old clients may still send unconditional writes. The original open sharing model still lets friends edit each other’s profiles. No database rules are changed here.

Keep backups private. Never commit crew names, data exports, or source posters. Only publish after the owner approves a backup, any migration and the change to main.
