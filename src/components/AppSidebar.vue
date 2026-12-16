<template>
  <aside class="sidebar">
    <nav class="flex flex-col gap-1.5">
      <button
        v-for="item in navItems"
        :key="item.id"
        class="nav-item"
        :class="{ active: modelValue === item.id }"
        @click="$emit('update:modelValue', item.id)"
      >
        <span :class="item.icon" class="text-[17px]" />
        <span class="flex-1">{{ item.label }}</span>
        <span
          v-if="item.id === 'settings' && hasUpdateBadge"
          class="update-dot"
          title="发现可用更新"
        />
      </button>
    </nav>

    <div class="mt-auto flex flex-col gap-2.5">
      <div class="rail-card">
        <div class="flex items-center justify-between text-[11px]">
          <span class="text-[var(--text-muted)]">工作状态</span>
          <span
            class="font-semibold"
            :class="isOffDuty ? 'text-[var(--text-muted)]' : 'text-[var(--accent-text)]'"
          >
            {{ isOffDuty ? '已下班' : '在班中' }}
          </span>
        </div>
        <p class="mt-1 text-[11px] text-[var(--text-secondary)]">
          {{ dutyTimeLabel }}
        </p>
        <p
          v-if="settings?.workScheduleEnabled"
          class="mt-0.5 font-mono text-[10.5px] text-[var(--text-muted)]"
        >
          排班 {{ settings.workStart }} - {{ settings.workEnd }}
        </p>
        <button
          v-if="isOffDuty"
          class="duty-btn duty-in mt-2.5"
          @click="app.clockIn()"
        >
          <span class="i-carbon-sunrise text-sm" />
          上班打卡
        </button>
        <button
          v-else
          class="duty-btn duty-out mt-2.5"
          @click="app.clockOut()"
        >
          <span class="i-carbon-sunset text-sm" />
          下班打卡
        </button>
      </div>

      <div class="rail-card">
        <div class="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
          <span>当前节奏</span>
          <span class="font-medium text-[var(--accent-text)]">{{ presetLabel }}</span>
        </div>
        <p class="mt-1.5 text-xs font-medium text-[var(--text-primary)]">
          工作 {{ settings?.workMinutes ?? 45 }}m · 休息 {{ settings?.breakMinutes ?? 5 }}m
        </p>
        <div
          v-if="settings?.shortcutsEnabled"
          class="mt-2.5 flex flex-col gap-1 border-t border-[var(--border-subtle)] pt-2 text-[11px] text-[var(--text-muted)]"
        >
          <div class="flex items-center justify-between">
            <span>暂停/继续</span>
            <kbd class="kbd-tag">Alt+Shift+P</kbd>
          </div>
          <div class="flex items-center justify-between">
            <span>立即休息</span>
            <kbd class="kbd-tag">Alt+Shift+B</kbd>
          </div>
        </div>
      </div>

      <p class="px-1 text-[11px] leading-4 text-[var(--text-muted)]">
        关闭窗口将收起至右下角托盘继续计时
      </p>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { RHYTHM_PRESETS } from '../../shared/presets'
import { useAppStore } from '../stores/app'

export type NavTab = 'overview' | 'stats' | 'settings'

defineProps<{
  modelValue: NavTab
}>()

defineEmits<{
  'update:modelValue': [value: NavTab]
}>()

const app = useAppStore()
const { state } = storeToRefs(app)
const settings = computed(() => state.value?.settings)
const isOffDuty = computed(() => state.value?.timer.mode === 'off-duty')
const hasUpdateBadge = computed(() => {
  const st = state.value?.update?.status
  return st === 'available' || st === 'downloaded'
})

const dutyTimeLabel = computed(() => {
  const today = state.value?.today
  if (!today) return '点击记录上下班'
  if (isOffDuty.value) {
    return today.clockOutTime ? `已于 ${today.clockOutTime} 下班` : '今日提醒已停止'
  }
  return today.clockInTime ? `${today.clockInTime} 已上班` : '提醒正常运行中'
})

const navItems: { id: NavTab; label: string; icon: string }[] = [
  { id: 'overview', label: '今日概览', icon: 'i-carbon-timer' },
  { id: 'stats', label: '健康统计', icon: 'i-carbon-chart-bar' },
  { id: 'settings', label: '节奏与提醒', icon: 'i-carbon-settings' },
]

const presetLabel = computed(() => {
  const id = settings.value?.presetId ?? 'standard'
  if (id === 'custom') return '自定义'
  return RHYTHM_PRESETS.find((item) => item.id === id)?.name ?? '标准久坐'
})
</script>

<style scoped>
.sidebar {
  width: 204px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  padding: 16px 12px;
  background: var(--bg-rail);
  border-right: 1px solid var(--border-subtle);
  user-select: none;
}

.nav-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-secondary);
  font-size: 13.5px;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.15s, color 0.15s, border-color 0.15s;
}

.nav-item:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}

.nav-item.active {
  background: var(--bg-card);
  color: var(--accent-text);
  border-color: var(--border-subtle);
  box-shadow: 0 2px 8px rgba(24, 34, 27, 0.05);
}

.rail-card {
  border-radius: 12px;
  padding: 11px 12px;
  background: var(--bg-card);
  border: 1px solid var(--border-subtle);
}

.kbd-tag {
  font-family: var(--font-mono);
  font-size: 10px;
  padding: 1px 5px;
  border-radius: 5px;
  background: var(--bg-soft);
  border: 1px solid var(--border-subtle);
  color: var(--text-secondary);
}

.duty-btn {
  width: 100%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border-radius: 9px;
  padding: 7px 10px;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s, border-color 0.15s, color 0.15s;
}

.duty-in {
  border: none;
  background: var(--accent);
  color: #fff;
}

.duty-in:hover {
  background: var(--accent-hover);
}

.duty-out {
  border: 1px solid var(--border-strong);
  background: var(--bg-soft);
  color: var(--text-secondary);
}

.duty-out:hover {
  background: var(--amber-soft);
  border-color: var(--amber);
  color: var(--amber-text);
}

.update-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--accent);
}
</style>
