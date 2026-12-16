import type { AppState, PresetId, Settings, SoundStyle } from './types'

export interface BinranApi {
  getState(): Promise<AppState>
  pause(): Promise<AppState>
  resume(): Promise<AppState>
  breakNow(): Promise<AppState>
  previewBreak(): Promise<AppState>
  lockNow(): Promise<AppState>
  skipBreak(): Promise<AppState>
  snooze(minutes?: number): Promise<AppState>
  extendWork(minutes?: number): Promise<AppState>
  resetCycle(): Promise<AppState>
  clockIn(): Promise<AppState>
  clockOut(): Promise<AppState>
  applyPreset(presetId: PresetId): Promise<AppState>
  addWater(delta?: number): Promise<AppState>
  completeEyeCare(): Promise<AppState>
  updateSettings(patch: Partial<Settings>): Promise<AppState>
  onState(callback: (state: AppState) => void): () => void
  onPlaySound(callback: (style: SoundStyle) => void): () => void
  windowMinimize(): Promise<void>
  windowToggleMaximize(): Promise<boolean>
  windowHide(): Promise<void>
  windowIsMaximized(): Promise<boolean>
  onWindowMaximized(callback: (maximized: boolean) => void): () => void
  checkForUpdates(): Promise<AppState>
  downloadUpdate(): Promise<AppState>
  quitAndInstall(): Promise<void>
  openReleasePage(): Promise<void>
}
