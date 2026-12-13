<template>
  <header class="titlebar drag-region">
    <div class="flex items-center gap-2.5">
      <div class="brand-badge" aria-hidden="true">
        <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none">
          <path
            d="M12 3C7.5 3 4 6.8 4 11.4c0 4.2 3.1 7.8 7.4 8.5 4.9.8 8.6-2.9 8.6-7.7C20 7 16.4 3 12 3Z"
            fill="currentColor"
            fill-opacity="0.16"
          />
          <path
            d="M12 7.5V12l3 2"
            stroke="currentColor"
            stroke-width="1.9"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <path
            d="M15.5 4.8c1.9.9 3.4 2.6 4.1 4.6"
            stroke="currentColor"
            stroke-width="1.7"
            stroke-linecap="round"
          />
        </svg>
      </div>
      <span class="text-[13px] font-semibold tracking-wide text-[var(--text-primary)]">
        久坐提醒
      </span>
      <span v-if="state" class="status-chip" :class="chipClass">
        <span class="h-1.5 w-1.5 rounded-full bg-current" />
        {{ statusText }}
      </span>
    </div>

    <div class="no-drag flex items-center gap-1">
      <button
        class="win-btn theme-btn"
        :title="`切换主题（当前：${themeLabel}）`"
        @click="cycleTheme"
      >
        <span v-if="theme === 'light'" class="i-carbon-sun text-sm" />
        <span v-else-if="theme === 'dark'" class="i-carbon-moon text-sm" />
        <span v-else class="i-carbon-laptop text-sm" />
      </button>

      <div class="mx-1 h-3.5 w-[1px] bg-[var(--border-subtle)]" />

      <button class="win-btn" title="最小化" @click="minimize">
        <span class="i-carbon-subtract text-base" />
      </button>
      <button
        class="win-btn"
        :title="isMaximized ? '还原窗口' : '最大化'"
        @click="toggleMaximize"
      >
        <span
          :class="isMaximized ? 'i-carbon-minimize' : 'i-carbon-maximize'"
          class="text-xs"
        />
      </button>
      <button class="win-btn win-btn-close" title="收起至系统托盘" @click="hideToTray">
        <span class="i-carbon-close text-base" />
      </button>
    </div>
  </header>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import type { ThemeMode } from '../../shared/types'
import { useAppStore } from '../stores/app'
import { formatClock } from '../utils/format'

const app = useAppStore()
const { state, isMaximized } = storeToRefs(app)

const theme = computed<ThemeMode>(() => state.value?.settings.theme ?? 'system')
const themeLabel = computed(() => {
  if (theme.value === 'light') return '温润浅色'
  if (theme.value === 'dark') return '静谧深色'
  return '跟随系统'
})

const chipClass = computed(() => {
  const mode = state.value?.timer.mode
  if (mode === 'breaking') return 'chip-sky'
  if (mode === 'paused') return 'chip-amber'
  return 'chip-accent'
})

const statusText = computed(() => {
  const timer = state.value?.timer
  if (!timer) return ''
  const clock = formatClock(timer.remainingMs)
  if (timer.mode === 'breaking') return `休息中 · ${clock}`
  if (timer.mode === 'paused') return `已暂停 · ${clock}`
  return `工作中 · ${clock}`
})

function cycleTheme(): void {
  const order: ThemeMode[] = ['system', 'light', 'dark']
  const next = order[(order.indexOf(theme.value) + 1) % order.length] ?? 'system'
  app.updateSettings({ theme: next })
}

function minimize(): void {
  window.binran.windowMinimize()
}

function toggleMaximize(): void {
  window.binran.windowToggleMaximize()
}

function hideToTray(): void {
  window.binran.windowHide()
}
</script>

<style scoped>
.titlebar {
  height: 44px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 12px 0 16px;
  background: var(--bg-rail);
  border-bottom: 1px solid var(--border-subtle);
  user-select: none;
}

.brand-badge {
  width: 26px;
  height: 26px;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--accent-soft);
  color: var(--accent);
}

.status-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

.chip-accent {
  background: var(--accent-soft);
  color: var(--accent-text);
}

.chip-sky {
  background: var(--sky-soft);
  color: var(--sky-text);
}

.chip-amber {
  background: var(--amber-soft);
  color: var(--amber-text);
}

.win-btn {
  width: 30px;
  height: 28px;
  border-radius: 7px;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 0.15s, color 0.15s;
}

.win-btn:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}

.win-btn-close:hover {
  background: rgba(212, 72, 62, 0.14);
  color: #c94037;
}
</style>
