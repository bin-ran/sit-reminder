export type PresetId = 'standard' | 'pomodoro' | 'deep' | 'eye2020' | 'custom'

export type BreakWindowMode = 'floating' | 'fullscreen' | 'lock-screen'

export type ThemeMode = 'system' | 'light' | 'dark'

export type SoundStyle = 'chime' | 'bowl' | 'drop' | 'bell'

export interface Settings {
  /** 当前节奏预设 */
  presetId: PresetId
  /** 工作时长（分钟） */
  workMinutes: number
  /** 休息时长（分钟） */
  breakMinutes: number
  /** 「稍后提醒」延迟（分钟） */
  snoozeMinutes: number
  /** 空闲多久后自动暂停（分钟） */
  idleThresholdMinutes: number
  /** 空闲自动暂停开关 */
  idlePauseEnabled: boolean
  /** 桌面通知开关 */
  notifyEnabled: boolean
  /** 提示音开关 */
  soundEnabled: boolean
  /** 提示音风格 */
  soundStyle: SoundStyle
  /** 休息窗口展示方式 */
  breakWindowMode: BreakWindowMode
  /** 20-20-20 护眼提醒开关 */
  eyeCareEnabled: boolean
  /** 护眼提醒间隔（分钟） */
  eyeCareMinutes: number
  /** 定时喝水提醒开关 */
  waterEnabled: boolean
  /** 喝水提醒间隔（分钟） */
  waterMinutes: number
  /** 每日喝水目标（杯） */
  waterGoal: number
  /** 全局快捷键开关 */
  shortcutsEnabled: boolean
  /** 主题模式 */
  theme: ThemeMode
  /** 开机自启开关 */
  autoLaunch: boolean
  /** 自动上下班时段开关 */
  workScheduleEnabled: boolean
  /** 上班时间 HH:mm */
  workStart: string
  /** 下班时间 HH:mm */
  workEnd: string
  /** 免打扰时段开关 */
  dndEnabled: boolean
  /** 免打扰开始时间 HH:mm */
  dndStart: string
  /** 免打扰结束时间 HH:mm */
  dndEnd: string
}

export type TimerMode = 'working' | 'breaking' | 'paused' | 'off-duty'

export type PauseReason = 'manual' | 'idle' | 'dnd' | null

export interface TimerSnapshot {
  mode: TimerMode
  remainingMs: number
  totalMs: number
  autoPaused: boolean
  pauseReason: PauseReason
  /** 距离下次护眼提醒剩余毫秒（未开启时为 null） */
  eyeCareRemainingMs: number | null
  /** 距离下次喝水提醒剩余毫秒（未开启时为 null） */
  waterRemainingMs: number | null
  /** 锁屏前缓冲剩余毫秒（未处于锁屏倒计时时为 null） */
  lockBufferRemainingMs: number | null
  /** 是否为设置页预览休息窗（预览态不会自动锁屏） */
  lockPreview: boolean
}

export interface DailyStats {
  sedentarySeconds: number
  prompts: number
  breaks: number
  waterCups: number
  eyeRests: number
  snoozes: number
  /** 今日首次上班打卡时间 HH:mm */
  clockInTime: string | null
  /** 今日最后一次下班打卡时间 HH:mm（在班中为 null） */
  clockOutTime: string | null
  /** 24 小时每小时累计久坐秒数（长度 24） */
  hourlySedentary: number[]
}

export interface DayStats extends DailyStats {
  date: string
}

export interface ShortcutStatus {
  togglePauseAccelerator: string
  breakNowAccelerator: string
  togglePauseRegistered: boolean
  breakNowRegistered: boolean
}

export interface StatsInsights {
  /** 连续有完成休息的天数 */
  streakDays: number
  /** 今日休息完成率（0-100，无提醒时为 null） */
  completionRate: number | null
  /** 昨日久坐秒数 */
  yesterdaySedentarySeconds: number
}

export type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'available'
  | 'not-available'
  | 'downloading'
  | 'downloaded'
  | 'error'

export interface UpdateState {
  currentVersion: string
  status: UpdateStatus
  availableVersion: string | null
  releaseNotes: string | null
  downloadProgress: number | null
  lastCheckedAt: string | null
  errorMessage: string | null
  releaseUrl: string
}

export interface AppState {
  timer: TimerSnapshot
  settings: Settings
  today: DailyStats
  days: DayStats[]
  insights: StatsInsights
  shortcuts: ShortcutStatus
  update: UpdateState
}
