import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'

// The link preview for the-coffee-journal.com (iMessage, Slack, social).
export const alt = 'Terroir — The Coffee Journal'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

// The default theme's colours (globals.css), as hex for the image renderer.
const INK = '#0f172b'
const PAPER = '#ffffff'
const MUTED = '#62748e'

// Geist, the app's own typeface (OFL, see assets/og-fonts/OFL-LICENSE.txt).
const font = (file: string) => readFile(join(process.cwd(), 'assets/og-fonts', file))

export default async function OpengraphImage() {
  const [black, bold, medium] = await Promise.all([
    font('Geist-BlackItalic.ttf'), font('Geist-Bold.ttf'), font('Geist-Medium.ttf'),
  ])
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: PAPER, padding: '72px 88px', color: INK, fontFamily: 'Geist' }}>
        <div style={{ display: 'flex', fontSize: 26, fontWeight: 700, letterSpacing: 8, textTransform: 'uppercase', color: MUTED }}>
          The Coffee Journal
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', fontSize: 210, fontWeight: 900, fontStyle: 'italic', letterSpacing: -10, lineHeight: 0.9, textTransform: 'uppercase', marginLeft: -8 }}>
            Terroir
          </div>
          <div style={{ display: 'flex', marginTop: 32, fontSize: 40, fontWeight: 500, lineHeight: 1.3, maxWidth: 920 }}>
            Log every cup, learn your palate, and find your next favorite.
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: `3px solid ${INK}`, paddingTop: 26, fontSize: 24, fontWeight: 700, letterSpacing: 3, textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
          <span>the-coffee-journal.com</span>
          <span style={{ color: MUTED }}>Specialty coffee journal</span>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: 'Geist', data: black, weight: 900, style: 'italic' },
        { name: 'Geist', data: bold, weight: 700, style: 'normal' },
        { name: 'Geist', data: medium, weight: 500, style: 'normal' },
      ],
    },
  )
}
