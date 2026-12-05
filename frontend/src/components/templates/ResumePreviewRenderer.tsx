import React from 'react'
import type { ResumeSectionPayload } from '../../types'

interface Props {
  templateKey: string
  sections: ResumeSectionPayload[]
}

export const ResumePreviewRenderer: React.FC<Props> = ({ templateKey, sections }) => {
  const visible = [...sections]
    .filter((s) => s.is_visible)
    .sort((a, b) => a.sort_order - b.sort_order)

  const personal = visible.find((s) => s.section_type === 'PERSONAL_INFO')?.structured_data || {}
  const bodySections = visible.filter((s) => s.section_type !== 'PERSONAL_INFO')

  const renderSectionBody = (sec: ResumeSectionPayload) => {
    const d = sec.structured_data || {}
    switch (sec.section_type) {
      case 'SUMMARY':
      case 'ADDITIONAL':
        return <p className="text-[11px] leading-relaxed text-slate-700 whitespace-pre-line">{d.text || sec.plain_text}</p>
      case 'TECHNICAL_SKILLS':
      case 'SOFT_SKILLS':
      case 'LANGUAGES':
        return (
          <div className="flex flex-wrap gap-1.5">
            {(d.items || []).map((item: string, idx: number) => (
              <span
                key={idx}
                className="rounded bg-slate-100 px-2 py-0.5 text-[10.5px] font-medium text-slate-800"
              >
                {item}
              </span>
            ))}
          </div>
        )
      case 'EDUCATION':
        return (
          <div className="space-y-2">
            {(d.items || []).map((edu: any, i: number) => (
              <div key={i} className="text-[11px]">
                <div className="flex justify-between font-semibold text-slate-900">
                  <span>{edu.degree}</span>
                  <span className="text-slate-500">{edu.year}</span>
                </div>
                <p className="text-slate-600">
                  {[edu.institution, edu.grade ? `Score: ${edu.grade}` : ''].filter(Boolean).join(' — ')}
                </p>
              </div>
            ))}
          </div>
        )
      case 'EXPERIENCE':
      case 'INTERNSHIPS':
        return (
          <div className="space-y-2.5">
            {(d.items || []).map((item: any, i: number) => (
              <div key={i} className="text-[11px]">
                <div className="flex flex-wrap justify-between gap-1 font-semibold text-slate-900">
                  <span>
                    {item.title || item.role}
                    {(item.company || item.organization) && (
                      <span className="font-normal text-slate-600">
                        {' '}
                        | {item.company || item.organization}
                      </span>
                    )}
                  </span>
                  <span className="text-[10.5px] italic text-slate-500">{item.duration}</span>
                </div>
                <ul className="mt-1 list-disc pl-4 space-y-0.5 text-slate-700">
                  {(item.bullets || []).filter(Boolean).map((b: string, bi: number) => (
                    <li key={bi}>{b}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )
      case 'PROJECTS':
        return (
          <div className="space-y-2.5">
            {(d.items || []).map((proj: any, i: number) => (
              <div key={i} className="text-[11px]">
                <div className="flex flex-wrap items-baseline gap-1.5 font-semibold text-slate-900">
                  <span>{proj.name}</span>
                  {(proj.tech_stack || []).length > 0 && (
                    <span className="text-[10px] font-medium text-electric-500">
                      [{(proj.tech_stack || []).join(', ')}]
                    </span>
                  )}
                </div>
                {proj.link && <p className="text-[10px] text-slate-500">{proj.link}</p>}
                <ul className="mt-1 list-disc pl-4 space-y-0.5 text-slate-700">
                  {(proj.bullets || []).filter(Boolean).map((b: string, bi: number) => (
                    <li key={bi}>{b}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )
      case 'CERTIFICATIONS':
        return (
          <ul className="list-disc pl-4 space-y-1 text-[11px] text-slate-700">
            {(d.items || []).map((c: any, i: number) => (
              <li key={i}>
                {typeof c === 'string'
                  ? c
                  : [c.name, c.issuer, c.year].filter(Boolean).join(' — ')}
              </li>
            ))}
          </ul>
        )
      case 'ACHIEVEMENTS':
        return (
          <ul className="list-disc pl-4 space-y-1 text-[11px] text-slate-700">
            {(d.items || []).map((a: string, i: number) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        )
      default:
        return null
    }
  }

  const contacts = [
    personal.email,
    personal.phone,
    personal.location,
    personal.linkedin,
    personal.github,
    personal.portfolio,
  ].filter(Boolean)

  // Template 1: Modern Professional (Two-Column Navy Header)
  if (templateKey === 'modern-professional') {
    const sidebarTypes = new Set(['TECHNICAL_SKILLS', 'SOFT_SKILLS', 'EDUCATION', 'CERTIFICATIONS', 'LANGUAGES'])
    const sideSecs = bodySections.filter((s) => sidebarTypes.has(s.section_type))
    const mainSecs = bodySections.filter((s) => !sidebarTypes.has(s.section_type))

    return (
      <div className="resume-paper-preview bg-white border border-slate-200 shadow-card rounded-lg overflow-hidden text-slate-900 min-h-[760px]">
        <div className="bg-navy-900 text-white px-7 py-5">
          <h2 className="font-display text-2xl font-extrabold">{personal.full_name || 'Candidate Name'}</h2>
          {personal.target_role && (
            <p className="mt-0.5 text-xs font-semibold text-electric-300">{personal.target_role}</p>
          )}
          <p className="mt-2 text-[10.5px] text-slate-300 break-words">{contacts.join('  |  ')}</p>
        </div>
        <div className="grid grid-cols-12 min-h-[640px]">
          <div className="col-span-4 bg-slate-100 p-5 space-y-5 border-r border-slate-200">
            {sideSecs.map((sec) => (
              <div key={sec.section_type}>
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-navy-700 border-b border-electric-400 pb-1 mb-2">
                  {sec.section_title}
                </h3>
                {renderSectionBody(sec)}
              </div>
            ))}
          </div>
          <div className="col-span-8 p-6 space-y-5">
            {mainSecs.map((sec) => (
              <div key={sec.section_type}>
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-navy-900 border-b border-navy-700 pb-1 mb-2">
                  {sec.section_title}
                </h3>
                {renderSectionBody(sec)}
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  // Template 3: Technical / Software Engineer
  if (templateKey === 'technical-engineer') {
    const priority: Record<string, number> = {
      SUMMARY: 1,
      TECHNICAL_SKILLS: 2,
      PROJECTS: 3,
      EXPERIENCE: 4,
      INTERNSHIPS: 5,
      EDUCATION: 6,
    }
    const ordered = [...bodySections].sort(
      (a, b) => (priority[a.section_type] || 20) - (priority[b.section_type] || 20)
    )
    return (
      <div className="resume-paper-preview bg-white border border-slate-200 shadow-card rounded-lg p-7 text-slate-900 min-h-[760px] space-y-5">
        <div className="border-l-4 border-electric-500 bg-slate-50 px-4 py-3.5 rounded-r-lg">
          <h2 className="font-display text-2xl font-extrabold text-navy-900">
            {personal.full_name || 'Software Engineer'}
          </h2>
          {personal.target_role && (
            <p className="font-mono text-xs font-bold text-electric-500 mt-0.5">
              // {personal.target_role}
            </p>
          )}
          <p className="font-mono text-[10px] text-slate-600 mt-2 break-words">
            {contacts.join(' | ')}
          </p>
        </div>
        {ordered.map((sec) => (
          <div key={sec.section_type}>
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-electric-500 border-b border-electric-200 pb-1 mb-2">
              {sec.section_title}
            </h3>
            {renderSectionBody(sec)}
          </div>
        ))}
      </div>
    )
  }

  // Template 4: Academic / Fresher
  if (templateKey === 'academic-fresher') {
    const priority: Record<string, number> = {
      SUMMARY: 1,
      EDUCATION: 2,
      INTERNSHIPS: 3,
      PROJECTS: 4,
      TECHNICAL_SKILLS: 5,
    }
    const ordered = [...bodySections].sort(
      (a, b) => (priority[a.section_type] || 20) - (priority[b.section_type] || 20)
    )
    return (
      <div className="resume-paper-preview bg-white border border-slate-200 shadow-card rounded-lg p-8 text-slate-900 min-h-[760px] space-y-5 font-serif">
        <div className="text-center border-b-2 border-navy-700 pb-3">
          <h2 className="text-2xl font-bold text-slate-950">
            {personal.full_name || 'Candidate Name'}
          </h2>
          {personal.target_role && (
            <p className="italic text-xs text-navy-700 mt-0.5">{personal.target_role}</p>
          )}
          <p className="text-[10.5px] text-slate-600 mt-1.5 break-words">
            {contacts.join(' • ')}
          </p>
        </div>
        {ordered.map((sec) => (
          <div key={sec.section_type}>
            <h3 className="text-xs font-bold uppercase tracking-wide text-navy-900 border-b border-slate-300 pb-1 mb-2">
              {sec.section_title}
            </h3>
            {renderSectionBody(sec)}
          </div>
        ))}
      </div>
    )
  }

  // Template 2: Minimal ATS-Friendly (Default Single-Column)
  return (
    <div className="resume-paper-preview bg-white border border-slate-200 shadow-card rounded-lg p-7 text-slate-900 min-h-[760px] space-y-4">
      <div className="border-b-2 border-navy-900 pb-3">
        <h2 className="font-display text-2xl font-extrabold text-slate-950">
          {personal.full_name || 'Candidate Name'}
        </h2>
        {personal.target_role && (
          <p className="text-xs font-semibold text-navy-700 mt-0.5">{personal.target_role}</p>
        )}
        <p className="text-[10.5px] text-slate-600 mt-1.5 break-words">{contacts.join(' | ')}</p>
      </div>
      {bodySections.map((sec) => (
        <div key={sec.section_type}>
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-navy-900 border-b border-slate-200 pb-1 mb-2">
            {sec.section_title}
          </h3>
          {renderSectionBody(sec)}
        </div>
      ))}
    </div>
  )
}
