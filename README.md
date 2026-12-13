# Overthinker

Make space for your mind.

Overthinker is a local-first workspace for planning, focusing, capturing thoughts, and reflecting. Its personal workspace lives in IndexedDB in the current browser and opens directly to Today.

## Run locally

Use Node.js 22.12 or later and npm.

```sh
npm ci
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). Use Settings to set your name or choose an appearance.

```sh
npm test
npm run build
npm run preview
```

Development keeps the service worker disabled. For installation and offline testing, open the production preview once online at [http://localhost:4173](http://localhost:4173). Once the shell has finished caching, reload offline. Install from the browser’s **Install Overthinker** option where available. On iOS, use Safari’s **Add to Home Screen**. The Vercel configuration uses static Vite output from `dist/`, preserves SPA routing, and revalidates the service worker script. HTTPS or localhost is required for service workers.

## Workspaces

- **Today and Calendar** keep the planner, categories and tags, progress, and day, week, and month views. Edit an activity’s date to move it. The planner checks for overlaps when both times are present.
- **Focus** defaults to Pomodoro with presets, custom durations, and timed breaks. Open and Flowtime count up until you finish. Flowtime suggests a break from recorded focus time using a configurable 5:1 work-to-rest ratio and a default range of 1–30 minutes. You can change the suggestion within the configured range or skip it. The timer and its linked activity survive navigation and refresh. Session events record starts, pauses, resumes, and outcomes. Focus duration excludes pauses. Open or Flowtime sessions with a continuous run of at least three hours are flagged in the timeline and keep their full recorded time.
- **Timer alerts** show a message in the app on timed completion. Sound and browser notifications are off by default and can be enabled independently in Settings. Notifications use generic wording and contain no activity, thought, or check-in content.
- **Mental check-ins** record a tag or an optional energy rating of Drained, Steady, or Peak. Each entry can include activity and session context. Undo the latest entry from Today. In Reflect, edit the tag, energy, time, or links and undo the most recent edit.
- **Notes and Thinking Space** accept quick capture. **Save as note** goes straight to Notes. **Save thought** adds it to Thinking Space. The **Brain Dump** on Focus uses the same Thinking Space inbox and links captures to the active session. After focus or during a break, Today and Focus surface inbox or parked thoughts from the last focus session. **Do** opens an activity draft, **Explore** opens a note draft, **Park** saves it for later, and **Let go** archives it. Archived thoughts can be brought back from **All thoughts**.
- **Reflect** keeps daily completion, focus totals, and written reflection. **Week** runs Monday through Sunday in local time and shows recorded activity categories, time-of-day buckets, focus by method, activity links, and energy coverage. The time-of-day pattern needs five check-ins across at least three days and a single most-recorded time block. The energy comparison uses the latest rating recorded within each session during that week. It shows median focus durations only when at least two ratings each have three sessions across two days. Long sessions awaiting review count in focus totals and are excluded from this comparison. Session totals are grouped by finish date.
- **Library** opens from Reflect. It gives you six curated readings across thought patterns, focus, stress, sleep, curiosity, and journaling. The catalogue and short descriptions work offline. Original articles open in a separate tab when you follow a source link.
- **Workspace data** in Settings offers JSON backup and restore, CSV exports for activities, sessions, and check-ins, and confirmed deletion.

## Architecture

CountPesa separates its versioned Dexie schema from repositories that normalise and import records. Its frontend calls a FastAPI parser for PDF statements. Overthinker adopts the schema and repository separation and runs its processing in the browser. [CountPesa schema](https://github.com/DMGithinji/countpesa-web-app/blob/master/src/database/schema.ts) · [Transaction repository](https://github.com/DMGithinji/countpesa-web-app/blob/master/src/database/TransactionRepository.ts) · [CountPesa server](https://github.com/DMGithinji/countpesa-server)

| Location | Responsibility |
| --- | --- |
| `src/data/database.js` | Versioned IndexedDB stores and reusable table repository. Version 2 adds thoughts without replacing the version 1 stores. |
| `src/data/workspaceModel.js` | Record shapes, field validation, UUIDs, and legacy record conversion. |
| `src/services/workspace.js` | Transactional snapshot reads and writes, ID-based row changes, session event logging, and Dexie live queries across tabs. The transaction that completes a timed session returns the alert receipt. |
| `src/data/backup.js` | Validated JSON format, restore deduplication, and CSV encoding. |
| `src/hooks/useWorkspace.js` | React subscription to the repository and write error handling. |
| `src/utils/timer.js`, `src/hooks/useClock.js` | Shared timestamp-based timer, revision-guarded transitions, and reconciliation when the page becomes visible. A timer has one state and session identity across tabs. |
| `src/services/completionAlerts.js` | Local sound and generic browser notifications, subject to permission and browser lifecycle. |
| `src/data/library.js` | Bundled educational catalogue, original sources, and publisher-supplied dates. |
| `src/index.css` | Shared motion tokens and reduced-motion rules. |
| `src/utils/reflection.js` | Local daily and weekly summaries from recorded activity and timestamps. |
| `src/service-worker.js`, `vite.config.js` | Build-specific static precache of HTML, scripts, styles, Inter fonts, and app icons. |

Activities, sessions, session events, check-ins, tags, notes, reflections, thoughts, and settings use separate stores. Record links use stable UUIDs. Settings, the current timer, and any pending Flowtime break use a keyed singleton. Writes and session events commit together in IndexedDB. The app reads snapshots and calculates summaries in memory. IndexedDB remains at schema version 2 and the new fields use existing stores. Personal data stays in the browser with no account, backend, analytics SDK, or Firebase access.

### Motion and Library

Short CSS transitions use shared 120–220 ms durations. Motion responds to workspace changes, controls, and feedback. Scrolling remains native and countdown digits keep their normal rhythm. The system’s reduced-motion setting removes the decorative transitions. Dialogs retain native focus handling during dismissal. Select menus animate in browsers that support CSS-styled pickers and use the platform picker elsewhere.

The Library ships in the app bundle and needs no new database stores or remote services. Browse from **Reflect → Library**. The catalogue includes NHS Every Mind Matters, Stanford’s Center for Teaching and Learning, WHO, MedlinePlus, UC Davis, and the University of Rochester Medical Center. Overthinker requests no publisher content while you browse the catalogue. A source link opens the publisher directly in a separate tab.

### Migration and restore

On first open, the repository checks the V1 localStorage snapshot at `overthinker.workspace.v1`. It validates and imports the records transactionally, retaining UUIDs and updating references together if a legacy identifier needs converting. A database marker prevents reimport. The original snapshot is removed only after the commit and only if its contents still match. Unreadable data is left in place and the app reports the issue. Historic records keep their known timestamps and the migration does not infer missing session events. Close older Overthinker tabs before migrating and use the same browser profile and site address.

JSON format version 2 backs up all personal collections, preferences, the active timer, and any pending Flowtime break. Restore also accepts version 1 backups and normalises their timer state. **Merge** keeps existing records and adds missing records by ID, with one reflection per date and one custom tag per label. **Replace** restores the complete backup over the current workspace after confirmation. Invalid or unsupported files leave the existing data intact. Restore accepts files up to 32 MiB. CSV includes session method, long-session review status, and check-in energy. Spreadsheet cells are escaped when they could be interpreted as formulas.

### Offline and privacy

An offline-capable shell is installed after the first successful online visit. The service worker caches versioned app assets only. New shells activate after the old tabs close, and service-worker cache cleanup leaves IndexedDB intact. First-time visits need a connection. Browser storage belongs to one site address and browser profile, and clearing site data can remove it. Download backups separately if you need to move to another browser or device. Downloads contain readable personal data and are outside the scope of in-app deletion. Timing reconciles when the app reopens. A closed, suspended, or throttled app may miss the sound or notification. The app suppresses sounds and browser notifications more than one minute after the deadline. Browser notification permission and audio activation depend on the device and browser.

## Verification

`npm test` covers schema upgrades, one-time legacy migration and link preservation, corrupt legacy data, transaction rollback, cross-instance updates, stale actions, timer events and duplicate completion, Open and Flowtime, Brain Dump, optional energy, weekly sample thresholds, duplicate-safe restores, deletion, planner and timer rules, and the Library catalogue.

A synthetic Node.js benchmark used 800 activities, 2,000 sessions, and 5,000 check-ins in fake IndexedDB. Building the Focus timeline’s record links took a median of 83.4 ms with repeated scans and 0.56 ms with in-memory Maps. These figures describe lookup work in the test process and exclude React rendering. No database indexes were added.

For browser verification, run both Vite development and production preview. Check migration with a seeded V1 snapshot in an isolated profile, then exercise planning, timer and check-in links, thought workflows, weekly reflection, JSON download and merge/replace, CSV, and confirmed deletion. In production preview, wait for the service worker to control the page and repeat after switching the browser offline. Open the Library while offline, verify keyboard entry and dismissal for dialogs, and repeat with reduced motion enabled. Load the previous build on the same test origin before switching to the current build. Confirm that the new service worker activates and that retained records and the active timer still work. Use an isolated browser profile so these checks do not affect personal data.
