import React from 'react'
import {
  BarChart2,
  ClipboardList,
  LogOut,
  ShieldCheck,
  User,
  UserCheck,
  History,
  FileText,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

export default function AdminShell({ activeTab, onTabChange, children }) {
  const { user, logout } = useAuth()

  const navItems = [
    { id: 'overview', label: 'Overview', fullLabel: 'Admin Overview', icon: BarChart2 },
    { id: 'visitors', label: 'Visitors', fullLabel: 'Visitor Management', icon: ClipboardList },
    { id: 'hosts', label: 'Hosts', fullLabel: 'Trusted Hosts', icon: UserCheck },
    { id: 'users', label: 'Users', fullLabel: 'User Management', icon: User },
    { id: 'audit', label: 'Audit', fullLabel: 'Audit Logs', icon: History },
    { id: 'reports', label: 'Reports', fullLabel: 'Visit Reports', icon: FileText },
  ]

  return (
    <div className="vms-dark-scope min-h-screen flex flex-col">
      {/* Top Bar Header */}
      <nav className="vms-panel border-b border-subtle px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ShieldCheck size={20} strokeWidth={2} className="text-accent" aria-hidden="true" />
          <h1 className="text-lg font-semibold text-ink">Administration</h1>
        </div>
        <div className="flex items-center gap-4">
          <div className="hidden sm:flex flex-col items-end text-sm">
            <span className="text-ink font-medium">{user?.email}</span>
            <span className="text-xs text-muted">Administrator</span>
          </div>
          <button
            onClick={logout}
            className="flex items-center gap-2 px-3 py-2 rounded-md text-muted hover:text-ink hover:bg-subtle transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <LogOut size={16} aria-hidden="true" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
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
                <div className="text-xs text-muted">Administrator</div>
              </div>
            </div>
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