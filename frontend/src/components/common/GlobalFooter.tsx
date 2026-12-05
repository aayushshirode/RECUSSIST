import React, { useEffect, useState } from 'react'
import { Mail, Phone, UserCheck } from 'lucide-react'
import { workspaceApi } from '../../api/workspace'
import { DEFAULT_SITE_CONFIG, type SiteConfig } from '../../constants/siteConfig'
import { BrandLogo } from './BrandLogo'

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
      <div className="mx-auto flex max-w-7xl flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-1.5">
          <BrandLogo compact />
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {config.tagline}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
          <div className="inline-flex items-center gap-1.5">
            <UserCheck className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
            <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
              Owner:
            </span>
            <span>{config.owner_name || 'Configured via SUPPORT_OWNER_NAME'}</span>
          </div>

          <div className="inline-flex items-center gap-1.5">
            <Mail className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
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

          <div className="inline-flex items-center gap-1.5">
            <Phone className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
            <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
              Phone:
            </span>
            {config.contact_phone ? (
              <a
                href={`tel:${config.contact_phone}`}
                className="hover:underline"
                style={{ color: 'var(--accent-text)' }}
              >
                {config.contact_phone}
              </a>
            ) : (
              <span>Configured via SUPPORT_CONTACT_PHONE</span>
            )}
          </div>
        </div>

        <div className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
          {config.copyright_text}
        </div>
      </div>
    </footer>
  )
}
