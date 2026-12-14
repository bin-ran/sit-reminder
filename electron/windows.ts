import { BrowserWindow, nativeImage, screen } from 'electron'
import path from 'node:path'
import type { BreakWindowMode, SoundStyle } from '../shared/types'
import { DIST_ELECTRON, PUBLIC_DIR, RENDERER_DIST, VITE_DEV_SERVER_URL } from './env'
import { getSettings } from './store'

let mainWin: BrowserWindow | null = null
let breakWin: BrowserWindow | null = null
let breakWinMode: BreakWindowMode | null = null
let quitting = false

export function markQuitting(): void {
  quitting = true
}

function appIcon() {
  const png = nativeImage.createFromPath(path.join(PUBLIC_DIR, 'icon.png'))
  if (!png.isEmpty()) return png
  return nativeImage.createFromPath(path.join(PUBLIC_DIR, 'favicon.ico'))
}

function preloadPath(): string {
  return path.join(DIST_ELECTRON, 'preload.mjs')
}

function loadRenderer(win: BrowserWindow, hashPath?: string): void {
  if (VITE_DEV_SERVER_URL) {
    win.loadURL(hashPath ? `${VITE_DEV_SERVER_URL}#${hashPath}` : VITE_DEV_SERVER_URL)
  } else if (hashPath) {
    win.loadFile(path.join(RENDERER_DIST, 'index.html'), { hash: hashPath })
  } else {
    win.loadFile(path.join(RENDERER_DIST, 'index.html'))
  }
}

export function createMainWindow(): BrowserWindow {
  if (mainWin) return mainWin
  const icon = appIcon()
  mainWin = new BrowserWindow({
    width: 1020,
    height: 700,
    minWidth: 860,
    minHeight: 620,
    frame: false,
    title: '久坐提醒',
    icon,
    autoHideMenuBar: true,
    backgroundColor: '#f6f5f0',
    webPreferences: {
      preload: preloadPath(),
      nodeIntegration: false,
      contextIsolation: true,
    },
  })
  mainWin.setIcon(icon)
  mainWin.setMenu(null)
  mainWin.setMenuBarVisibility(false)

  loadRenderer(mainWin)

  mainWin.on('maximize', () => {
    if (!mainWin?.isDestroyed()) mainWin?.webContents.send('window:maximized', true)
  })
  mainWin.on('unmaximize', () => {
    if (!mainWin?.isDestroyed()) mainWin?.webContents.send('window:maximized', false)
  })

  // 关闭按钮 = 收进托盘，应用继续计时
  mainWin.on('close', (event) => {
    if (!quitting) {
      event.preventDefault()
      mainWin?.hide()
    }
  })
  mainWin.on('closed', () => {
    mainWin = null
  })

  return mainWin
}

export function showMainWindow(): void {
  const win = mainWin ?? createMainWindow()
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
}

export function getMainWindow(): BrowserWindow | null {
  return mainWin
}

function createBreakWindow(mode: BreakWindowMode): BrowserWindow {
  const display = screen.getPrimaryDisplay()
  const isFull = mode === 'fullscreen'
  const win = new BrowserWindow({
    ...(isFull
      ? {
          x: display.bounds.x,
          y: display.bounds.y,
          width: display.bounds.width,
          height: display.bounds.height,
        }
      : {
          width: 480,
          height: 540,
          center: true,
        }),
    frame: false,
    resizable: false,
    movable: !isFull,
    show: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    backgroundColor: '#121916',
    webPreferences: {
      preload: preloadPath(),
      nodeIntegration: false,
      contextIsolation: true,
    },
  })
  win.setAlwaysOnTop(true, 'screen-saver')
  loadRenderer(win, '/break')
  win.on('closed', () => {
    if (breakWin === win) {
      breakWin = null
      breakWinMode = null
    }
  })
  return win
}

/** 休息提醒窗：支持置顶悬浮小窗与全屏沉浸模式 */
export function showBreakWindow(): void {
  const targetMode = getSettings().breakWindowMode
  if (breakWin && breakWinMode !== targetMode) {
    breakWin.destroy()
    breakWin = null
    breakWinMode = null
  }
  if (!breakWin) {
    breakWin = createBreakWindow(targetMode)
    breakWinMode = targetMode
  }
  if (targetMode === 'fullscreen') {
    const display = screen.getPrimaryDisplay()
    breakWin.setBounds(display.bounds)
  }
  if (!breakWin.isVisible()) {
    breakWin.show()
    breakWin.focus()
  }
}

export function hideBreakWindow(): void {
  breakWin?.hide()
}

export function playSoundInRenderer(style: SoundStyle): boolean {
  const target =
    mainWin && !mainWin.isDestroyed()
      ? mainWin
      : breakWin && !breakWin.isDestroyed()
        ? breakWin
        : null
  if (!target) return false
  target.webContents.send('audio:play', style)
  return true
}
