import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider } from '../context/AuthContext'
import { RegisterPage } from '../pages/RegisterPage'
import { LoginPage } from '../pages/LoginPage'
import { ResumePreviewRenderer } from '../components/templates/ResumePreviewRenderer'
import type { ResumeSectionPayload } from '../types'

const SAMPLE_SECTIONS: ResumeSectionPayload[] = [
  {
    section_type: 'PERSONAL_INFO',
    section_title: 'Personal Information',
    sort_order: 0,
    is_visible: true,
    structured_data: {
      full_name: 'Priya Deshmukh',
      target_role: 'Cloud Software Engineer',
      email: 'priya@example.com',
      phone: '+91 9876543210',
    },
  },
  {
    section_type: 'TECHNICAL_SKILLS',
    section_title: 'Technical Skills',
    sort_order: 1,
    is_visible: true,
    structured_data: { items: ['Python', 'FastAPI', 'Oracle 21c', 'React'] },
  },
  {
    section_type: 'EDUCATION',
    section_title: 'Education',
    sort_order: 2,
    is_visible: true,
    structured_data: {
      items: [{ degree: 'Diploma in Computer Engineering', institution: 'GPP', year: '2026', grade: '9.1' }],
    },
  },
]

describe('RECUSSIST Frontend Components', () => {
  it('updates specialization dropdown dynamically when profession changes on RegisterPage', () => {
    render(
      <AuthProvider>
        <MemoryRouter>
          <RegisterPage />
        </MemoryRouter>
      </AuthProvider>
    )

    expect(screen.getByText('Create Your RECUSSIST Account')).toBeInTheDocument()
    const selects = screen.getAllByRole('combobox')
    // Country code, Occupation, Profession, Specialization
    const professionSelect = selects[2]
    fireEvent.change(professionSelect, { target: { value: 'Pharmacy' } })
    expect(screen.getByRole('option', { name: 'Pharmaceutics' })).toBeInTheDocument()

    fireEvent.change(professionSelect, { target: { value: 'Management' } })
    expect(screen.getByRole('option', { name: 'Human Resource Management' })).toBeInTheDocument()
  })

  it('renders LoginPage with email/mobile identifier and password fields', () => {
    render(
      <AuthProvider>
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>
      </AuthProvider>
    )
    expect(screen.getByText('Welcome Back')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('you@example.com or +919876543210')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Enter your password')).toBeInTheDocument()
  })

  it('renders all 4 distinct resume templates cleanly in ResumePreviewRenderer', () => {
    const keys = [
      'modern-professional',
      'minimal-ats',
      'technical-engineer',
      'academic-fresher',
    ]
    for (const key of keys) {
      const { unmount } = render(
        <ResumePreviewRenderer templateKey={key} sections={SAMPLE_SECTIONS} />
      )
      expect(screen.getByText('Priya Deshmukh')).toBeInTheDocument()
      expect(screen.getByText('Python')).toBeInTheDocument()
      unmount()
    }
  })
})
