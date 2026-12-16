<template>
  <div class="break-root" :class="{ 'is-fullscreen': isFullscreen }">
    <!-- 顶部栏 -->
    <div
      class="flex h-11 shrink-0 items-center justify-between px-5"
      :class="isFullscreen ? '' : 'drag-region'"
    >
      <div class="flex items-center gap-2 text-[11px] tracking-[0.18em] text-white/50">
        <span class="h-1.5 w-1.5 rounded-full bg-emerald-400" />
        <span>BREAK SANCTUARY</span>
      </div>
      <span class="font-mono text-xs text-white/50">{{ clock }}</span>
    </div>

    <!-- 主体内容 -->
    <div
      class="no-drag flex flex-1 flex-col items-center justify-center px-7 pb-6"
      :class="isFullscreen ? 'mx-auto max-w-[540px]' : ''"
    >
      <!-- 呼吸光环 + 倒计时 -->
      <div class="relative flex h-48 w-48 items-center justify-center">
        <div class="breath-aura" :class="breathPhaseClass" />
        <div class="breath-ring" :class="breathPhaseClass" />
        <div class="relative z-10 flex flex-col items-center text-center">
          <span class="text-xs font-medium tracking-wider text-emerald-300/85">
            {{ breathLabel }}
          </span>
          <span class="mt-1 font-sans text-[54px] font-bold leading-none tracking-tight tabular-nums text-white">
            {{ countdown }}
          </span>
          <span class="mt-2 text-[11px] text-white/50">
            已完成 {{ progress }}%
          </span>
        </div>
      </div>

      <!-- 进度条 -->
      <div class="mt-3 h-1.5 w-full max-w-[280px] overflow-hidden rounded-full bg-white/10">
        <div
          class="h-full rounded-full bg-emerald-400 transition-all duration-500"
          :style="{ width: `${progress}%` }"
        />
      </div>

      <!-- 锁屏缓冲倒计时卡片（10秒） -->
      <div v-if="lockBufferSeconds !== null" class="lock-card mt-5 w-full">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <span class="i-carbon-locked text-sm text-amber-300" />
            <span class="text-xs font-semibold text-amber-100">
              {{
                isLockPreview
                  ? `预览倒计时 ${lockBufferSeconds} 秒（不会真实锁屏）`
                  : `将在 ${lockBufferSeconds} 秒后自动锁定屏幕`
              }}
            </span>
          </div>
          <span class="font-mono text-xs font-bold tabular-nums text-amber-300">
            {{ lockBufferSeconds }}s
          </span>
        </div>
        <div class="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            class="h-full rounded-full bg-amber-300 transition-all duration-300"
            :style="{ width: `${lockBufferPercent}%` }"
          />
        </div>
        <p class="mt-2 text-[11px] leading-4 text-white/60">
          {{
            isLockPreview
              ? '正式提醒时若未点击推迟，倒计时结束会调用系统锁屏。'
              : '请先保存手头工作，如需继续处理可点击下方「稍后提醒」。'
          }}
        </p>
      </div>

      <!-- 动作引导卡片 -->
      <div v-else class="guide-card mt-5 w-full">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <span class="guide-tag">{{ guide.category }}</span>
            <span class="text-xs font-semibold text-white/90">{{ guide.title }}</span>
          </div>
          <button class="next-guide-btn" title="换一个动作" @click="nextGuide">
            <span class="i-carbon-renew text-xs" />
            <span>换一个</span>
          </button>
        </div>
        <p class="mt-2 text-xs leading-5 text-white/65">
          {{ guide.detail }}
        </p>
      </div>

      <!-- 操作区 -->
      <div v-if="lockBufferSeconds !== null" class="mt-5 flex w-full items-center justify-center gap-2.5">
        <button class="btn-lock flex-1" @click="lockNow">
          <span class="i-carbon-locked text-base" />
          立即锁屏
        </button>
        <button class="btn-ghost" @click="snooze">{{ snoozeLabel }}</button>
        <button class="btn-ghost" @click="finish">取消</button>
      </div>

      <div v-else class="mt-5 flex w-full items-center justify-center gap-2.5">
        <button class="btn-primary flex-1" @click="finish">
          <span class="i-carbon-checkmark-filled text-base" />
          我休息好了
        </button>
        <button class="btn-ghost" @click="snooze">{{ snoozeLabel }}</button>
        <button
          class="btn-water"
          title="喝一杯水并打卡"
          @click="drinkWater"
        >
          <span class="i-carbon-rain-drop text-sm" />
          <span>{{ waterLabel }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useIntervalFn, useNow, useTitle } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { BREAK_GUIDES } from '../../shared/presets'
import { useAppStore } from '../stores/app'
import { formatClock } from '../utils/format'

useTitle('休息一下')

const app = useAppStore()
const { state } = storeToRefs(app)

onMounted(() => {
  app.init()
})

const timer = computed(() => state.value?.timer)
const settings = computed(() => state.value?.settings)
const today = computed(() => state.value?.today)

const isFullscreen = computed(() => settings.value?.breakWindowMode === 'fullscreen')
const countdown = computed(() => formatClock(timer.value?.remainingMs ?? 0))
const isLockPreview = computed(() => Boolean(timer.value?.lockPreview))

const lockBufferSeconds = computed(() => {
  const ms = timer.value?.lockBufferRemainingMs
  if (ms === null || ms === undefined) return null
  return Math.max(0, Math.ceil(ms / 1000))
})

const lockBufferPercent = computed(() => {
  const ms = timer.value?.lockBufferRemainingMs
  if (ms === null || ms === undefined) return 0
  return Math.min(100, Math.max(0, Math.round((ms / 10_000) * 100)))
})

const progress = computed(() => {
  const current = timer.value
  if (!current || current.totalMs <= 0) return 0
  const value = (1 - current.remainingMs / current.totalMs) * 100
  return Math.min(100, Math.max(0, Math.round(value)))
})

const snoozeLabel = computed(
  () => `${settings.value?.snoozeMinutes ?? 5} 分钟后再提醒`,
)

const waterLabel = computed(
  () => `+1 水 (${today.value?.waterCups ?? 0}/${settings.value?.waterGoal ?? 8})`,
)

const now = useNow()
const clock = computed(() => {
  const date = now.value
  const hh = String(date.getHours()).padStart(2, '0')
  const mm = String(date.getMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
})

// 10 秒呼吸节拍：0-3 吸气，4-5 屏息，6-9 呼气
const breathStep = ref(0)
useIntervalFn(() => {
  breathStep.value = (breathStep.value + 1) % 10
}, 1000)

const breathLabel = computed(() => {
  if (breathStep.value < 4) return '跟随光环 · 缓慢吸气'
  if (breathStep.value < 6) return '轻柔屏息'
  return '放松双肩 · 缓缓呼气'
})

const breathPhaseClass = computed(() => {
  if (breathStep.value < 4) return 'inhale'
  if (breathStep.value < 6) return 'hold'
  return 'exhale'
})

const guideIndex = ref(Math.floor(Math.random() * BREAK_GUIDES.length))
const guide = computed(() => BREAK_GUIDES[guideIndex.value] ?? BREAK_GUIDES[0]!)

function nextGuide(): void {
  guideIndex.value = (guideIndex.value + 1) % BREAK_GUIDES.length
}

useIntervalFn(() => {
  nextGuide()
}, 25_000)

function finish(): void {
  app.skipBreak()
}

function snooze(): void {
  app.snooze()
}

function drinkWater(): void {
  app.addWater(1)
}

function lockNow(): void {
  app.lockNow()
}
</script>

<style scoped>
.break-root {
  height: 100%;
  width: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  user-select: none;
  color: #f4f7f5;
  background:
    radial-gradient(circle at 22% 18%, rgba(71, 143, 104, 0.38), transparent 52%),
    radial-gradient(circle at 82% 88%, rgba(45, 123, 136, 0.3), transparent 50%),
    #111815;
}

.break-root.is-fullscreen {
  background:
    radial-gradient(circle at 50% 35%, rgba(71, 143, 104, 0.34), transparent 58%),
    radial-gradient(circle at 20% 85%, rgba(45, 123, 136, 0.25), transparent 50%),
    #0e1411;
}

.breath-aura {
  position: absolute;
  inset: 12px;
  border-radius: 999px;
  background: radial-gradient(circle, rgba(91, 179, 129, 0.26), transparent 72%);
  transition: transform 3.8s ease-in-out, opacity 3.8s ease-in-out;
}

.breath-ring {
  position: absolute;
  inset: 18px;
  border-radius: 999px;
  border: 1.5px solid rgba(127, 208, 161, 0.38);
  background: rgba(91, 179, 129, 0.06);
  transition: transform 3.8s ease-in-out, border-color 1.5s ease;
}

.breath-aura.inhale,
.breath-ring.inhale {
  transform: scale(1.14);
}

.breath-aura.hold,
.breath-ring.hold {
  transform: scale(1.14);
  border-color: rgba(126, 199, 214, 0.55);
}

.breath-aura.exhale,
.breath-ring.exhale {
  transform: scale(0.92);
}

.guide-card {
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.05);
  padding: 13px 15px;
  backdrop-filter: blur(8px);
}

.lock-card {
  border-radius: 14px;
  border: 1px solid rgba(252, 211, 77, 0.35);
  background: rgba(217, 119, 6, 0.14);
  padding: 13px 15px;
  backdrop-filter: blur(8px);
}

.guide-tag {
  border-radius: 999px;
  background: rgba(91, 179, 129, 0.2);
  color: #8ee0b1;
  padding: 2px 8px;
  font-size: 10px;
  font-weight: 600;
}

.next-guide-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.05);
  color: rgba(255, 255, 255, 0.72);
  padding: 3px 8px;
  font-size: 11px;
  cursor: pointer;
  transition: background-color 0.15s;
}

.next-guide-btn:hover {
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
}

.btn-primary,
.btn-lock,
.btn-ghost,
.btn-water {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border-radius: 11px;
  padding: 10px 14px;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
}

.btn-primary {
  border: none;
  background: #4fb07b;
  color: #08170f;
}

.btn-primary:hover {
  background: #5fc28c;
}

.btn-lock {
  border: none;
  background: #eab367;
  color: #1f1404;
}

.btn-lock:hover {
  background: #f2c07a;
}

.btn-ghost {
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(255, 255, 255, 0.06);
  color: rgba(255, 255, 255, 0.85);
}

.btn-ghost:hover {
  background: rgba(255, 255, 255, 0.12);
}

.btn-water {
  border: 1px solid rgba(126, 199, 214, 0.35);
  background: rgba(85, 174, 192, 0.14);
  color: #9de0ed;
  font-size: 12.5px;
}

.btn-water:hover {
  background: rgba(85, 174, 192, 0.24);
}
</style>
