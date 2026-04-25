'use client'

import { useRef, useState, useCallback } from 'react'
import { Camera, Loader2 } from 'lucide-react'
import { extractCoffeeFromImage, type ExtractedCoffeeData } from '@/app/actions/image-extract'

interface ImageCaptureProps {
  onExtracted: (data: ExtractedCoffeeData) => void
}

const MAX_FILE_SIZE  = 20 * 1024 * 1024  // 20 MB — reject before loading into memory
const CANVAS_MAX_PX  = 1024
const COOLDOWN_MS    = 5_000             // 5s client-side guard between calls

// Fix #6 + #7: validate type and size before trying to decode
function validateFile(file: File): void {
  if (!file.type.startsWith('image/')) {
    throw new Error(`Not an image file (got ${file.type || 'unknown type'})`)
  }
  if (file.size > MAX_FILE_SIZE) {
    throw new Error('File too large — please use a photo under 20 MB')
  }
}

async function compressImage(file: File): Promise<string> {
  validateFile(file)
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)

    img.onload = () => {
      URL.revokeObjectURL(url)

      const scale = Math.min(1, CANVAS_MAX_PX / Math.max(img.width, img.height))
      const canvas = document.createElement('canvas')
      canvas.width  = Math.round(img.width  * scale)
      canvas.height = Math.round(img.height * scale)

      // Fix #5: check for null instead of using non-null assertion
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        reject(new Error('Canvas 2D context unavailable in this browser'))
        return
      }

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      // Return raw base64 without the data: prefix — action expects this format
      resolve(canvas.toDataURL('image/jpeg', 0.85).split(',')[1])
    }

    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Could not decode image — file may be corrupted'))
    }

    img.src = url
  })
}

export default function ImageCapture({ onExtracted }: ImageCaptureProps) {
  const inputRef      = useRef<HTMLInputElement>(null)
  const lastCallRef   = useRef<number>(0)          // Fix #9: track last call time
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError]         = useState<string | null>(null)

  const handleFiles = useCallback(async (files: FileList | null) => {
    if (!files || files.length === 0) return

    // Fix #9: client-side cooldown guard
    const now = Date.now()
    if (now - lastCallRef.current < COOLDOWN_MS) return
    lastCallRef.current = now

    setError(null)
    setIsLoading(true)

    try {
      const selected = Array.from(files).slice(0, 2)

      // Fix #8: catch compression errors individually for a specific message
      let compressed: string[]
      try {
        compressed = await Promise.all(selected.map(compressImage))
      } catch (compressionErr) {
        setError(compressionErr instanceof Error ? compressionErr.message : 'Failed to process image.')
        return
      }

      const result = await extractCoffeeFromImage(compressed)
      if (result.error || !result.data) {
        setError(result.error ?? 'Could not read the image.')
        return
      }
      onExtracted(result.data)
    } catch {
      setError('Something went wrong — try again.')
    } finally {
      setIsLoading(false)
      // Clear input so the same file can be re-selected if needed
      if (inputRef.current) inputRef.current.value = ''
    }
  }, [onExtracted])

  return (
    <div className="relative">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        onChange={e => handleFiles(e.target.files)}
        aria-label="Scan coffee bag"
      />
      <button
        type="button"
        disabled={isLoading}
        onClick={() => { setError(null); inputRef.current?.click() }}
        title={isLoading ? 'Reading bag...' : 'Scan coffee bag to auto-fill'}
        className="h-12 w-12 flex items-center justify-center rounded-full bg-muted text-muted-foreground/40 hover:text-foreground active:scale-95 transition-all disabled:opacity-50"
      >
        {isLoading
          ? <Loader2 size={20} className="animate-spin" />
          : <Camera size={20} />
        }
      </button>
      {error && (
        <p className="absolute right-0 top-full mt-2 w-52 text-[9px] font-black uppercase tracking-wider text-destructive bg-card border border-destructive/20 rounded-xl px-3 py-2 shadow-lg z-50 text-right leading-relaxed">
          {error}
        </p>
      )}
    </div>
  )
}
