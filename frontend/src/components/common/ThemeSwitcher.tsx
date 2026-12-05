import React from 'react'
import { Leaf, Moon, Sun, Waves } from 'lucide-react'
import { THEME_OPTIONS, type AppTheme } from '../../constants/siteConfig'
import { useTheme } from '../../context/ThemeContext'

interface Props {
  compact?: boolean
}

function renderThemeIcon(themeId: AppTheme) {
  switch (themeId) {
    case 'midnight-black':
      return <Moon className="h-3.5 w-3.5 shrink-0" />
    case 'navy-blue':
      return <Waves className="h-3.5 w-3.5 shrink-0" />
    case 'emerald-green':
      return <Leaf className="h-3.5 w-3.5 shrink-0" />
    case 'bright-white':
    default:
      return <Sun className="h-3.5 w-3.5 shrink-0" />
  }
}

export const ThemeSwitcher: React.FC<Props> = ({ compact = false }) => {
  const { theme, cycleTheme } = useTheme()
  const idx = THEME_OPTIONS.findIndex((t) => t.id === theme)
  const current = idx >= 0 ? THEME_OPTIONS[idx] : THEME_OPTIONS[0]
  const next = THEME_OPTIONS[(idx + 1) % THEME_OPTIONS.length]

  return (
    <button
      type="button"
      onClick={cycleTheme}
      aria-label={`Current theme: ${current.label}. Tap to switch to ${next.label}.`}
      title={`Current: ${current.label} — Click to switch to ${next.label}`}
      className={`group inline-flex items-center gap-2 rounded-xl border font-semibold transition-all duration-200 active:scale-95 hover:opacity-90 ${
        compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-xs'
      }`}
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
        color: 'var(--text-primary)',
      }}
    >
      <span
        key={`swatch-${current.id}`}
        className="h-3 w-3 rounded-full border border-slate-400/50 shrink-0 transition-colors duration-200"
        style={{ backgroundColor: current.swatch }}
      />
      <span
        key={`icon-${current.id}`}
        className="inline-flex items-center animate-theme-switch"
        style={{ color: 'var(--accent-primary)' }}
      >
        {renderThemeIcon(current.id)}
      </span>
      <span className="whitespace-nowrap">{current.label}</span>
    </button>
  )
}
