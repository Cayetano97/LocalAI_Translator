<p align="center">
  <img src="public/favicon.png" width="128" alt="AI Translator Logo" />
</p>

<h1 align="center">AiTranslator Local</h1>

<p align="center">
  <strong>100% private local AI translation in your browser.</strong>
</p>

<p align="center">
  <a href="https://github.com/vitejs/vite"><img src="https://img.shields.io/badge/Vite-8.2.0-%23646CFF?logo=vite&logoColor=white" alt="Vite Version" /></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-6.0.3-blue?logo=typescript&logoColor=white" alt="TypeScript Version" /></a>
  <a href="https://github.com/huggingface/transformers.js"><img src="https://img.shields.io/badge/Transformers.js-4.2.0-blue?logo=huggingface&logoColor=white" alt="Transformers.js Version" /></a>
  <a href="https://tailwindcss.com"><img src="https://img.shields.io/badge/Tailwind-4.3-%2338BDF8?logo=tailwindcss&logoColor=white" alt="Tailwind CSS Version" /></a>
</p>

> **⚠️ Under active development.** Work in progress — expect breaking changes between commits.

## Overview

**AiTranslator** is a fully offline translation tool that runs Transformers.js models directly on your device.

Selecting a language pair (e.g., Spanish → English) auto-downloads **both directions** (Spanish → English and English → Spanish), so you can translate instantly both ways. Unsupported combinations are hidden instead of failing.

## Key Features

- **🔒 100% Private**: Everything runs locally. No servers.
- **🖥️ WebGPU + WASM**: WebGPU when available, WASM fallback for compatibility.

## Tech Stack

| Category | Tech |
| --- | --- |
| ⚙️ &nbsp;ML Engine | Transformers.js 4.2 |
| 📦 &nbsp;Bundler | Vite 8.2 |
| 🧠 &nbsp;Language | TypeScript 6.0 |
| 🎨 &nbsp;Styling | Tailwind CSS 4.3 |
| 🖥️ &nbsp;Runtime | Browser · WebGPU / WASM |

## Architecture

```
src/
├── main.ts            # Entry point
├── state.ts           # State management + Web Worker communication
├── ui.ts              # DOM rendering + event handling
├── i18n.ts            # i18next setup with lazy-loaded locales
├── index.css          # Tailwind CSS + design system
├── i18n/
│   └── locales/       # Translation JSON files (en, es, fr, de, it, zh, ja, ru, pl, hi)
└── lib/
    └── translation-worker.ts   # Web Worker for ML inference
```

<p align="center">
  Made with ❤️
</p>
