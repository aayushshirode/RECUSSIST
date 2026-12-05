import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios'

const ACCESS_KEY = 'recussist_access_token'
const REFRESH_KEY = 'recussist_refresh_token'

export const tokenStorage = {
  getAccess: () => sessionStorage.getItem(ACCESS_KEY),
  getRefresh: () => sessionStorage.getItem(REFRESH_KEY),
  setTokens: (access: string, refresh: string) => {
    sessionStorage.setItem(ACCESS_KEY, access)
    sessionStorage.setItem(REFRESH_KEY, refresh)
  },
  clear: () => {
    sessionStorage.removeItem(ACCESS_KEY)
    sessionStorage.removeItem(REFRESH_KEY)
  },
}

export const apiClient = axios.create({
  baseURL: '/api/v1',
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
    const resp = await axios.post('/api/v1/auth/refresh', {
      refresh_token: refresh,
    })
    const { access_token, refresh_token } = resp.data
    if (access_token && refresh_token) {
      tokenStorage.setTokens(access_token, refresh_token)
      return access_token
    }
    return null
  } catch {
    tokenStorage.clear()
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
    }
    return Promise.reject(error)
  }
)

export function extractApiError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | { error?: { message?: string; details?: { fields?: Array<{ field: string; message: string }> } }; detail?: string }
      | undefined
    if (data?.error?.details?.fields?.length) {
      return data.error.details.fields.map((f) => `${f.field}: ${f.message}`).join(' | ')
    }
    if (data?.error?.message) return data.error.message
    if (data?.detail) return data.detail
    if (error.message) return error.message
  }
  return 'An unexpected error occurred. Please try again.'
}
