# Contributing to AiTranslator Local

Thanks for helping out. This guide keeps every change small, reversible, and green.

## Branches

- `main` is always deployable.
- Create short-lived branches from `main`: `feat/<topic>`, `fix/<topic>`, `docs/<topic>`.
- Stacked PRs are welcome for larger work: each PR targets the previous PR's
  branch (or `main` once it merges) and stays under ~400 changed lines.

## Commits

- Use [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`,
  `docs:`, `test:`, `refactor:`, `chore:`, `style:`.
- One commit = one reviewable work unit. A commit must be revertible on its own
  without removing unrelated work.
- Never commit secrets (`.env`, tokens). Never push without being asked.

## Quality gates

Every PR must pass all of these from a clean checkout:

```bash
npm run lint
npm run typecheck
npm run test
npm run build
npm run format:check
```

Run `npm run format` to auto-fix formatting before pushing.

## Code conventions

- **JSDoc/TSDoc on every export.** Each exported function, type, and constant in
  `src/` carries a TSDoc comment with `@param`/`@returns` where applicable.
  Reference implementations: `initWorker` and `requestTranslation` (`src/state.ts`),
  `loadPipeline` (`src/lib/translation-worker.ts`), `preloadLocale` (`src/i18n.ts`).
- **Pure logic lives in `src/lib/` and is unit-tested in `tests/`.** New helpers
  need Vitest coverage; keep ≥90% line coverage on pure files
  (`npx vitest run --coverage`).
- **TypeScript strictness ratchets incrementally.** `strictNullChecks`,
  `noUnusedLocals`, and `noUnusedParameters` are on; do not reintroduce
  `no-unused-vars` exceptions or unbounded `any` casts.
- Match existing vanilla-TS patterns. No new frameworks or dependency upgrades
  without a prior proposal.

## Docs

- Behavior changes update `README.md` (usage, troubleshooting, architecture tree).
- Document known limitations honestly instead of hiding them.
