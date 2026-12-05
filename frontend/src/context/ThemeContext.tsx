import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { apiClient } from '../api/client'
import { THEME_OPTIONS, type AppTheme } from '../constants/siteConfig'
import { useAuth } from './AuthContext'

const THEME_STORAGE_KEY = 'recussist_theme_preference'
const VALID_THEMES = new Set<AppTheme>(THEME_OPTIONS.map((t) => t.id))

interface ThemeContextValue {
  theme: AppTheme
  setTheme: (next: AppTheme) => Promise<void>
  cycleTheme: () => Promise<void>
  savingTheme: boolean
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined)

function resolveInitialTheme(): AppTheme {
  const saved = localStorage.getItem(THEME_STORAGE_KEY) as AppTheme | null
  if (saved && VALID_THEMES.has(saved)) {
    return saved
  }
  return 'bright-white'
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isAuthenticated } = useAuth()
  const [theme, setThemeState] = useState<AppTheme>(resolveInitialTheme)
  const [savingTheme, setSavingTheme] = useState(false)
  const syncSeqRef = useRef(0)
  const lastUserIdRef = useRef<number | null>(null)

  // Apply data-theme attribute cleanly on root HTML element and persist locally
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  }, [theme])

  // Sync persisted Oracle theme preference when user signs in or account loads
  useEffect(() => {
    if (!isAuthenticated || !user) {
      lastUserIdRef.current = null
      return
    }
    const serverTheme = user.profile?.theme_preference as AppTheme | undefined
    if (
      lastUserIdRef.current !== user.id &&
      serverTheme &&
      VALID_THEMES.has(serverTheme)
    ) {
      lastUserIdRef.current = user.id
      setThemeState(serverTheme)
    }
  }, [isAuthenticated, user])

  const setTheme = useCallback(
    async (next: AppTheme) => {
      if (!VALID_THEMES.has(next)) return
      const seq = ++syncSeqRef.current
      setThemeState(next)
      localStorage.setItem(THEME_STORAGE_KEY, next)

      if (isAuthenticated) {
        setSavingTheme(true)
        try {
          await apiClient.put('/users/theme', { theme_preference: next })
        } catch {
          // Local preference remains applied even if network call fails
        } finally {
          if (seq === syncSeqRef.current) {
            setSavingTheme(false)
          }
        }
      }
    },
    [isAuthenticated]
  )

  const cycleTheme = useCallback(async () => {
    const idx = THEME_OPTIONS.findIndex((t) => t.id === theme)
    const nextIdx = idx === -1 ? 0 : (idx + 1) % THEME_OPTIONS.length
    await setTheme(THEME_OPTIONS[nextIdx].id)
  }, [theme, setTheme])

  return (
    <ThemeContext.Provider value={{ theme, setTheme, cycleTheme, savingTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider')
  }
  return ctx
}
