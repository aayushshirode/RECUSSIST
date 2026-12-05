import React from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  FileSearch,
  FolderLock,
  Layers,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { BrandLogo } from '../components/common/BrandLogo'
import { useAuth } from '../context/AuthContext'

export const LandingPage: React.FC = () => {
  const { isAuthenticated } = useAuth()

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <BrandLogo />
          <nav className="flex items-center gap-3">
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-navy-800"
              >
                Open Dashboard <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg px-4 py-2 text-sm font-semibold text-navy-900 transition hover:bg-slate-100"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-electric-500 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-navy-700"
                >
                  Get Started <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-slate-50 via-white to-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:grid lg:grid-cols-12 lg:items-center lg:gap-12 lg:px-8 lg:py-24">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-electric-100 bg-electric-50 px-3.5 py-1 text-xs font-semibold text-navy-700">
              <Sparkles className="h-3.5 w-3.5 text-electric-500" />
              AI-Powered Resume Intelligence & Career Document Platform
            </div>
            <h1 className="mt-5 font-display text-4xl font-extrabold tracking-tight text-navy-900 sm:text-5xl lg:text-6xl">
              Build Smarter.{' '}
              <span className="text-gradient-blue">Score Higher.</span>{' '}
              Get Hired.
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-slate-600">
              RECUSSIST combines transparent deterministic ATS scoring, server-side AI writing
              assistance, structured PDF & DOCX extraction, and versioned resume document
              management in one secure platform.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-6 py-3.5 text-sm font-semibold text-white shadow-soft transition hover:bg-navy-800"
              >
                Create Free Account <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-navy-900 transition hover:border-navy-700 hover:bg-slate-50"
              >
                Sign In to Workspace
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap gap-6 text-xs font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-electric-500" /> Deterministic 100-pt ATS Rubric
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-electric-500" /> 4 A4 Export Templates
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-electric-500" /> Full Version Diff & Restore
              </span>
            </div>
          </div>

          <div className="mt-12 lg:col-span-5 lg:mt-0">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    ATS Compatibility Snapshot
                  </p>
                  <p className="mt-1 font-display text-xl font-bold text-navy-900">
                    Software Engineer Resume v3
                  </p>
                </div>
                <div className="flex h-16 w-16 flex-col items-center justify-center rounded-2xl bg-navy-900 text-white">
                  <span className="text-xl font-extrabold leading-none">88</span>
                  <span className="text-[10px] text-electric-300">/100</span>
                </div>
              </div>
              <div className="mt-5 space-y-3.5">
                {[
                  { label: 'Skills & Keyword Relevance', val: '27 / 30', pct: '90%' },
                  { label: 'Job Description Alignment', val: '22 / 25', pct: '88%' },
                  { label: 'Resume Structure & Sections', val: '14 / 15', pct: '93%' },
                  { label: 'Experience & Project Impact', val: '12 / 15', pct: '80%' },
                ].map((item) => (
                  <div key={item.label}>
                    <div className="flex justify-between text-xs font-medium text-slate-700">
                      <span>{item.label}</span>
                      <span className="font-semibold text-navy-900">{item.val}</span>
                    </div>
                    <div className="mt-1.5 h-2 rounded-full bg-slate-100">
                      <div
                        className="h-2 rounded-full bg-gradient-to-r from-navy-700 to-electric-500"
                        style={{ width: item.pct }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-5 rounded-lg bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-500">
                Scores are calculated transparently using RECUSSIST&apos;s deterministic ATS rules; AI
                explanations are added when OpenRouter is configured.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="font-display text-3xl font-extrabold text-navy-900">
            Engineered for Real Career Workflows
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-600">
            Every resume uploaded, analyzed, enhanced, or generated is versioned and protected inside
            your personal Oracle-backed document vault.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: FileSearch,
              title: 'Structured Extraction',
              desc: 'Upload PDF or DOCX files with magic-byte verification and review extracted sections cleanly.',
            },
            {
              icon: BarChart3,
              title: 'Explainable ATS Engine',
              desc: 'Transparent 6-category scoring paired with Job Description keyword matching and AI feedback.',
            },
            {
              icon: Layers,
              title: 'Builder & 4 A4 Templates',
              desc: 'Build from scratch or safely update an existing resume across four genuinely distinct layouts.',
            },
            {
              icon: FolderLock,
              title: 'Versioned Library',
              desc: 'Track revisions, compare version differences side by side, restore earlier drafts, and export PDFs.',
            },
          ].map((feat) => (
            <div
              key={feat.title}
              className="rounded-2xl border border-slate-200 bg-white p-6 transition hover:border-electric-300 hover:shadow-soft"
            >
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-electric-50 text-electric-500">
                <feat.icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-base font-bold text-navy-900">{feat.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{feat.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-navy-950 py-8 text-slate-300">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 lg:px-8">
          <BrandLogo light compact />
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <ShieldCheck className="h-4 w-4 text-electric-400" />
            <span>RECUSSIST — Build Smarter. Score Higher. Get Hired.</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
