'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Mic, Square, X, Loader2, Wand2 } from 'lucide-react'
import { extractCoffeeFromVoice, getVoiceLogAccess } from '@/app/actions/voice-extract'
import {
  assembleTranscript,
  VOICE_AUDIO_MAX_SECONDS,
  VOICE_TRANSCRIPT_MAX_CHARS,
  type VoiceExtractedData,
} from '@/lib/coffee-extract'

// ── Minimal Web Speech API typings ──────────────────────────────────────────
// lib.dom has no webkit prefix or on-device (processLocally) members yet.
type Availability = 'unavailable' | 'downloadable' | 'downloading' | 'available'
interface SpeechRecognitionResultLike { isFinal: boolean; 0: { transcript: string } }
interface SpeechRecognitionEventLike { results: ArrayLike<SpeechRecognitionResultLike> }
interface SpeechRecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  processLocally?: boolean
  onresult: ((e: SpeechRecognitionEventLike) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}
interface SpeechRecognitionCtor {
  new (): SpeechRecognitionLike
  available?: (opts: { langs: string[]; processLocally: boolean }) => Promise<Availability>
  install?: (opts: { langs: string[]; processLocally: boolean }) => Promise<boolean>
}

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { SpeechRecognition?: SpeechRecognitionCtor; webkitSpeechRecognition?: SpeechRecognitionCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

/** Prefer on-device recognition; start the language download for next time if needed. */
async function canRecognizeOnDevice(Ctor: SpeechRecognitionCtor, lang: string): Promise<boolean> {
  if (typeof Ctor.available !== 'function') return false
  try {
    const status = await Ctor.available({ langs: [lang], processLocally: true })
    if (status === 'available') return true
    if (status === 'downloadable' && typeof Ctor.install === 'function') {
      // Don't make the user wait for the download; it's used from the next session.
      Ctor.install({ langs: [lang], processLocally: true }).catch(() => {})
    }
  } catch {
    // Older implementations: fall through to the browser's default recognizer.
  }
  return false
}

const AUDIO_TYPES = ['audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm']
const LISTEN_MAX_MS = 90_000
const COOLDOWN_MS = 5_000

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
    reader.onerror = () => reject(new Error('Could not read the recording'))
    reader.readAsDataURL(blob)
  })
}

type Phase = 'idle' | 'starting' | 'listening' | 'recording' | 'review' | 'processing'
type Engine = 'on-device' | 'browser' | 'recorded'

const ENGINE_LABEL: Record<Engine, string> = {
  'on-device': 'On-device transcription',
  browser: "Browser's speech service",
  recorded: 'Recorded audio · sent for transcription',
}

interface VoiceCaptureProps {
  onExtracted: (data: VoiceExtractedData) => void
}

export default function VoiceCapture({ onExtracted }: VoiceCaptureProps) {
  const [allowed, setAllowed] = useState(false)
  const [open, setOpen] = useState(false)
  const [phase, setPhase] = useState<Phase>('idle')
  const [engine, setEngine] = useState<Engine | null>(null)
  const [transcript, setTranscript] = useState('')
  const [elapsed, setElapsed] = useState(0)
  const [error, setError] = useState<string | null>(null)
  // Set when the browser's recognizer itself fails, so recording can be offered instead.
  const [canRecordInstead, setCanRecordInstead] = useState(false)

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const stopTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastCallRef = useRef(0)
  // Every start, close and unmount bumps the session. Anything that finishes
  // under an older session (an awaited permission prompt, a late "end" event,
  // a server reply) cleans up after itself and changes nothing else.
  const sessionRef = useRef(0)

  // Beta feature. The server re-checks access on every extraction.
  useEffect(() => {
    let cancelled = false
    getVoiceLogAccess().then(ok => { if (!cancelled) setAllowed(ok) }).catch(() => {})
    return () => { cancelled = true }
  }, [])

  const clearTimers = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current)
    if (stopTimeoutRef.current) clearTimeout(stopTimeoutRef.current)
    timerRef.current = null
    stopTimeoutRef.current = null
  }, [])

  /** Stop the mic and every listener. Handlers are detached first so nothing fires afterwards. */
  const releaseMedia = useCallback(() => {
    clearTimers()
    const rec = recognitionRef.current
    recognitionRef.current = null
    if (rec) {
      rec.onresult = null
      rec.onerror = null
      rec.onend = null
      try { rec.abort() } catch { /* already stopped */ }
    }
    const recorder = recorderRef.current
    recorderRef.current = null
    if (recorder) {
      recorder.ondataavailable = null
      recorder.onstop = null
      if (recorder.state !== 'inactive') {
        try { recorder.stop() } catch { /* already stopped */ }
      }
    }
    streamRef.current?.getTracks().forEach(t => t.stop())
    streamRef.current = null
  }, [clearTimers])

  // Unmount: invalidate the session and release the mic.
  useEffect(() => () => { sessionRef.current++; releaseMedia() }, [releaseMedia])

  const startTimer = useCallback((maxMs: number, onLimit: () => void) => {
    clearTimers()
    const startedAt = Date.now()
    setElapsed(0)
    timerRef.current = setInterval(() => setElapsed(Math.floor((Date.now() - startedAt) / 1000)), 250)
    stopTimeoutRef.current = setTimeout(onLimit, maxMs)
  }, [clearTimers])

  // ── Extraction ─────────────────────────────────────────────────────────────

  const runExtraction = useCallback(async (input: Parameters<typeof extractCoffeeFromVoice>[0]) => {
    const session = sessionRef.current
    const backTo: Phase = input.kind === 'transcript' ? 'review' : 'idle'
    const now = Date.now()
    if (now - lastCallRef.current < COOLDOWN_MS) {
      setError('One moment — try again in a few seconds.')
      setPhase(backTo)
      return
    }
    lastCallRef.current = now
    setError(null)
    setPhase('processing')
    try {
      const result = await extractCoffeeFromVoice(input)
      if (session !== sessionRef.current) return   // closed while waiting: don't touch the form
      if (result.error || !result.data) {
        setError(result.error ?? "Couldn't read that — try again.")
        setPhase(backTo)
        return
      }
      onExtracted(result.data)
      sessionRef.current++
      setOpen(false)
      setPhase('idle')
      setTranscript('')
    } catch {
      if (session !== sessionRef.current) return
      setError('Something went wrong — try again.')
      setPhase(backTo)
    }
  }, [onExtracted])

  // ── Speech recognition path ────────────────────────────────────────────────

  const startListening = useCallback(async (Ctor: SpeechRecognitionCtor, session: number) => {
    const lang = navigator.language || 'en-US'
    const onDevice = await canRecognizeOnDevice(Ctor, lang)
    if (session !== sessionRef.current) return   // closed while checking: never start the mic

    const rec = new Ctor()
    rec.lang = lang
    rec.continuous = true
    rec.interimResults = true
    if (onDevice) rec.processLocally = true

    rec.onresult = (e) => {
      if (session !== sessionRef.current) return
      setTranscript(assembleTranscript(e.results).slice(0, VOICE_TRANSCRIPT_MAX_CHARS))
    }
    rec.onerror = (e) => {
      if (session !== sessionRef.current || e.error === 'aborted') return
      const messages: Record<string, string> = {
        'not-allowed': 'Microphone access was denied — allow it in your browser settings.',
        'service-not-allowed': 'Speech recognition is blocked in this browser.',
        'no-speech': "Didn't catch anything — try again a little closer to the mic.",
        network: "The browser's speech service is unreachable — check your connection.",
        'language-not-supported': "Your language isn't supported for speech recognition here.",
        'audio-capture': 'No microphone found.',
      }
      setError(messages[e.error] ?? 'Speech recognition stopped unexpectedly.')
      if (['service-not-allowed', 'network', 'language-not-supported'].includes(e.error)) setCanRecordInstead(true)
    }
    rec.onend = () => {
      if (session !== sessionRef.current) return
      clearTimers()
      recognitionRef.current = null
      setPhase('review')
    }

    recognitionRef.current = rec
    setEngine(onDevice ? 'on-device' : 'browser')
    setTranscript('')
    setPhase('listening')
    startTimer(LISTEN_MAX_MS, () => recognitionRef.current?.stop())
    try {
      rec.start()
    } catch {
      releaseMedia()
      setError('Could not start listening — try again.')
      setPhase('idle')
    }
  }, [clearTimers, releaseMedia, startTimer])

  // ── Recorded-audio fallback ────────────────────────────────────────────────

  const startRecording = useCallback(async (session: number) => {
    if (!navigator?.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError("Voice input isn't supported in this browser.")
      setPhase('idle')
      return
    }
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch (err) {
      if (session !== sessionRef.current) return
      setError(err instanceof Error && err.name === 'NotAllowedError'
        ? 'Microphone access was denied — allow it in your browser settings.'
        : 'Could not open the microphone.')
      setPhase('idle')
      return
    }
    // Closed while the permission prompt was open: release the mic we were just given.
    if (session !== sessionRef.current) { stream.getTracks().forEach(t => t.stop()); return }

    try {
      streamRef.current = stream
      const mimeType = AUDIO_TYPES.find(t => MediaRecorder.isTypeSupported(t))
      const recorder = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), audioBitsPerSecond: 32_000 })
      const chunks: Blob[] = []
      recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data) }
      recorder.onstop = async () => {
        clearTimers()
        stream.getTracks().forEach(t => t.stop())
        if (streamRef.current === stream) streamRef.current = null
        if (recorderRef.current === recorder) recorderRef.current = null
        if (session !== sessionRef.current) return
        const type = recorder.mimeType || mimeType || 'audio/webm'
        const blob = new Blob(chunks, { type })
        if (blob.size === 0) { setError("Didn't catch anything — try again."); setPhase('idle'); return }
        try {
          const audio = await blobToBase64(blob)
          if (session !== sessionRef.current) return
          await runExtraction({ kind: 'audio', audio, mediaType: type })
        } catch {
          if (session !== sessionRef.current) return
          setError('Could not process the recording.')
          setPhase('idle')
        }
      }
      recorderRef.current = recorder
      setEngine('recorded')
      setPhase('recording')
      recorder.start()
      startTimer(VOICE_AUDIO_MAX_SECONDS * 1000, () => {
        if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
      })
    } catch {
      releaseMedia()
      setError('Could not start recording.')
      setPhase('idle')
    }
  }, [clearTimers, releaseMedia, runExtraction, startTimer])

  // ── Controls ───────────────────────────────────────────────────────────────

  const beginSession = useCallback(() => {
    releaseMedia()
    sessionRef.current++
    setError(null)
    setCanRecordInstead(false)
    setPhase('starting')   // hides the start buttons, so a double tap can't open two sessions
    return sessionRef.current
  }, [releaseMedia])

  const start = useCallback(() => {
    if (phase !== 'idle' && phase !== 'review') return
    const session = beginSession()
    const Ctor = getRecognitionCtor()
    if (Ctor) startListening(Ctor, session)
    else startRecording(session)
  }, [phase, beginSession, startListening, startRecording])

  const recordInstead = useCallback(() => {
    if (phase !== 'review') return
    startRecording(beginSession())
  }, [phase, beginSession, startRecording])

  const stop = useCallback(() => {
    if (phase === 'listening') recognitionRef.current?.stop()
    if (phase === 'recording' && recorderRef.current?.state === 'recording') recorderRef.current.stop()
  }, [phase])

  const close = useCallback(() => {
    sessionRef.current++
    releaseMedia()
    setCanRecordInstead(false)
    setOpen(false)
    setPhase('idle')
    setTranscript('')
    setError(null)
    setEngine(null)
  }, [releaseMedia])

  if (!allowed) return null

  const busy = phase === 'listening' || phase === 'recording'
  const remaining = phase === 'recording' ? Math.max(0, VOICE_AUDIO_MAX_SECONDS - elapsed) : null

  return (
    <>
      <button
        type="button"
        onClick={() => { setOpen(true); setError(null) }}
        title="Describe the coffee by voice (beta)"
        className="h-12 w-12 flex items-center justify-center rounded-full bg-muted text-muted-foreground hover:text-foreground active:scale-95 transition"
      >
        <Mic size={20} />
      </button>

      {open && (
        <div className="fixed inset-0 z-[9999] bg-black/60 panel !p-0 flex items-end md:items-center justify-center" role="dialog" aria-modal="true" aria-label="Voice log">
          <div className="w-full max-w-xl rounded-t-[2rem] md:rounded-[2rem] bg-card border border-border p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground italic flex items-center gap-2">
                <Mic size={14} /> Voice log <span className="text-primary/70">· beta</span>
              </p>
              <button type="button" onClick={close} aria-label="Close voice log" className="h-10 w-10 flex items-center justify-center rounded-full bg-muted text-muted-foreground hover:text-foreground"><X size={18} /></button>
            </div>

            {phase === 'idle' && (
              <p className="text-sm text-muted-foreground leading-relaxed">
                Describe the coffee as you would to a friend: what it is, who roasted it, how you brewed it or where you had it, what it tasted like, a rating out of 10, and whether you&apos;d buy it again.
              </p>
            )}

            {(phase === 'listening' || phase === 'review' || phase === 'processing') && (
              <textarea
                value={transcript}
                onChange={(e) => setTranscript(e.target.value.slice(0, VOICE_TRANSCRIPT_MAX_CHARS))}
                readOnly={phase !== 'review'}
                rows={5}
                placeholder={phase === 'listening' ? 'Listening…' : 'Nothing was heard yet.'}
                aria-label="Transcript"
                className="w-full rounded-2xl bg-muted/30 border border-border p-4 text-sm text-foreground outline-none focus:border-primary resize-none"
              />
            )}

            {phase === 'recording' && (
              <p className="text-sm text-muted-foreground">Recording… {remaining}s left. Tap stop when you&apos;re done.</p>
            )}

            {engine && phase !== 'idle' && (
              <p className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground">{ENGINE_LABEL[engine]}</p>
            )}

            {error && (
              <p className="text-[11px] font-black uppercase tracking-wider text-destructive">{error}</p>
            )}

            <div className="flex gap-3">
              {(phase === 'idle') && (
                <button type="button" onClick={start} className="flex-1 flex items-center justify-center gap-2 rounded-2xl bg-primary text-primary-foreground py-4 text-[11px] font-black uppercase tracking-[0.3em]">
                  <Mic size={16} /> Start talking
                </button>
              )}
              {busy && (
                <button type="button" onClick={stop} className="flex-1 flex items-center justify-center gap-2 rounded-2xl bg-destructive text-destructive-foreground py-4 text-[11px] font-black uppercase tracking-[0.3em]">
                  <Square size={14} /> Stop {phase === 'listening' ? `· ${elapsed}s` : ''}
                </button>
              )}
              {phase === 'review' && canRecordInstead && transcript.trim().length < 3 && (
                <button type="button" onClick={recordInstead} className="flex-1 flex items-center justify-center gap-2 rounded-2xl bg-primary text-primary-foreground py-4 text-[11px] font-black uppercase tracking-[0.3em]">
                  <Mic size={16} /> Record audio instead
                </button>
              )}
              {phase === 'review' && (
                <>
                  <button type="button" onClick={start} className="flex items-center justify-center gap-2 rounded-2xl bg-muted text-foreground px-5 py-4 text-[11px] font-black uppercase tracking-[0.2em]">
                    <Mic size={16} /> Redo
                  </button>
                  <button
                    type="button"
                    disabled={transcript.trim().length < 3}
                    onClick={() => runExtraction({ kind: 'transcript', transcript })}
                    className="flex-1 flex items-center justify-center gap-2 rounded-2xl bg-primary text-primary-foreground py-4 text-[11px] font-black uppercase tracking-[0.3em] disabled:opacity-40"
                  >
                    <Wand2 size={16} /> Fill the form
                  </button>
                </>
              )}
              {phase === 'starting' && (
                <div className="flex-1 flex items-center justify-center gap-2 rounded-2xl bg-muted py-4 text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">
                  <Loader2 size={16} className="animate-spin" /> Starting…
                </div>
              )}
              {phase === 'processing' && (
                <div className="flex-1 flex items-center justify-center gap-2 rounded-2xl bg-muted py-4 text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground">
                  <Loader2 size={16} className="animate-spin" /> Filling the form…
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
