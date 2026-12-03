// Define the structure for type safety
export interface ArchiveTheme {
  id: string
  name: string
  previewClass: string // Tailwind class for the color dot
}

export const ARCHIVE_THEMES: ArchiveTheme[] = [
  { id: 'default', name: 'Vault', previewClass: 'bg-zinc-900' },
  { id: 'cortado', name: 'Cortado', previewClass: 'bg-[#5c4033]' },
  { id: 'nordic', name: 'Nordic', previewClass: 'bg-[#4a5568]' },
  { id: 'forest', name: 'Forest', previewClass: 'bg-[#4c6b5b]' },
  { id: 'midnight', name: 'Midnight', previewClass: 'bg-black' },
  // To add a theme: add a line here, add its id to THEME_IDS in
  // lib/profile-settings.ts, and widen the profiles_theme_valid DB check.
  // { id: 'espresso', name: 'Espresso', previewClass: 'bg-[#2c1e1a]' },
]