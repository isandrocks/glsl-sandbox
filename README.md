# GLSL Sandbox

A standalone desktop application for creating dynamic backgrounds, procedural textures, and animated visuals using real-time GLSL fragment shaders and WebGL rendering.

![Electron](https://img.shields.io/badge/Electron-40-47848F?logo=electron&logoColor=white)
![React](https://img.shields.io/badge/React-19.2-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-4.5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4.1-06B6D4?logo=tailwindcss&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-7.3-646CFF?logo=vite&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)
[![Ko-fi](https://img.shields.io/badge/Ko--fi-Support-F16061?logo=ko-fi&logoColor=white)](https://ko-fi.com/R6R3189SAJ)

> **Origin:** GLSL Sandbox is the standalone Electron desktop conversion of the [GL Shader Studio](https://www.figma.com/community/plugin/1570153150483583043) Figma plugin ([source repository](https://github.com/isandrocks/ShaderStudio)). It brings the full real-time shader authoring workflow—code editor, visual layer builder, dynamic uniforms, AI shader generation, and video/image/GLSL exports—outside of Figma into a native desktop app.

---

## Features

- **Real-Time WebGL Preview** — Live fragment shader rendering with instant parameter updates and pause/play animation controls.
- **Visual Layer Builder** — Stack gradients, geometric shapes, and procedural patterns with drag-and-drop reordering, opacity, visibility toggles, and blend modes (`normal`, `multiply`, `screen`, `overlay`, `add`) without writing GLSL by hand.
- **Dynamic Uniforms** — Add and tweak `float` sliders, `vec2` coordinate controls, and `vec3`/`vec4` RGB/RGBA color pickers on the fly, auto-injected into your shader source.
- **Advanced GLSL Code Editor** — Built-in Ace Editor with GLSL syntax highlighting, one-click apply/reset, and live compilation error reporting.
- **AI Shader Generation** — Generate custom WebGL 1.0 fragment shaders and matching uniform controls from plain-English prompts using Google Gemini (`gemini-2.5-flash`, `gemini-2.5-pro`, `gemini-3-pro-preview`).
- **Curated Preset Library** — Start quickly from 13 built-in shader presets across **Waves**, **Patterns**, **Noise**, and **Effects**.
- **Native Desktop Exports** — Save rendered frames as **PNG** (supersampled), export standalone **GLSL (`.glsl`)** source files, or record **WebM** videos in **1080×1080 (HD)** or **2160×2160 (4K)** at **30/60 fps** with **Normal** or **Bounce** looping.
- **Local Shader Library & Sharing** — Save shaders with auto-captured thumbnails to a persistent local library, and share or back them up via `.json` import/export.
- **Compact Mini-Mode** — Collapse the window into a minimal floating control bar with play/pause and quick restore.

---

## Quick Start

### Prerequisites

- [Node.js](https://nodejs.org/) (v18+ recommended, includes `npm`)

### Run Locally

1. Clone the repository:
   ```bash
   git clone https://github.com/isandrocks/glsl-sandbox.git
   cd glsl-sandbox
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Launch the desktop app in development mode:
   ```bash
   npm start
   ```

### Build & Package Installers

GLSL Sandbox uses [Electron Forge](https://www.electronforge.io/) with Vite to package native desktop builds:

```bash
# Package an unpacked executable in out/
npm run package

# Build platform-specific distributables (Squirrel on Windows, ZIP on macOS, DEB/RPM on Linux)
npm run make
```

---

## Usage

### Adjusting Parameters & Adding Custom Uniforms

1. Adjust the active shader's parameters in the left **Parameters** panel (sliders, 2D vector pads, and color pickers).
2. Click the **+** button next to **Parameters** to add a new custom uniform:
   - **`float`** — Slider control with configurable `min`, `max`, and `step`
   - **`vec2`** — Interactive 2D X/Y coordinate control
   - **`vec3` / `vec4`** — RGB or RGBA color picker
3. New uniforms are automatically declared in the fragment shader after `precision mediump float;` and ready to use in your GLSL code.

### Using the Visual Layer Builder

1. Click **Visual Builder** at the bottom of the control panel to switch from Code mode to Builder mode.
2. Click **+ Add Layer** to choose from built-in gradients, shapes, and patterns (linear/radial/diamond gradients, circles, polygons, checkerboard, noise, plasma, grid, scanlines, vignette, brushed metal).
3. Drag and drop layers to reorder how they composite, toggle visibility, and adjust each layer's blend mode, opacity, and effect properties.
4. Switch back to Code mode or open **Advanced Editor** to inspect or export the generated GLSL.

### Editing GLSL Code & Loading Presets

- Click **Advanced Editor** to edit fragment shader code directly in Ace Editor, then click **Apply Shader** to recompile (or **Reset** to revert to the last snapshot).
- Open the dropdown next to **Advanced Editor** to access:
  - **Load Preset** — Browse curated presets filtered by **All / Waves / Noise / Patterns / Effects**.
  - **My Shaders** — Load, sort, delete, export (`.json`), or import saved shaders.

### Generating Shaders with Gemini AI

1. Click the **✨ (Sparkles)** button in the control panel.
2. Enter your **Google Gemini API Key** *(held in memory only and discarded when you close the app)*.
3. Choose a model (`Gemini 2.5 Flash`, `Gemini 2.5 Pro`, or `Gemini 3 Pro Preview`), describe the shader you want, and click **Generate**.

### Exporting Your Work

Use the primary **Export PNG** split button in the control panel:

- **Export PNG** — Saves a rendered PNG image via the native save dialog (defaults to your Pictures folder).
- **Export GLSL (`.glsl`)** — Saves the full fragment shader with injected uniform declarations (defaults to your Documents folder).
- **Export Video (`.webm`)** — Opens the video export dialog to configure duration (`1–10s`), resolution (`1080×1080` or `2160×2160`), frame rate (`30` or `60 fps`), and playback mode (`Normal` or `Bounce`).

### Built-in Uniforms Reference

Every fragment shader has access to the following standard uniforms:

```glsl
precision mediump float;
uniform vec2 iResolution; // Canvas dimensions in pixels
uniform float iTime;      // Elapsed playback time in seconds

// Any dynamic uniforms added in the Parameters panel are auto-injected here.

void main() {
  vec2 uv = gl_FragCoord.xy / iResolution.xy;
  vec4 col = vec4(uv, 0.5 + 0.5 * sin(iTime), 1.0);
  gl_FragColor = col;
}
```

---

## Architecture

GLSL Sandbox runs on Electron's secure process-isolated architecture powered by **Electron Forge**, **Vite**, **React 19**, and **Tailwind CSS v4**:

- **Main Process (`src/main.ts`)** — Manages `BrowserWindow`, native file save dialogs, local JSON shader library persistence (`<userData>/saved-shaders.json`), external link opening, and compact window resizing.
- **Preload Bridge (`src/preload.ts`)** — Exposes a typed `window.electronAPI` via `contextBridge` with `contextIsolation: true` and `nodeIntegration: false`.
- **Renderer (`src/app/`)** — React + WebGL frontend organized into custom hooks (`hooks/`), dependency-injected handler factories (`handlers/`), modular UI components (`components/`), and pure utilities (`utils/`).

### IPC Channels

| Channel | Purpose |
| --- | --- |
| `export:png` | Save rendered shader frame as `.png` |
| `export:glsl` | Save fragment shader source as `.glsl` / `.frag` |
| `export:video` | Save recorded shader animation as `.webm` |
| `export:json` | Export a saved shader preset as `.json` |
| `shaders:load` / `shaders:save` / `shaders:delete` | Persist saved shaders in Electron's `userData` directory |
| `window:resize` | Switch between full and minimized compact window dimensions |

### Project Structure

```text
src/
├── main.ts                       # Electron main process & IPC handlers
├── preload.ts                    # Typed contextBridge preload script
├── renderer.tsx                  # React DOM entry point
├── styles.css                    # Tailwind CSS v4 dark theme styles
└── app/
    ├── App.tsx                   # Top-level layout and state orchestration
    ├── webgl.ts                  # WebGL context, uniform injection, rendering & capture
    ├── presets.ts                # 13 built-in shader presets
    ├── layerTemplates.tsx        # Visual Builder layer templates
    ├── shaders.ts                # Vertex shader source
    ├── constants.ts              # Canvas, thumbnail, and render constants
    ├── types.ts                  # Shared TypeScript interfaces & ElectronAPI types
    ├── components/               # UI components (editor, controls, modals, color picker, layers, video export)
    ├── hooks/                    # useShaderEngine, useShaderLifecycle, useSyncedRef
    ├── handlers/                 # electronHandlers, uniformHandlers, layerHandlers, shaderLoadHandlers, modalHandlers, videoExportHandler
    ├── utils/                    # layerShaderGenerator, shaderUtils, shaderValidator
    └── generated/                # Pre-generated preset thumbnails
```

---

## Differences from the Figma Plugin

Because GLSL Sandbox runs as a standalone desktop app instead of inside Figma, Figma-specific canvas features were replaced with native desktop equivalents:

- **Apply to Selection / Create Rectangle / Apply Video Fill** → Replaced with native **Export PNG**, **Export GLSL (`.glsl`)**, and **Export Video (`.webm`)** save dialogs.
- **Figma Selection Aspect-Ratio Overlay** → Removed (no host design canvas).
- **Per-Document Figma Plugin Storage** → Replaced with a persistent local library at `<userData>/saved-shaders.json`, plus `.json` import/export for sharing between machines.

---

## Scripts

```bash
npm start          # Launch Electron app in development mode
npm run package    # Package the app into an executable in out/
npm run make       # Build platform-specific installers/distributables
npm run lint       # Run ESLint across TypeScript/TSX sources
npm run lint:fix   # Auto-fix ESLint issues
npm run fmt        # Format src/ with Prettier
```

---

## Troubleshooting

- **Shader compilation errors** — Errors appear directly in the Advanced Editor overlay. Ensure your shader includes `precision mediump float;` and outputs to `gl_FragColor` using valid WebGL 1.0 GLSL syntax.
- **Clean reinstall** — If Electron Forge or Vite gets into a bad cached state, delete `.vite/`, `out/`, and `node_modules/`, then run `npm install`.

---

## Contributing

Contributions, bug reports, and feature requests are welcome via [GitHub Issues](https://github.com/isandrocks/glsl-sandbox/issues).

Before opening a pull request, run linting and formatting:

```bash
npm run lint
npm run fmt
```

---

## Resources

- [Original Figma Plugin (GL Shader Studio)](https://www.figma.com/community/plugin/1570153150483583043)
- [Original Figma Plugin Repository](https://github.com/isandrocks/ShaderStudio)
- [Electron Forge Documentation](https://www.electronforge.io/)
- [WebGL Fundamentals](https://webglfundamentals.org/)
- [OpenGL Shading Language (GLSL) Reference](https://www.khronos.org/opengl/wiki/OpenGL_Shading_Language)

---

## License

MIT License — see [LICENSE](./LICENSE) for details.

Copyright (c) 2025-2026 iSandRocks
