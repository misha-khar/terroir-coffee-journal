'use client'

import { useEffect } from 'react'

/** Keeps the screen on while `on` is true, where the browser supports it. */
export function useScreenAwake(on: boolean) {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return
    let stopped = false
    let lock: WakeLockSentinel | null = null
    const request = async () => {
      if (document.visibilityState !== 'visible' || (lock && !lock.released)) return
      try {
        const got = await navigator.wakeLock.request('screen')
        if (stopped) void got.release()
        else lock = got
      } catch { /* refused, e.g. Low Power Mode: the timer still works */ }
    }
    void request()
    // The phone drops the lock when the app is left, so ask again on return.
    document.addEventListener('visibilitychange', request)
    return () => {
      stopped = true
      document.removeEventListener('visibilitychange', request)
      void lock?.release()
    }
  }, [on])
}

let audio: AudioContext | null = null

/** Call from a tap: iPhones only allow sound that a tap has started. */
export function readySound() {
  try {
    // Play alongside music instead of pausing it, and respect the silent switch.
    const session = (navigator as { audioSession?: { type: string } }).audioSession
    if (session) session.type = 'ambient'
    audio ??= new AudioContext()
    void audio.resume().catch(() => {})
  } catch { /* no sound here: the flash still shows */ }
}

/** Two short beeps. */
export function beep() {
  if (!audio) return
  try {
    void audio.resume().catch(() => {})
    for (const delay of [0, 0.25]) {
      const at = audio.currentTime + delay
      const tone = audio.createOscillator()
      const volume = audio.createGain()
      tone.frequency.value = 880
      volume.gain.setValueAtTime(0.0001, at)
      volume.gain.exponentialRampToValueAtTime(0.4, at + 0.02)
      volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.18)
      tone.connect(volume).connect(audio.destination)
      tone.start(at)
      tone.stop(at + 0.2)
    }
  } catch { /* sound is a bonus */ }
}
