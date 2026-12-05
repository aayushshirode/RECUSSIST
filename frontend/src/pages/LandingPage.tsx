import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  FileSearch,
  FolderLock,
  Layers,
  Sparkles,
  Star,
} from 'lucide-react'
import { workspaceApi } from '../api/workspace'
import { BrandLogo } from '../components/common/BrandLogo'
import { GlobalFooter } from '../components/common/GlobalFooter'
import { ThemeSwitcher } from '../components/common/ThemeSwitcher'
import { useAuth } from '../context/AuthContext'

export const LandingPage: React.FC = () => {
  const { isAuthenticated } = useAuth()
  const [reviewsData, setReviewsData] = useState<{
    average_rating: number
    total_reviews: number
    reviews: Array<{
      id: number
      reviewer_name: string
      profession?: string | null
      rating: number
      review_text?: string | null
      created_at: string
    }>
  } | null>(null)

  useEffect(() => {
    workspaceApi
      .getPublicReviews()
      .then(setReviewsData)
      .catch(() => null)
  }, [])

  return (
    <div
      className="min-h-screen flex flex-col transition-colors duration-200"
      style={{ backgroundColor: 'var(--bg-app)', color: 'var(--text-primary)' }}
    >
      <header
        className="sticky top-0 z-30 border-b backdrop-blur"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <BrandLogo />
          <nav className="flex items-center gap-2.5 sm:gap-3">
            <ThemeSwitcher compact />
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold theme-btn-primary"
              >
                Open Dashboard <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-xl border px-4 py-2 text-sm font-semibold transition hover:opacity-80"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold theme-btn-primary"
                >
                  Get Started <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section
          className="border-b"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:grid lg:grid-cols-12 lg:items-center lg:gap-12 lg:px-8 lg:py-20">
            <div className="lg:col-span-7">
              <div
                className="inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent-text)',
                }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                AI-Powered Resume Intelligence &amp; Career Document Platform
              </div>
              <h1 className="mt-5 font-display text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
                Build Smarter.{' '}
                <span className="text-gradient-blue">Score Higher.</span>{' '}
                Get Hired.
              </h1>
              <p
                className="mt-5 max-w-2xl text-lg leading-relaxed"
                style={{ color: 'var(--text-secondary)' }}
              >
                Recussist combines transparent deterministic ATS scoring, server-side AI writing
                assistance, structured PDF &amp; DOCX extraction, and versioned resume document
                management backed by Oracle Database 21c.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold theme-btn-primary shadow-soft"
                >
                  Create Free Account <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-xl border px-6 py-3.5 text-sm font-semibold transition hover:opacity-80"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  Sign In to Workspace
                </Link>
              </div>
              <div
                className="mt-8 flex flex-wrap gap-6 text-xs font-medium"
                style={{ color: 'var(--text-secondary)' }}
              >
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
                  Deterministic 100-pt ATS Rubric
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
                  4 A4 Export Templates
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
                  Full Version Diff &amp; Restore
                </span>
              </div>
            </div>

            <div className="mt-12 lg:col-span-5 lg:mt-0">
              <div className="rounded-2xl border p-6 shadow-card theme-surface">
                <div
                  className="flex items-center justify-between border-b pb-4"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div>
                    <p
                      className="text-xs font-semibold uppercase tracking-wider"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      ATS Compatibility Rubric
                    </p>
                    <p className="mt-1 font-display text-xl font-bold">
                      6-Category Deterministic Engine
                    </p>
                  </div>
                  <div
                    className="flex h-16 w-16 flex-col items-center justify-center rounded-2xl"
                    style={{
                      backgroundColor: 'var(--accent-primary)',
                      color: 'var(--accent-contrast)',
                    }}
                  >
                    <span className="text-xl font-extrabold leading-none">100</span>
                    <span className="text-[10px] opacity-85">pts</span>
                  </div>
                </div>
                <div className="mt-5 space-y-3.5">
                  {[
                    { label: 'Skills & Keyword Relevance', val: '30 pts max', pct: '90%' },
                    { label: 'Job Description Alignment', val: '25 pts max', pct: '85%' },
                    { label: 'Resume Structure & Sections', val: '15 pts max', pct: '92%' },
                    { label: 'Experience & Project Impact', val: '15 pts max', pct: '82%' },
                  ].map((item) => (
                    <div key={item.label}>
                      <div
                        className="flex justify-between text-xs font-medium"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        <span>{item.label}</span>
                        <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {item.val}
                        </span>
                      </div>
                      <div
                        className="mt-1.5 h-2 rounded-full"
                        style={{ backgroundColor: 'var(--bg-surface-alt)' }}
                      >
                        <div
                          className="h-2 rounded-full"
                          style={{
                            width: item.pct,
                            backgroundColor: 'var(--accent-primary)',
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <p
                  className="mt-5 rounded-xl p-3 text-[11px] leading-relaxed"
                  style={{
                    backgroundColor: 'var(--bg-surface-alt)',
                    color: 'var(--text-muted)',
                  }}
                >
                  Scores are calculated mathematically using configurable ATS rules; optional AI
                  commentary redacts personal contact information before leaving the server.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="font-display text-3xl font-extrabold">
              Engineered for Real Career Workflows
            </h2>
            <p
              className="mx-auto mt-3 max-w-2xl text-sm"
              style={{ color: 'var(--text-secondary)' }}
            >
              Every resume uploaded, analyzed, enhanced, or generated is versioned and protected
              inside your personal Oracle-backed document vault.
            </p>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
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
                className="rounded-2xl border p-6 shadow-soft transition-transform duration-200 hover:-translate-y-0.5 theme-surface"
              >
                <div
                  className="inline-flex h-11 w-11 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent-text)',
                  }}
                >
                  <feat.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-display text-base font-bold">{feat.title}</h3>
                <p
                  className="mt-2 text-sm leading-relaxed"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {feat.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Verified Community Ratings (Real Oracle Feedback Only) */}
        {reviewsData && reviewsData.total_reviews > 0 && (
          <section
            className="border-t py-14"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-extrabold">User Reviews &amp; Ratings</h2>
                  <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                    Verified feedback submitted by Recussist users
                  </p>
                </div>
                <div
                  className="inline-flex items-center gap-2 rounded-2xl border px-4 py-2.5"
                  style={{
                    backgroundColor: 'var(--bg-surface-alt)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
                  <span className="font-display text-xl font-extrabold">
                    {reviewsData.average_rating.toFixed(1)}
                  </span>
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    / 5 ({reviewsData.total_reviews} review{reviewsData.total_reviews === 1 ? '' : 's'})
                  </span>
                </div>
              </div>

              <div className="mt-6 grid gap-4 md:grid-cols-3">
                {reviewsData.reviews.slice(0, 6).map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-2xl border p-5 theme-surface shadow-soft"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-bold">{rev.reviewer_name}</p>
                        {rev.profession && (
                          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                            {rev.profession}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-0.5">
                        {Array.from({ length: 5 }, (_, i) => (
                          <Star
                            key={i}
                            className={`h-3.5 w-3.5 ${
                              i < rev.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    {rev.review_text && (
                      <p
                        className="mt-3 text-sm leading-relaxed"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        &ldquo;{rev.review_text}&rdquo;
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>

      <GlobalFooter />
    </div>
  )
}
