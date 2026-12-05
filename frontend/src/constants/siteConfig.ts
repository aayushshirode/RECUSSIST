export type AppTheme = 'midnight-black' | 'navy-blue' | 'emerald-green' | 'bright-white'

/**
 * Exact cyclic theme transition order:
 * Midnight Black -> Navy Blue -> Emerald Green -> Bright White -> Midnight Black
 */
export const THEME_OPTIONS: Array<{
  id: AppTheme
  label: string
  swatch: string
  description: string
}> = [
  {
    id: 'midnight-black',
    label: 'Midnight Black',
    swatch: '#090A0F',
    description: 'High-contrast dark charcoal studio',
  },
  {
    id: 'navy-blue',
    label: 'Navy Blue',
    swatch: '#0D1B36',
    description: 'Deep professional navy surfaces',
  },
  {
    id: 'emerald-green',
    label: 'Emerald Green',
    swatch: '#064E3B',
    description: 'Deep emerald surfaces with crisp green accents',
  },
  {
    id: 'bright-white',
    label: 'Bright White',
    swatch: '#FFFFFF',
    description: 'Clean white canvas with crisp navy accents',
  },
]

export interface SiteConfig {
  brand_name: string
  tagline: string
  owner_name: string | null
  contact_email: string | null
  contact_phone: string | null
  copyright_text: string
}

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  brand_name: 'Recussist',
  tagline: 'Build Smarter. Score Higher. Get Hired.',
  owner_name: import.meta.env.VITE_OWNER_NAME || null,
  contact_email: import.meta.env.VITE_CONTACT_EMAIL || null,
  contact_phone: import.meta.env.VITE_CONTACT_PHONE || '+91 78218 94135',
  copyright_text: '© 2026 Recussist. All Rights Reserved.',
}
