import type { PresetId, SoundStyle } from './types'

export interface RhythmPreset {
  id: PresetId
  name: string
  subtitle: string
  workMinutes: number
  breakMinutes: number
  badge: string
}

export const RHYTHM_PRESETS: RhythmPreset[] = [
  {
    id: 'standard',
    name: '标准久坐',
    subtitle: '均衡办公节奏，劳逸适中',
    workMinutes: 45,
    breakMinutes: 5,
    badge: '45 / 5 分钟',
  },
  {
    id: 'pomodoro',
    name: '番茄专注',
    subtitle: '短周期高专注，高频微休息',
    workMinutes: 25,
    breakMinutes: 5,
    badge: '25 / 5 分钟',
  },
  {
    id: 'deep',
    name: '深度心流',
    subtitle: '适合编码、写作等长段沉浸',
    workMinutes: 60,
    breakMinutes: 8,
    badge: '60 / 8 分钟',
  },
  {
    id: 'eye2020',
    name: '20-20-20 护眼',
    subtitle: '每 20 分钟远眺放松双眼',
    workMinutes: 20,
    breakMinutes: 1,
    badge: '20 / 1 分钟',
  },
]

export interface SoundOption {
  id: SoundStyle
  name: string
  description: string
}

export const SOUND_OPTIONS: SoundOption[] = [
  { id: 'chime', name: '清风风铃', description: '轻盈柔和的双音和弦' },
  { id: 'bowl', name: '空灵颂钵', description: '温润低沉的共鸣余韵' },
  { id: 'drop', name: '清晨水滴', description: '清澈灵动的自然滴答' },
  { id: 'bell', name: '轻柔提示', description: '简洁干净的桌面叮咚' },
]

export interface BreakGuide {
  category: '肩颈' | '护眼' | '起身' | '补水'
  title: string
  detail: string
  durationLabel: string
}

export const BREAK_GUIDES: BreakGuide[] = [
  {
    category: '肩颈',
    title: '沉肩绕环与颈侧拉伸',
    detail: '双肩向后缓慢画圈 8 次，再轻柔将头偏向左右各保持 10 秒。',
    durationLabel: '约 40 秒',
  },
  {
    category: '护眼',
    title: '20-20-20 远眺放松',
    detail: '把视线移向窗外或 6 米外的物体，保持自然眨眼 20 秒。',
    durationLabel: '约 20 秒',
  },
  {
    category: '起身',
    title: '站立伸展与踮脚激活',
    detail: '离开椅子站直，双手向上充分伸展，交替踮脚 15 次促进血液循环。',
    durationLabel: '约 45 秒',
  },
  {
    category: '肩颈',
    title: '扩胸挺背舒展脊柱',
    detail: '十指在背后轻扣，缓缓向后打开胸腔，感受肩胛骨收拢与深呼吸。',
    durationLabel: '约 30 秒',
  },
  {
    category: '补水',
    title: '喝几口温水润润喉',
    detail: '趁休息站起来接一杯温水，小口慢饮，顺便让手腕离开键盘放松。',
    durationLabel: '约 30 秒',
  },
]
