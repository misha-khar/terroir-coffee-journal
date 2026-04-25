'use client'

import { useRef, useState } from 'react'
import { Camera, Loader2 } from 'lucide-react'
import { extractCoffeeFromImage, type ExtractedCoffeeData } from '@/app/actions/image-extract'

interface ImageCaptureProps {
  onExtracted: (data: ExtractedCoffeeData) => void
}

async function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      URL.revokeObjectURL(url)
      const MAX = 1024
      const scale = Math.min(1, MAX / Math.max(img.width, img.height))
      const canvas = document.createElement('canvas')
      canvas.width  = Math.round(img.width  * scale)
      canvas.height = Math.round(img.height * scale)
      canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
      // Return raw base64 without the data: prefix — action expects this format
      resolve(canvas.toDataURL('image/jpeg', 0.85).split(',')[1])
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Failed to load image')) }
    img.src = url
  })
}

export default function ImageCapture({ onExtracted }: ImageCaptureProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    setError(null)
    setIsLoading(true)
    try {
      const selected = Array.from(files).slice(0, 2)
      const compressed = await Promise.all(selected.map(compressImage))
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
  }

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
