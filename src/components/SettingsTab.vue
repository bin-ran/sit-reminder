<template>
  <div v-if="settings" class="flex flex-col gap-5">
    <!-- 节奏预设与时长 -->
    <section class="surface-card p-5">
      <div class="flex items-center justify-between">
        <div>
          <h3 class="text-base font-semibold text-[var(--text-primary)]">工作节奏预设</h3>
          <p class="mt-0.5 text-xs text-[var(--text-muted)]">
            选择推荐节奏，或手动微调工作与休息时长
          </p>
        </div>
        <span v-if="settings.presetId === 'custom'" class="custom-tag">当前：自定义</span>
      </div>

      <div class="mt-4 grid grid-cols-4 gap-2.5">
        <button
          v-for="preset in RHYTHM_PRESETS"
          :key="preset.id"
          class="preset-card"
          :class="{ active: settings.presetId === preset.id }"
          @click="app.applyPreset(preset.id)"
        >
          <span class="block text-sm font-semibold">{{ preset.name }}</span>
          <span class="mt-1 block font-mono text-xs text-[var(--accent-text)]">
            {{ preset.badge }}
          </span>
          <span class="mt-1.5 block text-[11px] leading-4 text-[var(--text-muted)]">
            {{ preset.subtitle }}
          </span>
        </button>
      </div>

      <div class="mt-5 grid grid-cols-3 gap-5 border-t border-[var(--border-subtle)] pt-4">
        <label v-for="item in cycleMinuteFields" :key="item.key" class="num-field">
          <span class="text-sm text-[var(--text-secondary)]">{{ item.label }}</span>
          <span class="flex items-center gap-1.5">
            <input
              class="num-input"
              type="number"
              :min="item.min"
              :max="item.max"
              :value="settings[item.key]"
              @change="patchMinutes(item.key, item.min, item.max, $event)"
            />
            <span class="text-xs text-[var(--text-muted)]">分钟</span>
          </span>
        </label>
      </div>
    </section>

    <!-- 休息提醒方式 & 微习惯 -->
    <section class="surface-card p-5">
      <div class="flex items-center justify-between">
        <div>
          <h3 class="text-base font-semibold text-[var(--text-primary)]">休息窗与微习惯</h3>
          <p class="mt-0.5 text-xs text-[var(--text-muted)]">
            自定义休息提醒呈现强度，以及护眼和喝水辅助提醒
          </p>
        </div>
        <button class="preview-btn" @click="app.previewBreak()">
          <span class="i-carbon-play-outline text-sm" />
          立即预览休息窗
        </button>
      </div>

      <div class="mt-4 flex items-center justify-between gap-4 rounded-xl bg-[var(--bg-soft)] p-3.5">
        <div>
          <p class="text-sm font-medium text-[var(--text-primary)]">休息提醒呈现方式</p>
          <p class="text-xs text-[var(--text-muted)]">
            悬浮小窗温和；全屏沉浸强遮罩；系统锁屏会在 10 秒缓冲后锁定 Windows
          </p>
        </div>
        <div class="segmented shrink-0">
          <button
            class="seg-btn"
            :class="{ active: settings.breakWindowMode === 'floating' }"
            @click="app.updateSettings({ breakWindowMode: 'floating' })"
          >
            置顶呼吸小窗
          </button>
          <button
            class="seg-btn"
            :class="{ active: settings.breakWindowMode === 'fullscreen' }"
            @click="app.updateSettings({ breakWindowMode: 'fullscreen' })"
          >
            全屏沉浸模式
          </button>
          <button
            class="seg-btn"
            :class="{ active: settings.breakWindowMode === 'lock-screen' }"
            @click="app.updateSettings({ breakWindowMode: 'lock-screen' })"
          >
            系统锁屏
          </button>
        </div>
      </div>

      <div class="mt-4 grid grid-cols-2 gap-4">
        <div class="sub-card">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-sm font-medium text-[var(--text-primary)]">20-20-20 护眼提醒</p>
              <p class="text-xs text-[var(--text-muted)]">工作时定时弹出远眺通知</p>
            </div>
            <input
              class="switch"
              type="checkbox"
              :checked="settings.eyeCareEnabled"
              @change="toggleSetting('eyeCareEnabled', $event)"
            />
          </div>
          <div
            class="mt-3 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3"
            :class="{ 'opacity-45 pointer-events-none': !settings.eyeCareEnabled }"
          >
            <span class="text-xs text-[var(--text-secondary)]">提醒间隔</span>
            <span class="flex items-center gap-1.5">
              <input
                class="num-input compact"
                type="number"
                :min="5"
                :max="120"
                :value="settings.eyeCareMinutes"
                @change="patchMinutes('eyeCareMinutes', 5, 120, $event)"
              />
              <span class="text-xs text-[var(--text-muted)]">分钟</span>
            </span>
          </div>
        </div>

        <div class="sub-card">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-sm font-medium text-[var(--text-primary)]">定时喝水提醒</p>
              <p class="text-xs text-[var(--text-muted)]">提醒补水并记录每日杯数</p>
            </div>
            <input
              class="switch"
              type="checkbox"
              :checked="settings.waterEnabled"
              @change="toggleSetting('waterEnabled', $event)"
            />
          </div>
          <div
            class="mt-3 flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3"
            :class="{ 'opacity-45 pointer-events-none': !settings.waterEnabled }"
          >
            <span class="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
              每
              <input
                class="num-input compact"
                type="number"
                :min="15"
                :max="240"
                :value="settings.waterMinutes"
                @change="patchMinutes('waterMinutes', 15, 240, $event)"
              />
              分
            </span>
            <span class="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
              目标
              <input
                class="num-input compact"
                type="number"
                :min="1"
                :max="20"
                :value="settings.waterGoal"
                @change="patchMinutes('waterGoal', 1, 20, $event)"
              />
              杯
            </span>
          </div>
        </div>
      </div>
    </section>

    <!-- 声音、通知、智能暂停与系统 -->
    <section class="grid grid-cols-2 gap-4">
      <div class="surface-card p-5">
        <h3 class="text-base font-semibold text-[var(--text-primary)]">通知与提示音</h3>

        <div class="mt-4 flex flex-col gap-3.5">
          <label class="toggle-row">
            <span>
              <span class="block text-sm text-[var(--text-primary)]">系统桌面通知</span>
              <span class="block text-xs text-[var(--text-muted)]">到点推送温和桌面通知</span>
            </span>
            <input
              class="switch"
              type="checkbox"
              :checked="settings.notifyEnabled"
              @change="toggleSetting('notifyEnabled', $event)"
            />
          </label>

          <label class="toggle-row">
            <span>
              <span class="block text-sm text-[var(--text-primary)]">提示音效</span>
              <span class="block text-xs text-[var(--text-muted)]">开始/结束休息时播放柔和音色</span>
            </span>
            <input
              class="switch"
              type="checkbox"
              :checked="settings.soundEnabled"
              @change="toggleSetting('soundEnabled', $event)"
            />
          </label>
        </div>

        <div
          class="mt-4 grid grid-cols-2 gap-2 border-t border-[var(--border-subtle)] pt-3.5"
          :class="{ 'opacity-45 pointer-events-none': !settings.soundEnabled }"
        >
          <div
            v-for="sound in SOUND_OPTIONS"
            :key="sound.id"
            class="sound-chip"
            :class="{ active: settings.soundStyle === sound.id }"
            @click="selectSound(sound.id)"
          >
            <div class="min-w-0">
              <p class="truncate text-xs font-semibold">{{ sound.name }}</p>
              <p class="truncate text-[10px] opacity-75">{{ sound.description }}</p>
            </div>
            <button
              class="audition-btn"
              title="试听"
              @click.stop="auditionSound(sound.id)"
            >
              <span class="i-carbon-volume-up text-xs" />
            </button>
          </div>
        </div>
      </div>

      <div class="surface-card flex flex-col justify-between p-5">
        <div>
          <h3 class="text-base font-semibold text-[var(--text-primary)]">智能暂停与系统</h3>

          <div class="mt-4 flex flex-col gap-3.5">
            <div class="flex items-center justify-between gap-2">
              <label class="flex items-center gap-2.5 cursor-pointer">
                <input
                  class="switch"
                  type="checkbox"
                  :checked="settings.idlePauseEnabled"
                  @change="toggleSetting('idlePauseEnabled', $event)"
                />
                <span>
                  <span class="block text-sm text-[var(--text-primary)]">空闲自动暂停</span>
                  <span class="block text-xs text-[var(--text-muted)]">离开后自动停表</span>
                </span>
              </label>
              <span
                class="flex items-center gap-1.5"
                :class="{ 'opacity-40 pointer-events-none': !settings.idlePauseEnabled }"
              >
                <input
                  class="num-input compact"
                  type="number"
                  :min="1"
                  :max="30"
                  :value="settings.idleThresholdMinutes"
                  @change="patchMinutes('idleThresholdMinutes', 1, 30, $event)"
                />
                <span class="text-xs text-[var(--text-muted)]">分</span>
              </span>
            </div>

            <div class="flex items-center justify-between gap-2">
              <label class="flex items-center gap-2.5 cursor-pointer">
                <input
                  class="switch"
                  type="checkbox"
                  :checked="settings.workScheduleEnabled"
                  @change="toggleSetting('workScheduleEnabled', $event)"
                />
                <span>
                  <span class="block text-sm text-[var(--text-primary)]">上下班时段</span>
                  <span class="block text-xs text-[var(--text-muted)]">到点自动上下班</span>
                </span>
              </label>
              <div
                class="flex items-center gap-1.5"
                :class="{ 'opacity-40 pointer-events-none': !settings.workScheduleEnabled }"
              >
                <TimePicker
                  :model-value="settings.workStart"
                  :disabled="!settings.workScheduleEnabled"
                  label="上班时间"
                  :presets="['08:30', '09:00', '09:30', '10:00']"
                  @update:model-value="setTimeValue('workStart', $event)"
                />
                <span class="text-xs text-[var(--text-muted)]">至</span>
                <TimePicker
                  :model-value="settings.workEnd"
                  :disabled="!settings.workScheduleEnabled"
                  label="下班时间"
                  :presets="['17:30', '18:00', '18:30', '19:00']"
                  @update:model-value="setTimeValue('workEnd', $event)"
                />
              </div>
            </div>

            <div class="flex items-center justify-between gap-2">
              <label class="flex items-center gap-2.5 cursor-pointer">
                <input
                  class="switch"
                  type="checkbox"
                  :checked="settings.dndEnabled"
                  @change="toggleSetting('dndEnabled', $event)"
                />
                <span>
                  <span class="block text-sm text-[var(--text-primary)]">免打扰时段</span>
                  <span class="block text-xs text-[var(--text-muted)]">时段内不弹出提醒</span>
                </span>
              </label>
              <div
                class="flex items-center gap-1.5"
                :class="{ 'opacity-40 pointer-events-none': !settings.dndEnabled }"
              >
                <TimePicker
                  :model-value="settings.dndStart"
                  :disabled="!settings.dndEnabled"
                  label="免打扰开始"
                  :presets="['21:00', '22:00', '23:00', '00:00']"
                  @update:model-value="setTimeValue('dndStart', $event)"
                />
                <span class="text-xs text-[var(--text-muted)]">至</span>
                <TimePicker
                  :model-value="settings.dndEnd"
                  :disabled="!settings.dndEnabled"
                  label="免打扰结束"
                  :presets="['07:00', '08:00', '08:30', '09:00']"
                  @update:model-value="setTimeValue('dndEnd', $event)"
                />
              </div>
            </div>

            <label class="toggle-row">
              <span>
                <span class="block text-sm text-[var(--text-primary)]">全局快捷键</span>
                <span class="block text-xs text-[var(--text-muted)]">
                  Alt+Shift+P 暂停 · Alt+Shift+B 休息
                  <template v-if="settings.shortcutsEnabled && shortcuts">
                    ·
                    {{
                      shortcuts.togglePauseRegistered && shortcuts.breakNowRegistered
                        ? '已就绪'
                        : '部分热键被占用'
                    }}
                  </template>
                </span>
              </span>
              <input
                class="switch"
                type="checkbox"
                :checked="settings.shortcutsEnabled"
                @change="toggleSetting('shortcutsEnabled', $event)"
              />
            </label>

            <label class="toggle-row">
              <span>
                <span class="block text-sm text-[var(--text-primary)]">开机自启动</span>
                <span class="block text-xs text-[var(--text-muted)]">随系统登录自动常驻托盘</span>
              </span>
              <input
                class="switch"
                type="checkbox"
                :checked="settings.autoLaunch"
                @change="toggleSetting('autoLaunch', $event)"
              />
            </label>
          </div>
        </div>

        <div class="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3.5">
          <span class="text-xs text-[var(--text-secondary)]">界面主题</span>
          <div class="segmented">
            <button
              v-for="opt in themeOptions"
              :key="opt.value"
              class="seg-btn"
              :class="{ active: settings.theme === opt.value }"
              @click="app.updateSettings({ theme: opt.value })"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>
      </div>
    </section>

    <!-- 版本与软件更新 -->
    <section class="surface-card p-5">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div class="flex items-center gap-2">
            <h3 class="text-base font-semibold text-[var(--text-primary)]">版本与软件更新</h3>
            <span class="version-pill">v{{ update?.currentVersion ?? '0.1.0' }}</span>
          </div>
          <p class="mt-1 text-xs" :class="updateStatusClass">
            {{ updateStatusText }}
          </p>
        </div>

        <div class="flex items-center gap-2">
          <button
            v-if="update?.status === 'downloaded'"
            class="update-primary-btn"
            @click="app.quitAndInstall()"
          >
            <span class="i-carbon-restart text-sm" />
            重启并安装 v{{ update.availableVersion }}
          </button>

          <button
            v-else-if="update?.status === 'available'"
            class="update-primary-btn"
            @click="app.downloadUpdate()"
          >
            <span class="i-carbon-download text-sm" />
            立即下载 v{{ update.availableVersion }}
          </button>

          <button
            v-else
            class="preview-btn"
            :disabled="update?.status === 'checking' || update?.status === 'downloading'"
            @click="app.checkForUpdates()"
          >
            <span
              class="i-carbon-renew text-sm"
              :class="{ 'animate-spin': update?.status === 'checking' }"
            />
            {{
              update?.status === 'checking'
                ? '正在检查…'
                : update?.status === 'downloading'
                  ? `正在下载 ${update.downloadProgress ?? 0}%`
                  : '检查更新'
            }}
          </button>

          <button
            class="preview-btn"
            title="在浏览器中打开 GitHub Releases"
            @click="app.openReleasePage()"
          >
            <span class="i-carbon-launch text-sm" />
            发布页
          </button>
        </div>
      </div>

      <div
        v-if="update?.status === 'downloading'"
        class="mt-3.5 h-1.5 overflow-hidden rounded-full bg-[var(--bg-soft)]"
      >
        <div
          class="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
          :style="{ width: `${update.downloadProgress ?? 0}%` }"
        />
      </div>

      <p
        v-if="update?.releaseNotes && (update.status === 'available' || update.status === 'downloaded')"
        class="mt-3 whitespace-pre-line rounded-xl bg-[var(--bg-soft)] px-3.5 py-2.5 text-xs leading-5 text-[var(--text-secondary)]"
      >
        {{ update.releaseNotes }}
      </p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { RHYTHM_PRESETS, SOUND_OPTIONS } from '../../shared/presets'
import type { Settings, SoundStyle, ThemeMode } from '../../shared/types'
import { useAppStore } from '../stores/app'
import { playChimeSound } from '../utils/sound'
import TimePicker from './TimePicker.vue'

const app = useAppStore()
const { state } = storeToRefs(app)
const settings = computed(() => state.value?.settings)
const shortcuts = computed(() => state.value?.shortcuts)
const update = computed(() => state.value?.update)

const updateStatusText = computed(() => {
  const u = update.value
  if (!u) return '通过 GitHub Releases 自动检查更新'
  switch (u.status) {
    case 'checking':
      return '正在连接 GitHub 检查最新版本…'
    case 'available':
      return `发现新版本 v${u.availableVersion}，点击右侧立即下载`
    case 'not-available':
      return u.lastCheckedAt
        ? `已是最新版本（上次检查 ${u.lastCheckedAt}）`
        : '已是最新版本'
    case 'downloading':
      return `正在下载安装包 (${u.downloadProgress ?? 0}%)…`
    case 'downloaded':
      return `新版本 v${u.availableVersion} 已下载就绪，重启后自动完成安装`
    case 'error':
      return u.errorMessage || '检查更新失败，可前往发布页手动下载'
    case 'idle':
    default:
      return '每 12 小时自动检查 GitHub Releases 更新'
  }
})

const updateStatusClass = computed(() => {
  const st = update.value?.status
  if (st === 'available' || st === 'downloaded') return 'text-[var(--accent-text)] font-medium'
  if (st === 'error') return 'text-[var(--amber-text)]'
  return 'text-[var(--text-muted)]'
})

const cycleMinuteFields = [
  { key: 'workMinutes', label: '工作时长', min: 1, max: 240 },
  { key: 'breakMinutes', label: '休息时长', min: 1, max: 60 },
  { key: 'snoozeMinutes', label: '稍后提醒', min: 1, max: 60 },
] as const

const themeOptions: { value: ThemeMode; label: string }[] = [
  { value: 'system', label: '跟随系统' },
  { value: 'light', label: '浅色' },
  { value: 'dark', label: '深色' },
]

type MinuteSettingKey =
  | 'workMinutes'
  | 'breakMinutes'
  | 'snoozeMinutes'
  | 'idleThresholdMinutes'
  | 'eyeCareMinutes'
  | 'waterMinutes'
  | 'waterGoal'

type BooleanSettingKey =
  | 'idlePauseEnabled'
  | 'notifyEnabled'
  | 'soundEnabled'
  | 'eyeCareEnabled'
  | 'waterEnabled'
  | 'shortcutsEnabled'
  | 'autoLaunch'
  | 'workScheduleEnabled'
  | 'dndEnabled'

function patchMinutes(
  key: MinuteSettingKey,
  min: number,
  max: number,
  event: Event,
): void {
  const input = event.target as HTMLInputElement
  const parsed = Number(input.value)
  const value = Number.isFinite(parsed)
    ? Math.min(max, Math.max(min, Math.round(parsed)))
    : min
  input.value = String(value)
  app.updateSettings({ [key]: value } as Partial<Settings>)
}

function toggleSetting(key: BooleanSettingKey, event: Event): void {
  const input = event.target as HTMLInputElement
  app.updateSettings({ [key]: input.checked } as Partial<Settings>)
}

function setTimeValue(
  key: 'workStart' | 'workEnd' | 'dndStart' | 'dndEnd',
  value: string,
): void {
  if (/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    app.updateSettings({ [key]: value } as Partial<Settings>)
  }
}

function selectSound(style: SoundStyle): void {
  app.updateSettings({ soundStyle: style })
  playChimeSound(style)
}

function auditionSound(style: SoundStyle): void {
  playChimeSound(style)
}
</script>

<style scoped>
.custom-tag {
  border-radius: 999px;
  padding: 3px 10px;
  font-size: 11px;
  font-weight: 600;
  background: var(--amber-soft);
  color: var(--amber-text);
}

.preset-card {
  padding: 12px;
  border-radius: 12px;
  border: 1px solid var(--border-subtle);
  background: var(--bg-soft);
  color: var(--text-primary);
  text-align: left;
  cursor: pointer;
  transition: all 0.15s;
}

.preset-card:hover {
  border-color: var(--border-strong);
  background: var(--bg-hover);
}

.preset-card.active {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.num-field {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.num-input {
  width: 68px;
  border: 1px solid var(--border-strong);
  border-radius: 8px;
  background: var(--bg-card);
  color: var(--text-primary);
  padding: 5px 8px;
  font-size: 13px;
  text-align: center;
  outline: none;
  font-family: var(--font-mono);
}

.num-input.compact {
  width: 56px;
  padding: 4px 6px;
}

.num-input:focus {
  border-color: var(--accent);
}

.preview-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 9px;
  border: 1px solid var(--border-strong);
  background: var(--bg-soft);
  color: var(--text-primary);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.preview-btn:hover {
  background: var(--bg-hover);
}

.segmented {
  display: inline-flex;
  padding: 3px;
  border-radius: 10px;
  background: var(--bg-card);
  border: 1px solid var(--border-subtle);
}

.seg-btn {
  border: none;
  border-radius: 7px;
  padding: 5px 11px;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-secondary);
  background: transparent;
  cursor: pointer;
}

.seg-btn.active {
  background: var(--accent-soft);
  color: var(--accent-text);
  font-weight: 600;
}

.sub-card {
  border-radius: 12px;
  border: 1px solid var(--border-subtle);
  background: var(--bg-soft);
  padding: 14px;
}

.toggle-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  cursor: pointer;
}

.switch {
  appearance: none;
  width: 36px;
  height: 20px;
  border-radius: 999px;
  background: var(--border-strong);
  position: relative;
  cursor: pointer;
  flex-shrink: 0;
  transition: background-color 0.2s;
}

.switch::after {
  content: '';
  position: absolute;
  top: 2px;
  left: 2px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
  transition: transform 0.2s;
}

.switch:checked {
  background: var(--accent);
}

.switch:checked::after {
  transform: translateX(16px);
}

.sound-chip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid var(--border-subtle);
  background: var(--bg-soft);
  color: var(--text-secondary);
  cursor: pointer;
  transition: all 0.15s;
}

.sound-chip.active {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent-text);
}

.audition-btn {
  width: 24px;
  height: 24px;
  flex-shrink: 0;
  border-radius: 7px;
  border: 1px solid var(--border-subtle);
  background: var(--bg-card);
  color: var(--text-primary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.version-pill {
  border-radius: 999px;
  padding: 2px 9px;
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 600;
  background: var(--bg-soft);
  border: 1px solid var(--border-subtle);
  color: var(--text-secondary);
}

.update-primary-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 13px;
  border-radius: 9px;
  border: none;
  background: var(--accent);
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s;
}

.update-primary-btn:hover {
  background: var(--accent-hover);
}

.preview-btn:disabled {
  opacity: 0.6;
  cursor: default;
}
</style>
