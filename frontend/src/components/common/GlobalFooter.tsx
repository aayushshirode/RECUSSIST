import React, { useEffect, useState } from 'react'
import { Mail, Phone, UserCheck } from 'lucide-react'
import { workspaceApi } from '../../api/workspace'
import { DEFAULT_SITE_CONFIG, type SiteConfig } from '../../constants/siteConfig'

let cachedConfig: SiteConfig | null = null

export const GlobalFooter: React.FC = () => {
  const [config, setConfig] = useState<SiteConfig>(cachedConfig || DEFAULT_SITE_CONFIG)

  useEffect(() => {
    if (cachedConfig) return
    workspaceApi
      .getSiteConfig()
      .then((res) => {
        cachedConfig = res
        setConfig(res)
      })
      .catch(() => {
        // Keep defaults from environment config if offline
      })
  }, [])

  return (
    <footer
      className="border-t px-4 py-6 sm:px-6 lg:px-8 transition-colors duration-200"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
        color: 'var(--text-secondary)',
      }}
    >
      <div className="mx-auto max-w-7xl">
        {/* Sequential, one-per-line left-aligned contact block */}
        <div className="flex flex-col items-start gap-1.5 text-left text-xs sm:text-sm">
          <div className="flex items-center gap-2">
            <UserCheck className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
            <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
              Name:
            </span>
            <span>{config.owner_name || 'Configured via SUPPORT_OWNER_NAME'}</span>
          </div>

          <div className="flex items-center gap-2">
            <Mail className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
            <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
              Email:
            </span>
            {config.contact_email ? (
              <a
                href={`mailto:${config.contact_email}`}
                className="hover:underline"
                style={{ color: 'var(--accent-text)' }}
              >
                {config.contact_email}
              </a>
            ) : (
              <span>Configured via SUPPORT_CONTACT_EMAIL</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Phone className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
            <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
              Contact:
            </span>
            <a
              href={`tel:${(config.contact_phone || '+91 78218 94135').replace(/\s+/g, '')}`}
              className="hover:underline"
              style={{ color: 'var(--accent-text)' }}
            >
              {config.contact_phone || '+91 78218 94135'}
            </a>
          </div>
        </div>

        {/* Centered copyright block underneath */}
        <div
          className="mt-5 border-t pt-4 text-center text-xs font-medium"
          style={{
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-muted)',
          }}
        >
          © 2026 Recussist. All Rights Reserved.
        </div>
      </div>
    </footer>
  )
}
