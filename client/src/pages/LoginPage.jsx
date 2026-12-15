import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ClipboardList,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import BrandMark from '../components/ui/BrandMark'
import AlertBanner from '../components/ui/AlertBanner'

const WORKFLOW_HIGHLIGHTS = [
  {
    Icon: ShieldCheck,
    title: 'Host-approved entry',
    description: 'Every visit requires explicit host confirmation before a pass is issued.',
  },
  {
    Icon: CheckCircle2,
    title: 'Reference code verification',
    description: 'Human-readable codes prevent duplicate check-ins at reception.',
  },
  {
    Icon: ClipboardList,
    title: 'Role-scoped operations',
    description: 'Dedicated workflows for security desk staff and facility administrators.',
  },
]

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { login } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const { user } = await login(email, password)
      if (user?.role === 'admin') {
        navigate('/admin')
      } else {
        navigate('/dashboard')
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="vms-dark-scope vms-grid-backdrop min-h-screen flex flex-col justify-center px-4 py-8 sm:px-6 lg:px-8">
      <main className="w-full max-w-5xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Brand & operational context */}
          <div className="lg:col-span-7">
            <BrandMark subtitle="Access Control" />

            <p className="lg:hidden mt-3 text-sm text-muted">
              Facility reception, host approval, and reference code verification.
            </p>

            <div className="hidden lg:block mt-8">
              <h2 className="text-3xl font-semibold tracking-tight text-ink leading-tight max-w-lg text-balance">
                Facility reception and visitor access, verified at the gate.
              </h2>
              <p className="mt-4 text-base text-muted max-w-md leading-relaxed">
                Register arriving guests, route host approvals by email, and verify single-use reference codes from one console.
              </p>

              <ul className="mt-8 space-y-4 max-w-md">
                {WORKFLOW_HIGHLIGHTS.map(({ Icon, title, description }) => (
                  <li key={title} className="flex items-start gap-3.5">
                    <div className="w-8 h-8 rounded-md bg-surface border border-subtle flex items-center justify-center text-accent-soft shrink-0 mt-0.5">
                      <Icon size={16} aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-ink">{title}</p>
                      <p className="text-sm text-muted leading-snug mt-0.5">{description}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Authentication panel */}
          <section
            aria-labelledby="login-heading"
            className="lg:col-span-5 w-full max-w-md mx-auto lg:max-w-none"
          >
            <div className="vms-panel p-6 sm:p-8">
              <div>
                <h1 id="login-heading" className="text-2xl font-semibold tracking-tight text-ink">
                  VMS Login
                </h1>
                <p className="mt-1.5 text-sm text-muted">
                  Sign in with your security or administrator account.
                </p>
              </div>

              {error && (
                <AlertBanner
                  variant="error"
                  message={error}
                  onDismiss={() => setError('')}
                  className="mt-5"
                />
              )}

              <form className="mt-6 space-y-5" onSubmit={handleSubmit}>
                <div>
                  <label htmlFor="email" className="block text-sm font-medium text-ink mb-2">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail
                      size={16}
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-dim"
                    />
                    <input
                      type="email"
                      id="email"
                      name="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      autoComplete="email"
                      spellCheck={false}
                      placeholder="security@vms.com"
                      className="vms-input pl-10 pr-3.5 py-2.5"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="password" className="block text-sm font-medium text-ink mb-2">
                    Password
                  </label>
                  <div className="relative">
                    <Lock
                      size={16}
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-dim"
                    />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      id="password"
                      name="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      className="vms-input pl-10 pr-11 py-2.5"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label="Show/hide characters"
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-md text-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent transition-colors"
                    >
                      {showPassword ? (
                        <EyeOff size={18} aria-hidden="true" />
                      ) : (
                        <Eye size={18} aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="vms-btn-primary w-full mt-2"
                >
                  {loading ? (
                    <>
                      <Loader2 size={16} aria-hidden="true" className="animate-spin" />
                      <span>Signing in…</span>
                    </>
                  ) : (
                    'Login'
                  )}
                </button>
              </form>

              <div className="mt-6 pt-5 border-t border-subtle flex items-center justify-between text-xs text-dim">
                <span>Authorized facility personnel only</span>
                <span translate="no" className="font-mono">v1.0</span>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}
