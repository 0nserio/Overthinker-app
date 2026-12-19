# Overthinker development guidelines

## Product

Overthinker is a private, local-first workspace for planning, focus, thought capture and personal reflection.

Preserve its simplicity, neutral appearance, Inter typography and understated motion.

Plan intentionally. Focus comfortably. Express freely. Reflect meaningfully. Private by design.

- Prioritise mental clarity over productivity metrics.
- Keep interactions short, comfortable and intuitive.
- Use direct, respectful and non-clinical language.
- Make emotional expression optional.
- Preserve privacy, local-first functionality and data ownership.
- Prefer simplifying existing functionality over adding features.
- Avoid unnecessary statistics, screens and cognitive load.

## Technology

- React 18
- Vite
- Tailwind CSS
- Dexie and IndexedDB
- Progressive Web App
- Vercel static hosting

## Development rules

- Inspect existing functionality before implementing changes.
- Reuse existing components, repositories and utilities.
- Preserve historical data and active timers.
- Maintain backward-compatible database migrations and backups.
- Keep personal data and calculations local.
- Avoid unnecessary dependencies.
- Do not introduce Firebase, Supabase, analytics or external AI services.
- Preserve offline functionality.
- Respect reduced-motion preferences and accessibility.
- Do not apply Next.js or React 19-specific patterns without verifying compatibility.

## Agent skills

Use relevant installed skills:

- vercel-react-best-practices for React performance.
- vercel-composition-patterns for component architecture.
- web-design-guidelines for accessibility and UX.
- local-first-development for storage, migrations and offline behaviour.
- writing-guidelines for documentation.
- vercel-optimize for metrics-based reviews of a linked deployment.

## Verification

Run the existing automated tests and production build.

Add regression tests for changes to business logic, persistence, timers, migrations and reflection calculations.

Test desktop, mobile, offline and cross-tab behaviour where relevant.

## Git

Work on the current development branch.

Create separate commits for logically related changes.

Do not merge, push or deploy without explicit approval.

Report implementation decisions, test results and outstanding limitations.
