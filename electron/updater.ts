import { app, shell } from 'electron'
import electronUpdater from 'electron-updater'
import type { UpdateState } from '../shared/types'
import { markQuitting } from './windows'

const { autoUpdater } = electronUpdater

export const RELEASE_PAGE_URL = 'https://github.com/bin-ran/sit-reminder/releases'
const CHECK_INTERVAL_MS = 12 * 60 * 60 * 1000

let state: UpdateState = {
  currentVersion: app.getVersion(),
  status: 'idle',
  availableVersion: null,
  releaseNotes: null,
  downloadProgress: null,
  lastCheckedAt: null,
  errorMessage: null,
  releaseUrl: RELEASE_PAGE_URL,
}

let startupTimer: NodeJS.Timeout | null = null
let periodicTimer: NodeJS.Timeout | null = null
let lastNotifiedVersion: string | null = null
let notifyChange: () => void = () => {}

function nowTime(): string {
  const d = new Date()
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function normalizeNotes(notes: unknown): string | null {
  if (!notes) return null
  if (typeof notes === 'string') {
    const plain = notes.replace(/<[^>]+>/g, '').trim()
    return plain || null
  }
  if (Array.isArray(notes)) {
    const joined = notes
      .map((item) => (item && typeof item === 'object' && 'note' in item ? String(item.note) : ''))
      .join('\n')
      .replace(/<[^>]+>/g, '')
      .trim()
    return joined || null
  }
  return null
}

function formatError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err ?? '')
  if (/net::|ERR_|ECONN|ETIMEDOUT|ENOTFOUND|404/i.test(msg)) {
    return '连接 GitHub Releases 失败，可检查网络或前往发布页手动下载'
  }
  return msg ? msg.slice(0, 120) : '检查更新失败，请稍后重试'
}

export function getUpdateState(): UpdateState {
  return { ...state, currentVersion: app.getVersion() }
}

export function initUpdater(
  onChange: () => void,
  onAvailable?: (version: string) => void,
): void {
  notifyChange = onChange
  state.currentVersion = app.getVersion()

  autoUpdater.autoDownload = false
  autoUpdater.autoInstallOnAppQuit = true

  autoUpdater.on('checking-for-update', () => {
    state = {
      ...state,
      status: 'checking',
      errorMessage: null,
    }
    notifyChange()
  })

  autoUpdater.on('update-available', (info) => {
    state = {
      ...state,
      status: 'available',
      availableVersion: info.version,
      releaseNotes: normalizeNotes(info.releaseNotes),
      downloadProgress: null,
      lastCheckedAt: nowTime(),
      errorMessage: null,
    }
    notifyChange()
    if (info.version && info.version !== lastNotifiedVersion) {
      lastNotifiedVersion = info.version
      onAvailable?.(info.version)
    }
  })

  autoUpdater.on('update-not-available', () => {
    state = {
      ...state,
      status: 'not-available',
      availableVersion: null,
      releaseNotes: null,
      downloadProgress: null,
      lastCheckedAt: nowTime(),
      errorMessage: null,
    }
    notifyChange()
  })

  autoUpdater.on('download-progress', (progress) => {
    const pct = Math.min(100, Math.max(0, Math.round(progress.percent)))
    if (state.status === 'downloading' && state.downloadProgress === pct) return
    state = {
      ...state,
      status: 'downloading',
      downloadProgress: pct,
      errorMessage: null,
    }
    notifyChange()
  })

  autoUpdater.on('update-downloaded', (info) => {
    state = {
      ...state,
      status: 'downloaded',
      availableVersion: info.version,
      downloadProgress: 100,
      errorMessage: null,
    }
    notifyChange()
  })

  autoUpdater.on('error', (err) => {
    state = {
      ...state,
      status: 'error',
      downloadProgress: null,
      errorMessage: formatError(err),
    }
    notifyChange()
  })

  if (app.isPackaged) {
    startupTimer = setTimeout(() => {
      startupTimer = null
      void checkForUpdates()
    }, 8_000)

    periodicTimer = setInterval(() => {
      void checkForUpdates()
    }, CHECK_INTERVAL_MS)
  }
}

export async function checkForUpdates(): Promise<void> {
  if (!app.isPackaged) {
    state = {
      ...state,
      status: 'error',
      lastCheckedAt: nowTime(),
      errorMessage: '当前为开发模式，打包安装后支持自动检查更新',
    }
    notifyChange()
    return
  }

  if (state.status === 'checking' || state.status === 'downloading') return

  try {
    await autoUpdater.checkForUpdates()
  } catch (err) {
    state = {
      ...state,
      status: 'error',
      downloadProgress: null,
      errorMessage: formatError(err),
    }
    notifyChange()
  }
}

export async function downloadUpdate(): Promise<void> {
  if (!app.isPackaged) return
  if (state.status !== 'available' && state.status !== 'error') return

  state = {
    ...state,
    status: 'downloading',
    downloadProgress: 0,
    errorMessage: null,
  }
  notifyChange()

  try {
    await autoUpdater.downloadUpdate()
  } catch (err) {
    state = {
      ...state,
      status: 'error',
      downloadProgress: null,
      errorMessage: formatError(err),
    }
    notifyChange()
  }
}

export function quitAndInstall(): void {
  if (state.status !== 'downloaded') return
  markQuitting()
  autoUpdater.quitAndInstall()
}

export function openReleasePage(): void {
  void shell.openExternal(RELEASE_PAGE_URL)
}

export function disposeUpdater(): void {
  if (startupTimer) {
    clearTimeout(startupTimer)
    startupTimer = null
  }
  if (periodicTimer) {
    clearInterval(periodicTimer)
    periodicTimer = null
  }
}
