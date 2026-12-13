# Overthinker engineering notes

Overthinker runs as a React 18 and Vite application on static hosting. Dexie wraps the local IndexedDB database. The application uses no account, analytics, or backend service. Workspace data and calculations stay on the device.

## Data integrity

| Location | Responsibility |
| --- | --- |
| [database.js](../src/data/database.js) | Versioned IndexedDB stores and reusable table repository. Schema version 2 adds thoughts and retains version 1 stores. |
| [workspaceModel.js](../src/data/workspaceModel.js) | Record shapes, field validation, identifiers, and legacy data conversion. |
| [workspace.js](../src/services/workspace.js) | Transactional reads and writes, Dexie live queries, migration and restore, timer events, and alert claims. |
| [backup.js](../src/data/backup.js) | JSON format compatibility, import validation and deduplication, CSV encoding. |
| [useWorkspace.js](../src/hooks/useWorkspace.js) | React subscription to the repository and write error handling. |
| [reflection.js](../src/utils/reflection.js) | Daily and weekly local summaries and revision-guarded reflection writes. |
| [checkIns.js](../src/utils/checkIns.js) and [focusSessions.js](../src/utils/focusSessions.js) | Revision-guarded record corrections, historical deletion, and check-in undo. |

Activities, sessions, events, check-ins, tags, notes, reflections, thoughts, and settings use separate stores. Record links use stable UUIDs. Settings store the active timer and any pending Flowtime break. The app reads snapshots and calculates summaries in memory.

Revision checks run against current data inside the write transaction. A reflection draft captures the version that was visible when editing started. If a newer version exists, Reflect shows it and keeps the draft available for explicit resolution. Drafts are kept by date in the current tab’s memory. The browser’s leave-page confirmation depends on browser support and interaction with the page.

Long-session corrections retain the original duration and the existing session ID. Reflect excludes unresolved sessions from focus totals and comparisons. Deleting a long session removes its timer events and unlinks its check-ins, notes, and thoughts without deleting them. A pending break is recalculated after a correction and cleared after deletion. Historical check-in undo preserves the record ID and advances its revision. A confirmed workspace deletion or replacement invalidates an earlier undo.

Weekly summaries group sessions by local finish date. The optional time-of-day pattern needs five observations across three days and one highest-frequency time block. An energy comparison needs at least two ratings with three sessions across two days each. Each session uses its latest in-session energy rating recorded that week.

### Migration and backups

The repository looks for the legacy `overthinker.workspace.v1` localStorage snapshot on first open. The import validates records and commits transactionally. It retains UUIDs and updates links together when converting older identifiers. A database marker prevents reimport. The app removes the original only after the commit and after confirming it has not changed. Unreadable legacy data stays in place. Migration keeps known timestamps and leaves unknown events absent.

JSON exports use format 2 and preserve the active timer, pending break, session corrections, and personal records. The importer accepts format 1 and normalises its timer anchors. Restore checks timer mode, elapsed time, session chronology, and event timestamps against known sessions before writing. Historically incomplete events are allowed. The import limit is 32 MiB. CSV includes session method, review status, and check-in energy, and escapes potential spreadsheet formulas. Keep exported files somewhere private.

### Timer and completion alerts

[The timer engine](../src/utils/timer.js) calculates elapsed time from timestamps and excludes pauses. It guards state transitions by session ID and revision. [The timer hook](../src/hooks/useClock.js) reconciles a timed session at its deadline and when the page changes visibility.

A timed completion stores its alert receipt in the same transaction as session history. The receipt and claims are device-local and excluded from exports. Eligible tabs can claim each enabled alert channel once. Sound requires an active Web Audio context. A click, tap, or keypress can reactivate audio after a reload. Permission controls browser notifications, and notification clicks focus an existing workspace or open the app. Private records are absent from notification text.

A browser can suspend a tab, interrupt audio, or block notifications. The in-app completion message is independent of those channels. An alert becomes ineligible one minute after the deadline. If a tab closes after claiming a channel and before the browser delivers it, an alert can still be missed.

## Offline shell and hosting

[Vite](../vite.config.js) emits a versioned app shell. The [service worker](../src/service-worker.js) precaches production HTML, JavaScript, CSS, Inter fonts, and icons. Updates wait for the old app windows and tabs to close. The update notice avoids forced activation or reload, so open drafts and timer controls remain available until you finish. Cache cleanup leaves IndexedDB intact. First-time visits require a connection.

[Vercel](../vercel.json) serves the Vite `dist/` output, provides an SPA fallback, and revalidates `/sw.js`. Service workers require HTTPS or localhost. Storage is scoped to the current site address and browser profile. Export and restore to move data between origins.

The Library catalogue ships locally. Publisher sites are requested only after you open a source link. The shared styles use 120–220 ms motion tokens and disable decorative motion when reduced motion is requested.

## Verification

Run `npm test` and `npm run build`. For named test cases on supported Node versions, use `node --test --test-isolation=none tests/*.test.js`. Tests cover migration, concurrent writes, rollback, active timers, alert claims, notification clicks, reflection conflicts, long-session review, check-in deletion and undo, backup compatibility, and Library metadata.

Use an isolated Chromium profile and a local production preview for browser checks:

1. Open two tabs. Start editing the same reflection, save in the other tab, and verify the first draft requires explicit conflict resolution. Switch dates, views, and workspaces with a draft open.
2. Start or pause a timer, then reload or open a second tab. Enable sound and interact after reloading. Use simulated time and instrumented audio to exercise a passive-tab completion.
3. Review or delete a long session and verify Reflect includes only resolved time. Delete a historical check-in and undo it. Check that both tabs update.
4. Exercise JSON restore, CSV, and offline writes. Start a worker update on the same test origin while a draft and timer exist. Confirm that the notice can be dismissed, the existing page stays open, and the new worker activates after closing the old tabs.
5. Check physical-device sound, native notifications, and installation before release. Browser simulation covers alert requests and routing logic while native behavior also depends on browser and operating-system policy.

A synthetic baseline benchmark used 800 activities, 2,000 sessions, and 5,000 check-ins. Focus timeline lookups took a median of 83.4 ms with repeated scans and 0.56 ms with Maps. This benchmark excludes React rendering. The [baseline audit](audits/release-readiness.md) records repository scaling measurements and launch checks.
