import React, { useState } from 'react'
import { Check, Palette } from 'lucide-react'
import { THEME_OPTIONS, type AppTheme } from '../../constants/siteConfig'
import { useTheme } from '../../context/ThemeContext'

interface Props {
  compact?: boolean
}

export const ThemeSwitcher: React.FC<Props> = ({ compact = false }) => {
  const { theme, setTheme } = useTheme()
  const [open, setOpen] = useState(false)
  const current = THEME_OPTIONS.find((t) => t.id === theme) || THEME_OPTIONS[0]

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Switch theme"
        className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition hover:opacity-90"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        <span
          className="h-3.5 w-3.5 rounded-full border border-slate-400/50 shrink-0"
          style={{ backgroundColor: current.swatch }}
        />
        {!compact && <span className="hidden sm:inline">{current.label}</span>}
        <Palette className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div
            className="absolute right-0 z-50 mt-2 w-60 rounded-2xl border p-2 shadow-xl animate-page-enter"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <p
              className="px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider"
              style={{ color: 'var(--text-muted)' }}
            >
              Appearance Theme
            </p>
            <div className="space-y-1">
              {THEME_OPTIONS.map((opt) => {
                const active = opt.id === theme
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setTheme(opt.id as AppTheme)
                      setOpen(false)
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs transition"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-4 w-4 rounded-full border border-slate-400/60 shrink-0"
                        style={{ backgroundColor: opt.swatch }}
                      />
                      <div>
                        <p className="font-semibold">{opt.label}</p>
                        <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                          {opt.description}
                        </p>
                      </div>
                    </div>
                    {active && <Check className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />}
                  </button>
                )
              })}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
