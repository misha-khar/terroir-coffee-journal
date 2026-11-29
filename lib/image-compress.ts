// Browser-only helpers to shrink a photo to a JPEG the AI actions accept.
// Shared by the log form's photo scan and the "Will I like it?" check.

export const IMAGE_MAX_FILE_SIZE = 20 * 1024 * 1024
export const IMAGE_CANVAS_MAX_PX = 1024

function validateFile(file: File): void {
  if (!file.type.startsWith('image/')) throw new Error('Not an image file')
  if (file.size > IMAGE_MAX_FILE_SIZE) throw new Error('File too large — please use a photo under 20 MB')
}

export function canvasToBase64(canvas: HTMLCanvasElement): string {
  return canvas.toDataURL('image/jpeg', 0.85).split(',')[1]
}

export function scaleCanvas(src: HTMLImageElement | HTMLVideoElement): HTMLCanvasElement {
  const w = src instanceof HTMLVideoElement ? src.videoWidth  : src.naturalWidth
  const h = src instanceof HTMLVideoElement ? src.videoHeight : src.naturalHeight
  const scale = Math.min(1, IMAGE_CANVAS_MAX_PX / Math.max(w, h))
  const canvas = document.createElement('canvas')
  canvas.width  = Math.round(w * scale)
  canvas.height = Math.round(h * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context unavailable in this browser')
  ctx.drawImage(src, 0, 0, canvas.width, canvas.height)
  return canvas
}

/** Decode, downscale to ≤1024px and re-encode as JPEG. Returns raw base64 (no data: prefix). */
export async function compressImageFile(file: File): Promise<string> {
  validateFile(file)
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      URL.revokeObjectURL(url)
      try { resolve(canvasToBase64(scaleCanvas(img))) } catch (e) { reject(e) }
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not decode image — file may be corrupted')) }
    img.src = url
  })
}
