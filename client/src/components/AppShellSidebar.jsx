import React from 'react'
import {
  BarChart2,
  ClipboardList,
  LogOut,
  ShieldCheck,
  User,
  Calendar,
  UserCheck,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function AppShellSidebar({ activeTab, onTabChange, children }) {
  const { user, logout } = useAuth()

  const navItems = [
    { id: 'overview', label: 'Overview', fullLabel: 'Security Overview', icon: BarChart2 },
    { id: 'expected', label: 'Expected', fullLabel: 'Expected Arrivals', icon: Calendar },
    { id: 'checkin', label: 'Check-in', fullLabel: 'Security Check-in', icon: UserCheck },
    { id: 'register', label: 'Register', fullLabel: 'Register Visitor', icon: ClipboardList },
    { id: 'checkout', label: 'Check-out', fullLabel: 'Check-out Visitor', icon: ShieldCheck },
  ]

  return (
    <div className="vms-dark-scope min-h-screen flex flex-col">
      {/* Top Bar Header */}
      <nav className="vms-panel border-b border-subtle px-4 py-3 flex items-center justify-between">
        <h1 className="text-lg font-semibold text-ink">Security Dashboard</h1>
        <div className="text-sm text-muted">{user?.email}</div>
      </nav>

      {/* Main Content Area with Sidebar */}
      <div className="flex-1 flex">
        {/* Navigation Sidebar */}
        <aside className="vms-panel flex flex-col w-64 border-r border-subtle">
          {/* Navigation */}
          <nav className="flex-1 p-2 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon
              const isActive = activeTab === item.id
              return (
                <button
                  key={item.id}
                  onClick={() => onTabChange(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors
                    ${isActive 
                      ? 'bg-accent text-white' 
                      : 'text-muted hover:text-ink hover:bg-subtle'
                    }`}
                  aria-label={item.fullLabel}
                >
                  <Icon size={18} aria-hidden="true" />
                  {item.label}
                </button>
              )
            })}
          </nav>

          {/* User Info & Logout */}
          <div className="p-4 border-t border-subtle">
            <div className="flex items-center gap-3 mb-3">
              <User size={20} className="text-muted" aria-hidden="true" />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-ink truncate">{user?.email}</div>
                <div className="text-xs text-muted">Security Guard</div>
              </div>
            </div>
            <button
              onClick={logout}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-muted hover:text-ink hover:bg-subtle rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <LogOut size={16} aria-hidden="true" />
              Logout
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  )
}