import type { SoundStyle } from '../../shared/types'

let audioCtx: AudioContext | null = null

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctx) return null
  if (!audioCtx) audioCtx = new Ctx()
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume()
  }
  return audioCtx
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  gainPeak: number,
  type: OscillatorType = 'sine',
): void {
  const start = ctx.currentTime + startOffset
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, start)

  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.025)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)

  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(start)
  osc.stop(start + duration + 0.03)
}

export function playChimeSound(style: SoundStyle = 'chime'): void {
  const ctx = getContext()
  if (!ctx) return

  switch (style) {
    case 'bowl': {
      // 温润低频共鸣颂钵
      playTone(ctx, 293.66, 0, 1.8, 0.22, 'sine')
      playTone(ctx, 587.33, 0, 1.2, 0.08, 'sine')
      playTone(ctx, 880, 0.02, 0.7, 0.03, 'triangle')
      break
    }
    case 'drop': {
      // 清晨水滴上扬音
      const start = ctx.currentTime
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(540, start)
      osc.frequency.exponentialRampToValueAtTime(1080, start + 0.14)
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(0.2, start + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.35)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(start)
      osc.stop(start + 0.38)
      playTone(ctx, 1320, 0.16, 0.4, 0.08, 'sine')
      break
    }
    case 'bell': {
      // 轻柔双音叮咚
      playTone(ctx, 783.99, 0, 0.45, 0.14, 'sine')
      playTone(ctx, 1046.5, 0.16, 0.75, 0.14, 'sine')
      break
    }
    case 'chime':
    default: {
      // 清风风铃三音和弦
      playTone(ctx, 523.25, 0, 0.9, 0.12, 'sine')
      playTone(ctx, 659.25, 0.12, 0.95, 0.11, 'sine')
      playTone(ctx, 783.99, 0.24, 1.15, 0.11, 'sine')
      break
    }
  }
}
