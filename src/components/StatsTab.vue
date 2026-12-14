<template>
  <div class="flex flex-col gap-5">
    <!-- 顶部指标卡片 -->
    <section class="grid grid-cols-4 gap-3.5">
      <div class="surface-card p-4">
        <span class="text-xs text-[var(--text-muted)]">连续健康天数</span>
        <p class="mt-1.5 flex items-center gap-1.5 text-2xl font-bold text-[var(--amber-text)]">
          <span class="i-carbon-sprout text-xl" />
          {{ insights?.streakDays ?? 0 }} 天
        </p>
        <p class="mt-1 text-[11px] text-[var(--text-secondary)]">
          每日至少完成 1 次主动休息
        </p>
      </div>

      <div class="surface-card p-4">
        <span class="text-xs text-[var(--text-muted)]">休息完成率</span>
        <p class="mt-1.5 text-2xl font-bold text-[var(--accent-text)]">
          {{
            insights?.completionRate !== null && insights?.completionRate !== undefined
              ? `${insights.completionRate}%`
              : '--'
          }}
        </p>
        <p class="mt-1 text-[11px] text-[var(--text-secondary)]">
          休息 {{ today?.breaks ?? 0 }} 次 · 延后 {{ today?.snoozes ?? 0 }} 次
        </p>
      </div>

      <div class="surface-card p-4">
        <span class="text-xs text-[var(--text-muted)]">今日累计久坐</span>
        <p class="mt-1.5 text-2xl font-bold text-[var(--text-primary)]">
          {{ formatMinutes(today?.sedentarySeconds ?? 0) }}
        </p>
        <p class="mt-1 text-[11px]" :class="deltaClass">
          {{ yesterdayDeltaText }}
        </p>
      </div>

      <div class="surface-card p-4">
        <span class="text-xs text-[var(--text-muted)]">饮水与护眼</span>
        <p class="mt-1.5 text-2xl font-bold text-[var(--sky-text)]">
          {{ today?.waterCups ?? 0 }} 杯 · {{ today?.eyeRests ?? 0 }} 次
        </p>
        <p class="mt-1 text-[11px] text-[var(--text-secondary)]">
          饮水目标 {{ settings?.waterGoal ?? 8 }} 杯
        </p>
      </div>
    </section>

    <!-- 近 7 天趋势图 -->
    <section class="surface-card p-5">
      <div class="flex items-center justify-between">
        <div>
          <h3 class="text-base font-semibold text-[var(--text-primary)]">近 7 天健康趋势</h3>
          <p class="mt-0.5 text-xs text-[var(--text-muted)]">
            {{
              chartMetric === 'sedentary'
                ? '展示每天的累计久坐时长'
                : '展示每天完成起身休息的次数'
            }}
          </p>
        </div>

        <div class="segmented">
          <button
            class="seg-btn"
            :class="{ active: chartMetric === 'sedentary' }"
            @click="chartMetric = 'sedentary'"
          >
            久坐时长
          </button>
          <button
            class="seg-btn"
            :class="{ active: chartMetric === 'breaks' }"
            @click="chartMetric = 'breaks'"
          >
            休息次数
          </button>
        </div>
      </div>

      <div class="mt-6 grid grid-cols-7 items-end gap-3 h-44">
        <div
          v-for="(day, index) in days"
          :key="day.date"
          class="group relative flex h-full flex-col items-center justify-end gap-2"
        >
          <!-- Tooltip -->
          <div
            class="pointer-events-none absolute -top-2 z-10 hidden w-max -translate-y-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-[11px] text-[var(--text-primary)] shadow-md group-hover:block"
          >
            <p class="font-semibold">{{ day.date }} ({{ weekdayLabel(day.date) }})</p>
            <p class="text-[var(--text-secondary)]">
              久坐 {{ formatMinutes(day.sedentarySeconds) }} · 休息 {{ day.breaks }}/{{ day.prompts }}
            </p>
            <p class="text-[var(--text-secondary)]">
              饮水 {{ day.waterCups }} 杯 · 护眼 {{ day.eyeRests }} 次
            </p>
            <p v-if="day.clockInTime || day.clockOutTime" class="text-[var(--text-muted)]">
              {{ day.clockInTime ? `上班 ${day.clockInTime}` : '' }}
              {{ day.clockInTime && day.clockOutTime ? ' · ' : '' }}
              {{ day.clockOutTime ? `下班 ${day.clockOutTime}` : '' }}
            </p>
          </div>

          <span class="font-mono text-[11px] text-[var(--text-muted)]">
            {{
              chartMetric === 'sedentary'
                ? formatMinutesCompact(day.sedentarySeconds)
                : `${day.breaks}次`
            }}
          </span>

          <div
            class="w-full max-w-[38px] rounded-t-lg transition-all duration-300"
            :class="index === days.length - 1 ? 'bar-today' : 'bar-normal'"
            :style="{ height: barHeight(day) }"
          />

          <div class="text-center">
            <span
              class="block text-xs font-medium"
              :class="
                index === days.length - 1
                  ? 'text-[var(--accent-text)]'
                  : 'text-[var(--text-secondary)]'
              "
            >
              {{ index === days.length - 1 ? '今天' : weekdayLabel(day.date) }}
            </span>
            <span class="block text-[10px] text-[var(--text-muted)]">
              {{ shortDate(day.date) }}
            </span>
          </div>
        </div>
      </div>
    </section>

    <!-- 今日 24 小时时段久坐分布 -->
    <section class="surface-card p-5">
      <div class="flex items-center justify-between">
        <div>
          <h3 class="text-base font-semibold text-[var(--text-primary)]">今日时段久坐分布</h3>
          <p class="mt-0.5 text-xs text-[var(--text-muted)]">
            按 00:00 - 23:00 统计每小时久坐分钟数，识别高负荷时段
          </p>
        </div>
        <span v-if="peakHourText" class="text-xs font-medium text-[var(--amber-text)]">
          {{ peakHourText }}
        </span>
      </div>

      <div class="mt-5 grid grid-cols-24 items-end gap-1.5 h-24">
        <div
          v-for="(seconds, hour) in hourlySedentary"
          :key="hour"
          class="group relative flex h-full flex-col items-center justify-end gap-1"
        >
          <div
            class="pointer-events-none absolute -top-1 z-10 hidden w-max -translate-y-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-1 text-[10px] text-[var(--text-primary)] shadow group-hover:block"
          >
            {{ String(hour).padStart(2, '0') }}:00 · {{ Math.round(seconds / 60) }} 分钟
          </div>
          <div
            class="w-full rounded-t transition-all duration-200"
            :style="{
              height: hourlyHeight(seconds),
              background: hourlyColor(seconds),
            }"
          />
          <span
            v-if="hour % 3 === 0"
            class="font-mono text-[10px] text-[var(--text-muted)]"
          >
            {{ String(hour).padStart(2, '0') }}
          </span>
          <span v-else class="text-[10px] text-transparent">.</span>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import type { DayStats } from '../../shared/types'
import { useAppStore } from '../stores/app'
import {
  formatMinutes,
  formatMinutesCompact,
  shortDate,
  weekdayLabel,
} from '../utils/format'

const app = useAppStore()
const { state } = storeToRefs(app)

const chartMetric = ref<'sedentary' | 'breaks'>('sedentary')

const today = computed(() => state.value?.today)
const settings = computed(() => state.value?.settings)
const insights = computed(() => state.value?.insights)
const days = computed(() => state.value?.days ?? [])
const hourlySedentary = computed(
  () => today.value?.hourlySedentary ?? Array.from({ length: 24 }, () => 0),
)

const yesterdayDeltaText = computed(() => {
  const ySec = insights.value?.yesterdaySedentarySeconds ?? 0
  const tSec = today.value?.sedentarySeconds ?? 0
  if (ySec === 0) return '昨日暂无久坐记录'
  const diffMin = Math.round((tSec - ySec) / 60)
  if (diffMin === 0) return '与昨日持平'
  return diffMin > 0 ? `较昨日多 ${diffMin} 分钟` : `较昨日少 ${Math.abs(diffMin)} 分钟`
})

const deltaClass = computed(() => {
  const ySec = insights.value?.yesterdaySedentarySeconds ?? 0
  const tSec = today.value?.sedentarySeconds ?? 0
  if (ySec === 0) return 'text-[var(--text-muted)]'
  return tSec > ySec ? 'text-[var(--amber-text)]' : 'text-[var(--accent-text)]'
})

const maxTrendValue = computed(() => {
  if (chartMetric.value === 'sedentary') {
    return Math.max(60, ...days.value.map((d) => d.sedentarySeconds))
  }
  return Math.max(1, ...days.value.map((d) => d.breaks))
})

function barHeight(day: DayStats): string {
  const val = chartMetric.value === 'sedentary' ? day.sedentarySeconds : day.breaks
  const px = Math.max(6, Math.round((val / maxTrendValue.value) * 112))
  return `${px}px`
}

const maxHourSeconds = computed(() => Math.max(60, ...hourlySedentary.value))

function hourlyHeight(seconds: number): string {
  if (seconds <= 0) return '4px'
  return `${Math.max(8, Math.round((seconds / maxHourSeconds.value) * 68))}px`
}

function hourlyColor(seconds: number): string {
  if (seconds <= 0) return 'var(--bg-soft)'
  const minutes = seconds / 60
  if (minutes >= 45) return 'var(--amber)'
  if (minutes >= 25) return 'var(--accent)'
  return 'var(--sky)'
}

const peakHourText = computed(() => {
  let bestHour = -1
  let bestSec = 0
  hourlySedentary.value.forEach((sec, hour) => {
    if (sec > bestSec) {
      bestSec = sec
      bestHour = hour
    }
  })
  if (bestHour < 0 || bestSec < 60) return ''
  return `峰值时段 ${String(bestHour).padStart(2, '0')}:00 (${Math.round(bestSec / 60)} 分钟)`
})
</script>

<style scoped>
.segmented {
  display: inline-flex;
  padding: 3px;
  border-radius: 10px;
  background: var(--bg-soft);
  border: 1px solid var(--border-subtle);
}

.seg-btn {
  border: none;
  border-radius: 7px;
  padding: 5px 12px;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-secondary);
  background: transparent;
  cursor: pointer;
  transition: all 0.15s;
}

.seg-btn.active {
  background: var(--bg-card);
  color: var(--text-primary);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
}

.bar-normal {
  background: var(--accent-soft);
  border: 1px solid rgba(59, 122, 87, 0.25);
}

.bar-today {
  background: linear-gradient(180deg, var(--accent), var(--accent-hover));
}

.grid-cols-24 {
  grid-template-columns: repeat(24, minmax(0, 1fr));
}
</style>
