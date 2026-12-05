import React from 'react'

interface BrandLogoProps {
  light?: boolean
  compact?: boolean
  iconOnly?: boolean
}

/**
 * Custom RECUSSIST Brand Mark:
 * Combines a folded career document silhouette, upward progress chevron, and AI node accent.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  light = false,
  compact = false,
  iconOnly = false,
}) => {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-sm transition-transform duration-200 hover:scale-[1.03]"
        style={{
          background: light ? 'rgba(255,255,255,0.12)' : 'var(--accent-primary)',
          border: light ? '1px solid rgba(255,255,255,0.2)' : 'none',
        }}
      >
        <svg
          viewBox="0 0 36 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-5.5 w-5.5"
          aria-hidden="true"
        >
          {/* Folded career document */}
          <path
            d="M8 6.5C8 5.67157 8.67157 5 9.5 5H21L28 12V29.5C28 30.3284 27.3284 31 26.5 31H9.5C8.67157 31 8 30.3284 8 29.5V6.5Z"
            stroke="#FFFFFF"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path
            d="M21 5V11C21 11.5523 21.4477 12 22 12H28"
            stroke="#93C5FD"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Resume lines + upward intelligence indicator */}
          <path
            d="M12.5 16.5H19.5M12.5 21H23.5"
            stroke="#E2E8F0"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M12.5 26L16.5 23L19.5 25L23.5 21"
            stroke="#60A5FA"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* AI spark node */}
          <circle cx="24" cy="15.5" r="2" fill="#93C5FD" />
        </svg>
      </div>
      {!iconOnly && (
        <div className="leading-tight">
          <span
            className={`font-display text-lg font-extrabold tracking-tight ${
              light ? 'text-white' : ''
            }`}
            style={!light ? { color: 'var(--text-primary)' } : undefined}
          >
            RECUSSIST
          </span>
          {!compact && (
            <p
              className="text-[11px] font-medium"
              style={{ color: light ? 'rgba(226,232,240,0.85)' : 'var(--text-muted)' }}
            >
              Resume Intelligence
            </p>
          )}
        </div>
      )}
    </div>
  )
}
