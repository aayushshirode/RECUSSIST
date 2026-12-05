import React from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AdminRoute, ProtectedRoute } from './components/auth/ProtectedRoute'
import { DashboardLayout } from './components/layout/DashboardLayout'
import { AuthProvider } from './context/AuthContext'
import { ThemeProvider } from './context/ThemeContext'
import { AdminConsolePage } from './pages/AdminConsolePage'
import { AnalysisReportsPage } from './pages/AnalysisReportsPage'
import { AtsCheckerPage } from './pages/AtsCheckerPage'
import { DashboardPage } from './pages/DashboardPage'
import { ForcePasswordChangePage } from './pages/ForcePasswordChangePage'
import { ForgotPasswordPage } from './pages/ForgotPasswordPage'
import { HelpSupportPage } from './pages/HelpSupportPage'
import { LandingPage } from './pages/LandingPage'
import { LoginPage } from './pages/LoginPage'
import { ProfilePage } from './pages/ProfilePage'
import { RegisterPage } from './pages/RegisterPage'
import { ResumeBuilderPage } from './pages/ResumeBuilderPage'
import { ResumeLibraryPage } from './pages/ResumeLibraryPage'
import { SettingsPage } from './pages/SettingsPage'

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <ThemeProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route
              path="/change-initial-password"
              element={
                <ProtectedRoute>
                  <ForcePasswordChangePage />
                </ProtectedRoute>
              }
            />

            <Route
              element={
                <ProtectedRoute>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/ats-checker" element={<AtsCheckerPage />} />
              <Route path="/builder" element={<ResumeBuilderPage />} />
              <Route path="/library" element={<ResumeLibraryPage />} />
              <Route path="/reports" element={<AnalysisReportsPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/help" element={<HelpSupportPage />} />
              <Route
                path="/admin"
                element={
                  <AdminRoute>
                    <AdminConsolePage />
                  </AdminRoute>
                }
              />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ThemeProvider>
    </AuthProvider>
  )
}

export default App
