<template>
  <div ref="triggerWrapRef" class="relative inline-block">
    <button
      type="button"
      class="tp-trigger"
      :class="{ open: isOpen, disabled }"
      :disabled="disabled"
      @click="toggle"
    >
      <span class="i-carbon-time text-xs text-[var(--text-muted)]" />
      <span class="font-mono text-xs font-medium tabular-nums">{{ displayValue }}</span>
    </button>

    <Teleport to="body">
      <div
        v-if="isOpen"
        ref="popoverRef"
        class="tp-popover"
        :style="popoverStyle"
        @mousedown.stop
      >
        <div class="flex items-center justify-between border-b border-[var(--border-subtle)] px-3 py-2">
          <span class="text-[11px] font-semibold text-[var(--text-secondary)]">
            {{ label || '选择时间' }}
          </span>
          <button type="button" class="tp-done-btn" @click="close">
            确定
          </button>
        </div>

        <div
          v-if="presets && presets.length > 0"
          class="flex flex-wrap gap-1 border-b border-[var(--border-subtle)] px-2.5 py-2"
        >
          <button
            v-for="preset in presets"
            :key="preset"
            type="button"
            class="tp-preset"
            :class="{ active: preset === displayValue }"
            @click="pickPreset(preset)"
          >
            {{ preset }}
          </button>
        </div>

        <div class="grid grid-cols-2 divide-x divide-[var(--border-subtle)]">
          <div class="flex flex-col">
            <span class="tp-col-title">时</span>
            <div ref="hourListRef" class="tp-col themed-scroll">
              <button
                v-for="h in 24"
                :key="h - 1"
                type="button"
                class="tp-item"
                :class="{ active: h - 1 === selectedHour }"
                @click="selectHour(h - 1)"
              >
                {{ pad2(h - 1) }}
              </button>
            </div>
          </div>

          <div class="flex flex-col">
            <span class="tp-col-title">分</span>
            <div ref="minuteListRef" class="tp-col themed-scroll">
              <button
                v-for="m in 60"
                :key="m - 1"
                type="button"
                class="tp-item"
                :class="{ active: m - 1 === selectedMinute }"
                @click="selectMinute(m - 1)"
              >
                {{ pad2(m - 1) }}
              </button>
            </div>
          </div>
        </div>

        <div class="flex items-center justify-between gap-1 border-t border-[var(--border-subtle)] px-2.5 py-1.5">
          <button
            v-for="qm in [0, 15, 30, 45]"
            :key="qm"
            type="button"
            class="tp-quick-min"
            :class="{ active: selectedMinute === qm }"
            @click="selectMinute(qm, true)"
          >
            :{{ pad2(qm) }}
          </button>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'

const POPOVER_WIDTH = 188
const POPOVER_EST_HEIGHT = 278
const ITEM_HEIGHT = 28

const props = defineProps<{
  modelValue: string
  disabled?: boolean
  presets?: string[]
  label?: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const isOpen = ref(false)
const triggerWrapRef = ref<HTMLElement | null>(null)
const popoverRef = ref<HTMLElement | null>(null)
const hourListRef = ref<HTMLElement | null>(null)
const minuteListRef = ref<HTMLElement | null>(null)
const popoverStyle = ref<Record<string, string>>({})

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

const parsed = computed(() => {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(props.modelValue)
  if (!match) return { hour: 9, minute: 0 }
  return { hour: Number(match[1]), minute: Number(match[2]) }
})

const selectedHour = computed(() => parsed.value.hour)
const selectedMinute = computed(() => parsed.value.minute)
const displayValue = computed(() => `${pad2(selectedHour.value)}:${pad2(selectedMinute.value)}`)

function scrollColumnTo(el: HTMLElement | null, index: number): void {
  if (!el) return
  const target = index * ITEM_HEIGHT - el.clientHeight / 2 + ITEM_HEIGHT / 2
  el.scrollTop = Math.max(0, target)
}

function updatePosition(): void {
  const trigger = triggerWrapRef.value
  if (!trigger) return
  const rect = trigger.getBoundingClientRect()
  const vw = window.innerWidth
  const vh = window.innerHeight

  const openUp = rect.bottom + POPOVER_EST_HEIGHT + 8 > vh && rect.top > POPOVER_EST_HEIGHT
  const left = Math.min(Math.max(8, rect.right - POPOVER_WIDTH), vw - POPOVER_WIDTH - 8)

  popoverStyle.value = openUp
    ? {
        position: 'fixed',
        left: `${left}px`,
        bottom: `${vh - rect.top + 6}px`,
        width: `${POPOVER_WIDTH}px`,
      }
    : {
        position: 'fixed',
        left: `${left}px`,
        top: `${rect.bottom + 6}px`,
        width: `${POPOVER_WIDTH}px`,
      }
}

function open(): void {
  if (props.disabled) return
  updatePosition()
  isOpen.value = true
  window.addEventListener('mousedown', handleOutsideClick)
  window.addEventListener('keydown', handleKeydown)
  window.addEventListener('resize', close)
  void nextTick(() => {
    scrollColumnTo(hourListRef.value, selectedHour.value)
    scrollColumnTo(minuteListRef.value, selectedMinute.value)
  })
}

function close(): void {
  if (!isOpen.value) return
  isOpen.value = false
  window.removeEventListener('mousedown', handleOutsideClick)
  window.removeEventListener('keydown', handleKeydown)
  window.removeEventListener('resize', close)
}

function toggle(): void {
  if (isOpen.value) close()
  else open()
}

function handleOutsideClick(event: MouseEvent): void {
  const target = event.target as Node | null
  if (!target) return
  if (triggerWrapRef.value?.contains(target) || popoverRef.value?.contains(target)) {
    return
  }
  close()
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') close()
}

function emitTime(hour: number, minute: number): void {
  emit('update:modelValue', `${pad2(hour)}:${pad2(minute)}`)
}

function selectHour(hour: number): void {
  emitTime(hour, selectedMinute.value)
}

function selectMinute(minute: number, scroll = false): void {
  emitTime(selectedHour.value, minute)
  if (scroll) {
    void nextTick(() => {
      scrollColumnTo(minuteListRef.value, minute)
    })
  }
}

function pickPreset(preset: string): void {
  if (/^([01]\d|2[0-3]):[0-5]\d$/.test(preset)) {
    emit('update:modelValue', preset)
    close()
  }
}

onBeforeUnmount(() => {
  close()
})
</script>

<style scoped>
.tp-trigger {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 9px;
  border-radius: 8px;
  border: 1px solid var(--border-strong);
  background: var(--bg-card);
  color: var(--text-primary);
  cursor: pointer;
  transition: border-color 0.15s, background-color 0.15s, box-shadow 0.15s;
}

.tp-trigger:hover:not(:disabled) {
  background: var(--bg-soft);
}

.tp-trigger.open {
  border-color: var(--accent);
  box-shadow: 0 0 0 2px var(--accent-soft);
}

.tp-trigger.disabled {
  cursor: default;
}

.tp-popover {
  z-index: 9999;
  border-radius: 12px;
  border: 1px solid var(--border-subtle);
  background: var(--bg-card);
  color: var(--text-primary);
  box-shadow: 0 12px 32px rgba(18, 26, 20, 0.18);
  overflow: hidden;
  user-select: none;
}

.tp-done-btn {
  border: none;
  border-radius: 6px;
  padding: 2px 8px;
  font-size: 11px;
  font-weight: 600;
  background: var(--accent-soft);
  color: var(--accent-text);
  cursor: pointer;
}

.tp-done-btn:hover {
  background: var(--accent);
  color: #fff;
}

.tp-preset {
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  padding: 2px 6px;
  font-family: var(--font-mono);
  font-size: 11px;
  background: var(--bg-soft);
  color: var(--text-secondary);
  cursor: pointer;
  transition: all 0.12s;
}

.tp-preset:hover {
  border-color: var(--border-strong);
  color: var(--text-primary);
}

.tp-preset.active {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent-text);
  font-weight: 600;
}

.tp-col-title {
  padding: 4px 0;
  text-align: center;
  font-size: 10px;
  font-weight: 600;
  color: var(--text-muted);
  background: var(--bg-soft);
  border-bottom: 1px solid var(--border-subtle);
}

.tp-col {
  height: 152px;
  overflow-y: auto;
  padding: 4px;
  display: flex;
  flex-direction: column;
}

.tp-item {
  height: 28px;
  flex-shrink: 0;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--text-secondary);
  font-family: var(--font-mono);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  transition: background-color 0.1s, color 0.1s;
}

.tp-item:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}

.tp-item.active {
  background: var(--accent-soft);
  color: var(--accent-text);
  font-weight: 700;
}

.tp-quick-min {
  flex: 1;
  border: none;
  border-radius: 6px;
  padding: 3px 0;
  font-family: var(--font-mono);
  font-size: 11px;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
}

.tp-quick-min:hover {
  background: var(--bg-soft);
  color: var(--text-primary);
}

.tp-quick-min.active {
  background: var(--accent-soft);
  color: var(--accent-text);
  font-weight: 600;
}
</style>
