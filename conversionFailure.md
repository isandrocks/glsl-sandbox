# Conversion Failure Log: Figma Plugin to Standalone Electron App

This document logs Figma-specific systems from the original GLSL Studio Figma plugin (`ogapp/`) that cannot be directly converted to a 1:1 equivalent in a standalone Electron application, along with the reason and how each item was handled during migration.

---

## 1. Figma Canvas Selection Tracking & Aspect Ratio Overlay
- **Original Figma APIs / Messages:** `figma.on("selectionchange")`, `figma.currentPage.selection`, `get-selection-dimensions`, `selection-dimensions`, `selection-info`, `selection-error`
- **Original Behavior:** Automatically monitored the user's selected node on the Figma canvas, read its `width` and `height`, validated that a single fill-capable node was selected, and displayed an aspect-ratio crop overlay on the preview canvas matching the selected Figma layer.
- **Why No Direct Equivalent Exists:** A standalone Electron application does not run inside a host design tool and has no external canvas, scene graph, or selected design object to query or subscribe to.
- **Action Taken:** Removed the Figma selection listeners, selection validation errors, and the selection-driven aspect-ratio overlay toggle from `ShaderCanvas` and `App`.

---

## 2. Direct Image Fill Application ("Apply to Selection")
- **Original Figma APIs / Messages:** `apply-to-selection`, `render-shader`, `shader-rendered`, `figma.createImage()`, `node.fills`
- **Original Behavior:** Rendered the live WebGL shader to PNG bytes and directly applied it as an `IMAGE` fill onto the currently selected node in the Figma document.
- **Why No Direct Equivalent Exists:** Standalone Electron has no Figma document tree or layer fill model to inject rendered images into.
- **Action Taken:** Replaced with native local export actions (**Export PNG** and **Export GLSL (.glsl)**) using Electron's `dialog.showSaveDialog` defaulting to the user's Pictures (`app.getPath("pictures")`) and Documents (`app.getPath("documents")`) folders respectively.

---

## 3. Canvas Node Creation ("Create New Rectangle")
- **Original Figma APIs / Messages:** `create-rectangle`, `figma.createRectangle()`, `figma.currentPage.appendChild()`, `figma.viewport.scrollAndZoomIntoView()`
- **Original Behavior:** Created a new `1024×1024` rectangle on the active Figma page, selected it, scrolled and zoomed the Figma viewport to focus on it, and filled it with the rendered shader PNG.
- **Why No Direct Equivalent Exists:** Standalone Electron has no Figma canvas, page hierarchy, or viewport camera.
- **Action Taken:** Removed the "Create New Rectangle" action and replaced canvas output with local file export (`.png` and `.glsl`) via `dialog.showSaveDialog`.

---

## 4. Direct Video Fill Injection ("Apply with Video")
- **Original Figma APIs / Messages:** `video-rendered`, `applyVideoToSelection()`, `figma.createVideoAsync()`, `node.fills = [{ type: "VIDEO", ... }]`, `VideoExportModal` (`mode="apply"`)
- **Original Behavior:** Recorded a WebM animation of the shader and uploaded it directly onto a selected Figma layer as a `VIDEO` fill (subject to Figma paid plan and 100MB upload limits).
- **Why No Direct Equivalent Exists:** Standalone Electron has no Figma layer or video-fill target node.
- **Action Taken:** Removed the "Apply with Video" button and `mode="apply"` path from `ControlPanel`, `App`, and `VideoExportModal`. Kept **Export Video (.webm)** and upgraded it to save locally via Electron's `dialog.showSaveDialog` (defaulting to Documents).

---

## 5. Document-Scoped Plugin Storage Isolation
- **Original Figma APIs / Messages:** `figma.root.getPluginData("savedShaders")`, `figma.root.setPluginData("savedShaders", ...)`
- **Original Behavior:** Stored saved shaders inside the active `.fig` document metadata so each Figma file maintained its own isolated library that automatically synced with collaborators opening that file.
- **Why No Exact 1:1 Equivalent Exists:** Standalone Electron has no `.fig` document container or cloud collaborative document storage.
- **Action Taken:** Migrated saved shader persistence to a local JSON library stored in Electron's user data directory (`app.getPath("userData")/saved-shaders.json`) via IPC (`shaders:load`, `shaders:save`, `shaders:delete`). Existing JSON import/export in **My Shaders** can be used to share shaders between machines (with JSON export upgraded to use `dialog.showSaveDialog`).

---

## 6. Figma Host Theme Injection & Plugin Lifecycle APIs
- **Original Figma APIs / Messages:** `figma.showUI(__html__, { themeColors: true })`, `figma.closePlugin()`, `figma.notify()`
- **Original Behavior:** Opted into Figma's injected host CSS theme variables (`--figma-color-*`), closed the plugin panel via `cancel`, and displayed toast banners in Figma's host chrome.
- **Why No Exact 1:1 Equivalent Exists:** There is no Figma host UI chrome or host theme variable injector in a standalone desktop window.
- **Action Taken:**
  - The app's dark theme already uses explicit CSS colors and renders cleanly without Figma CSS variables.
  - Window minimize/restore (`figma.ui.resize`) was migrated to Electron IPC (`window:resize` -> `BrowserWindow.setContentSize`).
  - Status and error notifications (`figma.notify`, `shader-error`) were migrated to in-app UI banners/error state and console logging.
