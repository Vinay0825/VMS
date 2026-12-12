import React, { useState, useEffect } from 'react'
import axios from 'axios'

export default function SecurityCheckOut({ onSuccess }) {
  const [visitors, setVisitors] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedVisitor, setSelectedVisitor] = useState(null)
  const [showPreview, setShowPreview] = useState(false)
  const [checkoutLoading, setCheckoutLoading] = useState(false)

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

  // Fetch currently inside visitors on component mount
  useEffect(() => {
    fetchCurrentlyInside()
  }, [])

  const fetchCurrentlyInside = async () => {
    setLoading(true)
    setError('')
    
    try {
      const response = await axios.get(`${API_BASE}/visitors/recent-checkins`, {
        headers: getAuthHeaders()
      })
      // Filter to only show visitors who are currently inside (have entryTime, no exitTime)
      const insideVisitors = (response.data.visitors || []).filter(v => v.entryTime && !v.exitTime)
      setVisitors(insideVisitors)
    } catch (err) {
      console.error('Error fetching currently inside visitors:', err)
      setError(err.response?.data?.message || 'Failed to load visitors')
    } finally {
      setLoading(false)
    }
  }

  const handleSearch = async () => {
    if (!searchQuery.trim()) {
      fetchCurrentlyInside()
      return
    }

    setLoading(true)
    setError('')
    
    try {
      const response = await axios.get(`${API_BASE}/visitors/search?q=${encodeURIComponent(searchQuery)}`, {
        headers: getAuthHeaders()
      })
      // Filter to only show visitors who are currently inside (have entryTime, no exitTime)
      const insideVisitors = (response.data.visitors || []).filter(v => v.entryTime && !v.exitTime)
      setVisitors(insideVisitors)
    } catch (err) {
      console.error('Error searching visitors:', err)
      setError(err.response?.data?.message || 'Search failed')
    } finally {
      setLoading(false)
    }
  }

  const handleCheckout = async (visitorId) => {
    setCheckoutLoading(true)
    setError('')
    setSuccess('')
    
    try {
      const response = await axios.post(`${API_BASE}/visitors/checkout`, {
        visitorId
      }, {
        headers: getAuthHeaders()
      })
      
      // Remove the checked-out visitor from the list
      setVisitors(prev => prev.filter(v => v._id !== visitorId))
      
      if (onSuccess) {
        onSuccess(response.data.visitor)
      }
      
      setSuccess('Check-out successful!')
    } catch (err) {
      console.error('Check-out failed:', err)
      setError(err.response?.data?.message || 'Check-out failed')
    } finally {
      setCheckoutLoading(false)
    }
  }

  const formatDuration = (entry, exit) => {
    if (!entry) return '—'
    const start = new Date(entry)
    const end = exit ? new Date(exit) : new Date()
    const diff = Math.floor((end - start) / (1000 * 60))
    const hours = Math.floor(diff / 60)
    const minutes = diff % 60
    if (hours > 0) return `${hours}h ${minutes}m`
    return `${minutes}m`
  }

  const handleRowClick = (visitor) => {
    setSelectedVisitor(visitor)
    setShowPreview(true)
  }

  const handlePreviewClose = () => {
    setShowPreview(false)
    setSelectedVisitor(null)
  }

  const handleConfirmCheckout = () => {
    if (selectedVisitor) {
      handleCheckout(selectedVisitor._id)
      setShowPreview(false)
      setSelectedVisitor(null)
    }
  }

  if (loading && visitors.length === 0) {
    return (
      <div className="vms-panel p-6">
        <h3 className="text-xl font-semibold text-ink mb-4">Visitor Check-out</h3>
        <div className="text-center py-8 text-muted">
          Loading visitors currently inside...
        </div>
      </div>
    )
  }

  return (
    <div className="vms-panel p-6">
      <h3 className="text-xl font-semibold text-ink mb-4">Visitor Check-out</h3>
      
      {error && (
        <div className="bg-status-danger/10 border border-status-danger text-status-danger p-3 rounded mb-4" role="alert">
          {error}
        </div>
      )}
      
      {success && (
        <div className="bg-status-success/10 border border-status-success text-status-success p-3 rounded mb-4" role="status">
          {success}
        </div>
      )}

      {/* Search bar */}
      <div className="mb-4">
        <label className="block text-sm font-medium text-ink mb-2" htmlFor="search">
          Search visitors
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            id="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            className="flex-1 vms-input"
            placeholder="Name, email, or reference code"
          />
          <button
            onClick={handleSearch}
            disabled={loading}
            className="vms-btn-secondary"
          >
            {loading ? 'Searching...' : 'Search'}
          </button>
          <button
            onClick={() => {
              setSearchQuery('')
              fetchCurrentlyInside()
            }}
            disabled={loading}
            className="vms-btn-secondary"
          >
            Clear
          </button>
        </div>
      </div>

      {/* Visitors list */}
      {loading ? (
        <div className="text-center py-8 text-muted">
          Loading...
        </div>
      ) : visitors.length === 0 ? (
        <div className="text-center py-8 text-muted">
          <p>No visitors currently inside.</p>
          <p className="text-sm mt-2">All visitors have checked out or no one is present.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-subtle">
              <tr>
                <th className="px-4 py-2 text-left text-muted">Name</th>
                <th className="px-4 py-2 text-left text-muted">Host</th>
                <th className="px-4 py-2 text-left text-muted">Entry Time</th>
                <th className="px-4 py-2 text-left text-muted">Duration</th>
                <th className="px-4 py-2 text-left text-muted">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visitors.map(visitor => (
                <tr 
                  key={visitor._id} 
                  className="border-t border-subtle/50 hover:bg-subtle/30 cursor-pointer"
                  onClick={() => handleRowClick(visitor)}
                >
                  <td className="px-4 py-2 text-ink font-medium">{visitor.name}</td>
                  <td className="px-4 py-2 text-muted">{visitor.hostName}</td>
                  <td className="px-4 py-2 text-muted text-sm">
                    {new Date(visitor.entryTime).toLocaleTimeString()}
                  </td>
                  <td className="px-4 py-2 text-muted text-sm">
                    {formatDuration(visitor.entryTime, visitor.exitTime)}
                  </td>
                  <td className="px-4 py-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        handleRowClick(visitor)
                      }}
                      className="text-accent hover:text-accent-hover text-sm font-medium mr-2"
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Visitor Preview Modal */}
      {showPreview && selectedVisitor && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={handlePreviewClose}>
          <div className="bg-surface border border-subtle rounded-lg max-w-md w-full p-6" onClick={(e) => e.stopPropagation()}>
            <h4 className="text-lg font-semibold text-ink mb-4 flex items-center gap-2">
              Check-out Confirmation
            </h4>
            
            <div className="space-y-3 text-sm">
              <div>
                <span className="text-muted">Name:</span>
                <span className="text-ink font-medium ml-2">{selectedVisitor.name}</span>
              </div>
              
              <div>
                <span className="text-muted">Host:</span>
                <span className="text-ink ml-2">{selectedVisitor.hostName}</span>
              </div>
              
              <div>
                <span className="text-muted">Purpose:</span>
                <span className="text-ink ml-2">{selectedVisitor.purpose}</span>
              </div>
              
              <div>
                <span className="text-muted">Entry Time:</span>
                <span className="text-ink ml-2">
                  {new Date(selectedVisitor.entryTime).toLocaleString()}
                </span>
              </div>
              
              <div>
                <span className="text-muted">Duration:</span>
                <span className="text-ink ml-2">{formatDuration(selectedVisitor.entryTime, selectedVisitor.exitTime)}</span>
              </div>
              
              <div>
                <span className="text-muted">Currently Inside:</span>
                <span className="text-ink ml-2 text-emerald-400 font-medium">✓ Yes</span>
              </div>
            </div>
            
            <div className="mt-6 flex gap-3 justify-end">
              <button
                onClick={handlePreviewClose}
                className="px-4 py-2 rounded-md text-sm text-muted bg-subtle hover:text-ink"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmCheckout}
                disabled={checkoutLoading}
                className="px-4 py-2 rounded-md text-sm text-white bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50"
              >
                {checkoutLoading ? 'Checking out...' : 'Confirm Check-out'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}