# Overthinker release-readiness audit

Baseline `ece3d32` on `V1-Update`, 13 December 2026. This records the pre–Stage 1 findings.

**Hold the public beta.** An older reflection draft can silently overwrite a newer entry saved in another tab. A passive tab can also win timer completion while the tab with unlocked audio receives no completion sound. The core timer, backup, and offline workflows passed their checks.

## What passed

| Area | Verified at `ece3d32` |
| --- | --- |
| Build and tests | All 23 automated tests passed. The production build succeeded with React 18.3.1 and Vite 8.4.2. The main JavaScript bundle was 109.8 kB gzip. |
| Focus and alerts | Chromium verified Pomodoro, Open, Flowtime, adjusted and skipped breaks, pause and resume across tabs, refresh, and a single completion record. A 181-minute Open session kept its full duration and was flagged for review. Instrumented audio and notifications verified the single-tab delivery path and generic payload. |
| Thoughts and reflection | Brain Dump linked thoughts to the active session and surfaced them after focus. Thinking Space actions and energy check-in editing and undo passed. Daily and weekly summaries showed recorded data, and automated tests verified the weekly comparison thresholds. |
| Persistence and privacy | Legacy migration, representative format 1 restore, format 2 round trips, duplicate-safe merge, replacement, CSV, and confirmed deletion passed. The app made no external requests during the exercised workspace flows. |
| PWA and accessibility | Chromium verified installability, offline reload and writes, offline Library, keyboard navigation, dialog focus restoration, and reduced motion. Layouts passed at 320, 390, and 768 px. An upgrade from `772080c` preserved IndexedDB records and the running timer. |

Physical-device installation, operating-system notification delivery, screen-reader output, and actual Vercel response headers remain unverified in this baseline audit. Chromium checks used simulated time and instrumented alert APIs.

## P0 and P1 release gates

| Priority | Finding and acceptance criteria |
| --- | --- |
| **P0 · Reflection overwrite** | Tab A starts a draft. Tab B saves a newer entry. Tab A saves and silently replaces B’s entry. Capture the record identity and revision when editing starts and compare them inside the write transaction. Cover concurrent creation for the same day. On conflict, preserve the saved entry and the draft and offer an explicit resolution. [Reflect.jsx](../../src/pages/Reflect.jsx#L9), [check-in revision guard](../../src/utils/checkIns.js#L26) |
| **P1 · Completion alert handoff** | With instrumented audio, a passive tab commits completion while the tab with unlocked audio plays nothing. Keep one completion transaction and let an eligible tab claim alert delivery by session ID. Verify one session record and at most one alert per enabled channel, including a passive-tab winner, revoked permission, and stale completion. Retain the in-app fallback. [App.jsx](../../src/App.jsx#L34), [alert service](../../src/services/completionAlerts.js#L28), [browser autoplay rules](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay) |
| **P1 · Draft protection** | Switching Reflect from Day to Week and back discards an unsaved draft. Preserve dirty drafts across views, dates, and routes, or offer an explicit save or discard choice. Test the cross-tab conflict with a dirty draft. Recovery after refresh can follow separately. [Reflect.jsx](../../src/pages/Reflect.jsx#L44) |
| **P1 · Restore invariants** | Synthetic format 2 backups with a pending Flowtime break in Focus mode or inconsistent timer chronology passed validation. Validate related fields together before writing. Rejected imports must leave the workspace intact. Retain running and paused format 1 fixtures and cover all timer methods and pending offers in format 2. [backup.js](../../src/data/backup.js#L8), [workspace model](../../src/data/workspaceModel.js#L94) |
| **P1 · Release origin and device checks** | The static Vite configuration has an SPA fallback and revalidates `/sw.js`. On an approved preview, verify the worker MIME type, headers, hashed assets, a cold load, and a same-origin update with an active timer. Decide the beta URL before onboarding. IndexedDB belongs to the site origin, so a change of hostname requires export and restore. Test iOS Safari home-screen installation, Android Chromium, desktop fallbacks, and a screen reader. [Vercel configuration](../../vercel.json), [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite), [browser storage origins](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy#cross-origin_data_storage_access) |

## Proposed floating focus widget

**P2, after the timer and alert fixes.** Mount a compact disclosure in the shared shell outside route-specific content. Display it for active and paused sessions on Today, Calendar, Notes, Thinking Space, Reflect, Library, and Settings. Hide it on Focus and after the session ends. Leave pending Flowtime breaks in the full timer.

- Show the method, state, and remaining or elapsed time when collapsed. Show progress for countdowns.
- Show the linked activity, Pause or Resume, and Open Focus when expanded. Reuse the revision-guarded command. Keep deadline reconciliation at app level and disclosure state in the tab. Keep the existing database and backup shapes.
- Reserve space for a desktop trailing-edge dock or a mobile bottom rail. Test safe areas, zoom, the on-screen keyboard, the drawer, and native dialogs. Use the existing Inter typography, neutral surfaces, and motion tokens. [WCAG guidance on visible keyboard focus](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html)
- Use a native disclosure button with `aria-expanded` and a labelled timer readout. Keep seconds out of live announcements. Focus the destination heading on Open Focus. Restore focus to a stable control if a completion removes the widget.

Acceptance requires the same timer identity and time through navigation, refresh, offline reopen, and a worker update. Pausing in either tab updates both. Completion clears the widget without duplicating history or alerts. At 320 px with reduced motion, navigation, dialogs, and focused controls remain usable. Display ticks cause zero database writes and no workspace-wide rerenders. [Workspace shell](../../src/components/WorkspaceShell.jsx), [Focus timer](../../src/components/FocusTimer.jsx), [Timer readout](../../src/components/TimerReadout.jsx)

## Remaining gaps

| Priority | Status at the baseline and next step |
| --- | --- |
| **P1 · Historical check-in deletion** | History supports editing and undo of the most recent edit. Today can undo a recent capture. Add per-record deletion with revision protection and undo. Confirm that deleted entries leave summaries and exports. [Check-in history](../../src/components/CheckInHistory.jsx) |
| **P2 · Parked thoughts and daily review** | Park is a manual status. Session-linked resurfacing works. Scheduled resurfacing, daily review, snooze, and rescheduling are absent. Start with an optional review date and a due list in Thinking Space. Verify local-date changes, offline behavior, and old backups. [Thinking Space](../../src/components/ThinkingSpace.jsx) |
| **P2 · Tags and mental-state context** | Custom tags can be added. Editing, archiving, and deletion are absent. Check-ins can link to activities and sessions. Tag-by-activity and tag-by-category summaries are absent. Archive first to retain historical labels. Account for missing links and explain category semantics. [Mental check-ins](../../src/components/MentalTags.jsx), [reflection summaries](../../src/utils/reflection.js) |
| **P2 · Library and update feedback** | All six publisher URLs opened. Rochester’s page title changed to *Journaling for Emotional Wellness*. The catalogue test checks URL and metadata shape. Check publisher links at release time outside the app. The service worker waits for old tabs to close. Add a dismissible update notice that protects drafts and active timers. [Library catalogue](../../src/data/library.js), [service worker](../../src/service-worker.js), [Rochester source](https://www.urmc.rochester.edu/encyclopedia/content?contentid=4552&contenttypeid=1) |
| **P3 · Context-aware Library** | The catalogue is static. Topic browsing covers the six resources. If recommendations become useful, start with topics people explicitly choose and match them locally. [Library](../../src/pages/Library.jsx) |

Timer ticks stay in the readout. Writes read and validate the full workspace, and live queries reread it across tabs. In fake IndexedDB, median snapshot and timer-write times were 29.5 and 35.4 ms at 800 activities, 2,000 sessions, and 5,000 check-ins. At triple the history, those medians were 84.1 and 108.0 ms. These synthetic timings exclude browser rendering. Profile a reference mobile device before changing the schema. Bound rendered history and use Maps for repeated lookups. If needed, target the timer transaction while preserving revision guards and atomic event logging. [Workspace repository](../../src/services/workspace.js), [Focus timeline](../../src/pages/Focus.jsx)

## Usability sequence

1. **P2 · Global capture and a shortcut.** High benefit and low-to-medium effort. Reuse the capture form from the shell. Add a shortcut once the visible control works and test it in editors and dialogs. [Capture form](../../src/components/ThoughtCapture.jsx)
2. **P2 · Last workspace and widget preference.** Low effort. Give explicit route links precedence and keep Today as the default for new users. Add a single widget visibility preference if testing shows a need.
3. **P2 · Unified search.** Medium effort. Start from Notes search. Add local activity and thought results when navigation becomes a source of friction. Bound the results and keep archived thoughts out of the default view. [Notes](../../src/pages/Notes.jsx)
4. **P3 · Persistent draft recovery and optional onboarding.** Full recovery needs retention, deletion, and conflict handling. Ship in-app draft protection first. Use a dismissible data ownership and backup hint if beta feedback warrants it.

Commit the project guidelines separately after the audit. Use the installed `vercel-react-best-practices` and `vercel-composition-patterns` names, add `local-first-development`, and reserve `vercel-optimize` for a linked deployment with metrics. Apply React 18 composition, state isolation, and rendering guidance. React 19 APIs, Next.js Server Components, and `next/dynamic` fall outside this Vite application’s architecture. [AGENTS.md](../../AGENTS.md)

The audit left the checkout at `ece3d32`, with `AGENTS.md` untracked. It made no repository changes, commits, pushes, merges, or deployments.
