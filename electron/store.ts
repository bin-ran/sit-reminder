import { app } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import type { DailyStats, Settings, StatsInsights } from '../shared/types'

export const DEFAULT_SETTINGS: Settings = {
  presetId: 'standard',
  workMinutes: 45,
  breakMinutes: 5,
  snoozeMinutes: 5,
  idleThresholdMinutes: 2,
  idlePauseEnabled: true,
  notifyEnabled: true,
  soundEnabled: true,
  soundStyle: 'chime',
  breakWindowMode: 'floating',
  eyeCareEnabled: false,
  eyeCareMinutes: 20,
  waterEnabled: true,
  waterMinutes: 60,
  waterGoal: 8,
  shortcutsEnabled: true,
  theme: 'system',
  autoLaunch: false,
  workScheduleEnabled: false,
  workStart: '09:00',
  workEnd: '18:00',
  dndEnabled: false,
  dndStart: '22:00',
  dndEnd: '08:00',
}

interface PersistedData {
  settings: Settings
  stats: Record<string, DailyStats>
}

let file = ''
let data: PersistedData = { settings: { ...DEFAULT_SETTINGS }, stats: {} }
let saveHandle: NodeJS.Timeout | null = null

/** 本地日期键：YYYY-MM-DD */
export function dateKey(date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function emptyDaily(): DailyStats {
  return {
    sedentarySeconds: 0,
    prompts: 0,
    breaks: 0,
    waterCups: 0,
    eyeRests: 0,
    snoozes: 0,
    clockInTime: null,
    clockOutTime: null,
    hourlySedentary: Array.from({ length: 24 }, () => 0),
  }
}

function normalizeDaily(raw: Partial<DailyStats> | undefined): DailyStats {
  const base = emptyDaily()
  if (!raw || typeof raw !== 'object') return base
  const hourly = Array.isArray(raw.hourlySedentary) && raw.hourlySedentary.length === 24
    ? raw.hourlySedentary.map((v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0))
    : base.hourlySedentary
  return {
    sedentarySeconds: typeof raw.sedentarySeconds === 'number' ? raw.sedentarySeconds : 0,
    prompts: typeof raw.prompts === 'number' ? raw.prompts : 0,
    breaks: typeof raw.breaks === 'number' ? raw.breaks : 0,
    waterCups: typeof raw.waterCups === 'number' ? raw.waterCups : 0,
    eyeRests: typeof raw.eyeRests === 'number' ? raw.eyeRests : 0,
    snoozes: typeof raw.snoozes === 'number' ? raw.snoozes : 0,
    clockInTime: typeof raw.clockInTime === 'string' ? raw.clockInTime : null,
    clockOutTime: typeof raw.clockOutTime === 'string' ? raw.clockOutTime : null,
    hourlySedentary: hourly,
  }
}

export function initStore(): void {
  file = path.join(app.getPath('userData'), 'sit-reminder.json')
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as Partial<PersistedData>
    const normalizedStats: Record<string, DailyStats> = {}
    for (const [key, value] of Object.entries(parsed.stats ?? {})) {
      normalizedStats[key] = normalizeDaily(value)
    }
    data = {
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
      stats: normalizedStats,
    }
  } catch {
    // 首次启动，使用默认配置
  }
  pruneStats()
  persist()
}

function pruneStats(): void {
  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - 60)
  const minKey = dateKey(cutoff)
  for (const key of Object.keys(data.stats)) {
    if (key < minKey) delete data.stats[key]
  }
}

export function getSettings(): Settings {
  return data.settings
}

export function updateSettings(patch: Partial<Settings>): Settings {
  data.settings = { ...data.settings, ...patch }
  scheduleSave()
  return data.settings
}

export function getStats(): Record<string, DailyStats> {
  return data.stats
}

type NumericStatField = Exclude<keyof DailyStats, 'hourlySedentary' | 'clockInTime' | 'clockOutTime'>

function formatHHMM(date = new Date()): string {
  const hh = String(date.getHours()).padStart(2, '0')
  const mm = String(date.getMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
}

export function recordClockIn(date = new Date()): void {
  const key = dateKey(date)
  const stats = data.stats[key] ?? emptyDaily()
  if (!stats.clockInTime) stats.clockInTime = formatHHMM(date)
  stats.clockOutTime = null
  data.stats[key] = stats
  scheduleSave()
}

export function recordClockOut(date = new Date()): void {
  const key = dateKey(date)
  const stats = data.stats[key] ?? emptyDaily()
  stats.clockOutTime = formatHHMM(date)
  data.stats[key] = stats
  scheduleSave()
}

export function addStat(field: NumericStatField, amount = 1): void {
  const key = dateKey()
  const stats = data.stats[key] ?? emptyDaily()
  stats[field] = Math.max(0, stats[field] + amount)
  data.stats[key] = stats
  scheduleSave()
}

export function addSedentarySeconds(seconds: number, hour = new Date().getHours()): void {
  if (seconds <= 0) return
  const key = dateKey()
  const stats = data.stats[key] ?? emptyDaily()
  stats.sedentarySeconds += seconds
  const h = Math.min(23, Math.max(0, hour))
  stats.hourlySedentary[h] = (stats.hourlySedentary[h] ?? 0) + seconds
  data.stats[key] = stats
  scheduleSave()
}

export function computeInsights(): StatsInsights {
  const todayKey = dateKey()
  const today = data.stats[todayKey] ?? emptyDaily()

  const yesterdayDate = new Date()
  yesterdayDate.setDate(yesterdayDate.getDate() - 1)
  const yesterday = data.stats[dateKey(yesterdayDate)] ?? emptyDaily()

  // 从今天起往前回溯连续有完成休息的天数（如果今天还没开始休息，从昨天起算连续记录）
  let streakDays = 0
  const startOffset = today.breaks > 0 ? 0 : 1
  for (let i = startOffset; i < 60; i++) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const day = data.stats[dateKey(d)]
    if (day && day.breaks > 0) {
      streakDays += 1
    } else {
      break
    }
  }

  const completionRate
    = today.prompts > 0
      ? Math.min(100, Math.round((today.breaks / today.prompts) * 100))
      : null

  return {
    streakDays,
    completionRate,
    yesterdaySedentarySeconds: yesterday.sedentarySeconds,
  }
}

function scheduleSave(): void {
  if (saveHandle) return
  saveHandle = setTimeout(() => {
    saveHandle = null
    persist()
  }, 2000)
}

export function persist(): void {
  if (!file) return
  if (saveHandle) {
    clearTimeout(saveHandle)
    saveHandle = null
  }
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, JSON.stringify(data, null, 2))
  } catch (error) {
    console.error('保存本地数据失败：', error)
  }
}
