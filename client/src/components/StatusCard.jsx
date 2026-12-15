import React from 'react'
import { Users, UserCheck, Clock, CheckCircle2 } from 'lucide-react'

const statusColors = {
  default: { bg: 'bg-surface', border: 'border-subtle', text: 'text-ink', icon: 'text-accent' },
  success: { bg: 'bg-emerald-500/10', border: 'border-emerald-500/30', text: 'text-emerald-200', icon: 'text-status-success' },
  warning: { bg: 'bg-yellow-500/10', border: 'border-yellow-500/30', text: 'text-yellow-200', icon: 'text-status-warning' },
  danger: { bg: 'bg-red-500/10', border: 'border-red-500/30', text: 'text-red-200', icon: 'text-status-danger' }
}

export default function StatusCard({ 
  title, 
  value, 
  icon: Icon,
  variant = 'default',
  description 
}) {
  const style = statusColors[variant] || statusColors.default

  return (
    <div className={`vms-panel border ${style.border} p-4`}>
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-md bg-subtle flex items-center justify-center">
          <Icon size={18} className={style.icon} aria-hidden="true" />
        </div>
        <div>
          <p className="text-xs text-muted uppercase tracking-wider">{title}</p>
          <p className={`text-2xl font-semibold ${style.text}`}>{value}</p>
          {description && <p className="text-xs text-dim mt-0.5">{description}</p>}
        </div>
      </div>
    </div>
  )
}