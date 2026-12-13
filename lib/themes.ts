// Define the structure for type safety
export interface ArchiveTheme {
  id: string
  name: string
  previewClass: string // Tailwind class for the color dot
  /** Browser top-bar colour (<meta name="theme-color">): the theme's tinted
   *  white, matching the sticky top nav on the main pages. */
  barColor: string
}

export const ARCHIVE_THEMES: ArchiveTheme[] = [
  { id: 'default', name: 'Vault', previewClass: 'bg-zinc-900', barColor: '#ffffff' },
  { id: 'cortado', name: 'Cortado', previewClass: 'bg-[#5c4033]', barColor: '#fffefa' },
  { id: 'nordic', name: 'Nordic', previewClass: 'bg-[#4a5568]', barColor: '#fcffff' },
  { id: 'forest', name: 'Forest', previewClass: 'bg-[#4c6b5b]', barColor: '#fcfffd' },
  { id: 'midnight', name: 'Midnight', previewClass: 'bg-black', barColor: '#ffffff' },
  // To add a theme: add a line here, add its id to THEME_IDS in
  // lib/profile-settings.ts, and widen the profiles_theme_valid DB check.
  // { id: 'espresso', name: 'Espresso', previewClass: 'bg-[#2c1e1a]', barColor: '#ffffff' },
]