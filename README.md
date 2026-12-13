# Overthinker

Make space for your mind.

Overthinker is a private, local-first workspace for planning, focusing, capturing thoughts, and reflecting. Your workspace is stored in this browser.

## Run locally

Use Node.js 22.12 or later and npm.

```sh
npm ci
npm run dev
```

Open [the development app](http://localhost:5173). Today opens by default. Use Settings to personalise your workspace.

```sh
npm test
npm run build
npm run preview
```

Use the [production preview](http://localhost:4173) to test installation and offline use. Open it once online so the app can cache its files. Where available, use **Install Overthinker** in your browser. On iOS, use Safari’s **Add to Home Screen**.

## Workspaces

- **Today and Calendar** let you plan activities, check for overlapping times, and reschedule from the activity editor.
- **Focus** defaults to Pomodoro. Open counts up, and Flowtime suggests an adjustable break based on your focus time. The timer survives navigation and refresh. Review long sessions in the timeline to keep, correct, or delete them.
- **Thinking Space** gives thoughts four actions. **Do** starts an activity draft, **Park** keeps a thought for later, **Explore** starts a note, and **Let go** archives the thought. **Brain Dump** on Focus can link a thought to the active session.
- **Reflect** shows daily and weekly activity. Long sessions awaiting review stay out of focus totals. You can edit or delete historical check-ins and undo a deletion from the same view. Reflection drafts stay in the tab when you change days, views, or workspaces. Save or discard them before closing or refreshing.
- **Library** opens from Reflect and works offline. Publisher articles open in a separate tab and need an internet connection.

## Alerts, updates, and backups

Enable completion sounds or browser notifications in Settings. After opening or refreshing the app, click, tap, or press a key to enable sound. The browser can delay or suppress alerts while the app is closed or suspended.

When an update is ready, the app displays a notice. Save open work, close every Overthinker tab and app window, then reopen. The saved timer and workspace carry over.

Use **Settings → Workspace data** to export JSON backups or CSV. Restore accepts Overthinker JSON backup formats 1 and 2. **Merge** keeps existing records where IDs match. **Replace** replaces the local workspace after confirmation. Browser storage belongs to one site address and profile, so export a backup before moving to another address or browser.

The [engineering notes](docs/engineering.md) cover data integrity, offline behavior, and verification. The [release-readiness audit](docs/audits/release-readiness.md) records the findings at `ece3d32`.
