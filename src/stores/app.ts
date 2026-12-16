import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import type { AppState, PresetId, Settings, ThemeMode } from '../../shared/types'
import { playChimeSound } from '../utils/sound'

function applyThemeClass(theme: ThemeMode): void {
  if (typeof window === 'undefined') return
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
  const isDark = theme === 'dark' || (theme === 'system' && prefersDark)
  document.documentElement.classList.toggle('dark', isDark)
  localStorage.setItem('color-schema', theme === 'system' ? 'auto' : theme)
}

export const useAppStore = defineStore('app', () => {
  const state = ref<AppState | null>(null)
  const isMaximized = ref(false)
  let unsubscribeState: (() => void) | null = null
  let unsubscribeSound: (() => void) | null = null
  let unsubscribeMaximized: (() => void) | null = null
  let mediaQuery: MediaQueryList | null = null

  function handleSystemThemeChange(): void {
    if (state.value?.settings.theme === 'system') {
      applyThemeClass('system')
    }
  }

  watch(
    () => state.value?.settings.theme,
    (theme) => {
      if (theme) applyThemeClass(theme)
    },
    { immediate: true },
  )

  async function init(): Promise<void> {
    if (state.value) return
    state.value = await window.binran.getState()
    isMaximized.value = await window.binran.windowIsMaximized()

    unsubscribeState = window.binran.onState((next) => {
      state.value = next
    })
    unsubscribeSound = window.binran.onPlaySound((style) => {
      playChimeSound(style)
    })
    unsubscribeMaximized = window.binran.onWindowMaximized((maximized) => {
      isMaximized.value = maximized
    })

    mediaQuery = window.matchMedia?.('(prefers-color-scheme: dark)') ?? null
    mediaQuery?.addEventListener('change', handleSystemThemeChange)
  }

  function dispose(): void {
    unsubscribeState?.()
    unsubscribeSound?.()
    unsubscribeMaximized?.()
    mediaQuery?.removeEventListener('change', handleSystemThemeChange)
    unsubscribeState = null
    unsubscribeSound = null
    unsubscribeMaximized = null
    mediaQuery = null
  }

  async function pause(): Promise<void> {
    state.value = await window.binran.pause()
  }

  async function resume(): Promise<void> {
    state.value = await window.binran.resume()
  }

  async function breakNow(): Promise<void> {
    state.value = await window.binran.breakNow()
  }

  async function previewBreak(): Promise<void> {
    state.value = await window.binran.previewBreak()
  }

  async function lockNow(): Promise<void> {
    state.value = await window.binran.lockNow()
  }

  async function skipBreak(): Promise<void> {
    state.value = await window.binran.skipBreak()
  }

  async function snooze(minutes?: number): Promise<void> {
    state.value = await window.binran.snooze(minutes)
  }

  async function extendWork(minutes = 5): Promise<void> {
    state.value = await window.binran.extendWork(minutes)
  }

  async function resetCycle(): Promise<void> {
    state.value = await window.binran.resetCycle()
  }

  async function clockIn(): Promise<void> {
    state.value = await window.binran.clockIn()
  }

  async function clockOut(): Promise<void> {
    state.value = await window.binran.clockOut()
  }

  async function applyPreset(presetId: PresetId): Promise<void> {
    state.value = await window.binran.applyPreset(presetId)
  }

  async function addWater(delta = 1): Promise<void> {
    state.value = await window.binran.addWater(delta)
  }

  async function completeEyeCare(): Promise<void> {
    state.value = await window.binran.completeEyeCare()
  }

  async function updateSettings(patch: Partial<Settings>): Promise<void> {
    state.value = await window.binran.updateSettings(patch)
  }

  async function checkForUpdates(): Promise<void> {
    state.value = await window.binran.checkForUpdates()
  }

  async function downloadUpdate(): Promise<void> {
    state.value = await window.binran.downloadUpdate()
  }

  async function quitAndInstall(): Promise<void> {
    await window.binran.quitAndInstall()
  }

  async function openReleasePage(): Promise<void> {
    await window.binran.openReleasePage()
  }

  return {
    state,
    isMaximized,
    init,
    dispose,
    pause,
    resume,
    breakNow,
    previewBreak,
    lockNow,
    skipBreak,
    snooze,
    extendWork,
    resetCycle,
    clockIn,
    clockOut,
    applyPreset,
    addWater,
    completeEyeCare,
    updateSettings,
    checkForUpdates,
    downloadUpdate,
    quitAndInstall,
    openReleasePage,
  }
})
