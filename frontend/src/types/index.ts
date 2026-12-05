export interface UserProfile {
  date_of_birth: string
  occupation: string
  profession: string
  specialization: string
  target_role?: string | null
  bio?: string | null
  linkedin_url?: string | null
  github_url?: string | null
  portfolio_url?: string | null
  location?: string | null
  avatar_url?: string | null
  theme_preference?: 'midnight-black' | 'navy-blue' | 'emerald-green' | 'bright-white'
}

export interface User {
  id: number
  full_name: string
  email: string
  mobile_number: string
  role: 'USER' | 'ADMIN'
  is_mobile_verified: boolean
  two_factor_enabled: boolean
  must_change_password: boolean
  suspended_at?: string | null
  last_login_at?: string | null
  created_at: string
  profile?: UserProfile | null
}

export interface OtpChallenge {
  challenge_token: string
  masked_mobile: string
  expires_in_seconds: number
  resend_cooldown_seconds: number
  delivery_mode: string
  notice: string
  dev_otp?: string | null
}

export interface AuthTokensResponse {
  requires_2fa: boolean
  access_token?: string | null
  refresh_token?: string | null
  token_type: string
  expires_in?: number | null
  user?: User | null
  two_factor_challenge?: OtpChallenge | null
}

export type ResumeCategory =
  | 'ORIGINAL_UPLOAD'
  | 'CREATED_NEW'
  | 'UPDATED_RESUME'
  | 'ARCHIVED'

export interface ResumeSectionPayload {
  section_type:
    | 'PERSONAL_INFO'
    | 'SUMMARY'
    | 'EDUCATION'
    | 'TECHNICAL_SKILLS'
    | 'SOFT_SKILLS'
    | 'EXPERIENCE'
    | 'INTERNSHIPS'
    | 'PROJECTS'
    | 'CERTIFICATIONS'
    | 'ACHIEVEMENTS'
    | 'LANGUAGES'
    | 'ADDITIONAL'
  section_title: string
  sort_order: number
  is_visible: boolean
  structured_data: Record<string, any>
  plain_text?: string | null
}

export interface ResumeSummary {
  id: number
  title: string
  category: ResumeCategory
  original_filename: string
  file_type: 'PDF' | 'DOCX'
  file_size_bytes: number
  current_version_no: number
  latest_ats_score?: number | null
  status: 'ACTIVE' | 'ARCHIVED' | 'DELETED'
  is_deleted: boolean
  template_id?: number | null
  template_key?: string | null
  parent_resume_id?: number | null
  created_at: string
  updated_at: string
}

export interface ResumeVersionInfo {
  id: number
  version_no: number
  template_id?: number | null
  template_key?: string | null
  change_summary?: string | null
  stored_filename: string
  file_type: 'PDF' | 'DOCX'
  file_size_bytes: number
  created_at: string
}

export interface ResumeDetail extends ResumeSummary {
  raw_extracted_text?: string | null
  sections: ResumeSectionPayload[]
  versions: ResumeVersionInfo[]
}

export interface AtsCategoryScore {
  category_key: string
  category_name: string
  max_score: number
  earned_score: number
  percentage: number
  findings_summary?: string | null
}

export interface AtsAnalysisReport {
  id: number
  resume_id: number
  resume_title: string
  resume_version_id: number
  version_no: number
  job_description_id?: number | null
  job_title?: string | null
  company_name?: string | null
  overall_score: number
  job_match_percentage?: number | null
  scoring_weights: Record<string, number>
  matched_keywords: string[]
  missing_keywords: string[]
  missing_sections: string[]
  formatting_issues: string[]
  positive_observations: string[]
  recommendations: string[]
  ai_summary?: string | null
  ai_recommendations: string[]
  ai_model_used?: string | null
  ai_status: 'COMPLETED' | 'UNAVAILABLE' | 'FALLBACK'
  disclaimer_text: string
  categories: AtsCategoryScore[]
  created_at: string
}

export interface ResumeTemplateItem {
  id: number
  template_key: string
  name: string
  description: string
  category_tag: string
  layout_config: Record<string, any>
}
