# Foggy Bison Herd · Groups preview

[Open the preview](https://foggy-bison-preview.wiwoodyth.workers.dev/)

The existing GitHub Pages planner stays at the root of this repository. This directory contains a separate Cloudflare Worker, D1 schema and phone UI. The preview uses the completed Outside Lands 2026 schedule as an example. It contains no copy of the old crew or their picks. The two systems do not synchronize.

## Try it

1. Tap a band. The schedule marks it green and My picks adds it to an itinerary. A guest's choices stay in this browser. Hold a set for details or use List.
2. Choose Sign in, then Create profile. Give yourself a display name and color. Save your private code in a password manager. The app shows it once. It is the sign-in credential on every device. There is no email reset.
3. In Groups, choose New group and then Family or Friends. Tap Invite people and create a link. Anyone with that link can join for seven days. Creating another link disables the old one. The owner can also disable it or remove members. Do not send the private sign-in code to friends.
4. Tap the group name to switch schedules. Just me is private. A new group starts empty. Copy your private picks into it only if you want members to see them. Later edits stay in the selected schedule.
5. Select Compare groups for counts by set across your memberships. The same person can be counted once in each group they joined. Private picks are excluded. No names or votes from outside groups are shown.
6. Use My picks to see conflicts and copy a plain-text plan. Share plan also exports the current itinerary as an .ics calendar file in UTC using the venue time zone. An export is a snapshot. Export again after schedule changes.

## Data and behavior

- Everyone can see Outside Lands. Custom lineups require an account and are visible to the owner and linked groups. A random personal code creates a 90-day session on each device. The database stores digests of codes, invitations and session tokens. Replacing a private code invalidates other sessions. Signing out closes the current one.
- User ID, festival, group and act identify one pick. The Worker derives the acting user from the session and checks membership on the server. Requests never submit an entire crew. Each pick states the intended final value so a duplicate request cannot double-toggle. On two devices editing the same profile and same set, the last applied value wins.
- Each shared group has one owner. The labels Friends and Family have identical permissions. Removing or leaving deletes that member's group picks for every festival. Removing a member cancels the open invite. Deleting a group requires the owner to type its name, and deletes everyone's picks within that group. Other groups and the private schedule remain.
- While a group is open, the app refreshes approximately every 15 seconds in the foreground and on return. Compare groups is a snapshot. Use Refresh for current counts.
- Open online once to cache the public schedule and map. No private API responses are placed in the service worker cache. The browser keeps this user's own set IDs and unsent taps by account, group and festival. A cold offline start shows personal picks and can use the last locally saved custom lineup. Offline copies can remain on a device until it reconnects or local data is cleared. Reopen a group online to sync its pending edits after closing the tab. Browser storage can be cleared by the device.
- The legacy festival data, login, map and sharing model are independent. No Firebase credentials or URLs are required by this Worker.

## Run without any cloud writes

Use Node 24 in this directory, with the original map.jpg one directory above. Run each command separately.

```sh
npm ci
npx playwright install chromium
npm run build
npm test
npm run test:browser
npm start
```

Open http://127.0.0.1:8190 in two browser profiles. The local process uses an in-memory SQLite database that resets on shutdown. Tests also exercise the Worker in local workerd with D1. The app loads local fonts and artwork and needs no third-party browser scripts.

## Add an event

Sign in and choose Festivals → Create festival. Enter the venue and its time zone. Check the sharing boxes before saving. The active group can be preselected if you own it. Leave every box empty for a private festival. You can link several groups you own without combining their picks.

Use Add set or Paste several sets. Copy rows without headers from a spreadsheet or use vertical bars, with an optional genre in the last column.

```text
2027-08-01 | 23:00 | 00:30 | Main | Late Band | Electronic
2027-08-02 | 12:00 | 13:30 | Grove | Noon Band
```

Use the date the set starts and local 24-hour times. An earlier end rolls into the next day. Select Add pasted sets and then Save festival. The builder supports up to 400 sets, 20 stages per day and 14 days per lineup. Same-stage overlaps are rejected. Edit an existing set in place to preserve picks. Check the latest version before editing on multiple devices. Custom events do not include a map.

## Built-in schedules for developers

Append a catalog entry in catalog.mjs with its own permanent ID, local dates, stages and sets. Each act needs an ID unique in that event. Keep it even if the stage or time changes. Use 24-hour venue-local time and 24:30 for a set ending half an hour after midnight. Add the event map to the build list and offline file list, update metadata and add a poster-based test. The top left name opens the event selector. Only Outside Lands 2026 is included. The first event has 156 sets and keeps all 155 original IDs. Genre labels are editorial estimates.

## Release boundaries

A branch update alone does not deploy this preview. Run the build and both test suites. The generated file is intentionally ignored. Upload gateway.mjs as the Worker entry alongside catalog.mjs, worker.mjs and assets.generated.mjs. Bind DB to a dedicated festival D1 database initialized with schema.sql and LIMITER to a rate limit for registration, login and group joins (25 requests per 60 seconds per network address in the preview). The compatibility date is 2026-12-22. Reuse the correct database on updates. A new environment needs a separate database.

Keep the original link in place until the owner approves a cutover. Rehearse recovery and test physical iPhone and Android devices before broader sharing. Old display names prove no ownership. Never assign an old person's picks to a new account based on a name match.
