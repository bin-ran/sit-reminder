import { BrowserWindow, Notification, app, ipcMain, powerMonitor, shell } from 'electron'
import { execFile } from 'node:child_process'
import { RHYTHM_PRESETS } from '../shared/presets'
import type {
  AppState,
  BreakWindowMode,
  DailyStats,
  DayStats,
  PresetId,
  Settings,
  SoundStyle,
  ThemeMode,
} from '../shared/types'
import { getShortcutStatus, syncShortcuts, unregisterShortcuts } from './shortcuts'
import {
  addStat,
  computeInsights,
  dateKey,
  emptyDaily,
  getSettings,
  getStats,
  persist,
} from './store'
import { timer, type BreakStartInfo } from './timer'
import { createTray, destroyTray, refreshTray } from './tray'
import {
  checkForUpdates,
  disposeUpdater,
  downloadUpdate,
  getUpdateState,
  initUpdater,
  openReleasePage,
  quitAndInstall,
} from './updater'
import {
  createMainWindow,
  getMainWindow,
  hideBreakWindow,
  markQuitting,
  playSoundInRenderer,
  showBreakWindow,
  showMainWindow,
} from './windows'

const MINUTES_LIMITS: Record<string, [number, number]> = {
  workMinutes: [1, 240],
  breakMinutes: [1, 60],
  snoozeMinutes: [1, 60],
  idleThresholdMinutes: [1, 30],
  eyeCareMinutes: [5, 120],
  waterMinutes: [15, 240],
  waterGoal: [1, 20],
}

const BOOLEAN_KEYS = [
  'idlePauseEnabled',
  'notifyEnabled',
  'soundEnabled',
  'eyeCareEnabled',
  'waterEnabled',
  'shortcutsEnabled',
  'autoLaunch',
  'workScheduleEnabled',
  'dndEnabled',
] as const

const SOUND_STYLES = new Set<SoundStyle>(['chime', 'bowl', 'drop', 'bell'])
const BREAK_MODES = new Set<BreakWindowMode>(['floating', 'fullscreen', 'lock-screen'])
const THEME_MODES = new Set<ThemeMode>(['system', 'light', 'dark'])
const PRESET_IDS = new Set<PresetId>(['standard', 'pomodoro', 'deep', 'eye2020', 'custom'])

function lastDays(count: number): DayStats[] {
  const stats = getStats()
  const result: DayStats[] = []
  for (let i = count - 1; i >= 0; i--) {
    const date = new Date()
    date.setDate(date.getDate() - i)
    const key = dateKey(date)
    result.push({ date: key, ...(stats[key] ?? emptyDaily()) })
  }
  return result
}

export function buildState(): AppState {
  const today: DailyStats = getStats()[dateKey()] ?? emptyDaily()
  return {
    timer: timer.snapshot(),
    settings: getSettings(),
    today,
    days: lastDays(7),
    insights: computeInsights(),
    shortcuts: getShortcutStatus(),
    update: getUpdateState(),
  }
}

function broadcast(): void {
  const state = buildState()
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send('state:update', state)
  }
}

function sanitizePatch(input: unknown): Partial<Settings> {
  const patch: Partial<Settings> = {}
  if (!input || typeof input !== 'object') return patch
  const raw = input as Record<string, unknown>

  for (const [key, [min, max]] of Object.entries(MINUTES_LIMITS)) {
    const value = raw[key]
    if (typeof value === 'number' && Number.isFinite(value)) {
      ;(patch as Record<string, number>)[key] = Math.min(
        max,
        Math.max(min, Math.round(value)),
      )
    }
  }
  for (const key of BOOLEAN_KEYS) {
    const value = raw[key]
    if (typeof value === 'boolean') (patch as Record<string, boolean>)[key] = value
  }
  for (const key of ['workStart', 'workEnd', 'dndStart', 'dndEnd'] as const) {
    const value = raw[key]
    if (typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
      patch[key] = value
    }
  }
  if (typeof raw.soundStyle === 'string' && SOUND_STYLES.has(raw.soundStyle as SoundStyle)) {
    patch.soundStyle = raw.soundStyle as SoundStyle
  }
  if (
    typeof raw.breakWindowMode === 'string'
    && BREAK_MODES.has(raw.breakWindowMode as BreakWindowMode)
  ) {
    patch.breakWindowMode = raw.breakWindowMode as BreakWindowMode
  }
  if (typeof raw.theme === 'string' && THEME_MODES.has(raw.theme as ThemeMode)) {
    patch.theme = raw.theme as ThemeMode
  }
  if (typeof raw.presetId === 'string' && PRESET_IDS.has(raw.presetId as PresetId)) {
    patch.presetId = raw.presetId as PresetId
  }

  // 如果用户手动改了工作/休息时长但没有显式传 presetId，则自动转为自定义
  if (
    (typeof patch.workMinutes === 'number' || typeof patch.breakMinutes === 'number')
    && !patch.presetId
  ) {
    patch.presetId = 'custom'
  }

  return patch
}

function syncAutoLaunch(enabled: boolean): void {
  if (!app.isPackaged) return
  app.setLoginItemSettings({
    openAtLogin: enabled,
    path: process.execPath,
    args: [],
  })
}

function refreshShortcuts(): void {
  syncShortcuts(getSettings().shortcutsEnabled, {
    onTogglePause: () => {
      const mode = timer.snapshot().mode
      if (mode === 'off-duty') return
      if (mode === 'paused') timer.resume()
      else timer.pause('manual')
    },
    onBreakNow: () => {
      const mode = timer.snapshot().mode
      if (mode === 'off-duty' || mode === 'breaking') return
      timer.startBreak('manual')
    },
  })
}

/** 渲染层/托盘 修改设置统一入口 */
export function applySettingsPatch(input: unknown): AppState {
  const patch = sanitizePatch(input)
  if (Object.keys(patch).length > 0) {
    timer.applySettings(patch)
    if (typeof patch.autoLaunch === 'boolean') syncAutoLaunch(patch.autoLaunch)
    if (typeof patch.shortcutsEnabled === 'boolean') refreshShortcuts()
  }
  return buildState()
}

export function applyPreset(presetId: PresetId): AppState {
  const preset = RHYTHM_PRESETS.find((item) => item.id === presetId)
  if (!preset) return buildState()
  return applySettingsPatch({
    presetId: preset.id,
    workMinutes: preset.workMinutes,
    breakMinutes: preset.breakMinutes,
  })
}

function addWaterCup(delta = 1): AppState {
  addStat('waterCups', delta)
  if (delta > 0) timer.resetWater()
  broadcast()
  return buildState()
}

function playReminderSound(): void {
  const settings = getSettings()
  if (!settings.soundEnabled) return
  const played = playSoundInRenderer(settings.soundStyle)
  if (!played) shell.beep()
}

function showGentleNotification(title: string, body: string): void {
  const settings = getSettings()
  if (!settings.notifyEnabled) return
  new Notification({
    title,
    body,
    silent: true,
  }).show()
}

function registerIpcHandlers(): void {
  ipcMain.handle('state:get', () => buildState())
  ipcMain.handle('timer:pause', () => {
    timer.pause('manual')
    return buildState()
  })
  ipcMain.handle('timer:resume', () => {
    timer.resume()
    return buildState()
  })
  ipcMain.handle('timer:break-now', () => {
    timer.startBreak('manual')
    return buildState()
  })
  ipcMain.handle('timer:preview-break', () => {
    timer.startBreak('manual', true)
    return buildState()
  })
  ipcMain.handle('timer:lock-now', () => {
    timer.lockNow()
    return buildState()
  })
  ipcMain.handle('timer:skip-break', () => {
    timer.endBreak()
    return buildState()
  })
  ipcMain.handle('timer:snooze', (_event, minutes?: unknown) => {
    timer.snooze(typeof minutes === 'number' && minutes > 0 ? minutes : undefined)
    return buildState()
  })
  ipcMain.handle('timer:extend', (_event, minutes?: unknown) => {
    timer.extendWork(typeof minutes === 'number' && minutes > 0 ? minutes : 5)
    return buildState()
  })
  ipcMain.handle('timer:reset', () => {
    timer.resetCycle()
    return buildState()
  })
  ipcMain.handle('timer:clock-in', () => {
    timer.clockIn()
    return buildState()
  })
  ipcMain.handle('timer:clock-out', () => {
    timer.clockOut()
    return buildState()
  })
  ipcMain.handle('preset:apply', (_event, presetId: unknown) => {
    if (typeof presetId === 'string' && PRESET_IDS.has(presetId as PresetId)) {
      return applyPreset(presetId as PresetId)
    }
    return buildState()
  })
  ipcMain.handle('water:add', (_event, delta?: unknown) => {
    const amount = typeof delta === 'number' && Number.isFinite(delta) ? Math.round(delta) : 1
    return addWaterCup(amount)
  })
  ipcMain.handle('eye:complete', () => {
    addStat('eyeRests', 1)
    timer.resetEyeCare()
    broadcast()
    return buildState()
  })
  ipcMain.handle('settings:update', (_event, patch: unknown) =>
    applySettingsPatch(patch),
  )

  ipcMain.handle('window:minimize', () => {
    getMainWindow()?.minimize()
  })
  ipcMain.handle('window:toggle-maximize', () => {
    const win = getMainWindow()
    if (!win) return false
    if (win.isMaximized()) win.unmaximize()
    else win.maximize()
    return win.isMaximized()
  })
  ipcMain.handle('window:hide', () => {
    getMainWindow()?.hide()
  })
  ipcMain.handle('window:is-maximized', () => {
    return getMainWindow()?.isMaximized() ?? false
  })
  ipcMain.handle('updater:check', async () => {
    await checkForUpdates()
    return buildState()
  })
  ipcMain.handle('updater:download', async () => {
    await downloadUpdate()
    return buildState()
  })
  ipcMain.handle('updater:install', () => {
    quitAndInstall()
  })
  ipcMain.handle('updater:open-releases', () => {
    openReleasePage()
  })
}

function lockWorkstation(): void {
  if (process.platform !== 'win32') return
  execFile('rundll32.exe', ['user32.dll,LockWorkStation'], (error) => {
    if (error) console.error('系统锁屏失败：', error)
  })
}

function notifyBreakStart(): void {
  const settings = getSettings()
  if (settings.breakWindowMode === 'lock-screen') {
    showGentleNotification('该起来活动一下了', '10 秒后将自动锁定屏幕，请做好准备。')
    playReminderSound()
    return
  }
  showGentleNotification(
    '该起来活动一下了',
    `连续坐了 ${settings.workMinutes} 分钟，休息 ${settings.breakMinutes} 分钟吧。`,
  )
  playReminderSound()
}

export function startApp(): void {
  timer.start()
  registerIpcHandlers()
  refreshShortcuts()

  createTray({
    showSettings: showMainWindow,
    toggleAutoLaunch: (enabled) => {
      applySettingsPatch({ autoLaunch: enabled })
    },
    applyPreset: (presetId) => {
      applyPreset(presetId)
    },
    addWater: () => {
      addWaterCup(1)
    },
    checkForUpdates: () => {
      showMainWindow()
      void checkForUpdates()
    },
    quit: () => app.quit(),
  })

  initUpdater(
    () => {
      refreshTray()
      broadcast()
    },
    (version) => {
      showGentleNotification('发现新版本', `久坐提醒 v${version} 已发布，可在设置中查看或更新。`)
    },
  )

  timer.on('tick', () => broadcast())

  timer.on('change', () => {
    if (timer.snapshot().mode === 'breaking') showBreakWindow()
    else hideBreakWindow()
    broadcast()
  })

  timer.on('break-start', (info?: BreakStartInfo) => {
    if (!info?.preview) notifyBreakStart()
    showBreakWindow()
    broadcast()
  })

  timer.on('lock-screen', () => {
    lockWorkstation()
  })

  powerMonitor.on('lock-screen', () => {
    timer.markScreenLocked()
  })

  timer.on('break-end', () => {
    hideBreakWindow()
    showGentleNotification('休息结束', '状态恢复了，继续温和高效地工作吧。')
    playReminderSound()
    broadcast()
  })

  timer.on('eye-care-due', () => {
    showGentleNotification(
      '20-20-20 护眼时刻',
      '向 6 米外远眺 20 秒，让睫状肌彻底放松一下。',
    )
    playReminderSound()
    broadcast()
  })

  timer.on('water-due', () => {
    showGentleNotification('喝水提醒', '补充一小杯温水，保持身体水分均衡。')
    playReminderSound()
    broadcast()
  })

  timer.on('auto-clock-in', () => {
    showGentleNotification('上班时间到了', '已自动开启久坐、护眼与喝水提醒。')
    broadcast()
  })

  timer.on('auto-clock-out', () => {
    hideBreakWindow()
    showGentleNotification('下班时间到了', '今天辛苦了，已自动停止全部提醒。')
    broadcast()
  })

  createMainWindow()

  app.on('before-quit', () => {
    markQuitting()
    disposeUpdater()
    unregisterShortcuts()
    timer.stop()
    destroyTray()
    persist()
  })

  app.on('activate', () => showMainWindow())

  syncAutoLaunch(getSettings().autoLaunch)
}
