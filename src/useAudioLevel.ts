import { useCallback, useEffect, useRef, useState } from 'react'

export type MicState = 'idle' | 'listening' | 'denied' | 'unsupported'

/**
 * Smoothed 0..1 loudness from the microphone.
 *
 * Returns a ref rather than state on purpose: this updates every animation
 * frame, and putting that through React state would re-render the whole tree
 * 60 times a second. The render loop reads `level.current` directly.
 */
export function useAudioLevel() {
  const level = useRef(0)
  const [state, setState] = useState<MicState>('idle')
  const cleanup = useRef<() => void>(() => {})

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) return setState('unsupported')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const ctx = new AudioContext()
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 1024
      analyser.smoothingTimeConstant = 0.8
      ctx.createMediaStreamSource(stream).connect(analyser)

      const buf = new Uint8Array(analyser.frequencyBinCount)
      let raf = 0
      const tick = () => {
        analyser.getByteTimeDomainData(buf)
        // RMS around the 128 midpoint, normalised to roughly 0..1
        let sum = 0
        for (let i = 0; i < buf.length; i++) {
          const v = (buf[i] - 128) / 128
          sum += v * v
        }
        level.current = Math.min(1, Math.sqrt(sum / buf.length) * 3.5)
        raf = requestAnimationFrame(tick)
      }
      tick()
      setState('listening')

      cleanup.current = () => {
        cancelAnimationFrame(raf)
        stream.getTracks().forEach((t) => t.stop())
        void ctx.close()
        level.current = 0
      }
    } catch {
      setState('denied')
    }
  }, [])

  const stop = useCallback(() => {
    cleanup.current()
    cleanup.current = () => {}
    setState('idle')
  }, [])

  useEffect(() => () => cleanup.current(), [])

  return { level, state, start, stop }
}
