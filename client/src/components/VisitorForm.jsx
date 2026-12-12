import React, { useState, useEffect } from 'react'
import axios from 'axios'

export default function VisitorForm({ onSuccess }) {
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    purpose: '',
    hostId: ''
  })
  
  const [hosts, setHosts] = useState([])
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const API_BASE = process.env.NODE_ENV === 'production' 
    ? '/api' 
    : 'http://localhost:5000/api'

  const getAuthHeaders = () => {
    const token = localStorage.getItem('token')
    return {
      Authorization: token ? `Bearer ${token}` : '',
      'Content-Type': 'application/json'
    }
  }

  // Fetch active hosts on component mount
  useEffect(() => {
    const fetchHosts = async () => {
      try {
        const response = await axios.get(`${API_BASE}/admin/hosts/active`, {
          headers: getAuthHeaders()
        })
        setHosts(response.data.hosts || [])
      } catch (err) {
        console.error('Error fetching hosts:', err)
        setError('Failed to load host directory')
      }
    }
    fetchHosts()
  }, [])

  const handleChange = (e) => {
    setFormData(prev => ({
      ...prev,
      [e.target.name]: e.target.value
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    setSubmitting(true)
    
    if (!formData.hostId) {
      setError('Please select a host')
      setSubmitting(false)
      return
    }

    try {
      const response = await axios.post(`${API_BASE}/visitors`, formData, {
        headers: getAuthHeaders()
      })
      
      setSuccess('Visitor created')
      setFormData({
        name: '',
        phone: '',
        email: '',
        purpose: '',
        hostId: ''
      })
      
      if (onSuccess) onSuccess(response.data.visitor.id)
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to create'
      setError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  const selectedHost = hosts.find(h => h._id === formData.hostId)

  return (
    <div className="vms-panel p-6 sm:p-8">
      <h3 className="text-xl font-semibold text-ink mb-4">Register New Visitor</h3>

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
      
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-ink mb-2" htmlFor="name">
            Visitor Name
          </label>
          <input
            type="text"
            id="name"
            name="name"
            value={formData.name}
            onChange={handleChange}
            className="vms-input"
            placeholder="John Doe"
            required
            autoComplete="name"
          />
        </div>
        
        <div>
          <label className="block text-sm font-medium text-ink mb-2" htmlFor="phone">
            Phone
          </label>
          <input
            type="tel"
            id="phone"
            name="phone"
            value={formData.phone}
            onChange={handleChange}
            className="vms-input"
            placeholder="1234567890"
            required
            autoComplete="tel"
          />
        </div>
        
        <div>
          <label className="block text-sm font-medium text-ink mb-2" htmlFor="email">
            Visitor Email
          </label>
          <input
            type="email"
            id="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            className="vms-input"
            placeholder="john@example.com"
            required
            autoComplete="email"
          />
        </div>
        
        <div>
          <label className="block text-sm font-medium text-ink mb-2" htmlFor="purpose">
            Visit Purpose
          </label>
          <input
            type="text"
            id="purpose"
            name="purpose"
            value={formData.purpose}
            onChange={handleChange}
            className="vms-input"
            placeholder="Meeting"
            required
          />
        </div>
        
        <div>
          <label className="block text-sm font-medium text-ink mb-2" htmlFor="hostId">
            Registered Host
          </label>
          <select
            id="hostId"
            name="hostId"
            value={formData.hostId}
            onChange={handleChange}
            className="vms-input"
            required
          >
            <option value="">Select a host...</option>
            {hosts.length === 0 ? (
              <option value="" disabled>No active hosts available</option>
            ) : (
              hosts.map(host => (
                <option key={host._id} value={host._id}>
                  {host.fullName} ({host.email})
                </option>
              ))
            )}
          </select>
          {hosts.length > 0 && (
            <p className="text-xs text-muted mt-1">
              Host info will be loaded from trusted directory
            </p>
          )}
        </div>
        
        <button
          type="submit"
          disabled={submitting}
          className="vms-btn-primary w-full"
        >
          {submitting ? 'Creating...' : 'Create Visitor'}
        </button>
      </form>
    </div>
  )
}