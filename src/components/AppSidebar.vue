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
        <span>{{ item.label }}</span>
      </button>
    </nav>

    <div class="mt-auto flex flex-col gap-2.5">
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
  font-family: 'DM Mono', ui-monospace, monospace;
  font-size: 10px;
  padding: 1px 5px;
  border-radius: 5px;
  background: var(--bg-soft);
  border: 1px solid var(--border-subtle);
  color: var(--text-secondary);
}
</style>
