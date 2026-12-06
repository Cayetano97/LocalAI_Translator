<p align="center">
  <img src="public/favicon.png" width="128" alt="AI Translator Logo" />
</p>

<h1 align="center">AiTranslator Local</h1>

<p align="center">
  <strong>100% private local AI translation in your browser.</strong>
</p>

<p align="center">
  <a href="https://github.com/vitejs/vite"><img src="https://img.shields.io/badge/Vite-8.4.1-%23646CFF?logo=vite&logoColor=white" alt="Vite Version" /></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-6.0.3-blue?logo=typescript&logoColor=white" alt="TypeScript Version" /></a>
  <a href="https://github.com/huggingface/transformers.js"><img src="https://img.shields.io/badge/Transformers.js-4.3.2-blue?logo=huggingface&logoColor=white" alt="Transformers.js Version" /></a>
  <a href="https://tailwindcss.com"><img src="https://img.shields.io/badge/Tailwind-4.3.5-%2338BDF8?logo=tailwindcss&logoColor=white" alt="Tailwind CSS Version" /></a>
</p>

> **Under active development.** Work in progress — expect breaking changes between commits.

## Overview

**AiTranslator** is a fully offline translation tool that runs Transformers.js models directly on your device.

Selecting a language pair (e.g., Spanish → English) auto-downloads **both directions** (Spanish → English and English → Spanish), so you can translate instantly both ways. Unsupported combinations are hidden instead of failing.

## Quickstart

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run dev      # start the dev server (http://localhost:8080)
npm run build    # production build into dist/
npm run preview  # serve the production build locally
```

## Usage

1. Pick a source and target language. Only pairs with an on-device model are offered.
2. Type in the left panel. Translation is debounced (~400 ms) and appears on the right.
3. Open **Settings** (gear icon) to see downloaded models or download a new pair.
   Downloading a pair fetches **both directions**, so swapping languages afterwards is instant.
4. Use the copy button to copy the translation to the clipboard.

### Offline cache footprint

Downloaded models live in the browser **Cache Storage** (`transformers-cache`) plus
in-memory pipelines. Expect roughly 100–500 MB per language pair. Use the Settings
dialog to delete a pair and reclaim space.

### Long input: sentence-aware chunking

Long input is split on sentence boundaries into ~400-character chunks and
translated sequentially, in order, with per-chunk progress. The first 20
chunks (`MAX_CHUNKS` in `src/lib/chunking.ts`) are translated; anything
beyond that shows a visible notice (`translator.notice_chunk_limit`) instead
of being silently cut by the model's context window.

## Scripts

| Script                 | What it does                              |
| ---------------------- | ----------------------------------------- |
| `npm run dev`          | Start the Vite dev server                 |
| `npm run build`        | Production build into `dist/`             |
| `npm run preview`      | Serve the production build locally        |
| `npm run lint`         | ESLint over the repo                      |
| `npm run typecheck`    | `tsc --noEmit` for app, config, and tests |
| `npm run test`         | Vitest suite (`tests/`)                   |
| `npm run format`       | Rewrite files with Prettier               |
| `npm run format:check` | Fail if any file needs Prettier           |

All of `lint`, `typecheck`, `test`, and `build` must pass before opening a PR
(see [CONTRIBUTING.md](./CONTRIBUTING.md)).

## Deploy

The app is a static Vite build deployed to Netlify (`netlify.toml`):

```bash
npm run build   # emits dist/
```

- `dist/` is published as-is.
- To serve under a sub-path, set the `VITE_DEPLOY_BASE` env var before building
  (defaults to `/`).

## Troubleshooting

| Symptom                          | Fix                                                                                                    |
| -------------------------------- | ------------------------------------------------------------------------------------------------------ |
| WebGPU unavailable / slow device | Automatic: the worker falls back WebGPU → WASM → defaults.                                             |
| Model download stuck             | Check your connection, then retry from Settings.                                                       |
| Quota / storage errors           | Delete unused pairs in Settings; clear `transformers-cache` in DevTools → Application → Cache Storage. |
| Stale or wrong language pair     | The language menus only offer supported directions; re-pick the pair.                                  |
| Translation empty after paste    | Input is normalized (control chars stripped); retry with plain text.                                   |

## Privacy

- Translation runs **entirely on-device** (WebGPU/WASM). Source text never leaves your browser.
- The only network traffic is downloading open model weights from the Hugging Face hub
  and the app's own static assets. No analytics, no telemetry, no accounts.
- UI language preference is stored in `localStorage` only.

## Architecture

```
src/
├── main.ts                  # Entry point
├── state.ts                 # State management + Web Worker communication
├── ui.ts                    # DOM rendering + event handling
├── i18n.ts                  # i18next setup with lazy-loaded locales
├── index.css                # Tailwind CSS + design system
├── i18n/
│   └── locales/             # Translation JSON files (en, es, fr, de, it, zh, ja, ru, pl, hi)
└── lib/
    ├── translation-worker.ts  # Web Worker for ML inference
    ├── languages.ts           # Language matrix, model ids, pair fallback
    ├── normalize.ts           # Input normalization (pure, tested)
    ├── cacheKey.ts            # Cache-URL → language pair parsing (pure, tested)
    ├── chunking.ts            # Sentence-aware chunk helpers (pure, tested)
    ├── downloadProgress.ts    # Dual-download progress helpers (pure, tested)
    └── pipelineCache.ts       # Bounded LRU cache for loaded pipelines (pure, tested)

tests/
├── languages.test.ts        # 13-language matrix, alias, fallback
├── normalize.test.ts        # NFC, control-char stripping, whitespace
├── cacheKey.test.ts         # Cache regex parse/reject, alias
├── pipelineCache.test.ts    # LRU recency, eviction, re-set
└── worker-logic.test.ts     # Sentence split, cap notice, dual percent, stale ids
```

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for branches, commits, quality gates,
and JSDoc conventions.

<p align="center">
  Made with ❤️
</p>
