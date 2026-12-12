import React from 'react'
import { useState } from 'react'
import axios from 'axios'

export default function CheckOutForm({ onSuccess }) {
  const [visitorId, setVisitorId] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)
  const [checkOutResult, setCheckOutResult] = useState(null)

  const getAuthHeaders = () => {
    const token = localStorage.getItem('token')
    return {
      Authorization: token ? `Bearer ${token}` : '',
      'Content-Type': 'application/json'
    }
  }

  const API_BASE = process.env.NODE_ENV === 'production' 
    ? '/api' 
    : 'http://localhost:5000/api'

  const handleCheckOut = async (e) => {
    e.preventDefault()
    
    if (!visitorId.trim()) {
      setError('Please enter a visitor ID')
      return
    }
    
    setError('')
    setLoading(true)
    
    try {
      const response = await axios.post(`${API_BASE}/visitors/checkout`, { visitorId }, {
        headers: getAuthHeaders()
      })
      const data = response.data
      setCheckOutResult(data.visitor || data)
      setSuccess('Check-out successful!')
      if (onSuccess) onSuccess(data.visitor || data)
    } catch (err) {
      setError(err.response?.data?.message || 'Check-out failed. Visitor not found.')
    } finally {
      setLoading(false)
    }
  }

  const handleResendPass = async () => {
    if (!visitorId.trim()) {
      setError('Please enter a visitor ID')
      return
    }
    
    setError('')
    setLoading(true)
    
    try {
      await axios.post(`${API_BASE}/visitors/resend-pass`, { visitorId }, {
        headers: getAuthHeaders()
      })
      
      setSuccess('QR pass resent to visitor email')
    } catch (err) {
      setError('ID not found')
    } finally {
      setLoading(false)
    }
  }

  const handleInputChange = (e) => {
    setVisitorId(e.target.value)
  }

  return (
    <div className="vms-panel p-6 sm:p-8">
      <h3 className="text-xl font-semibold text-ink mb-4">Visitor Check-out</h3>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-200 p-3 rounded mb-4" role="alert">
          {error}
        </div>
      )}
      
      {success && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 p-3 rounded mb-4" role="status">
          {success}
        </div>
      )}

      {checkOutResult && (
        <div className="bg-surface border border-subtle rounded-lg p-4 mb-4">
          <h4 className="text-sm font-medium text-ink mb-2">Check-out Details</h4>
          <p><span className="text-muted">Name:</span> <span className="text-ink font-medium">{checkOutResult.name}</span></p>
        </div>
      )}
      
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-ink mb-2" htmlFor="visitorId">
            Visitor ID
          </label>
          <input
            type="text"
            id="visitorId"
            value={visitorId}
            onChange={handleInputChange}
            className="vms-input"
            placeholder="Enter visitor ID"
            disabled={loading}
            autoComplete="one-time-code"
          />
        </div>
        
        <div className="flex gap-3">
          <button
            type="button"
            onClick={handleCheckOut}
            disabled={loading || !visitorId.trim()}
            className="vms-btn-primary flex-1"
          >
            {loading ? 'Processing...' : 'Check Out'}
          </button>
          <button
            type="button"
            onClick={handleResendPass}
            disabled={loading || !visitorId.trim()}
            className="vms-btn-secondary flex-1"
          >
            Resend QR Pass
          </button>
        </div>
      </div>
    </div>
  )
}