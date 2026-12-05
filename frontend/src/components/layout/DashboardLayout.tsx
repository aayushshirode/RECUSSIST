import React, { useEffect, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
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
  UserCircle,
  X,
} from 'lucide-react'
import { workspaceApi } from '../../api/workspace'
import { useAuth } from '../../context/AuthContext'
import { BrandLogo } from '../common/BrandLogo'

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

  const SidebarContent = ({ isMobile = false }: { isMobile?: boolean }) => (
    <div className="flex h-full flex-col justify-between bg-white border-r border-slate-200">
      <div>
        {/* Brand header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-4">
          {!collapsed || isMobile ? <BrandLogo compact /> : <div className="mx-auto"><BrandLogo compact /></div>}
          {!isMobile && (
            <button
              onClick={() => setCollapsed((c) => !c)}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden lg:inline-flex rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-navy-900"
            >
              {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
          )}
          {isMobile && (
            <button
              onClick={() => setMobileOpen(false)}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* User Profile Header Card */}
        <div className="border-b border-slate-100 px-4 py-4">
          <div className={`flex items-center gap-3 ${collapsed && !isMobile ? 'justify-center' : ''}`}>
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={user?.full_name || 'Avatar'}
                className="h-11 w-11 shrink-0 rounded-full object-cover ring-2 ring-electric-100"
              />
            ) : (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-navy-800 to-electric-500 font-display text-sm font-bold text-white shadow-sm">
                {initials}
              </div>
            )}
            {(!collapsed || isMobile) && (
              <div className="min-w-0">
                <p className="truncate font-display text-sm font-extrabold text-navy-900">
                  {user?.full_name}
                </p>
                <p className="truncate text-xs font-semibold text-gradient-blue">{designation}</p>
              </div>
            )}
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="space-y-1 p-3">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => isMobile && setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-navy-900 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-navy-900'
                } ${collapsed && !isMobile ? 'justify-center px-2' : ''}`
              }
              title={collapsed && !isMobile ? item.label : undefined}
            >
              <item.icon className="h-4.5 w-4.5 shrink-0" />
              {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
            </NavLink>
          ))}
        </nav>
      </div>

      {/* Logout Button */}
      <div className="border-t border-slate-100 p-3">
        <button
          onClick={handleLogout}
          className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50 ${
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
    <div className="min-h-screen bg-slate-50 flex">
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
            className="fixed inset-0 bg-navy-950/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full">
            <SidebarContent isMobile />
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
          <button
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            className="rounded-lg border border-slate-200 p-2 text-navy-900"
          >
            <Menu className="h-5 w-5" />
          </button>
          <BrandLogo compact />
          <div className="h-8 w-8 rounded-full bg-navy-900 text-xs font-bold text-white flex items-center justify-center">
            {initials}
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
