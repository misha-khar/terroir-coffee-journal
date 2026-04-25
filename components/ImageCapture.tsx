'use client'

import { useRef, useState, useCallback, useEffect } from 'react'
import { Camera, Upload, X, Loader2 } from 'lucide-react'
import { extractCoffeeFromImage, type ExtractedCoffeeData } from '@/app/actions/image-extract'

interface ImageCaptureProps {
  onExtracted: (data: ExtractedCoffeeData) => void
}

const MAX_FILE_SIZE = 20 * 1024 * 1024
const CANVAS_MAX_PX = 1024
const COOLDOWN_MS   = 5_000

function validateFile(file: File): void {
  if (!file.type.startsWith('image/')) throw new Error('Not an image file')
  if (file.size > MAX_FILE_SIZE) throw new Error('File too large — please use a photo under 20 MB')
}

function toBase64(canvas: HTMLCanvasElement): string {
  return canvas.toDataURL('image/jpeg', 0.85).split(',')[1]
}

function scaleCanvas(src: HTMLImageElement | HTMLVideoElement): HTMLCanvasElement {
  const w = src instanceof HTMLVideoElement ? src.videoWidth  : src.naturalWidth
  const h = src instanceof HTMLVideoElement ? src.videoHeight : src.naturalHeight
  const scale = Math.min(1, CANVAS_MAX_PX / Math.max(w, h))
  const canvas = document.createElement('canvas')
  canvas.width  = Math.round(w * scale)
  canvas.height = Math.round(h * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context unavailable in this browser')
  ctx.drawImage(src, 0, 0, canvas.width, canvas.height)
  return canvas
}

async function compressFile(file: File): Promise<string> {
  validateFile(file)
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      URL.revokeObjectURL(url)
      try { resolve(toBase64(scaleCanvas(img))) } catch (e) { reject(e) }
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not decode image — file may be corrupted')) }
    img.src = url
  })
}

export default function ImageCapture({ onExtracted }: ImageCaptureProps) {
  const uploadRef   = useRef<HTMLInputElement>(null)
  const videoRef    = useRef<HTMLVideoElement>(null)
  const streamRef   = useRef<MediaStream | null>(null)
  const lastCallRef = useRef<number>(0)

  const [isLoading,  setIsLoading]  = useState(false)
  const [showCamera, setShowCamera] = useState(false)
  const [error,      setError]      = useState<string | null>(null)

  // ── Stream lifecycle ──────────────────────────────────────────────────────

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach(t => t.stop())
    streamRef.current = null
  }, [])

  useEffect(() => () => stopStream(), [stopStream])

  // Assign stream to video element once the modal renders
  useEffect(() => {
    if (showCamera && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current
    }
  }, [showCamera])

  // ── Core extraction call (shared between camera and upload paths) ─────────

  const runExtraction = useCallback(async (b64Images: string[]) => {
    const now = Date.now()
    if (now - lastCallRef.current < COOLDOWN_MS) return
    lastCallRef.current = now

    setError(null)
    setIsLoading(true)
    try {
      const result = await extractCoffeeFromImage(b64Images)
      if (result.error || !result.data) {
        setError(result.error ?? 'Could not read the image.')
      } else {
        onExtracted(result.data)
      }
    } catch {
      setError('Something went wrong — try again.')
    } finally {
      setIsLoading(false)
    }
  }, [onExtracted])

  // ── Camera path ───────────────────────────────────────────────────────────

  const openCamera = useCallback(async () => {
    setError(null)

    // Graceful fallback for browsers without getUserMedia (or plain HTTP)
    if (!navigator?.mediaDevices?.getUserMedia) {
      uploadRef.current?.click()
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
      })
      streamRef.current = stream
      setShowCamera(true)
    } catch (err) {
      if (err instanceof Error) {
        if (err.name === 'NotAllowedError') {
          setError('Camera access denied — tap the upload button to choose from your library.')
        } else if (err.name === 'NotFoundError') {
          setError('No camera found — tap the upload button instead.')
        } else {
          setError('Could not open camera — tap the upload button instead.')
        }
      }
    }
  }, [])

  const capturePhoto = useCallback(() => {
    if (!videoRef.current) return
    try {
      const b64 = toBase64(scaleCanvas(videoRef.current))
      stopStream()
      setShowCamera(false)
      runExtraction([b64])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to capture photo.')
      stopStream()
      setShowCamera(false)
    }
  }, [stopStream, runExtraction])

  const dismissCamera = useCallback(() => {
    stopStream()
    setShowCamera(false)
  }, [stopStream])

  // ── Upload path ───────────────────────────────────────────────────────────

  const handleUploadFiles = useCallback(async (files: FileList | null) => {
    if (!files || files.length === 0) return
    setError(null)
    let compressed: string[]
    try {
      compressed = await Promise.all(Array.from(files).slice(0, 2).map(compressFile))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process image.')
      return
    } finally {
      if (uploadRef.current) uploadRef.current.value = ''
    }
    runExtraction(compressed)
  }, [runExtraction])

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <>
      <div className="relative flex items-center gap-1">
        {/* Camera — opens getUserMedia viewfinder */}
        <button
          type="button"
          disabled={isLoading}
          onClick={openCamera}
          title="Take photo with camera"
          className="h-12 w-12 flex items-center justify-center rounded-full bg-muted text-muted-foreground/40 hover:text-foreground active:scale-95 transition-all disabled:opacity-50"
        >
          {isLoading
            ? <Loader2 size={20} className="animate-spin" />
            : <Camera size={20} />
          }
        </button>

        {/* Upload — opens file picker (supports multiple files) */}
        <button
          type="button"
          disabled={isLoading}
          onClick={() => { setError(null); uploadRef.current?.click() }}
          title="Upload image from library"
          className="h-12 w-12 flex items-center justify-center rounded-full bg-muted text-muted-foreground/40 hover:text-foreground active:scale-95 transition-all disabled:opacity-50"
        >
          <Upload size={18} />
        </button>

        {/* Error tooltip */}
        {error && (
          <p className="absolute right-0 top-full mt-2 w-56 text-[9px] font-black uppercase tracking-wider text-destructive bg-card border border-destructive/20 rounded-xl px-3 py-2 shadow-lg z-50 text-right leading-relaxed">
            {error}
          </p>
        )}
      </div>

      {/* Hidden file input — no capture attr so iOS shows full sheet incl. library */}
      <input
        ref={uploadRef}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        onChange={e => handleUploadFiles(e.target.files)}
        aria-label="Upload coffee bag image"
      />

      {/* Full-screen camera viewfinder */}
      {showCamera && (
        <div className="fixed inset-0 z-[9999] bg-black flex flex-col">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="flex-1 w-full object-cover"
          />
          <div className="flex items-center justify-between px-8 py-8 bg-black">
            {/* Cancel */}
            <button
              type="button"
              onClick={dismissCamera}
              className="h-14 w-14 flex items-center justify-center rounded-full bg-white/10 text-white active:bg-white/20 transition-colors"
            >
              <X size={24} />
            </button>

            {/* Shutter */}
            <button
              type="button"
              onClick={capturePhoto}
              aria-label="Capture photo"
              className="h-20 w-20 rounded-full bg-white border-[5px] border-white/40 shadow-2xl active:scale-95 transition-transform"
            />

            {/* Spacer keeps shutter centred */}
            <div className="h-14 w-14" aria-hidden />
          </div>
        </div>
      )}
    </>
  )
}
