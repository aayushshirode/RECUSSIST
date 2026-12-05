import { apiClient } from './client'
import type {
  AtsAnalysisReport,
  ResumeDetail,
  ResumeTemplateItem,
  User,
} from '../types'

export const workspaceApi = {
  getDashboardOverview: async () => {
    const { data } = await apiClient.get('/dashboard/overview')
    return data as {
      total_saved_resumes: number
      total_ats_analyses: number
      latest_ats_score: number | null
      average_ats_score: number | null
      recent_resumes: any[]
      recent_analyses: any[]
      score_trend: Array<{ label: string; score: number; resume_title: string }>
      recent_activity: Array<{
        id: number
        action_type: string
        entity_type?: string | null
        entity_id?: number | null
        status: string
        created_at: string
      }>
    }
  },

  updateProfile: async (payload: Record<string, any>): Promise<User> => {
    const { data } = await apiClient.put<User>('/users/profile', payload)
    return data
  },

  uploadAvatar: async (file: File): Promise<User> => {
    const fd = new FormData()
    fd.append('file', file)
    const { data } = await apiClient.post<User>('/users/avatar', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return data
  },

  fetchAvatarBlobUrl: async (userId: number): Promise<string> => {
    const resp = await apiClient.get(`/users/avatar/${userId}`, { responseType: 'blob' })
    return URL.createObjectURL(resp.data)
  },

  getSettings: async () => {
    const { data } = await apiClient.get('/settings')
    return data
  },

  changePassword: async (payload: {
    current_password: string
    new_password: string
    confirm_password: string
  }) => {
    const { data } = await apiClient.post('/settings/change-password', payload)
    return data
  },

  toggleTwoFactor: async (enabled: boolean): Promise<User> => {
    const { data } = await apiClient.post<User>('/settings/toggle-2fa', { enabled })
    return data
  },

  revokeSession: async (sessionId: number) => {
    const { data } = await apiClient.delete(`/settings/sessions/${sessionId}`)
    return data
  },

  exportAccountData: async () => {
    const { data } = await apiClient.get('/settings/export')
    return data
  },

  deleteAccount: async (password: string, confirmation_text: string) => {
    const { data } = await apiClient.post('/settings/delete-account', {
      password,
      confirmation_text,
    })
    return data
  },

  uploadResume: async (
    file: File,
    title?: string,
    allowDuplicate = false,
    onProgress?: (pct: number) => void
  ): Promise<ResumeDetail> => {
    const fd = new FormData()
    fd.append('file', file)
    if (title) fd.append('title', title)
    fd.append('allow_duplicate', String(allowDuplicate))
    const { data } = await apiClient.post<ResumeDetail>('/resumes/upload', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (evt) => {
        if (evt.total && onProgress) {
          onProgress(Math.round((evt.loaded * 100) / evt.total))
        }
      },
    })
    return data
  },

  getResumeDetail: async (resumeId: number): Promise<ResumeDetail> => {
    const { data } = await apiClient.get<ResumeDetail>(`/resumes/${resumeId}`)
    return data
  },

  updateExtractedSections: async (
    resumeId: number,
    sections: any[],
    changeSummary?: string
  ): Promise<ResumeDetail> => {
    const { data } = await apiClient.put<ResumeDetail>(`/resumes/${resumeId}/extracted-sections`, {
      sections,
      change_summary: changeSummary || 'Reviewed and corrected extracted details',
    })
    return data
  },

  fetchResumeBlob: async (
    resumeId: number,
    versionNo?: number,
    inline = true
  ): Promise<{ blob: Blob; filename: string }> => {
    const params = new URLSearchParams()
    if (versionNo) params.set('version_no', String(versionNo))
    params.set('inline', String(inline))
    const resp = await apiClient.get(`/resumes/${resumeId}/download?${params.toString()}`, {
      responseType: 'blob',
    })
    const disp = resp.headers['content-disposition'] || ''
    const match = disp.match(/filename="([^"]+)"/)
    return { blob: resp.data, filename: match ? match[1] : `resume_${resumeId}.pdf` }
  },

  runAtsAnalysis: async (payload: {
    resume_id: number
    version_no?: number
    job_title?: string
    company_name?: string
    job_description_text?: string
    include_ai_feedback?: boolean
  }): Promise<AtsAnalysisReport> => {
    const { data } = await apiClient.post<AtsAnalysisReport>('/ats/analyze', payload)
    return data
  },

  listAtsReports: async (resumeId?: number): Promise<AtsAnalysisReport[]> => {
    const url = resumeId ? `/ats/reports?resume_id=${resumeId}` : '/ats/reports'
    const { data } = await apiClient.get<AtsAnalysisReport[]>(url)
    return data
  },

  getAtsReport: async (analysisId: number): Promise<AtsAnalysisReport> => {
    const { data } = await apiClient.get<AtsAnalysisReport>(`/ats/reports/${analysisId}`)
    return data
  },

  deleteAtsReport: async (analysisId: number) => {
    const { data } = await apiClient.delete(`/ats/reports/${analysisId}`)
    return data
  },

  getAiStatus: async (): Promise<{ configured: boolean; model: string }> => {
    const { data } = await apiClient.get('/ai/status')
    return data
  },

  aiAssist: async (payload: {
    task:
      | 'generate_summary'
      | 'improve_bullet'
      | 'fix_grammar'
      | 'suggest_action_verbs'
      | 'enhance_project'
      | 'rewrite_experience'
      | 'recommend_skills'
    input_text: string
    target_role?: string
    context_skills?: string[]
  }) => {
    const { data } = await apiClient.post('/ai/assist', payload)
    return data as {
      available: boolean
      task: string
      suggested_text: string
      suggestions_list: string[]
      explanation: string
      model_used?: string | null
      requires_user_review: boolean
      notice: string
    }
  },

  getTemplates: async (): Promise<ResumeTemplateItem[]> => {
    const { data } = await apiClient.get<ResumeTemplateItem[]>('/builder/templates')
    return data
  },

  createBuiltResume: async (payload: {
    title: string
    template_key: string
    sections: any[]
    change_summary?: string
  }): Promise<ResumeDetail> => {
    const { data } = await apiClient.post<ResumeDetail>('/builder/resumes', payload)
    return data
  },

  updateBuiltResume: async (
    resumeId: number,
    payload: {
      title?: string
      template_key: string
      sections: any[]
      change_summary?: string
      save_mode: 'new_version' | 'new_updated_copy'
    }
  ): Promise<ResumeDetail> => {
    const { data } = await apiClient.put<ResumeDetail>(`/builder/resumes/${resumeId}`, payload)
    return data
  },

  previewBuilderPdf: async (payload: {
    title: string
    template_key: string
    sections: any[]
  }): Promise<Blob> => {
    const resp = await apiClient.post('/builder/preview-pdf', payload, { responseType: 'blob' })
    return resp.data
  },

  listLibraryResumes: async (params?: {
    search?: string
    category?: string
    date_from?: string
    date_to?: string
    include_deleted?: boolean
  }) => {
    const q = new URLSearchParams()
    if (params?.search) q.set('search', params.search)
    if (params?.category) q.set('category', params.category)
    if (params?.date_from) q.set('date_from', params.date_from)
    if (params?.date_to) q.set('date_to', params.date_to)
    if (params?.include_deleted) q.set('include_deleted', 'true')
    const { data } = await apiClient.get(`/library/resumes?${q.toString()}`)
    return data
  },

  renameResume: async (resumeId: number, title: string): Promise<ResumeDetail> => {
    const { data } = await apiClient.patch<ResumeDetail>(`/library/resumes/${resumeId}/rename`, {
      title,
    })
    return data
  },

  compareVersions: async (resumeId: number, versionA: number, versionB: number) => {
    const { data } = await apiClient.get(
      `/library/resumes/${resumeId}/versions/compare?version_a=${versionA}&version_b=${versionB}`
    )
    return data
  },

  restoreVersion: async (resumeId: number, versionNo: number): Promise<ResumeDetail> => {
    const { data } = await apiClient.post<ResumeDetail>(`/library/resumes/${resumeId}/restore`, {
      version_no: versionNo,
    })
    return data
  },

  archiveResume: async (resumeId: number): Promise<ResumeDetail> => {
    const { data } = await apiClient.post<ResumeDetail>(`/library/resumes/${resumeId}/archive`)
    return data
  },

  unarchiveResume: async (resumeId: number): Promise<ResumeDetail> => {
    const { data } = await apiClient.post<ResumeDetail>(`/library/resumes/${resumeId}/unarchive`)
    return data
  },

  softDeleteResume: async (resumeId: number) => {
    const { data } = await apiClient.delete(`/library/resumes/${resumeId}`)
    return data
  },

  restoreDeletedResume: async (resumeId: number): Promise<ResumeDetail> => {
    const { data } = await apiClient.post<ResumeDetail>(
      `/library/resumes/${resumeId}/restore-deleted`
    )
    return data
  },

  permanentlyDeleteResume: async (resumeId: number) => {
    const { data } = await apiClient.delete(`/library/resumes/${resumeId}/permanent`)
    return data
  },

  changeInitialPassword: async (payload: {
    current_password: string
    new_password: string
    confirm_password: string
  }): Promise<User> => {
    const { data } = await apiClient.post<User>('/auth/change-initial-password', payload)
    return data
  },

  getSiteConfig: async () => {
    const { data } = await apiClient.get('/support/site-config')
    return data
  },

  getPublicReviews: async () => {
    const { data } = await apiClient.get('/support/public-reviews')
    return data
  },

  submitSupportTicket: async (subject: string, message: string) => {
    const { data } = await apiClient.post('/support/tickets', { subject, message })
    return data
  },

  getMyTickets: async () => {
    const { data } = await apiClient.get('/support/tickets')
    return data
  },

  submitReview: async (rating: number, review_text?: string) => {
    const { data } = await apiClient.post('/support/reviews', { rating, review_text })
    return data
  },

  getMyReviews: async () => {
    const { data } = await apiClient.get('/support/reviews/me')
    return data
  },

  updateMyReview: async (id: number, rating: number, review_text?: string) => {
    const { data } = await apiClient.put(`/support/reviews/${id}`, { rating, review_text })
    return data
  },

  deleteMyReview: async (id: number) => {
    const { data } = await apiClient.delete(`/support/reviews/${id}`)
    return data
  },

  // Admin Console endpoints (protected server-side by RBAC)
  adminGetOverview: async () => {
    const { data } = await apiClient.get('/admin/overview')
    return data
  },

  adminListUsers: async (search?: string, statusFilter?: string) => {
    const q = new URLSearchParams()
    if (search) q.set('search', search)
    if (statusFilter) q.set('status_filter', statusFilter)
    const { data } = await apiClient.get(`/admin/users?${q.toString()}`)
    return data
  },

  adminEditUser: async (
    userId: number,
    payload: {
      full_name: string
      occupation: string
      profession: string
      specialization: string
    }
  ) => {
    const { data } = await apiClient.patch(`/admin/users/${userId}`, payload)
    return data
  },

  adminSuspendUser: async (userId: number, reason: string) => {
    const { data } = await apiClient.post(`/admin/users/${userId}/suspend`, { reason })
    return data
  },

  adminReactivateUser: async (userId: number) => {
    const { data } = await apiClient.post(`/admin/users/${userId}/reactivate`)
    return data
  },

  adminDeleteUser: async (userId: number) => {
    const { data } = await apiClient.delete(`/admin/users/${userId}`)
    return data
  },

  adminListTickets: async () => {
    const { data } = await apiClient.get('/admin/support-tickets')
    return data
  },

  adminUpdateTicket: async (ticketId: number, status: string, admin_notes?: string) => {
    const { data } = await apiClient.patch(`/admin/support-tickets/${ticketId}`, {
      status,
      admin_notes,
    })
    return data
  },

  adminListReviews: async () => {
    const { data } = await apiClient.get('/admin/reviews')
    return data
  },

  adminModerateReview: async (feedbackId: number, is_approved: boolean) => {
    const { data } = await apiClient.patch(`/admin/reviews/${feedbackId}`, { is_approved })
    return data
  },
}
