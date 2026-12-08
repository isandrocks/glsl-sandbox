import { contextBridge, ipcRenderer } from 'electron';
import type { ElectronAPI, SavedShader } from './app/types';

const electronAPI: ElectronAPI = {
  exportGlsl: (content: string, defaultFileName?: string) =>
    ipcRenderer.invoke('export:glsl', { content, defaultFileName }),

  exportPng: (imageData: Uint8Array, defaultFileName?: string) =>
    ipcRenderer.invoke('export:png', { imageData, defaultFileName }),

  exportVideo: (videoData: Uint8Array, defaultFileName?: string) =>
    ipcRenderer.invoke('export:video', { videoData, defaultFileName }),

  exportJson: (content: string, defaultFileName?: string) =>
    ipcRenderer.invoke('export:json', { content, defaultFileName }),

  loadShaders: () => ipcRenderer.invoke('shaders:load'),

  saveShader: (shader: SavedShader) =>
    ipcRenderer.invoke('shaders:save', shader),

  deleteShader: (id: string) => ipcRenderer.invoke('shaders:delete', id),

  resizeWindow: (width: number, height: number) =>
    ipcRenderer.invoke('window:resize', { width, height }),
};

contextBridge.exposeInMainWorld('electronAPI', electronAPI);
