<template>
  <div class="flex flex-col gap-5">
    <!-- 主计时英雄区 -->
    <section class="surface-card p-6">
      <div class="flex flex-wrap items-center justify-between gap-6">
        <!-- 环形倒计时 -->
        <div class="flex items-center gap-7">
          <div class="relative h-[184px] w-[184px] shrink-0">
            <svg viewBox="0 0 184 184" class="h-full w-full -rotate-90">
              <circle
                cx="92"
                cy="92"
                :r="RADIUS"
                fill="none"
                stroke="var(--bg-soft)"
                stroke-width="11"
              />
              <circle
                cx="92"
                cy="92"
                :r="RADIUS"
                fill="none"
                :stroke="ringColor"
                stroke-width="11"
                stroke-linecap="round"
                :stroke-dasharray="CIRCUMFERENCE"
                :stroke-dashoffset="dashOffset"
                class="transition-all duration-500 ease-out"
              />
            </svg>
            <div
              class="absolute inset-0 flex flex-col items-center justify-center text-center"
            >
              <span class="text-[11px] font-medium tracking-wider text-[var(--text-muted)]">
                {{ phaseBadge }}
              </span>
              <span
                class="mt-1 font-sans text-[40px] font-bold leading-none tracking-tight tabular-nums text-[var(--text-primary)]"
              >
                {{ mode === 'off-duty' ? '--:--' : remaining }}
              </span>
              <span class="mt-1.5 text-[11px] text-[var(--text-secondary)]">
                {{ mode === 'off-duty' ? '今日已休息' : `${percent}% · ${targetTimeLabel}` }}
              </span>
            </div>
          </div>

          <div class="flex flex-col gap-3">
            <div>
              <div class="flex items-center gap-2">
                <h2 class="text-xl font-bold text-[var(--text-primary)]">
                  {{ heroTitle }}
                </h2>
                <span class="badge" :class="badgeClass">{{ statusLabel }}</span>
              </div>
              <p class="mt-1 text-sm text-[var(--text-secondary)]">
                {{ heroSubtitle }}
              </p>
            </div>

            <div class="flex flex-wrap items-center gap-2.5 pt-1">
              <template v-if="mode === 'off-duty'">
                <button class="btn-primary" @click="app.clockIn()">
                  <span class="i-carbon-sunrise text-base" />
                  上班打卡
                </button>
              </template>
              <template v-else-if="mode === 'breaking'">
                <button class="btn-primary" @click="app.skipBreak()">
                  <span class="i-carbon-checkmark-filled text-base" />
                  我休息好了
                </button>
                <button class="btn-secondary" @click="app.snooze()">
                  {{ settings?.snoozeMinutes ?? 5 }} 分钟后再提醒
                </button>
                <button
                  class="btn-ghost"
                  title="结束今日全部提醒"
                  @click="app.clockOut()"
                >
                  <span class="i-carbon-sunset text-sm" />
                  下班
                </button>
              </template>
              <template v-else>
                <button
                  v-if="mode === 'paused'"
                  class="btn-primary"
                  :disabled="timer?.pauseReason === 'dnd'"
                  :title="
                    timer?.pauseReason === 'dnd'
                      ? '免打扰时段内已暂停，结束后自动恢复'
                      : undefined
                  "
                  @click="app.resume()"
                >
                  <span class="i-carbon-play-filled-alt text-sm" />
                  继续计时
                </button>
                <button v-else class="btn-primary" @click="app.pause()">
                  <span class="i-carbon-pause-filled text-sm" />
                  暂停计时
                </button>
                <button class="btn-secondary" @click="app.breakNow()">
                  <span class="i-carbon-cafe text-sm" />
                  立即休息
                </button>
                <button
                  class="btn-ghost"
                  title="当前工作周期延长 5 分钟"
                  @click="app.extendWork(5)"
                >
                  +5 分钟
                </button>
                <button
                  class="btn-ghost"
                  title="重新开始本轮计时"
                  @click="app.resetCycle()"
                >
                  <span class="i-carbon-reset text-sm" />
                </button>
                <button
                  class="btn-ghost"
                  title="下班打卡，停止今日全部提醒"
                  @click="app.clockOut()"
                >
                  <span class="i-carbon-sunset text-sm" />
                  下班
                </button>
              </template>
            </div>
          </div>
        </div>

        <!-- 快捷节奏切换 -->
        <div class="flex min-w-[210px] flex-col gap-2 border-l border-[var(--border-subtle)] pl-6">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-[var(--text-muted)]">快捷节奏</span>
            <button
              class="cursor-pointer border-none bg-transparent text-xs text-[var(--accent-text)] hover:underline"
              @click="$emit('navigate', 'settings')"
            >
              自定义
            </button>
          </div>
          <div class="grid grid-cols-2 gap-1.5">
            <button
              v-for="preset in RHYTHM_PRESETS"
              :key="preset.id"
              class="preset-pill"
              :class="{ active: settings?.presetId === preset.id }"
              @click="app.applyPreset(preset.id)"
            >
              <span class="block text-xs font-semibold">{{ preset.name }}</span>
              <span class="block text-[10px] opacity-75">{{ preset.badge }}</span>
            </button>
          </div>
        </div>
      </div>
    </section>

    <!-- 微习惯与护眼双卡 -->
    <section class="grid grid-cols-2 gap-4">
      <!-- 饮水打卡 -->
      <div class="surface-card flex flex-col justify-between p-5">
        <div class="flex items-start justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <div class="icon-box sky">
              <span class="i-carbon-rain-drop text-lg" />
            </div>
            <div>
              <h3 class="text-sm font-semibold text-[var(--text-primary)]">今日饮水</h3>
              <p class="text-xs text-[var(--text-muted)]">
                {{
                  mode === 'off-duty'
                    ? '已下班，提醒已暂停'
                    : waterNextLabel
                      ? `下次提醒约 ${waterNextLabel}`
                      : '未开启定时饮水提醒'
                }}
              </p>
            </div>
          </div>
          <span class="font-mono text-sm font-bold text-[var(--sky-text)]">
            {{ today?.waterCups ?? 0 }} / {{ settings?.waterGoal ?? 8 }} 杯
          </span>
        </div>

        <div class="mt-4">
          <div class="h-2 overflow-hidden rounded-full bg-[var(--bg-soft)]">
            <div
              class="h-full rounded-full bg-[var(--sky)] transition-all duration-300"
              :style="{ width: `${waterPercent}%` }"
            />
          </div>
          <div class="mt-3.5 flex items-center justify-between">
            <span class="text-xs text-[var(--text-secondary)]">
              {{ waterPercent >= 100 ? '今日饮水目标已达成' : '少量多次补充水分' }}
            </span>
            <div class="flex items-center gap-1.5">
              <button
                class="mini-btn"
                :disabled="(today?.waterCups ?? 0) <= 0"
                @click="app.addWater(-1)"
              >
                -1
              </button>
              <button class="mini-btn accent-sky" @click="app.addWater(1)">
                +1 杯水
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- 20-20-20 护眼 -->
      <div class="surface-card flex flex-col justify-between p-5">
        <div class="flex items-start justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <div class="icon-box accent">
              <span class="i-carbon-view text-lg" />
            </div>
            <div>
              <h3 class="text-sm font-semibold text-[var(--text-primary)]">
                20-20-20 护眼
              </h3>
              <p class="text-xs text-[var(--text-muted)]">
                {{
                  mode === 'off-duty'
                    ? '已下班，提醒已暂停'
                    : eyeCareNextLabel
                      ? `距下次远眺 ${eyeCareNextLabel}`
                      : '每 20 分钟远眺 6 米外 20 秒'
                }}
              </p>
            </div>
          </div>
          <span class="font-mono text-sm font-bold text-[var(--accent-text)]">
            {{ today?.eyeRests ?? 0 }} 次
          </span>
        </div>

        <div class="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3.5">
          <button
            v-if="!settings?.eyeCareEnabled"
            class="mini-btn"
            @click="app.updateSettings({ eyeCareEnabled: true })"
          >
            开启定时护眼提醒
          </button>
          <span v-else class="text-xs text-[var(--text-secondary)]">
            每 {{ settings.eyeCareMinutes }} 分钟温和提醒
          </span>
          <button class="mini-btn accent-green" @click="app.completeEyeCare()">
            +1 远眺打卡
          </button>
        </div>
      </div>
    </section>

    <!-- 今日摘要条 -->
    <section class="grid grid-cols-4 gap-3.5">
      <div class="surface-card px-4 py-3.5">
        <p class="text-xs text-[var(--text-muted)]">今日累计久坐</p>
        <p class="mt-1 text-lg font-bold text-[var(--text-primary)]">
          {{ formatMinutes(today?.sedentarySeconds ?? 0) }}
        </p>
      </div>
      <div class="surface-card px-4 py-3.5">
        <p class="text-xs text-[var(--text-muted)]">完成休息次数</p>
        <p class="mt-1 text-lg font-bold text-[var(--text-primary)]">
          {{ today?.breaks ?? 0 }}
          <span class="text-xs font-normal text-[var(--text-muted)]">
            / {{ today?.prompts ?? 0 }} 次提醒
          </span>
        </p>
      </div>
      <div class="surface-card px-4 py-3.5">
        <p class="text-xs text-[var(--text-muted)]">休息完成率</p>
        <p class="mt-1 text-lg font-bold text-[var(--accent-text)]">
          {{
            insights?.completionRate !== null && insights?.completionRate !== undefined
              ? `${insights.completionRate}%`
              : '--'
          }}
        </p>
      </div>
      <div class="surface-card px-4 py-3.5">
        <p class="text-xs text-[var(--text-muted)]">连续健康天数</p>
        <p class="mt-1 flex items-center gap-1 text-lg font-bold text-[var(--amber-text)]">
          <span class="i-carbon-sprout text-base" />
          {{ insights?.streakDays ?? 0 }} 天
        </p>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { RHYTHM_PRESETS } from '../../shared/presets'
import { useAppStore } from '../stores/app'
import { formatClock, formatMinutes, formatTargetTime } from '../utils/format'
import type { NavTab } from './AppSidebar.vue'

defineEmits<{
  navigate: [tab: NavTab]
}>()

const RADIUS = 78
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

const app = useAppStore()
const { state } = storeToRefs(app)

const timer = computed(() => state.value?.timer)
const settings = computed(() => state.value?.settings)
const today = computed(() => state.value?.today)
const insights = computed(() => state.value?.insights)

const mode = computed(() => timer.value?.mode ?? 'working')
const remaining = computed(() => formatClock(timer.value?.remainingMs ?? 0))

const percent = computed(() => {
  const current = timer.value
  if (!current || current.mode === 'off-duty' || current.totalMs <= 0) return 0
  const val = (1 - current.remainingMs / current.totalMs) * 100
  return Math.min(100, Math.max(0, Math.round(val)))
})

const dashOffset = computed(() => CIRCUMFERENCE * (1 - percent.value / 100))

const ringColor = computed(() => {
  if (mode.value === 'off-duty') return 'var(--border-strong)'
  if (mode.value === 'breaking') return 'var(--sky)'
  if (mode.value === 'paused') return 'var(--amber)'
  return 'var(--accent)'
})

const phaseBadge = computed(() => {
  if (mode.value === 'off-duty') return 'OFF DUTY'
  if (mode.value === 'breaking') return 'RESTING'
  if (mode.value === 'paused') return 'PAUSED'
  return 'FOCUSING'
})

const targetTimeLabel = computed(() => {
  if (mode.value === 'off-duty') return '已下班'
  if (mode.value === 'paused') return '已暂停'
  return `预计 ${formatTargetTime(timer.value?.remainingMs ?? 0)}`
})

const statusLabel = computed(() => {
  if (mode.value === 'off-duty') return '已下班'
  if (mode.value === 'breaking') return '休息中'
  if (mode.value === 'paused') return '已暂停'
  return '专注中'
})

const badgeClass = computed(() => {
  if (mode.value === 'off-duty') return 'badge-muted'
  if (mode.value === 'breaking') return 'badge-sky'
  if (mode.value === 'paused') return 'badge-amber'
  return 'badge-accent'
})

const heroTitle = computed(() => {
  if (mode.value === 'off-duty') return '今日已下班，好好休息'
  if (mode.value === 'breaking') return '起身活动，放松身体'
  if (mode.value === 'paused') {
    const reason = timer.value?.pauseReason
    if (reason === 'idle') return '已自动暂停（离开电脑）'
    if (reason === 'dnd') return '免打扰时段暂停中'
    return '计时已暂停'
  }
  return '保持舒适坐姿'
})

const heroSubtitle = computed(() => {
  if (mode.value === 'off-duty') {
    const out = today.value?.clockOutTime
    if (settings.value?.workScheduleEnabled) {
      const range = `${settings.value.workStart} - ${settings.value.workEnd}`
      return out
        ? `已于 ${out} 下班 · 排班时段 ${range}（到点自动开始，或手动打卡）`
        : `已暂停提醒 · 排班时段 ${range}（到点自动开始，或手动打卡）`
    }
    return out
      ? `已于 ${out} 下班并暂停全部久坐、护眼与喝水提醒`
      : '已暂停全部久坐、护眼与喝水提醒，明天或随时点击上班打卡'
  }
  if (mode.value === 'breaking') {
    return `本轮休息 ${settings.value?.breakMinutes ?? 5} 分钟，建议远离屏幕走动一下`
  }
  if (mode.value === 'paused') {
    const reason = timer.value?.pauseReason
    if (reason === 'idle') return '检测到你暂时离开，回到电脑前会自动继续计时'
    if (reason === 'dnd') {
      return `免打扰时段（${settings.value?.dndStart} - ${settings.value?.dndEnd}）结束后自动恢复`
    }
    return '准备好了随时点击「继续计时」'
  }
  return `每工作 ${settings.value?.workMinutes ?? 45} 分钟后提醒你起身舒展`
})

const waterPercent = computed(() => {
  const goal = Math.max(1, settings.value?.waterGoal ?? 8)
  const cups = today.value?.waterCups ?? 0
  return Math.min(100, Math.round((cups / goal) * 100))
})

const waterNextLabel = computed(() => {
  const ms = timer.value?.waterRemainingMs
  if (ms === null || ms === undefined) return ''
  return formatClock(ms)
})

const eyeCareNextLabel = computed(() => {
  const ms = timer.value?.eyeCareRemainingMs
  if (ms === null || ms === undefined) return ''
  return formatClock(ms)
})
</script>

<style scoped>
.badge {
  border-radius: 999px;
  padding: 2px 10px;
  font-size: 11px;
  font-weight: 600;
}

.badge-accent {
  background: var(--accent-soft);
  color: var(--accent-text);
}

.badge-sky {
  background: var(--sky-soft);
  color: var(--sky-text);
}

.badge-amber {
  background: var(--amber-soft);
  color: var(--amber-text);
}

.badge-muted {
  background: var(--bg-soft);
  color: var(--text-muted);
}

.btn-primary,
.btn-secondary,
.btn-ghost {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border-radius: 11px;
  padding: 9px 16px;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s, border-color 0.15s, transform 0.1s;
}

.btn-primary {
  border: none;
  background: var(--accent);
  color: #fff;
}

.btn-primary:hover:not(:disabled) {
  background: var(--accent-hover);
}

.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-secondary {
  border: 1px solid var(--border-strong);
  background: var(--bg-soft);
  color: var(--text-primary);
}

.btn-secondary:hover {
  background: var(--bg-hover);
}

.btn-ghost {
  border: 1px solid var(--border-subtle);
  background: transparent;
  color: var(--text-secondary);
  padding: 9px 12px;
}

.btn-ghost:hover {
  background: var(--bg-soft);
  color: var(--text-primary);
}

.preset-pill {
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid var(--border-subtle);
  background: var(--bg-soft);
  color: var(--text-secondary);
  text-align: left;
  cursor: pointer;
  transition: all 0.15s;
}

.preset-pill:hover {
  border-color: var(--border-strong);
  color: var(--text-primary);
}

.preset-pill.active {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent-text);
}

.icon-box {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.icon-box.sky {
  background: var(--sky-soft);
  color: var(--sky);
}

.icon-box.accent {
  background: var(--accent-soft);
  color: var(--accent);
}

.mini-btn {
  padding: 5px 11px;
  border-radius: 8px;
  border: 1px solid var(--border-subtle);
  background: var(--bg-soft);
  color: var(--text-primary);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
}

.mini-btn:hover:not(:disabled) {
  background: var(--bg-hover);
}

.mini-btn:disabled {
  opacity: 0.4;
  cursor: default;
}

.mini-btn.accent-sky {
  border-color: transparent;
  background: var(--sky-soft);
  color: var(--sky-text);
}

.mini-btn.accent-green {
  border-color: transparent;
  background: var(--accent-soft);
  color: var(--accent-text);
}
</style>
