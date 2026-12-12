import React, { useState, useEffect } from 'react'
import axios from 'axios'
import { useAuth } from '../context/AuthContext'

export default function HostDashboard({ onSuccess }) {
  const [activeTab, setActiveTab] = useState('schedule')
  const [loading, setLoading] = useState({ schedule: false, visits: false, cancel: false })
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  
  // Form state
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    purpose: '',
    scheduledDate: '',
    scheduledTime: '10:00',
    hostId: ''
  })
  
  // Data state
  const [scheduledVisits, setScheduledVisits] = useState([])
  const [myHost, setMyHost] = useState(null)
  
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
  
  // Get user info
  const { user } = useAuth()
  
  // Fetch host record and visits on mount
  useEffect(() => {
    if (!user || user.role !== 'host') return
    fetchHostData()
    fetchMyVisits()
  }, [user])
  
  const fetchHostData = async () => {
    setLoading({ schedule: true, visits: false, cancel: false })
    setError('')
    
    try {
      const response = await axios.get(`${API_BASE}/admin/hosts/active`, {
        headers: getAuthHeaders()
      })
      const hosts = response.data.hosts || []
      // Find host matching current user's email
      const matchedHost = hosts.find(h => h.email === user.email)
      setMyHost(matchedHost || null)
      if (matchedHost) {
        setFormData(prev => ({ ...prev, hostId: matchedHost._id }))
      }
    } catch (err) {
      setError('Failed to load host information')
    } finally {
      setLoading({ schedule: false, visits: false, cancel: false })
    }
  }
  
  const fetchMyVisits = async () => {
    setLoading(prev => ({ ...prev, visits: true }))
    
    try {
      const response = await axios.get(`${API_BASE}/scheduled/my`, {
        headers: getAuthHeaders()
      })
      setScheduledVisits(response.data.visits || [])
    } catch (err) {
      setError('Failed to load scheduled visits')
    } finally {
      setLoading(prev => ({ ...prev, visits: false }))
    }
  }
  
  const handleChange = (e) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }))
  }
  
  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    
    // Validate required fields
    if (!formData.name || !formData.phone || !formData.email || !formData.purpose || 
        !formData.scheduledDate || !formData.scheduledTime || !formData.hostId) {
      setError('All fields are required')
      return
    }
    
    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(formData.email)) {
      setError('Invalid email format')
      return
    }
    
    setLoading({ schedule: true, visits: false, cancel: false })
    
    try {
      await axios.post(`${API_BASE}/scheduled`, {
        ...formData,
        scheduledDate: new Date(formData.scheduledDate).toISOString().split('T')[0],
        scheduledTime: formData.scheduledTime
      }, {
        headers: getAuthHeaders()
      })
      
      setSuccess('Visit scheduled successfully')
      setFormData({
        name: '',
        phone: '',
        email: '',
        purpose: '',
        scheduledDate: '',
        scheduledTime: '10:00',
        hostId: formData.hostId
      })
      
      // Refresh visits
      await fetchMyVisits()
      
      if (onSuccess) onSuccess()
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to schedule visit')
    } finally {
      setLoading({ schedule: false, visits: false, cancel: false })
    }
  }
  
  const handleCancelVisit = async (visitId, visitName) => {
    if (!window.confirm(`Cancel visit for ${visitName}?`)) return
    
    setLoading(prev => ({ ...prev, cancel: true }))
    setError('')
    setSuccess('')
    
    try {
      await axios.post(`${API_BASE}/scheduled/cancel`, { visitorId: visitId }, {
        headers: getAuthHeaders()
      })
      
      setSuccess('Visit cancelled successfully')
      await fetchMyVisits()
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to cancel visit')
    } finally {
      setLoading(prev => ({ ...prev, cancel: false }))
    }
  }
  
  const canCancel = (visit) => {
    if (!visit.scheduledArrival) return false
    const arrivalDate = new Date(visit.scheduledArrival)
    return arrivalDate > new Date()
  }
  
  if (!user || user.role !== 'host') {
    return (
      <div className="vms-panel p-6">
        <h3 className="text-xl font-semibold text-ink mb-4">Access Denied</h3>
        <p className="text-muted">Host dashboard is only accessible to users with the host role.</p>
      </div>
    )
  }
  
  return (
    <div className="space-y-6">
      {/* Error/Success Messages */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-200 p-3 rounded" role="alert">
          {error}
        </div>
      )}
      
      {success && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 p-3 rounded" role="status">
          {success}
        </div>
      )}
      
      {/* Tab Navigation */}
      <div className="flex space-x-1 bg-subtle rounded-lg p-1">
        <button
          onClick={() => setActiveTab('schedule')}
          className={`px-4 py-2 rounded-md text-sm font-medium transition-colors
            ${activeTab === 'schedule' 
              ? 'bg-accent text-white' 
              : 'text-muted hover:text-ink'
            }`}
        >
          Schedule Visitor
        </button>
        <button
          onClick={() => setActiveTab('visits')}
          className={`px-4 py-2 rounded-md text-sm font-medium transition-colors
            ${activeTab === 'visits' 
              ? 'bg-accent text-white' 
              : 'text-muted hover:text-ink'
            }`}
        >
          My Upcoming Visits
        </button>
      </div>
      
      {/* Tab Content */}
      {activeTab === 'schedule' && (
        <ScheduleVisitForm
          formData={formData}
          loading={loading.schedule}
          myHost={myHost}
          onChange={handleChange}
          onSubmit={handleSubmit}
        />
      )}
      
      {activeTab === 'visits' && (
        <MyVisitsList
          visits={scheduledVisits}
          loading={loading.visits}
          onCancel={handleCancelVisit}
          canCancel={canCancel}
          onCancelLoading={loading.cancel}
        />
      )}
    </div>
  )
}

// Helper components

function ScheduleVisitForm({ formData, loading, myHost, onChange, onSubmit }) {
  const today = new Date().toISOString().split('T')[0]
  
  return (
    <div className="vms-panel p-6 sm:p-8">
      <h3 className="text-xl font-semibold text-ink mb-6">Schedule New Visitor</h3>
      
      {!myHost && (
        <div className="bg-yellow-500/10 border border-yellow-500/30 text-yellow-200 p-3 rounded mb-4">
          Your host identity is not linked. Please contact an administrator to set up your host account.
        </div>
      )}
      
      <form onSubmit={onSubmit} className="space-y-4">
        {/* Visitor Details - same as walk-in form */}
        <div>
          <label className="block text-sm font-medium text-ink mb-2" htmlFor="name">
            Visitor Name
          </label>
          <input
            type="text"
            id="name"
            name="name"
            value={formData.name}
            onChange={onChange}
            className="vms-input"
            placeholder="John Doe"
            required
            disabled={loading}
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
            onChange={onChange}
            className="vms-input"
            placeholder="1234567890"
            required
            disabled={loading}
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
            onChange={onChange}
            className="vms-input"
            placeholder="john@example.com"
            required
            disabled={loading}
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
            onChange={onChange}
            className="vms-input"
            placeholder="Quarterly business meeting"
            required
            disabled={loading}
          />
        </div>
        
        {/* Scheduled Arrival Fields */}
        <div>
          <label className="block text-sm font-medium text-ink mb-2" htmlFor="scheduledDate">
            Scheduled Date
          </label>
          <input
            type="date"
            id="scheduledDate"
            name="scheduledDate"
            value={formData.scheduledDate}
            onChange={onChange}
            className="vms-input"
            required
            disabled={loading}
            min={today}
          />
        </div>
        
        <div>
          <label className="block text-sm font-medium text-ink mb-2" htmlFor="scheduledTime">
            Scheduled Time
          </label>
          <input
            type="time"
            id="scheduledTime"
            name="scheduledTime"
            value={formData.scheduledTime}
            onChange={onChange}
            className="vms-input"
            required
            disabled={loading}
          />
        </div>
        
        <button
          type="submit"
          disabled={loading || !myHost}
          className="vms-btn-primary w-full"
        >
          {loading ? 'Scheduling...' : 'Schedule Visit'}
        </button>
      </form>
    </div>
  )
}

function MyVisitsList({ visits, loading, onCancel, canCancel, onCancelLoading }) {
  if (loading) {
    return (
      <div className="vms-panel p-6">
        <h3 className="text-xl font-semibold text-ink mb-4">My Upcoming Visits</h3>
        <div className="text-center py-8 text-muted">
          <p>Loading visits...</p>
        </div>
      </div>
    )
  }
  
  if (visits.length === 0) {
    return (
      <div className="vms-panel p-6">
        <h3 className="text-xl font-semibold text-ink mb-4">My Upcoming Visits</h3>
        <div className="text-center py-8 text-muted">
          <p>No upcoming scheduled visits</p>
        </div>
      </div>
    )
  }
  
  return (
    <div className="vms-panel p-6">
      <h3 className="text-xl font-semibold text-ink mb-4">My Upcoming Visits</h3>
      
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-subtle">
            <tr>
              <th className="px-3 py-2 text-left text-muted">Name</th>
              <th className="px-3 py-2 text-left text-muted">Date</th>
              <th className="px-3 py-2 text-left text-muted">Purpose</th>
              <th className="px-3 py-2 text-left text-muted">Status</th>
              <th className="px-3 py-2 text-left text-muted">Actions</th>
            </tr>
          </thead>
          <tbody>
            {visits.map(visit => (
              <tr key={visit._id} className="border-t border-subtle/50">
                <td className="px-3 py-2 text-ink">{visit.name}</td>
                <td className="px-3 py-2 text-muted">
                  {new Date(visit.scheduledArrival).toLocaleLocaleString()}
                </td>
                <td className="px-3 py-2 text-muted">{visit.purpose}</td>
                <td className="px-3 py-2">
                  <span className={`px-2 py-0.5 rounded text-xs font-medium
                    ${visit.status === 'scheduled' ? 'bg-blue-500/20 text-blue-200' : ''}
                    ${visit.status === 'approved' ? 'bg-emerald-500/20 text-emerald-200' : ''}
                    ${visit.status === 'denied' ? 'bg-red-500/20 text-red-200' : ''}
                  `}>
                    {visit.status}
                  </span>
                </td>
                <td className="px-3 py-2">
                  {canCancel(visit) && (
                    <button
                      onClick={() => onCancel(visit._id, visit.name)}
                      disabled={onCancelLoading}
                      className="text-red-400 hover:text-red-300 text-sm"
                    >
                      Cancel
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

