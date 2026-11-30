<div align="center">

# 📄 Rapport de Stage · IFMBP

**A guided, local-first PDF report generator for IFMBP baking & pastry apprentices.**

[![CI](https://github.com/Danadris/rapport-stage/actions/workflows/ci.yml/badge.svg)](https://github.com/Danadris/rapport-stage/actions/workflows/ci.yml)
[![Tests](https://img.shields.io/badge/tests-95%20passed-brightgreen)](#)
[![License](https://img.shields.io/badge/license-MIT-blue)](./LICENSE)
[![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Android](https://img.shields.io/badge/Android-APK-3ddc84?logo=android&logoColor=white)](#android-apk)

[**Live Demo →**](https://rapport-stage.rapport-de-stage.workers.dev) · [Architecture](./docs/ARCHITECTURE.md) · [Android Release](./docs/ANDROID_RELEASE.md)

</div>

---

## What it does

IFMBP apprentices must write an internship report (rapport de stage) for every placement — often for the first time, often on a shared PC or phone, the night before. This app walks them through it step by step:

- **14-step guided wizard** following the official IFMBP canevas **FOR-PSR04**
- **A4 WYSIWYG preview** — click to edit text, drag to reorder, the screen is the printed page
- **PDF export** via browser/WebView print — no server, no upload
- **Optional Gemini AI** for company lookup and paragraph generation (bring your own API key)
- **100 % local-first** — no account, no backend, no cloud sync, works offline

---

## Features

| | |
|---|---|
| 📋 **Structured wizard** | 14 sections: cover, company, organigramme, tasks, fiches techniques, conclusion… |
| ✏️ **In-preview editing** | Click any text in the A4 view to edit it directly |
| 🗂️ **Real A4 pagination** | Blocks fill sheets whole — no paragraph is ever split mid-sentence |
| 🖼️ **Cover page controls** | Photo, logos, ribbon, banner — all adjustable inline |
| 📊 **SVG organigramme** | Auto-generated org chart from a node form, editable, prints on A4 |
| 📄 **Fiches techniques** | Product sheets with AI-assisted generation |
| 🔄 **Drag & reorder** | Move paragraphs within or across sections via drag handle |
| 💾 **Auto-save** | Continuous local save to IndexedDB — work is never lost |
| 📦 **JSON backup** | Export / import full report as JSON; legacy v1 backups accepted |
| 📱 **Android APK** | Capacitor wrapper for offline Android use |
| 🤖 **AI optional** | Works fully offline without a key; Gemini calls go device → Google, never through a project server |

---

## Quick Start

```bash
npm install
npm run dev
# → http://localhost:5173
```

Other scripts:

```bash
npm run test        # vitest (95 tests)
npm run typecheck   # tsc strict
npm run lint        # oxlint
npm run build       # production build
```

---

## Android APK

```bash
npm run android:apk
# → android/app/build/outputs/apk/debug/app-debug.apk
```

**Prerequisites:** JDK 21, Android SDK. See [docs/ANDROID_RELEASE.md](./docs/ANDROID_RELEASE.md) for a signed release build.

---

## Architecture

```
React + Vite (TypeScript)
  ├── src/pages/         → route screens
  ├── src/components/    → UI + report editing components
  │   └── preview/       → A4 rendering, pagination, drag engine
  │   └── steps/         → wizard step editors
  ├── src/hooks/         → workspace state, autosave, history
  ├── src/lib/           → storage, AI adapter, block model, PDF export
  └── android/           → Capacitor Android wrapper
```

**Local storage** — IndexedDB (`rapport-stage-v3`): report metadata, full content, images as Blobs, settings.  
**AI** — optional; `src/lib/ai.ts` uses Gemini when a key is set, otherwise falls back to local rules.  
**PDF** — browser print / Android `PrintManager`. No server-side rendering.

Full details → [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) · ADRs: [0001](./docs/adr/0001-local-first-byok-capacitor.md) · [0002](./docs/adr/0002-document-blocks-and-preview-drag.md) · [0003](./docs/adr/0003-sheets-are-filled-with-whole-blocks.md)

---

## Privacy

- No user accounts · No backend · No analytics  
- Reports and API key stay on the user's device  
- With a Gemini key, only the prompt text goes to Google — not through any project server  

See [PRIVACY.md](./PRIVACY.md)

---

## License

[MIT](./LICENSE)

---

<div align="center">

*Built for the apprentices of [IFMBP](https://www.ifmbp.ma/) — Instituts de Formation aux Métiers de la Boulangerie et la Pâtisserie, Casablanca.*

</div>
