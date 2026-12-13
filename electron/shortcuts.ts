import { globalShortcut } from 'electron'
import type { ShortcutStatus } from '../shared/types'

const TOGGLE_PAUSE_ACCEL = 'Alt+Shift+P'
const BREAK_NOW_ACCEL = 'Alt+Shift+B'

let status: ShortcutStatus = {
  togglePauseAccelerator: TOGGLE_PAUSE_ACCEL,
  breakNowAccelerator: BREAK_NOW_ACCEL,
  togglePauseRegistered: false,
  breakNowRegistered: false,
}

export interface ShortcutHandlers {
  onTogglePause: () => void
  onBreakNow: () => void
}

export function syncShortcuts(enabled: boolean, handlers: ShortcutHandlers): ShortcutStatus {
  globalShortcut.unregisterAll()
  if (!enabled) {
    status = {
      togglePauseAccelerator: TOGGLE_PAUSE_ACCEL,
      breakNowAccelerator: BREAK_NOW_ACCEL,
      togglePauseRegistered: false,
      breakNowRegistered: false,
    }
    return status
  }

  const togglePauseRegistered = globalShortcut.register(
    TOGGLE_PAUSE_ACCEL,
    handlers.onTogglePause,
  )
  const breakNowRegistered = globalShortcut.register(BREAK_NOW_ACCEL, handlers.onBreakNow)

  status = {
    togglePauseAccelerator: TOGGLE_PAUSE_ACCEL,
    breakNowAccelerator: BREAK_NOW_ACCEL,
    togglePauseRegistered,
    breakNowRegistered,
  }
  return status
}

export function getShortcutStatus(): ShortcutStatus {
  return status
}

export function unregisterShortcuts(): void {
  globalShortcut.unregisterAll()
}
