import { EventEmitter } from 'node:events'
import { powerMonitor } from 'electron'
import type { PauseReason, Settings, TimerMode, TimerSnapshot } from '../shared/types'
import {
  addSedentarySeconds,
  addStat,
  getSettings,
  recordClockIn,
  recordClockOut,
  updateSettings,
} from './store'

export const LOCK_BUFFER_MS = 10_000

export interface BreakStartInfo {
  origin: 'auto' | 'manual'
  preview?: boolean
}

function minutesOf(hhmm: string): number {
  const [h = '0', m = '0'] = hhmm.split(':')
  const total = Number(h) * 60 + Number(m)
  return Number.isFinite(total) ? total : 0
}

/** 支持跨午夜的时间段判断 [start, end) */
function isWithinTimeRange(start: string, end: string, now: Date): boolean {
  const s = minutesOf(start)
  const e = minutesOf(end)
  if (s === e) return false
  const cur = now.getHours() * 60 + now.getMinutes()
  return s < e ? cur >= s && cur < e : cur >= s || cur < e
}

/**
 * 计时状态机（唯一数据源）。
 * 用绝对时间戳 endAt 计算剩余时间，休眠/卡顿唤醒后不会漂移。
 */
class TimerEngine extends EventEmitter {
  private mode: TimerMode = 'working'
  private endAt = 0
  private phaseTotalMs = 0
  private pausedRemainingMs = 0
  private pausedFrom: 'working' | 'breaking' = 'working'
  private pauseReason: PauseReason = null
  private autoPaused = false
  private pendingSedentary = 0
  private pendingSedentaryHour = new Date().getHours()
  private eyeCareElapsedSec = 0
  private waterElapsedSec = 0
  private lockBufferEndAt = 0
  private lockTriggered = false
  private previewActive = false
  private lastInSchedule: boolean | null = null
  private scheduleOverride: 'none' | 'manual-on' | 'manual-off' = 'none'
  private handle: NodeJS.Timeout | null = null

  start(): void {
    if (this.handle) return
    const settings = getSettings()
    if (settings.workScheduleEnabled) {
      const inSchedule = isWithinTimeRange(settings.workStart, settings.workEnd, new Date())
      this.lastInSchedule = inSchedule
      if (inSchedule) {
        recordClockIn()
        this.beginWorking()
      } else {
        this.enterOffDuty(false)
      }
    } else {
      recordClockIn()
      this.beginWorking()
    }
    this.handle = setInterval(() => this.tick(), 1000)
  }

  stop(): void {
    if (this.handle) {
      clearInterval(this.handle)
      this.handle = null
    }
    this.flushSedentary()
  }

  snapshot(): TimerSnapshot {
    const settings = getSettings()
    const isOffDuty = this.mode === 'off-duty'
    const remainingMs = isOffDuty
      ? 0
      : this.mode === 'paused'
        ? this.pausedRemainingMs
        : Math.max(0, this.endAt - Date.now())

    const eyeCareRemainingMs = !isOffDuty && settings.eyeCareEnabled
      ? Math.max(0, settings.eyeCareMinutes * 60 - this.eyeCareElapsedSec) * 1000
      : null
    const waterRemainingMs = !isOffDuty && settings.waterEnabled
      ? Math.max(0, settings.waterMinutes * 60 - this.waterElapsedSec) * 1000
      : null
    const lockBufferRemainingMs
      = this.mode === 'breaking'
        && settings.breakWindowMode === 'lock-screen'
        && !this.lockTriggered
        && this.lockBufferEndAt > 0
        ? Math.max(0, this.lockBufferEndAt - Date.now())
        : null

    return {
      mode: this.mode,
      remainingMs,
      totalMs: Math.max(this.phaseTotalMs, 1),
      autoPaused: this.autoPaused,
      pauseReason: this.pauseReason,
      eyeCareRemainingMs,
      waterRemainingMs,
      lockBufferRemainingMs,
      lockPreview: this.mode === 'breaking' && this.previewActive,
    }
  }

  pause(reason: 'manual' | 'idle' | 'dnd' = 'manual'): void {
    if (this.mode === 'paused' || this.mode === 'off-duty') return
    this.flushSedentary()
    this.clearLockState()
    this.pausedFrom = this.mode
    this.pausedRemainingMs = Math.max(0, this.endAt - Date.now())
    this.mode = 'paused'
    this.pauseReason = reason
    this.autoPaused = reason !== 'manual'
    this.emit('change')
  }

  resume(): void {
    if (this.mode !== 'paused') return
    if (this.isDndActive()) return
    this.mode = this.pausedFrom
    this.endAt = Date.now() + this.pausedRemainingMs
    this.pauseReason = null
    this.autoPaused = false
    this.emit('change')
  }

  startBreak(origin: 'auto' | 'manual' = 'manual', preview = false): void {
    if (this.mode === 'breaking' || this.mode === 'off-duty') return
    this.flushSedentary()
    const settings = getSettings()
    this.mode = 'breaking'
    this.phaseTotalMs = this.breakDurationMs()
    this.endAt = Date.now() + this.phaseTotalMs
    this.pauseReason = null
    this.autoPaused = false
    this.previewActive = preview
    this.lockTriggered = false
    this.lockBufferEndAt
      = settings.breakWindowMode === 'lock-screen' ? Date.now() + LOCK_BUFFER_MS : 0
    if (origin === 'auto' && !preview) addStat('prompts')
    this.emit('break-start', { origin, preview } satisfies BreakStartInfo)
    this.emit('change')
  }

  endBreak(): void {
    if (this.mode !== 'breaking') return
    if (!this.previewActive) addStat('breaks')
    this.clearLockState()
    this.eyeCareElapsedSec = 0
    this.beginWorking()
    this.emit('break-end')
    this.emit('change')
  }

  /** 稍后提醒：结束本次休息，延迟 snoozeMinutes 后再提醒 */
  snooze(minutes?: number): void {
    if (this.mode === 'off-duty') return
    const delay = minutes && minutes > 0 ? minutes : getSettings().snoozeMinutes
    if (this.mode === 'breaking' && !this.previewActive) addStat('snoozes')
    this.clearLockState()
    this.mode = 'working'
    this.phaseTotalMs = delay * 60_000
    this.endAt = Date.now() + this.phaseTotalMs
    this.pauseReason = null
    this.autoPaused = false
    this.emit('change')
  }

  /** 立即锁定屏幕（缓冲倒计时期间手动触发） */
  lockNow(): void {
    if (this.mode !== 'breaking') return
    this.previewActive = false
    this.lockTriggered = true
    this.lockBufferEndAt = 0
    this.emit('lock-screen')
    this.emit('change')
  }

  /** 系统已锁屏时取消尚未触发的缓冲计时 */
  markScreenLocked(): void {
    if (this.lockBufferEndAt <= 0) return
    this.lockTriggered = true
    this.lockBufferEndAt = 0
    this.emit('change')
  }

  /** 延长当前工作倒计时 */
  extendWork(minutes = 5): void {
    if (minutes <= 0) return
    const deltaMs = minutes * 60_000
    if (this.mode === 'working') {
      this.endAt += deltaMs
      this.phaseTotalMs += deltaMs
      this.emit('change')
    } else if (this.mode === 'paused' && this.pausedFrom === 'working') {
      this.pausedRemainingMs += deltaMs
      this.phaseTotalMs += deltaMs
      this.emit('change')
    }
  }

  /** 重置当前周期 */
  resetCycle(): void {
    if (this.mode === 'off-duty') return
    this.flushSedentary()
    this.beginWorking()
    this.emit('change')
  }

  /** 上班打卡：开启新工作周期并恢复所有提醒 */
  clockIn(origin: 'manual' | 'auto' = 'manual'): void {
    const settings = getSettings()
    if (origin === 'manual' && settings.workScheduleEnabled) {
      const inSchedule = isWithinTimeRange(settings.workStart, settings.workEnd, new Date())
      this.scheduleOverride = inSchedule ? 'none' : 'manual-on'
    }
    this.eyeCareElapsedSec = 0
    this.waterElapsedSec = 0
    recordClockIn()
    this.beginWorking()
    if (origin === 'auto') this.emit('auto-clock-in')
    this.emit('change')
  }

  /** 下班打卡：结算久坐时长并停止全部提醒，直到下次上班 */
  clockOut(origin: 'manual' | 'auto' = 'manual'): void {
    if (this.mode === 'off-duty') return
    const settings = getSettings()
    if (origin === 'manual' && settings.workScheduleEnabled) {
      const inSchedule = isWithinTimeRange(settings.workStart, settings.workEnd, new Date())
      this.scheduleOverride = inSchedule ? 'manual-off' : 'none'
    }
    this.enterOffDuty(true)
    if (origin === 'auto') this.emit('auto-clock-out')
    this.emit('change')
  }

  resetEyeCare(): void {
    this.eyeCareElapsedSec = 0
    this.emit('change')
  }

  resetWater(): void {
    this.waterElapsedSec = 0
    this.emit('change')
  }

  applySettings(patch: Partial<Settings>): Settings {
    const before = getSettings()
    const after = updateSettings(patch)
    if (
      after.workMinutes !== before.workMinutes
      && (this.mode === 'working'
        || (this.mode === 'paused' && this.pausedFrom === 'working'))
    ) {
      this.phaseTotalMs = this.workDurationMs()
      if (this.mode === 'working') {
        this.endAt = Date.now() + this.phaseTotalMs
      } else {
        this.pausedRemainingMs = this.phaseTotalMs
      }
    } else if (this.mode === 'breaking' && after.breakMinutes !== before.breakMinutes) {
      this.phaseTotalMs = this.breakDurationMs()
      this.endAt = Date.now() + this.phaseTotalMs
    }
    if (after.breakWindowMode !== 'lock-screen') {
      this.clearLockState()
    }
    if (!after.eyeCareEnabled) this.eyeCareElapsedSec = 0
    if (!after.waterEnabled) this.waterElapsedSec = 0

    const scheduleChanged
      = after.workScheduleEnabled !== before.workScheduleEnabled
      || after.workStart !== before.workStart
      || after.workEnd !== before.workEnd

    if (scheduleChanged) {
      this.scheduleOverride = 'none'
      if (after.workScheduleEnabled) {
        const inSchedule = isWithinTimeRange(after.workStart, after.workEnd, new Date())
        this.lastInSchedule = inSchedule
        if (inSchedule && this.mode === 'off-duty') {
          this.eyeCareElapsedSec = 0
          this.waterElapsedSec = 0
          recordClockIn()
          this.beginWorking()
        } else if (!inSchedule && this.mode !== 'off-duty') {
          this.enterOffDuty(true)
        }
      } else {
        this.lastInSchedule = null
      }
    }

    // 免打扰配置变更后立即同步状态，避免多走一秒才切换
    if (this.mode !== 'off-duty') {
      if (this.isDndActive() && this.mode !== 'paused') {
        this.flushSedentary()
        this.clearLockState()
        this.pausedFrom = this.mode
        this.pausedRemainingMs = Math.max(0, this.endAt - Date.now())
        this.mode = 'paused'
        this.pauseReason = 'dnd'
        this.autoPaused = true
      } else if (!this.isDndActive() && this.mode === 'paused' && this.pauseReason === 'dnd') {
        this.mode = this.pausedFrom
        this.endAt = Date.now() + this.pausedRemainingMs
        this.pauseReason = null
        this.autoPaused = false
      }
    }

    this.emit('change')
    return after
  }

  private isDndActive(now = new Date()): boolean {
    const settings = getSettings()
    return settings.dndEnabled && isWithinTimeRange(settings.dndStart, settings.dndEnd, now)
  }

  private workDurationMs(): number {
    return getSettings().workMinutes * 60_000
  }

  private breakDurationMs(): number {
    return getSettings().breakMinutes * 60_000
  }

  private beginWorking(): void {
    this.phaseTotalMs = this.workDurationMs()
    if (this.isDndActive()) {
      this.pausedFrom = 'working'
      this.pausedRemainingMs = this.phaseTotalMs
      this.mode = 'paused'
      this.endAt = 0
      this.pauseReason = 'dnd'
      this.autoPaused = true
      return
    }
    this.mode = 'working'
    this.endAt = Date.now() + this.phaseTotalMs
    this.pauseReason = null
    this.autoPaused = false
  }

  private clearLockState(): void {
    this.lockBufferEndAt = 0
    this.lockTriggered = false
    this.previewActive = false
  }

  private enterOffDuty(recordStat: boolean): void {
    this.flushSedentary()
    this.clearLockState()
    this.mode = 'off-duty'
    this.endAt = 0
    this.pausedRemainingMs = 0
    this.phaseTotalMs = this.workDurationMs()
    this.pauseReason = null
    this.autoPaused = false
    this.eyeCareElapsedSec = 0
    this.waterElapsedSec = 0
    if (recordStat) recordClockOut()
  }

  private flushSedentary(): void {
    if (this.pendingSedentary > 0) {
      addSedentarySeconds(this.pendingSedentary, this.pendingSedentaryHour)
      this.pendingSedentary = 0
    }
  }

  private tick(): void {
    const settings = getSettings()
    const now = new Date()

    // 自动上下班排班检测：仅在跨越上下班边界时切换，尊重用户的手动打卡覆盖
    if (settings.workScheduleEnabled) {
      const inSchedule = isWithinTimeRange(settings.workStart, settings.workEnd, now)
      if (this.lastInSchedule !== null && inSchedule !== this.lastInSchedule) {
        this.scheduleOverride = 'none'
        if (inSchedule && this.mode === 'off-duty') {
          this.lastInSchedule = inSchedule
          this.clockIn('auto')
        } else if (!inSchedule && this.mode !== 'off-duty') {
          this.lastInSchedule = inSchedule
          this.clockOut('auto')
        }
      }
      this.lastInSchedule = inSchedule
      if (this.scheduleOverride === 'none') {
        if (inSchedule && this.mode === 'off-duty') this.clockIn('auto')
        else if (!inSchedule && this.mode !== 'off-duty') this.clockOut('auto')
      }
    }

    if (this.mode === 'off-duty') {
      this.emit('tick', this.snapshot())
      return
    }

    const dndActive = this.isDndActive(now)
    const idleSeconds = settings.idlePauseEnabled ? powerMonitor.getSystemIdleTime() : 0
    const idleThreshold = settings.idleThresholdMinutes * 60

    // 免打扰时段：自动暂停，结束后按空闲情况恢复
    if (dndActive && this.mode !== 'paused') {
      this.pause('dnd')
    } else if (!dndActive && this.mode === 'paused' && this.pauseReason === 'dnd') {
      if (settings.idlePauseEnabled && idleSeconds >= idleThreshold) {
        this.pauseReason = 'idle'
      } else {
        this.resume()
      }
    }

    // 空闲检测：仅在工作阶段自动暂停，避免休息计时被“离开”打断
    if (this.mode === 'working' && settings.idlePauseEnabled) {
      if (idleSeconds >= idleThreshold) this.pause('idle')
    } else if (this.mode === 'paused' && this.pauseReason === 'idle') {
      if (!settings.idlePauseEnabled || powerMonitor.getSystemIdleTime() < 30) this.resume()
    }

    // 锁屏缓冲倒计时结束
    if (
      this.mode === 'breaking'
      && settings.breakWindowMode === 'lock-screen'
      && !this.lockTriggered
      && this.lockBufferEndAt > 0
      && Date.now() >= this.lockBufferEndAt
    ) {
      this.lockTriggered = true
      this.lockBufferEndAt = 0
      if (!this.previewActive) {
        this.emit('lock-screen')
      }
      this.emit('change')
    }

    // 阶段结束
    if (this.mode === 'working' && Date.now() >= this.endAt) {
      this.startBreak('auto')
    } else if (this.mode === 'breaking' && Date.now() >= this.endAt) {
      this.endBreak()
    }

    // 工作阶段累计久坐与微提醒计时
    if (this.mode === 'working') {
      const hour = now.getHours()
      if (this.pendingSedentary > 0 && hour !== this.pendingSedentaryHour) {
        this.flushSedentary()
      }
      this.pendingSedentaryHour = hour
      this.pendingSedentary += 1
      if (this.pendingSedentary >= 30) this.flushSedentary()

      if (settings.eyeCareEnabled) {
        this.eyeCareElapsedSec += 1
        if (this.eyeCareElapsedSec >= settings.eyeCareMinutes * 60) {
          this.eyeCareElapsedSec = 0
          this.emit('eye-care-due')
        }
      }

      if (settings.waterEnabled) {
        this.waterElapsedSec += 1
        if (this.waterElapsedSec >= settings.waterMinutes * 60) {
          this.waterElapsedSec = 0
          this.emit('water-due')
        }
      }
    }

    this.emit('tick', this.snapshot())
  }
}

export const timer = new TimerEngine()
