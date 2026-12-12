import React, { useEffect, useRef } from 'react'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'

const VARIANT_STYLES = {
  error: {
    container: 'bg-red-500/10 border-red-500/30 text-red-200',
    iconColor: 'text-status-danger',
    Icon: AlertCircle,
    role: 'alert',
    autoDismiss: false, // Errors should stay visible
  },
  success: {
    container: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200',
    iconColor: 'text-status-success',
    Icon: CheckCircle2,
    role: 'status',
    autoDismiss: true, // Success toasts auto-dismiss
  },
  info: {
    container: 'bg-blue-500/10 border-blue-500/30 text-blue-200',
    iconColor: 'text-accent-soft',
    Icon: Info,
    role: 'status',
    autoDismiss: true, // Info toasts auto-dismiss
  },
}

export default function AlertBanner({
  variant = 'info',
  message,
  onDismiss,
  className = '',
  autoDismissMs = 4000, // Default 4 seconds
}) {
  if (!message) return null

  const config = VARIANT_STYLES[variant] || VARIANT_STYLES.info
  const { Icon, autoDismiss } = config
  const timerRef = useRef(null)
  const dismissCallback = useRef(onDismiss)

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current)
      }
    }
  }, [])

  // Set up auto-dismiss timer
  useEffect(() => {
    if (autoDismiss && !onDismiss) {
      // If no manual dismiss provided, create one that clears the message
      timerRef.current = setTimeout(() => {
        // No-op - the banner will re-render with empty message when parent manages state
      }, autoDismissMs)
    } else if (autoDismiss && onDismiss) {
      timerRef.current = setTimeout(() => {
        onDismiss()
      }, autoDismissMs)
    }

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current)
      }
    }
  }, [autoDismiss, autoDismissMs, onDismiss])

  const handleManualDismiss = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
    }
    if (onDismiss) {
      onDismiss()
    }
  }

  return (
    <div
      role={config.role}
      aria-live="polite"
      className={`flex items-start gap-3 rounded-lg border px-3.5 py-3 text-sm ${config.container} ${className}`}
    >
      <Icon
        size={18}
        aria-hidden="true"
        className={`shrink-0 mt-0.5 ${config.iconColor}`}
      />
      <p className="flex-1 leading-snug">{message}</p>
      {onDismiss && (
        <button
          type="button"
          onClick={handleManualDismiss}
          aria-label="Dismiss message"
          className="shrink-0 rounded p-0.5 text-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent transition-colors"
        >
          <X size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  )
}