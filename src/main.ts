import { app, BrowserWindow, Menu, ipcMain, dialog, shell } from 'electron';
import path from 'node:path';
import fs from 'node:fs/promises';
import started from 'electron-squirrel-startup';
import type {
  SavedShader,
  SaveDialogResult,
  ShaderStorageResult,
} from './app/types';

// Handle creating/removing shortcuts on Windows when installing/uninstalling.
if (started) {
  app.quit();
}

const SAVED_SHADERS_FILENAME = 'saved-shaders.json';
const LARGE_STORAGE_WARNING_BYTES = 500000;

const getShadersStoragePath = (): string =>
  path.join(app.getPath('userData'), SAVED_SHADERS_FILENAME);

const sanitizeFileName = (name: string, extension: string): string => {
  const withoutControlChars = Array.from(name.trim())
    .map((ch) => (ch.charCodeAt(0) < 32 ? '_' : ch))
    .join('');
  const cleaned = withoutControlChars
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, '_');
  const base = cleaned || 'shader';
  return base.toLowerCase().endsWith(extension.toLowerCase())
    ? base
    : `${base}${extension}`;
};

const readSavedShaders = async (): Promise<SavedShader[]> => {
  try {
    const raw = await fs.readFile(getShadersStoragePath(), 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return [];
    }
    console.error('[shaders:load] Error reading saved shaders:', error);
    return [];
  }
};

const writeSavedShaders = async (
  shaders: SavedShader[],
): Promise<string | undefined> => {
  const storagePath = getShadersStoragePath();
  await fs.mkdir(path.dirname(storagePath), { recursive: true });
  const dataString = JSON.stringify(shaders, null, 2);
  await fs.writeFile(storagePath, dataString, 'utf-8');

  if (dataString.length > LARGE_STORAGE_WARNING_BYTES) {
    console.warn(
      '[shaders:save] Large shader library size:',
      dataString.length,
      'bytes',
    );
    return 'Warning: Shader library is getting large';
  }
  return undefined;
};

const registerIpcHandlers = (): void => {
  // Export raw GLSL fragment shader to a .glsl file in Documents (default)
  ipcMain.handle(
    'export:glsl',
    async (
      event,
      payloadOrContent:
        | string
        | {
            content?: string;
            code?: string;
            shaderCode?: string;
            fragmentShader?: string;
            data?: string;
            defaultFileName?: string;
            filename?: string;
            defaultName?: string;
            name?: string;
          },
      optionalFileName?: string,
    ): Promise<SaveDialogResult> => {
      try {
        const content =
          typeof payloadOrContent === 'string'
            ? payloadOrContent
            : payloadOrContent?.content ??
              payloadOrContent?.code ??
              payloadOrContent?.shaderCode ??
              payloadOrContent?.fragmentShader ??
              payloadOrContent?.data;

        if (typeof content !== 'string') {
          return {
            canceled: false,
            error: 'Invalid GLSL shader content received',
          };
        }

        const rawFileName =
          typeof payloadOrContent === 'string'
            ? optionalFileName
            : payloadOrContent?.defaultFileName ??
              payloadOrContent?.filename ??
              payloadOrContent?.defaultName ??
              payloadOrContent?.name ??
              optionalFileName;

        const win = BrowserWindow.fromWebContents(event.sender);
        const fileName = sanitizeFileName(rawFileName || 'shader', '.glsl');
        const defaultPath = path.join(app.getPath('documents'), fileName);

        const dialogOptions: Electron.SaveDialogOptions = {
          title: 'Export GLSL Fragment Shader',
          defaultPath,
          filters: [
            { name: 'GLSL Fragment Shader', extensions: ['glsl', 'frag'] },
            { name: 'All Files', extensions: ['*'] },
          ],
        };

        const { canceled, filePath } = win
          ? await dialog.showSaveDialog(win, dialogOptions)
          : await dialog.showSaveDialog(dialogOptions);

        if (canceled || !filePath) {
          return { canceled: true };
        }

        await fs.writeFile(filePath, content, 'utf-8');
        return { canceled: false, filePath };
      } catch (error) {
        console.error('[export:glsl] Error:', error);
        return {
          canceled: false,
          error: (error as Error).message || 'Failed to export GLSL file',
        };
      }
    },
  );

  // Export rendered shader frame as a .png image in Pictures (default)
  ipcMain.handle(
    'export:png',
    async (
      event,
      payloadOrData:
        | Uint8Array
        | Buffer
        | string
        | {
            imageData?: Uint8Array | Buffer;
            data?: Uint8Array | Buffer;
            buffer?: Uint8Array | Buffer;
            dataUrl?: string;
            base64?: string;
            defaultFileName?: string;
            filename?: string;
            defaultName?: string;
            name?: string;
          },
      optionalFileName?: string,
    ): Promise<SaveDialogResult> => {
      try {
        let imageBuffer: Buffer | null = null;
        let rawFileName: string | undefined = optionalFileName;

        if (
          payloadOrData instanceof Uint8Array ||
          Buffer.isBuffer(payloadOrData)
        ) {
          imageBuffer = Buffer.from(payloadOrData);
        } else if (typeof payloadOrData === 'string') {
          const base64Data = payloadOrData.replace(
            /^data:image\/png;base64,/,
            '',
          );
          imageBuffer = Buffer.from(base64Data, 'base64');
        } else if (payloadOrData && typeof payloadOrData === 'object') {
          rawFileName =
            payloadOrData.defaultFileName ??
            payloadOrData.filename ??
            payloadOrData.defaultName ??
            payloadOrData.name ??
            optionalFileName;

          const binaryData =
            payloadOrData.imageData ??
            payloadOrData.data ??
            payloadOrData.buffer;
          if (binaryData) {
            imageBuffer = Buffer.from(binaryData);
          } else if (typeof payloadOrData.dataUrl === 'string') {
            const base64Data = payloadOrData.dataUrl.replace(
              /^data:image\/png;base64,/,
              '',
            );
            imageBuffer = Buffer.from(base64Data, 'base64');
          } else if (typeof payloadOrData.base64 === 'string') {
            imageBuffer = Buffer.from(payloadOrData.base64, 'base64');
          }
        }

        if (!imageBuffer || imageBuffer.length === 0) {
          return {
            canceled: false,
            error: 'Empty shader image data received',
          };
        }

        const win = BrowserWindow.fromWebContents(event.sender);
        const fileName = sanitizeFileName(rawFileName || 'shader', '.png');
        const defaultPath = path.join(app.getPath('pictures'), fileName);

        const dialogOptions: Electron.SaveDialogOptions = {
          title: 'Export Shader as PNG',
          defaultPath,
          filters: [{ name: 'PNG Image', extensions: ['png'] }],
        };

        const { canceled, filePath } = win
          ? await dialog.showSaveDialog(win, dialogOptions)
          : await dialog.showSaveDialog(dialogOptions);

        if (canceled || !filePath) {
          return { canceled: true };
        }

        await fs.writeFile(filePath, imageBuffer);
        return { canceled: false, filePath };
      } catch (error) {
        console.error('[export:png] Error:', error);
        return {
          canceled: false,
          error: (error as Error).message || 'Failed to export PNG image',
        };
      }
    },
  );

  // Export rendered shader animation as a .webm video in Documents (default)
  ipcMain.handle(
    'export:video',
    async (
      event,
      payload: { videoData: Uint8Array; defaultFileName?: string },
    ): Promise<SaveDialogResult> => {
      try {
        if (!payload.videoData || payload.videoData.length === 0) {
          return {
            canceled: false,
            error: 'Empty shader video data received',
          };
        }

        const win = BrowserWindow.fromWebContents(event.sender);
        const fileName = sanitizeFileName(
          payload.defaultFileName || 'shader',
          '.webm',
        );
        const defaultPath = path.join(app.getPath('documents'), fileName);

        const dialogOptions: Electron.SaveDialogOptions = {
          title: 'Export Shader Video',
          defaultPath,
          filters: [{ name: 'WebM Video', extensions: ['webm'] }],
        };

        const { canceled, filePath } = win
          ? await dialog.showSaveDialog(win, dialogOptions)
          : await dialog.showSaveDialog(dialogOptions);

        if (canceled || !filePath) {
          return { canceled: true };
        }

        await fs.writeFile(filePath, Buffer.from(payload.videoData));
        return { canceled: false, filePath };
      } catch (error) {
        console.error('[export:video] Error:', error);
        return {
          canceled: false,
          error: (error as Error).message || 'Failed to export video',
        };
      }
    },
  );

  // Export saved shader preset as a .json file in Documents (default)
  ipcMain.handle(
    'export:json',
    async (
      event,
      payload: { content: string; defaultFileName?: string },
    ): Promise<SaveDialogResult> => {
      try {
        const win = BrowserWindow.fromWebContents(event.sender);
        const fileName = sanitizeFileName(
          payload.defaultFileName || 'shader',
          '.json',
        );
        const defaultPath = path.join(app.getPath('documents'), fileName);

        const dialogOptions: Electron.SaveDialogOptions = {
          title: 'Export Shader JSON',
          defaultPath,
          filters: [{ name: 'JSON File', extensions: ['json'] }],
        };

        const { canceled, filePath } = win
          ? await dialog.showSaveDialog(win, dialogOptions)
          : await dialog.showSaveDialog(dialogOptions);

        if (canceled || !filePath) {
          return { canceled: true };
        }

        await fs.writeFile(filePath, payload.content, 'utf-8');
        return { canceled: false, filePath };
      } catch (error) {
        console.error('[export:json] Error:', error);
        return {
          canceled: false,
          error: (error as Error).message || 'Failed to export JSON file',
        };
      }
    },
  );

  // Local saved shaders persistence in Electron userData directory
  ipcMain.handle('shaders:load', async (): Promise<SavedShader[]> => {
    return readSavedShaders();
  });

  ipcMain.handle(
    'shaders:save',
    async (_event, shader: SavedShader): Promise<ShaderStorageResult> => {
      try {
        const shaders = await readSavedShaders();
        const existingIndex = shaders.findIndex((s) => s.id === shader.id);

        if (existingIndex >= 0) {
          shaders[existingIndex] = { ...shader, updatedAt: Date.now() };
        } else {
          shaders.push(shader);
        }

        const warning = await writeSavedShaders(shaders);
        return { success: true, shaders, warning };
      } catch (error) {
        console.error('[shaders:save] Error:', error);
        return {
          success: false,
          shaders: [],
          error: `Failed to save shader: ${(error as Error).message}`,
        };
      }
    },
  );

  ipcMain.handle(
    'shaders:delete',
    async (_event, id: string): Promise<ShaderStorageResult> => {
      try {
        const shaders = await readSavedShaders();
        const filtered = shaders.filter((s) => s.id !== id);
        await writeSavedShaders(filtered);
        return { success: true, shaders: filtered };
      } catch (error) {
        console.error('[shaders:delete] Error:', error);
        return {
          success: false,
          shaders: [],
          error: `Failed to delete shader: ${(error as Error).message}`,
        };
      }
    },
  );

  // Window resize handler for minimize/restore mode
  ipcMain.handle(
    'window:resize',
    (event, payload: { width: number; height: number }): void => {
      const win = BrowserWindow.fromWebContents(event.sender);
      if (!win) return;

      const width = Math.max(200, Math.round(payload.width));
      const height = Math.max(48, Math.round(payload.height));
      win.setMinimumSize(Math.min(width, 200), Math.min(height, 48));
      win.setContentSize(width, height);
    },
  );
};

const createWindow = () => {
  // Create the browser window.
  const mainWindow = new BrowserWindow({
    width: 825,
    height: 610,
    title: 'GLSL Sandbox',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // Open external links in the user's default browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  // and load the index.html of the app.
  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(
      path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`),
    );
  }

  Menu.setApplicationMenu(null);
};

registerIpcHandlers();

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.on('ready', createWindow);

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  // On OS X it's common to re-create a window in the app when the
  // dock icon is clicked and there are no other windows open.
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
