import React, { useEffect, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  HelpCircle,
  Loader2,
  Mail,
  MessageSquare,
  Phone,
  Send,
  ShieldCheck,
  Star,
  Trash2,
  UserCheck,
} from 'lucide-react'
import { workspaceApi } from '../api/workspace'
import { extractApiError } from '../api/client'
import { DEFAULT_SITE_CONFIG, type SiteConfig } from '../constants/siteConfig'

export const HelpSupportPage: React.FC = () => {
  const [aiStatus, setAiStatus] = useState<{ configured: boolean; model: string } | null>(null)
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG)

  // Support ticket form
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [myTickets, setMyTickets] = useState<any[]>([])
  const [submittingTicket, setSubmittingTicket] = useState(false)

  // Ratings & Feedback form
  const [rating, setRating] = useState(5)
  const [hoverRating, setHoverRating] = useState(0)
  const [reviewText, setReviewText] = useState('')
  const [myReviews, setMyReviews] = useState<any[]>([])
  const [publicReviews, setPublicReviews] = useState<{
    average_rating: number
    total_reviews: number
    reviews: any[]
  } | null>(null)
  const [submittingReview, setSubmittingReview] = useState(false)

  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  const loadAll = async () => {
    try {
      const [ai, cfg, tickets, myRevs, pubRevs] = await Promise.all([
        workspaceApi.getAiStatus().catch(() => null),
        workspaceApi.getSiteConfig().catch(() => DEFAULT_SITE_CONFIG),
        workspaceApi.getMyTickets().catch(() => []),
        workspaceApi.getMyReviews().catch(() => []),
        workspaceApi.getPublicReviews().catch(() => null),
      ])
      if (ai) setAiStatus(ai)
      setSiteConfig(cfg)
      setMyTickets(tickets)
      setMyReviews(myRevs)
      if (pubRevs) setPublicReviews(pubRevs)
    } catch (err) {
      setErrorMsg(extractApiError(err))
    }
  }

  useEffect(() => {
    loadAll()
  }, [])

  const handleTicketSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setSuccessMsg('')
    setSubmittingTicket(true)
    try {
      await workspaceApi.submitSupportTicket(subject, message)
      setSubject('')
      setMessage('')
      setSuccessMsg('Support inquiry submitted successfully. An administrator will review it.')
      await loadAll()
    } catch (err) {
      setErrorMsg(extractApiError(err))
    } finally {
      setSubmittingTicket(false)
    }
  }

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setSuccessMsg('')
    setSubmittingReview(true)
    try {
      await workspaceApi.submitReview(rating, reviewText.trim() || undefined)
      setReviewText('')
      setRating(5)
      setSuccessMsg('Thank you! Your rating and feedback have been saved.')
      await loadAll()
    } catch (err) {
      setErrorMsg(extractApiError(err))
    } finally {
      setSubmittingReview(false)
    }
  }

  const handleDeleteReview = async (id: number) => {
    setErrorMsg('')
    try {
      await workspaceApi.deleteMyReview(id)
      setSuccessMsg('Your review was deleted.')
      await loadAll()
    } catch (err) {
      setErrorMsg(extractApiError(err))
    }
  }

  return (
    <div className="space-y-6 max-w-6xl">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Help, Support &amp; Feedback</h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
          Contact RECUSSIST support, rate your experience, and explore ATS transparency rules.
        </p>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 p-3.5 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Contact Information & System Status */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border p-6 shadow-soft theme-surface space-y-3">
          <h2 className="font-display text-base font-bold">Support Contact Details</h2>
          <div className="space-y-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
            <p className="flex items-center gap-2">
              <UserCheck className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
              <span className="font-semibold">Owner:</span>{' '}
              {siteConfig.owner_name || 'Configured via SUPPORT_OWNER_NAME'}
            </p>
            <p className="flex items-center gap-2">
              <Mail className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
              <span className="font-semibold">Email:</span>{' '}
              {siteConfig.contact_email || 'Configured via SUPPORT_CONTACT_EMAIL'}
            </p>
            <p className="flex items-center gap-2">
              <Phone className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
              <span className="font-semibold">Phone:</span>{' '}
              {siteConfig.contact_phone || 'Configured via SUPPORT_CONTACT_PHONE'}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border p-6 shadow-soft theme-surface flex flex-col justify-between gap-3">
          <div className="flex items-center gap-3">
            <Cpu className="h-5 w-5" style={{ color: 'var(--accent-primary)' }} />
            <div>
              <p className="text-sm font-bold">AI Assistant &amp; Diagnostics</p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Model: {aiStatus?.model || 'Server configured'} &bull; PII Redaction Active
              </p>
            </div>
          </div>
          <span
            className={`inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              aiStatus?.configured
                ? 'bg-emerald-500/15 text-emerald-500'
                : 'bg-amber-500/15 text-amber-500'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {aiStatus?.configured
              ? 'OpenRouter Connected'
              : 'OpenRouter Key Not Set (Deterministic ATS Active)'}
          </span>
        </div>
      </div>

      {/* Contact Support Form & 5-Star Rating Submission */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Support Form */}
        <form
          onSubmit={handleTicketSubmit}
          className="rounded-2xl border p-6 shadow-soft theme-surface space-y-4"
        >
          <div className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5" style={{ color: 'var(--accent-primary)' }} />
            <h2 className="font-display text-lg font-bold">Contact Support</h2>
          </div>
          <div>
            <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Subject
            </label>
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Briefly describe your question or issue"
              required
              minLength={3}
              className="mt-1.5 h-11 w-full rounded-xl border px-3.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Message
            </label>
            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Share details so we can help quickly..."
              required
              minLength={10}
              className="mt-1.5 w-full rounded-xl border p-3.5 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={submittingTicket}
            className="inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold theme-btn-primary disabled:opacity-60"
          >
            {submittingTicket ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            Submit Support Request
          </button>
        </form>

        {/* Star Rating & Review Form */}
        <form
          onSubmit={handleReviewSubmit}
          className="rounded-2xl border p-6 shadow-soft theme-surface space-y-4"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
              <h2 className="font-display text-lg font-bold">Rate RECUSSIST</h2>
            </div>
            {publicReviews && (
              <span
                className="rounded-full px-3 py-1 text-xs font-bold"
                style={{ backgroundColor: 'var(--bg-surface-alt)' }}
              >
                Avg {publicReviews.average_rating.toFixed(1)} / 5 ({publicReviews.total_reviews}{' '}
                reviews)
              </span>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold mb-2" style={{ color: 'var(--text-secondary)' }}>
              Select Rating (1–5 Stars)
            </label>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((starVal) => {
                const filled = starVal <= (hoverRating || rating)
                return (
                  <button
                    key={starVal}
                    type="button"
                    onMouseEnter={() => setHoverRating(starVal)}
                    onMouseLeave={() => setHoverRating(0)}
                    onClick={() => setRating(starVal)}
                    aria-label={`Rate ${starVal} star${starVal === 1 ? '' : 's'}`}
                    className="p-1 transition-transform hover:scale-110"
                  >
                    <Star
                      className={`h-7 w-7 ${
                        filled ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                      }`}
                    />
                  </button>
                )
              })}
              <span className="ml-2 text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                {rating} / 5
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Written Review (Optional)
            </label>
            <textarea
              rows={3}
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              placeholder="Share what you liked or what can be improved..."
              className="mt-1.5 w-full rounded-xl border p-3.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submittingReview}
            className="inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold theme-btn-primary disabled:opacity-60"
          >
            {submittingReview ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Star className="h-4 w-4" />
            )}
            Submit Rating &amp; Feedback
          </button>
        </form>
      </div>

      {/* User's Support & Feedback History */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border p-6 shadow-soft theme-surface space-y-3">
          <h2 className="font-display text-base font-bold">My Support Requests</h2>
          {!myTickets.length ? (
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              You haven&apos;t submitted any support inquiries yet.
            </p>
          ) : (
            <div className="space-y-3">
              {myTickets.map((t) => (
                <div
                  key={t.id}
                  className="rounded-xl border p-3.5 text-xs space-y-1.5"
                  style={{
                    backgroundColor: 'var(--bg-surface-alt)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold">{t.subject}</span>
                    <span
                      className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                      style={{
                        backgroundColor: 'var(--accent-soft)',
                        color: 'var(--accent-text)',
                      }}
                    >
                      {t.status}
                    </span>
                  </div>
                  <p style={{ color: 'var(--text-secondary)' }}>{t.message}</p>
                  {t.admin_notes && (
                    <p className="pt-1 font-semibold text-emerald-500">
                      Response: {t.admin_notes}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border p-6 shadow-soft theme-surface space-y-3">
          <h2 className="font-display text-base font-bold">My Feedback History</h2>
          {!myReviews.length ? (
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              You haven&apos;t submitted a rating yet.
            </p>
          ) : (
            <div className="space-y-3">
              {myReviews.map((rev) => (
                <div
                  key={rev.id}
                  className="rounded-xl border p-3.5 text-xs space-y-1.5"
                  style={{
                    backgroundColor: 'var(--bg-surface-alt)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      {Array.from({ length: 5 }, (_, i) => (
                        <Star
                          key={i}
                          className={`h-3.5 w-3.5 ${
                            i < rev.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                          }`}
                        />
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <span style={{ color: 'var(--text-muted)' }}>
                        {rev.is_approved ? 'Public' : 'Hidden by Admin'}
                      </span>
                      <button
                        onClick={() => handleDeleteReview(rev.id)}
                        className="text-red-500 hover:text-red-600"
                        title="Delete my review"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  {rev.review_text && <p>{rev.review_text}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Public Approved Reviews */}
      {publicReviews && publicReviews.reviews.length > 0 && (
        <div className="rounded-2xl border p-6 shadow-soft theme-surface space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold">Community Reviews</h2>
            <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
              Average: {publicReviews.average_rating.toFixed(1)} / 5 ({publicReviews.total_reviews}{' '}
              total)
            </span>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {publicReviews.reviews.map((rev) => (
              <div
                key={rev.id}
                className="rounded-xl border p-4 text-xs space-y-2"
                style={{
                  backgroundColor: 'var(--bg-surface-alt)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold">{rev.reviewer_name}</span>
                  <div className="flex gap-0.5">
                    {Array.from({ length: 5 }, (_, i) => (
                      <Star
                        key={i}
                        className={`h-3 w-3 ${
                          i < rev.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                {rev.profession && (
                  <p style={{ color: 'var(--text-muted)' }}>{rev.profession}</p>
                )}
                {rev.review_text && <p style={{ color: 'var(--text-secondary)' }}>{rev.review_text}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Deterministic ATS Rubric Transparency */}
      <div className="rounded-2xl border p-6 shadow-soft theme-surface space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5" style={{ color: 'var(--accent-primary)' }} />
          <h2 className="font-display text-lg font-bold">
            How RECUSSIST Calculates Your 100-Point ATS Score
          </h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            ['Skills & Keyword Relevance (30 pts)', 'Measures technical/domain skills, action verb density, and guards against keyword stuffing.'],
            ['Job Description Alignment (25 pts)', 'Compares required & preferred JD skills, experience cues, and keyword overlap.'],
            ['Resume Structure & Sections (15 pts)', 'Checks Contact Info, Summary, Skills, Education, Experience/Internships, and Projects.'],
            ['Experience & Project Relevance (15 pts)', 'Evaluates quantified achievements (%, counts, metrics) and project depth.'],
            ['Formatting & Readability (10 pts)', 'Detects page count, word density, bullet usage, and table/multi-column ATS parse risks.'],
            ['Contact & Basic Information (5 pts)', 'Verifies name, email, phone, and LinkedIn/GitHub presence.'],
          ].map(([title, desc]) => (
            <div
              key={title}
              className="rounded-xl border p-4"
              style={{
                backgroundColor: 'var(--bg-surface-alt)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <p className="text-xs font-bold">{title}</p>
              <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                {desc}
              </p>
            </div>
          ))}
        </div>
        <div className="flex items-start gap-2 pt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
          <HelpCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Editing an uploaded resume never overwrites your original file; RECUSSIST always stores
            an immutable new version snapshot.
          </span>
        </div>
      </div>
    </div>
  )
}
