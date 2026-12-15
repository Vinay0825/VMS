import React from 'react'
import {
  BarChart2,
  ClipboardList,
  LogOut,
  ShieldCheck,
  User,
  UserCheck,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function AppShell({ children, activeTab, onTabChange }) {
  const { user, logout } = useAuth()

  const navItems = [
    { id: 'register', label: 'Register Visitor', icon: ClipboardList },
    { id: 'checkin', label: 'Security Check-in', icon: UserCheck },
    { id: 'checkout', label: 'Check-out', icon: ShieldCheck },
  ]

  return (
    <div className="vms-dark-scope min-h-screen flex flex-col">
      {/* Top Bar */}
      <header className="vms-panel flex items-center justify-between px-4 py-3 border-b border-subtle">
        <div className="flex items-center gap-3">
          <ShieldCheck size={20} strokeWidth={2} className="text-accent" aria-hidden="true" />
          <h1 className="text-lg font-semibold text-ink">Security Dashboard</h1>
        </div>
        <div className="flex items-center gap-4">
          <div className="hidden sm:flex flex-col items-end text-sm">
            <span className="text-ink font-medium">{user?.email}</span>
            <span className="text-xs text-muted">Security Guard</span>
          </div>
          <button
            onClick={logout}
            className="flex items-center gap-2 px-3 py-2 rounded-md text-muted hover:text-ink hover:bg-subtle transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <LogOut size={16} aria-hidden="true" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto p-4">{children}</main>
    </div>
  )
}