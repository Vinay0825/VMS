import React from 'react'
import { ShieldCheck } from 'lucide-react'

export default function BrandMark({ subtitle = 'Access Control' }) {
  return (
    <div className="inline-flex items-center gap-3">
      <div className="w-10 h-10 rounded-lg bg-accent/15 border border-accent/30 flex items-center justify-center text-accent-soft shrink-0">
        <ShieldCheck size={20} strokeWidth={2} aria-hidden="true" />
      </div>
      <div className="leading-tight">
        <div className="flex items-center gap-2">
          <span translate="no" className="text-base font-semibold tracking-tight text-ink">
            VMS
          </span>
          <span className="text-xs font-medium text-muted border border-subtle bg-elevated px-2 py-0.5 rounded">
            {subtitle}
          </span>
        </div>
        <p className="text-xs text-dim mt-0.5">Visitor Management System</p>
      </div>
    </div>
  )
}
