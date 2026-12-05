import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from '../context/AuthContext'
import { ThemeProvider } from '../context/ThemeContext'
import { RegisterPage } from '../pages/RegisterPage'
import { LoginPage } from '../pages/LoginPage'
import { ThemeSwitcher } from '../components/common/ThemeSwitcher'
import { GlobalFooter } from '../components/common/GlobalFooter'
import { DashboardLayout } from '../components/layout/DashboardLayout'
import { OtpPinInput } from '../components/auth/OtpPinInput'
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
      items: [
        {
          degree: 'Diploma in Computer Engineering',
          institution: 'GPP',
          year: '2026',
          grade: '9.1',
        },
      ],
    },
  },
]

const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <AuthProvider>
    <ThemeProvider>
      <MemoryRouter>{children}</MemoryRouter>
    </ThemeProvider>
  </AuthProvider>
)

describe('Recussist UI/UX, Cyclic Theme Switcher, Auth, Sidebar & Templates', () => {
  it('updates specialization dropdown dynamically and includes Back to Login on RegisterPage', () => {
    render(
      <TestWrapper>
        <RegisterPage />
      </TestWrapper>
    )

    expect(screen.getByText('Create Your Recussist Account')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Enter your name')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Enter your email')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Enter mobile number')).toBeInTheDocument()
    expect(screen.getByText(/Back to Login/i)).toBeInTheDocument()

    const selects = screen.getAllByRole('combobox')
    const professionSelect = selects[2]
    fireEvent.change(professionSelect, { target: { value: 'Pharmacy' } })
    expect(screen.getByRole('option', { name: 'Pharmaceutics' })).toBeInTheDocument()

    fireEvent.change(professionSelect, { target: { value: 'Management' } })
    expect(screen.getByRole('option', { name: 'Human Resource Management' })).toBeInTheDocument()
  })

  it('renders LoginPage with password toggle, Remember Me, Forgot Password, and Signup links', () => {
    render(
      <TestWrapper>
        <LoginPage />
      </TestWrapper>
    )
    expect(screen.getByText('Welcome Back')).toBeInTheDocument()
    expect(screen.getByLabelText(/Remember me/i)).toBeInTheDocument()
    expect(screen.getByText(/Forgot password\?/i)).toBeInTheDocument()
    expect(screen.getByText(/Create an account/i)).toBeInTheDocument()

    const pwdInput = screen.getByPlaceholderText('Enter password') as HTMLInputElement
    expect(pwdInput.type).toBe('password')
    fireEvent.click(screen.getByLabelText('Show password'))
    expect(pwdInput.type).toBe('text')
  })

  it('cycles themes with a single tap in exact order without opening a dropdown menu', () => {
    localStorage.setItem('recussist_theme_preference', 'midnight-black')
    render(
      <TestWrapper>
        <ThemeSwitcher />
      </TestWrapper>
    )

    const btn = screen.getByRole('button')
    expect(btn).toHaveTextContent('Midnight Black')
    expect(document.documentElement.getAttribute('data-theme')).toBe('midnight-black')

    // Tap 1: Midnight Black -> Navy Blue
    fireEvent.click(btn)
    expect(btn).toHaveTextContent('Navy Blue')
    expect(document.documentElement.getAttribute('data-theme')).toBe('navy-blue')
    expect(localStorage.getItem('recussist_theme_preference')).toBe('navy-blue')

    // Tap 2: Navy Blue -> Emerald Green
    fireEvent.click(btn)
    expect(btn).toHaveTextContent('Emerald Green')
    expect(document.documentElement.getAttribute('data-theme')).toBe('emerald-green')

    // Tap 3: Emerald Green -> Bright White
    fireEvent.click(btn)
    expect(btn).toHaveTextContent('Bright White')
    expect(document.documentElement.getAttribute('data-theme')).toBe('bright-white')

    // Tap 4: Bright White -> Midnight Black
    fireEvent.click(btn)
    expect(btn).toHaveTextContent('Midnight Black')
    expect(document.documentElement.getAttribute('data-theme')).toBe('midnight-black')
    expect(localStorage.getItem('recussist_theme_preference')).toBe('midnight-black')

    // Ensure no dropdown/menu role exists
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('supports 6-digit OTP paste in OtpPinInput', () => {
    const onChange = vi.fn()
    render(<OtpPinInput value="" onChange={onChange} />)
    const box1 = screen.getByLabelText('OTP digit 1')
    fireEvent.paste(box1, {
      clipboardData: { getData: () => '482910' },
    })
    expect(onChange).toHaveBeenCalledWith('482910')
  })

  it('renders GlobalFooter with sequential left-aligned details and centered Recussist copyright', () => {
    render(
      <TestWrapper>
        <GlobalFooter />
      </TestWrapper>
    )
    expect(screen.getByText('Name:')).toBeInTheDocument()
    expect(screen.getByText('Email:')).toBeInTheDocument()
    expect(screen.getByText('Contact:')).toBeInTheDocument()
    expect(screen.getByText('+91 78218 94135')).toBeInTheDocument()
    const copyright = screen.getByText(/© 2026 Recussist\. All Rights Reserved\./)
    expect(copyright).toBeInTheDocument()
    expect(copyright.className).toContain('text-center')
  })

  it('toggles DashboardLayout sidebar minimize/maximize cleanly and persists collapsed state', () => {
    localStorage.removeItem('recussist_sidebar_collapsed')
    const { container } = render(
      <AuthProvider>
        <ThemeProvider>
          <MemoryRouter initialEntries={['/dashboard']}>
            <Routes>
              <Route element={<DashboardLayout />}>
                <Route path="/dashboard" element={<div>Workspace Body</div>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </ThemeProvider>
      </AuthProvider>
    )

    const aside = container.querySelector('aside')
    expect(aside).not.toBeNull()
    expect(aside?.getAttribute('data-collapsed')).toBe('false')
    expect(aside?.className).toContain('w-64')

    const minimizeBtn = screen.getByLabelText('Minimize sidebar')
    fireEvent.click(minimizeBtn)

    expect(aside?.getAttribute('data-collapsed')).toBe('true')
    expect(aside?.className).toContain('w-20')
    expect(localStorage.getItem('recussist_sidebar_collapsed')).toBe('true')

    const maximizeBtn = screen.getByLabelText('Maximize sidebar')
    fireEvent.click(maximizeBtn)

    expect(aside?.getAttribute('data-collapsed')).toBe('false')
    expect(aside?.className).toContain('w-64')
    expect(localStorage.getItem('recussist_sidebar_collapsed')).toBe('false')
  })

  it('renders all 4 distinct resume templates with paper isolation class', () => {
    const keys = [
      'modern-professional',
      'minimal-ats',
      'technical-engineer',
      'academic-fresher',
    ]
    for (const key of keys) {
      const { container, unmount } = render(
        <ResumePreviewRenderer templateKey={key} sections={SAMPLE_SECTIONS} />
      )
      expect(screen.getByText('Priya Deshmukh')).toBeInTheDocument()
      expect(container.querySelector('.resume-paper-preview')).not.toBeNull()
      unmount()
    }
  })
})
