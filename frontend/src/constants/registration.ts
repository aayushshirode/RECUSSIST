export const OCCUPATION_OPTIONS = [
  'Student',
  'Fresher',
  'Working Professional',
  'Freelancer',
  'Business Owner',
  'Other',
] as const

export const PROFESSION_OPTIONS = [
  'Engineering',
  'Medical',
  'Pharmacy',
  'Science',
  'Commerce',
  'Management',
  'Arts',
  'Other',
] as const

export const SPECIALIZATIONS_BY_PROFESSION: Record<string, string[]> = {
  Engineering: [
    'Computer Science and Engineering',
    'Information Technology',
    'Mechanical Engineering',
    'Civil Engineering',
    'Electronics Engineering',
    'Electrical Engineering',
    'Software Engineering',
    'Artificial Intelligence and Data Science',
  ],
  Pharmacy: [
    'B.Pharm',
    'M.Pharm',
    'Pharmaceutics',
    'Pharmaceutical Chemistry',
    'Pharmacology',
  ],
  Science: [
    'Microbiology',
    'Biotechnology',
    'Chemistry',
    'Physics',
    'Mathematics',
  ],
  Management: [
    'Human Resource Management',
    'Finance',
    'Marketing',
    'Business Administration',
  ],
  Medical: [
    'MBBS',
    'Nursing',
    'Physiotherapy',
    'Dental Sciences',
    'Public Health',
  ],
  Commerce: [
    'Accounting & Auditing',
    'Banking & Insurance',
    'Taxation',
    'Economics & Finance',
  ],
  Arts: [
    'English Literature',
    'Psychology',
    'Graphic & UI/UX Design',
    'Mass Communication & Journalism',
  ],
  Other: ['General Studies', 'Interdisciplinary'],
}

export const COUNTRY_CODES = [
  { code: '+91', label: 'India (+91)' },
  { code: '+1', label: 'US / Canada (+1)' },
  { code: '+44', label: 'United Kingdom (+44)' },
  { code: '+61', label: 'Australia (+61)' },
  { code: '+49', label: 'Germany (+49)' },
  { code: '+971', label: 'UAE (+971)' },
  { code: '+65', label: 'Singapore (+65)' },
]
