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
  PanelLeftClose,
  PanelLeftOpen,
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

const SIDEBAR_STORAGE_KEY = 'recussist_sidebar_collapsed'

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
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true'
  })
  const [mobileOpen, setMobileOpen] = useState(false)
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)

  const toggleSidebar = () => {
    setCollapsed((prev) => {
      const next = !prev
      localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next))
      return next
    })
  }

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
    : 'Recussist Member'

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

  const SidebarContent = ({ isMobile = false }: { isMobile?: boolean }) => {
    const isCollapsed = collapsed && !isMobile
    return (
      <div
        className="flex h-full flex-col justify-between border-r theme-sidebar"
        style={{
          backgroundColor: 'var(--bg-sidebar)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex flex-col min-h-0 flex-1">
          {/* Brand header + Collapse/Expand button */}
          <div
            className={`flex border-b transition-all duration-200 ${
              isCollapsed
                ? 'flex-col items-center gap-2 px-2 py-3'
                : 'items-center justify-between px-4 py-4'
            }`}
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <BrandLogo compact iconOnly={isCollapsed} />

            {!isMobile && (
              <button
                type="button"
                onClick={toggleSidebar}
                aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                aria-expanded={!isCollapsed}
                title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="hidden lg:inline-flex items-center justify-center rounded-lg border p-1.5 transition hover:opacity-80"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                  backgroundColor: 'var(--bg-surface-alt)',
                }}
              >
                {isCollapsed ? (
                  <ChevronRight className="h-4 w-4" />
                ) : (
                  <ChevronLeft className="h-4 w-4" />
                )}
              </button>
            )}

            {isMobile && (
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5"
                style={{ color: 'var(--text-muted)' }}
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>

          {/* User Profile Header Card */}
          <div
            className={`border-b transition-all duration-200 ${
              isCollapsed ? 'px-2 py-3' : 'px-4 py-4'
            }`}
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div
              className={`flex items-center gap-3 ${isCollapsed ? 'justify-center' : ''}`}
              title={isCollapsed ? `${user?.full_name} (${designation})` : undefined}
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={user?.full_name || 'Avatar'}
                  className="h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-electric-400/30"
                />
              ) : (
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-display text-sm font-bold shadow-sm"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--accent-contrast)',
                  }}
                >
                  {initials}
                </div>
              )}
              {!isCollapsed && (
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
          <nav
            className={`flex-1 space-y-1 p-3 ${
              isCollapsed ? 'overflow-visible' : 'overflow-y-auto overflow-x-hidden'
            }`}
          >
            {allNavItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => isMobile && setMobileOpen(false)}
                aria-label={item.label}
                title={isCollapsed ? item.label : undefined}
                className={`group relative flex items-center rounded-xl py-2.5 text-sm font-medium transition-all duration-150 ${
                  isCollapsed ? 'justify-center px-2' : 'gap-3 px-3'
                }`}
                style={({ isActive }) => ({
                  backgroundColor: isActive ? 'var(--sidebar-active-bg)' : 'transparent',
                  color: isActive ? 'var(--sidebar-active-text)' : 'var(--text-secondary)',
                })}
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span
                        className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full"
                        style={{ backgroundColor: 'var(--sidebar-active-bar)' }}
                      />
                    )}
                    <item.icon className="h-4.5 w-4.5 shrink-0 transition-transform duration-150 group-hover:scale-105" />
                    {!isCollapsed && <span className="truncate">{item.label}</span>}

                    {/* Hover Tooltip when Sidebar is Collapsed */}
                    {isCollapsed && (
                      <span
                        role="tooltip"
                        className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-semibold opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        {item.label}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Logout Button */}
        <div className="border-t p-3" style={{ borderColor: 'var(--border-subtle)' }}>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Logout"
            title={isCollapsed ? 'Logout' : undefined}
            className={`group relative flex w-full items-center rounded-xl py-2.5 text-sm font-semibold text-red-500 transition hover:bg-red-500/10 ${
              isCollapsed ? 'justify-center px-2' : 'gap-3 px-3'
            }`}
          >
            <LogOut className="h-4.5 w-4.5 shrink-0" />
            {!isCollapsed && <span>Logout</span>}
            {isCollapsed && (
              <span
                role="tooltip"
                className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-semibold opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                Logout
              </span>
            )}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div
      className="min-h-screen flex overflow-x-hidden"
      style={{ backgroundColor: 'var(--bg-app)', color: 'var(--text-primary)' }}
    >
      {/* Desktop Fixed/Collapsible Sidebar */}
      <aside
        data-collapsed={collapsed ? 'true' : 'false'}
        className={`hidden lg:block shrink-0 sticky top-0 h-screen z-40 transition-[width] duration-200 ease-in-out ${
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
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border p-2 lg:hidden"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label={collapsed ? 'Maximize sidebar' : 'Minimize sidebar'}
              title={collapsed ? 'Maximize sidebar' : 'Minimize sidebar'}
              className="hidden lg:inline-flex rounded-lg border p-1.5 transition hover:opacity-80"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
                backgroundColor: 'var(--bg-surface-alt)',
              }}
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
            <div className="lg:hidden">
              <BrandLogo compact />
            </div>
            <p
              className="hidden lg:block truncate text-xs font-semibold"
              style={{ color: 'var(--text-muted)' }}
            >
              Recussist &mdash; Career Intelligence Workspace
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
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
