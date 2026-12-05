import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { apiClient } from '../api/client'
import type { AppTheme } from '../constants/siteConfig'
import { useAuth } from './AuthContext'

const THEME_STORAGE_KEY = 'recussist_theme_preference'
const VALID_THEMES = new Set<AppTheme>([
  'midnight-black',
  'navy-blue',
  'emerald-green',
  'bright-white',
])

interface ThemeContextValue {
  theme: AppTheme
  setTheme: (next: AppTheme) => Promise<void>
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
  const { user, isAuthenticated, refreshUser } = useAuth()
  const [theme, setThemeState] = useState<AppTheme>(resolveInitialTheme)
  const [savingTheme, setSavingTheme] = useState(false)

  // Apply data-theme attribute cleanly on root HTML element
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  }, [theme])

  // Sync persisted Oracle theme preference whenever authenticated user loads
  useEffect(() => {
    const serverTheme = user?.profile?.theme_preference as AppTheme | undefined
    if (isAuthenticated && serverTheme && VALID_THEMES.has(serverTheme)) {
      setThemeState(serverTheme)
    }
  }, [isAuthenticated, user?.profile?.theme_preference])

  const setTheme = useCallback(
    async (next: AppTheme) => {
      if (!VALID_THEMES.has(next)) return
      setThemeState(next)
      localStorage.setItem(THEME_STORAGE_KEY, next)

      if (isAuthenticated) {
        setSavingTheme(true)
        try {
          await apiClient.put('/users/theme', { theme_preference: next })
          await refreshUser()
        } catch {
          // Local preference remains applied if background sync fails
        } finally {
          setSavingTheme(false)
        }
      }
    },
    [isAuthenticated, refreshUser]
  )

  return (
    <ThemeContext.Provider value={{ theme, setTheme, savingTheme }}>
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
