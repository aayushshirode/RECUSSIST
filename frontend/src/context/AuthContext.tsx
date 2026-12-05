import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { authApi } from '../api/auth'
import { registerUnauthorizedHandler, tokenStorage } from '../api/client'
import type { AuthTokensResponse, User } from '../types'

interface AuthContextValue {
  user: User | null
  isLoading: boolean
  isAuthenticated: boolean
  applyAuthResponse: (resp: AuthTokensResponse, rememberMe?: boolean) => void
  refreshUser: () => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const refreshUser = useCallback(async () => {
    const token = tokenStorage.getAccess()
    if (!token) {
      setUser(null)
      setIsLoading(false)
      return
    }
    try {
      const me = await authApi.getMe()
      setUser(me)
    } catch {
      tokenStorage.clear()
      setUser(null)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      setUser(null)
    })
    refreshUser()
  }, [refreshUser])

  const applyAuthResponse = useCallback(
    (resp: AuthTokensResponse, rememberMe?: boolean) => {
      if (resp.access_token && resp.refresh_token) {
        tokenStorage.setTokens(resp.access_token, resp.refresh_token, rememberMe)
      }
      if (resp.user) {
        setUser(resp.user)
      }
    },
    []
  )

  const logout = useCallback(async () => {
    try {
      if (tokenStorage.getAccess()) {
        await authApi.logout()
      }
    } catch {
      // Clear local storage tokens even if server call fails
    } finally {
      tokenStorage.clear()
      setUser(null)
    }
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: Boolean(user),
        applyAuthResponse,
        refreshUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return ctx
}
