import React, { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  FileCheck2,
  FilePlus2,
  FolderKanban,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldAlert,
  UserCircle,
  X,
} from 'lucide-react'
import { workspaceApi } from '../../api/workspace'
import { useAuth } from '../../context/AuthContext'
import { BrandLogo } from '../common/BrandLogo'
import { GlobalFooter } from '../common/GlobalFooter'
import { ThemeSwitcher } from '../common/ThemeSwitcher'

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/ats-checker', label: 'ATS Resume Checker', icon: FileCheck2 },
  { to: '/builder', label: 'Resume Builder', icon: FilePlus2 },
  { to: '/library', label: 'My Resume Library', icon: FolderKanban },
  { to: '/reports', label: 'Analysis Reports', icon: BarChart3 },
  { to: '/profile', label: 'My Profile', icon: UserCircle },
  { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/help', label: 'Help & Support', icon: HelpCircle },
]

export const DashboardLayout: React.FC = () => {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)

  useEffect(() => {
    let objectUrl: string | null = null
    let cancelled = false
    if (user?.id && user?.profile?.avatar_url) {
      workspaceApi
        .fetchAvatarBlobUrl(user.id)
        .then((url) => {
          if (!cancelled) {
            objectUrl = url
            setAvatarUrl(url)
          } else {
            URL.revokeObjectURL(url)
          }
        })
        .catch(() => setAvatarUrl(null))
    } else {
      setAvatarUrl(null)
    }
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [user?.id, user?.profile?.avatar_url])

  const initials = (user?.full_name || 'R')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0].toUpperCase())
    .join('')

  const designation = user?.profile
    ? `${user.profile.occupation} • ${user.profile.specialization}`
    : 'RECUSSIST Member'

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const allNavItems =
    user?.role === 'ADMIN'
      ? [
          ...NAV_ITEMS,
          { to: '/admin', label: 'Admin Console', icon: ShieldAlert },
        ]
      : NAV_ITEMS

  const SidebarContent = ({ isMobile = false }: { isMobile?: boolean }) => (
    <div
      className="flex h-full flex-col justify-between border-r theme-sidebar"
      style={{
        backgroundColor: 'var(--bg-sidebar)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="flex flex-col min-h-0 flex-1">
        {/* Brand header */}
        <div
          className="flex items-center justify-between border-b px-4 py-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          {!collapsed || isMobile ? (
            <BrandLogo compact />
          ) : (
            <div className="mx-auto">
              <BrandLogo compact />
            </div>
          )}
          {!isMobile && (
            <button
              onClick={() => setCollapsed((c) => !c)}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden lg:inline-flex rounded-lg p-1.5 transition hover:opacity-80"
              style={{ color: 'var(--text-muted)' }}
            >
              {collapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </button>
          )}
          {isMobile && (
            <button
              onClick={() => setMobileOpen(false)}
              className="rounded-lg p-1.5"
              style={{ color: 'var(--text-muted)' }}
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* User Profile Header Card */}
        <div
          className="border-b px-4 py-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div
            className={`flex items-center gap-3 ${
              collapsed && !isMobile ? 'justify-center' : ''
            }`}
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={user?.full_name || 'Avatar'}
                className="h-11 w-11 shrink-0 rounded-full object-cover ring-2 ring-electric-400/30"
              />
            ) : (
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-display text-sm font-bold shadow-sm"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-contrast)',
                }}
              >
                {initials}
              </div>
            )}
            {(!collapsed || isMobile) && (
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p
                    className="truncate font-display text-sm font-extrabold"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {user?.full_name}
                  </p>
                  {user?.role === 'ADMIN' && (
                    <span
                      className="rounded px-1.5 py-0.5 text-[9px] font-bold uppercase"
                      style={{
                        backgroundColor: 'var(--accent-soft)',
                        color: 'var(--accent-text)',
                      }}
                    >
                      Admin
                    </span>
                  )}
                </div>
                <p
                  className="truncate text-xs font-medium"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {designation}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto space-y-1 p-3">
          {allNavItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => isMobile && setMobileOpen(false)}
              className="group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150"
              style={({ isActive }) => ({
                backgroundColor: isActive ? 'var(--sidebar-active-bg)' : 'transparent',
                color: isActive ? 'var(--sidebar-active-text)' : 'var(--text-secondary)',
              })}
              title={collapsed && !isMobile ? item.label : undefined}
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span
                      className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full"
                      style={{ backgroundColor: 'var(--sidebar-active-bar)' }}
                    />
                  )}
                  <item.icon
                    className={`h-4.5 w-4.5 shrink-0 transition-transform duration-150 group-hover:scale-105 ${
                      collapsed && !isMobile ? 'mx-auto' : ''
                    }`}
                  />
                  {(!collapsed || isMobile) && (
                    <span className="truncate">{item.label}</span>
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </div>

      {/* Logout Button */}
      <div
        className="border-t p-3"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <button
          onClick={handleLogout}
          className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-red-500 transition hover:bg-red-500/10 ${
            collapsed && !isMobile ? 'justify-center px-2' : ''
          }`}
          title="Logout"
        >
          <LogOut className="h-4.5 w-4.5 shrink-0" />
          {(!collapsed || isMobile) && <span>Logout</span>}
        </button>
      </div>
    </div>
  )

  return (
    <div
      className="min-h-screen flex"
      style={{ backgroundColor: 'var(--bg-app)', color: 'var(--text-primary)' }}
    >
      {/* Desktop Fixed Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen transition-all duration-200 ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full animate-page-enter">
            <SidebarContent isMobile />
          </div>
        </div>
      )}

      {/* Main Content Area + Global Top Utility Bar + Global Footer */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header
          className="sticky top-0 z-30 flex items-center justify-between border-b px-4 py-3 sm:px-6 lg:px-8 transition-colors duration-200"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border p-2 lg:hidden"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="lg:hidden">
              <BrandLogo compact />
            </div>
            <p className="hidden lg:block text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
              RECUSSIST &mdash; Career Intelligence Workspace
            </p>
          </div>

          <div className="flex items-center gap-3">
            <ThemeSwitcher />
          </div>
        </header>

        <main
          key={location.pathname}
          className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-7xl w-full mx-auto animate-page-enter"
        >
          <Outlet />
        </main>

        <GlobalFooter />
      </div>
    </div>
  )
}
