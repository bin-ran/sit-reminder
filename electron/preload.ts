import { contextBridge, ipcRenderer } from 'electron'
import type { BinranApi } from '../shared/api'
import type { AppState, PresetId, Settings, SoundStyle } from '../shared/types'

const api: BinranApi = {
  getState: () => ipcRenderer.invoke('state:get') as Promise<AppState>,
  pause: () => ipcRenderer.invoke('timer:pause') as Promise<AppState>,
  resume: () => ipcRenderer.invoke('timer:resume') as Promise<AppState>,
  breakNow: () => ipcRenderer.invoke('timer:break-now') as Promise<AppState>,
  previewBreak: () => ipcRenderer.invoke('timer:preview-break') as Promise<AppState>,
  lockNow: () => ipcRenderer.invoke('timer:lock-now') as Promise<AppState>,
  skipBreak: () => ipcRenderer.invoke('timer:skip-break') as Promise<AppState>,
  snooze: (minutes?: number) =>
    ipcRenderer.invoke('timer:snooze', minutes) as Promise<AppState>,
  extendWork: (minutes?: number) =>
    ipcRenderer.invoke('timer:extend', minutes) as Promise<AppState>,
  resetCycle: () => ipcRenderer.invoke('timer:reset') as Promise<AppState>,
  clockIn: () => ipcRenderer.invoke('timer:clock-in') as Promise<AppState>,
  clockOut: () => ipcRenderer.invoke('timer:clock-out') as Promise<AppState>,
  applyPreset: (presetId: PresetId) =>
    ipcRenderer.invoke('preset:apply', presetId) as Promise<AppState>,
  addWater: (delta?: number) =>
    ipcRenderer.invoke('water:add', delta) as Promise<AppState>,
  completeEyeCare: () =>
    ipcRenderer.invoke('eye:complete') as Promise<AppState>,
  updateSettings: (patch: Partial<Settings>) =>
    ipcRenderer.invoke('settings:update', patch) as Promise<AppState>,
  onState: (callback: (state: AppState) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, state: AppState) =>
      callback(state)
    ipcRenderer.on('state:update', listener)
    return () => ipcRenderer.removeListener('state:update', listener)
  },
  onPlaySound: (callback: (style: SoundStyle) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, style: SoundStyle) =>
      callback(style)
    ipcRenderer.on('audio:play', listener)
    return () => ipcRenderer.removeListener('audio:play', listener)
  },
  windowMinimize: () => ipcRenderer.invoke('window:minimize') as Promise<void>,
  windowToggleMaximize: () =>
    ipcRenderer.invoke('window:toggle-maximize') as Promise<boolean>,
  windowHide: () => ipcRenderer.invoke('window:hide') as Promise<void>,
  windowIsMaximized: () =>
    ipcRenderer.invoke('window:is-maximized') as Promise<boolean>,
  onWindowMaximized: (callback: (maximized: boolean) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, maximized: boolean) =>
      callback(maximized)
    ipcRenderer.on('window:maximized', listener)
    return () => ipcRenderer.removeListener('window:maximized', listener)
  },
  checkForUpdates: () => ipcRenderer.invoke('updater:check') as Promise<AppState>,
  downloadUpdate: () => ipcRenderer.invoke('updater:download') as Promise<AppState>,
  quitAndInstall: () => ipcRenderer.invoke('updater:install') as Promise<void>,
  openReleasePage: () => ipcRenderer.invoke('updater:open-releases') as Promise<void>,
}

contextBridge.exposeInMainWorld('binran', api)
