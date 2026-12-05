import { apiClient } from './client'
import type { AuthTokensResponse, OtpChallenge, User } from '../types'

export interface RegistrationStep1Data {
  full_name: string
  email: string
  date_of_birth: string
  country_code: string
  mobile_number: string
  occupation: string
  profession: string
  specialization: string
}

export const authApi = {
  requestRegistrationOtp: async (payload: RegistrationStep1Data): Promise<OtpChallenge> => {
    const { data } = await apiClient.post<OtpChallenge>('/auth/register/request-otp', payload)
    return data
  },

  resendRegistrationOtp: async (challenge_token: string): Promise<OtpChallenge> => {
    const { data } = await apiClient.post<OtpChallenge>('/auth/register/resend-otp', {
      challenge_token,
    })
    return data
  },

  verifyRegistrationOtp: async (
    challenge_token: string,
    otp_code: string
  ): Promise<{ verified: boolean; registration_token: string; masked_mobile: string }> => {
    const { data } = await apiClient.post('/auth/register/verify-otp', {
      challenge_token,
      otp_code,
    })
    return data
  },

  completeRegistration: async (
    payload: RegistrationStep1Data & {
      registration_token: string
      password: string
      confirm_password: string
    }
  ): Promise<AuthTokensResponse> => {
    const { data } = await apiClient.post<AuthTokensResponse>('/auth/register/complete', payload)
    return data
  },

  login: async (identifier: string, password: string): Promise<AuthTokensResponse> => {
    const { data } = await apiClient.post<AuthTokensResponse>('/auth/login', {
      identifier,
      password,
    })
    return data
  },

  verifyTwoFactor: async (
    challenge_token: string,
    otp_code: string
  ): Promise<AuthTokensResponse> => {
    const { data } = await apiClient.post<AuthTokensResponse>('/auth/login/verify-2fa', {
      challenge_token,
      otp_code,
    })
    return data
  },

  getMe: async (): Promise<User> => {
    const { data } = await apiClient.get<User>('/auth/me')
    return data
  },

  logout: async (): Promise<void> => {
    await apiClient.post('/auth/logout')
  },

  logoutAll: async (): Promise<void> => {
    await apiClient.post('/auth/logout-all')
  },

  requestPasswordReset: async (identifier: string): Promise<OtpChallenge> => {
    const { data } = await apiClient.post<OtpChallenge>('/auth/password-reset/request', {
      identifier,
    })
    return data
  },

  verifyPasswordResetOtp: async (
    challenge_token: string,
    otp_code: string
  ): Promise<{ verified: boolean; reset_token: string }> => {
    const { data } = await apiClient.post('/auth/password-reset/verify', {
      challenge_token,
      otp_code,
    })
    return data
  },

  confirmPasswordReset: async (
    reset_token: string,
    new_password: string,
    confirm_password: string
  ): Promise<void> => {
    await apiClient.post('/auth/password-reset/confirm', {
      reset_token,
      new_password,
      confirm_password,
    })
  },
}
