import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios'

const ACCESS_KEY = 'recussist_access_token'
const REFRESH_KEY = 'recussist_refresh_token'
const REMEMBER_KEY = 'recussist_remember_me'

let unauthorizedListener: (() => void) | null = null

export function registerUnauthorizedHandler(cb: () => void) {
  unauthorizedListener = cb
}

function getPreferredStorage(): Storage {
  return localStorage.getItem(REMEMBER_KEY) === 'true' ? localStorage : sessionStorage
}

export const tokenStorage = {
  getAccess: () =>
    sessionStorage.getItem(ACCESS_KEY) || localStorage.getItem(ACCESS_KEY),
  getRefresh: () =>
    sessionStorage.getItem(REFRESH_KEY) || localStorage.getItem(REFRESH_KEY),
  setRememberMe: (remember: boolean) => {
    if (remember) {
      localStorage.setItem(REMEMBER_KEY, 'true')
    } else {
      localStorage.removeItem(REMEMBER_KEY)
    }
  },
  isRememberMe: () => localStorage.getItem(REMEMBER_KEY) === 'true',
  setTokens: (access: string, refresh: string, remember?: boolean) => {
    if (typeof remember === 'boolean') {
      tokenStorage.setRememberMe(remember)
    }
    sessionStorage.removeItem(ACCESS_KEY)
    sessionStorage.removeItem(REFRESH_KEY)
    localStorage.removeItem(ACCESS_KEY)
    localStorage.removeItem(REFRESH_KEY)
    const store = getPreferredStorage()
    store.setItem(ACCESS_KEY, access)
    store.setItem(REFRESH_KEY, refresh)
  },
  clear: () => {
    sessionStorage.removeItem(ACCESS_KEY)
    sessionStorage.removeItem(REFRESH_KEY)
    localStorage.removeItem(ACCESS_KEY)
    localStorage.removeItem(REFRESH_KEY)
  },
}

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
})

let refreshPromise: Promise<string | null> | null = null

async function performTokenRefresh(): Promise<string | null> {
  const refresh = tokenStorage.getRefresh()
  if (!refresh) return null
  try {
    const resp = await axios.post(
      `${import.meta.env.VITE_API_BASE_URL || '/api/v1'}/auth/refresh`,
      { refresh_token: refresh }
    )
    const { access_token, refresh_token } = resp.data
    if (access_token && refresh_token) {
      tokenStorage.setTokens(access_token, refresh_token)
      return access_token
    }
    return null
  } catch {
    tokenStorage.clear()
    if (unauthorizedListener) unauthorizedListener()
    return null
  }
}

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = tokenStorage.getAccess()
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & {
      _retry?: boolean
    }
    const status = error.response?.status
    const isAuthRoute =
      originalRequest?.url?.includes('/auth/login') ||
      originalRequest?.url?.includes('/auth/refresh') ||
      originalRequest?.url?.includes('/auth/register')

    if (status === 401 && originalRequest && !originalRequest._retry && !isAuthRoute) {
      originalRequest._retry = true
      if (!refreshPromise) {
        refreshPromise = performTokenRefresh().finally(() => {
          refreshPromise = null
        })
      }
      const nextToken = await refreshPromise
      if (nextToken && originalRequest.headers) {
        originalRequest.headers.Authorization = `Bearer ${nextToken}`
        return apiClient(originalRequest)
      }
      tokenStorage.clear()
      if (unauthorizedListener) unauthorizedListener()
    }
    return Promise.reject(error)
  }
)

export function extractApiError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status
    const data = error.response?.data as
      | {
          error?: {
            message?: string
            details?: { fields?: Array<{ field: string; message: string }> }
          }
          detail?: string
        }
      | undefined

    if (data?.error?.details?.fields?.length) {
      return data.error.details.fields.map((f) => `${f.field}: ${f.message}`).join(' | ')
    }
    if (data?.error?.message) return data.error.message
    if (data?.detail) return data.detail

    if (!error.response) {
      return 'Unable to reach the RECUSSIST backend service. Please verify the API server is running.'
    }
    if (status === 503) {
      return 'Backend service is temporarily unavailable. Ensure FastAPI and Oracle XE are running.'
    }
    if (status && status >= 500) {
      return 'The server encountered an error processing your request. Please try again shortly.'
    }
    if (error.message) return error.message
  }
  return 'An unexpected error occurred. Please try again.'
}
