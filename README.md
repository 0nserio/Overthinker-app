# Overthinker

Make space for your mind.

Overthinker is a personal workspace for planning the day, focusing on an activity, capturing thoughts, and reflecting on patterns over time. The V1 preview stores its workspace in the current browser and starts on Today without an account.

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

Vercel can build the repository with the existing Vite preset in `vercel.json`. The build output is `dist/`. The preview requires no environment variables. Workspace links use a URL hash and work after a refresh.

## Workspaces

- **Today** combines the daily plan, a completion indicator, a focus timer, mental check-ins, and quick thought capture.
- **Calendar** shows daily, weekly, and monthly plans. Edit an activity’s date to move it. A block with both times is checked against other blocks on the same day. An activity can have either time alone, which acts as a marker. Overlaps require an explicit confirmation.
- **Focus** records completed, stopped, and reset sessions. Time spent paused is excluded. A completed focus session makes the configured break available to start. Set breaks to zero to turn them off.
- **Notes** supports searching titles and text, editing, and optional links to activities and sessions. The Markdown preview supports headings, emphasis, lists, quotes, code, and HTTP or HTTPS links.
- **Reflect** shows tasks completed on the selected date, focus time from sessions that ended that day, and counts of mental check-ins. The streak counts consecutive days with saved reflections, through today or yesterday.
- **Settings** stores your display name, appearance, and sidebar preference.

## Architecture

| Location | Responsibility |
| --- | --- |
| `src/App.jsx` | Workspace navigation, shared actions, and the timer lifecycle |
| `src/pages/` | Today, Calendar, Focus, Notes, Reflect, and Settings |
| `src/components/` | Shared layout, forms, planner, timer, and capture controls |
| `src/utils/` | Date arithmetic, scheduling rules, session transitions, and reflection calculations |
| `src/hooks/` | Workspace subscription, time, and theme |
| `src/services/workspace.js` | Versioned data model, validation, and local-storage adapter |

The UI reads workspace snapshots through `useWorkspace` and applies changes through the adapter’s `update(change)` method. The local adapter implements `load`, `update`, and `subscribe`. Adding Firebase or Supabase later would involve an authenticated adapter, asynchronous writes, and per-user authorization. The old Firestore configuration and client were removed from V1. No prototype records are imported.

## Known limitations

- Data belongs to one browser profile and site address. Clearing site data removes the workspace. There is no cloud sync or backup in V1.
- Open tabs observe each other’s writes. Truly simultaneous edits can still overwrite one another because browser storage has no transaction lock.
- The timer reconciles elapsed time when the app reopens or returns to the foreground. V1 has no background notifications or alarms.
- Markdown is a small, safe subset. Raw HTML displays as text, and formatting is limited to the options above.
