import { Menu, Tray, nativeImage } from 'electron'
import type { MenuItemConstructorOptions } from 'electron'
import path from 'node:path'
import { RHYTHM_PRESETS } from '../shared/presets'
import type { PresetId } from '../shared/types'
import { PUBLIC_DIR } from './env'
import { getSettings } from './store'
import { timer } from './timer'
import { getUpdateState, quitAndInstall } from './updater'

export interface TrayActions {
  showSettings: () => void
  toggleAutoLaunch: (enabled: boolean) => void
  applyPreset: (presetId: PresetId) => void
  addWater: () => void
  checkForUpdates: () => void
  quit: () => void
}

let tray: Tray | null = null
let actions: TrayActions | null = null
let menuTimer: NodeJS.Timeout | null = null

function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function statusText(): string {
  const snapshot = timer.snapshot()
  if (snapshot.mode === 'off-duty') return '已下班 · 好好休息'
  const clock = formatClock(snapshot.remainingMs)
  if (snapshot.mode === 'paused') {
    const reason
      = snapshot.pauseReason === 'idle'
        ? '（空闲）'
        : snapshot.pauseReason === 'dnd'
          ? '（免打扰）'
          : ''
    return `已暂停${reason} · 剩余 ${clock}`
  }
  if (snapshot.mode === 'breaking') return `休息中 · 剩余 ${clock}`
  return `工作中 · 剩余 ${clock}`
}

function updateTooltip(): void {
  tray?.setToolTip(`久坐提醒 · ${statusText()}`)
}

function refresh(): void {
  if (!tray || !actions) return
  updateTooltip()

  const snapshot = timer.snapshot()
  const settings = getSettings()
  const update = getUpdateState()
  const isOffDuty = snapshot.mode === 'off-duty'

  const updateItem: MenuItemConstructorOptions
    = update.status === 'downloaded' && update.availableVersion
      ? {
          label: `重启更新至 v${update.availableVersion}`,
          click: () => quitAndInstall(),
        }
      : update.status === 'available' && update.availableVersion
        ? {
            label: `发现新版本 v${update.availableVersion}`,
            click: () => actions!.showSettings(),
          }
        : {
            label: update.status === 'checking' ? '正在检查更新…' : '检查更新',
            enabled: update.status !== 'checking',
            click: () => actions!.checkForUpdates(),
          }
  const template: MenuItemConstructorOptions[] = [
    { label: statusText(), enabled: false },
    { type: 'separator' },
    isOffDuty
      ? { label: '上班打卡', click: () => timer.clockIn() }
      : { label: '下班打卡（暂停今日提醒）', click: () => timer.clockOut() },
    { type: 'separator' },
    snapshot.mode === 'paused'
      ? {
          label: '继续计时',
          enabled: !isOffDuty && snapshot.pauseReason !== 'dnd',
          click: () => timer.resume(),
        }
      : { label: '暂停计时', enabled: !isOffDuty, click: () => timer.pause('manual') },
    {
      label: '立即休息',
      enabled: !isOffDuty && snapshot.mode !== 'breaking',
      click: () => timer.startBreak('manual'),
    },
    {
      label: '喝了一杯水 (+1)',
      click: () => actions!.addWater(),
    },
    {
      label: '切换节奏',
      submenu: RHYTHM_PRESETS.map((preset) => ({
        label: `${preset.name} (${preset.badge})`,
        type: 'radio',
        checked: settings.presetId === preset.id,
        click: () => actions!.applyPreset(preset.id),
      })),
    },
    { type: 'separator' },
    { label: '打开主面板', click: () => actions!.showSettings() },
    updateItem,
    {
      label: '开机自启',
      type: 'checkbox',
      checked: settings.autoLaunch,
      click: (item) => actions!.toggleAutoLaunch(Boolean(item.checked)),
    },
    { type: 'separator' },
    { label: '退出', click: () => actions!.quit() },
  ]
  tray.setContextMenu(Menu.buildFromTemplate(template))
}

export function refreshTray(): void {
  refresh()
}

function loadTrayIcon() {
  const png = nativeImage.createFromPath(path.join(PUBLIC_DIR, 'icon.png'))
  if (!png.isEmpty()) return png.resize({ width: 32, height: 32 })
  return nativeImage.createFromPath(path.join(PUBLIC_DIR, 'favicon.ico'))
}

export function createTray(trayActions: TrayActions): void {
  if (tray) return
  actions = trayActions
  tray = new Tray(loadTrayIcon())
  tray.setToolTip('久坐提醒')
  tray.on('click', () => actions?.showSettings())

  refresh()
  timer.on('change', refresh)
  timer.on('tick', updateTooltip)
  menuTimer = setInterval(refresh, 15_000)
}

export function destroyTray(): void {
  if (menuTimer) {
    clearInterval(menuTimer)
    menuTimer = null
  }
  tray?.destroy()
  tray = null
  actions = null
}
