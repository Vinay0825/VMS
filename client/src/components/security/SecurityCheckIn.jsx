import React, { useState, useEffect } from 'react'
import axios from 'axios'

export default function SecurityCheckIn({ onSuccess }) {
  const [visitors, setVisitors] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedVisitor, setSelectedVisitor] = useState(null)
  const [showPreview, setShowPreview] = useState(false)
  const [checkinLoading, setCheckinLoading] = useState(false)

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

  // Fetch eligible visitors on component mount
  useEffect(() => {
    fetchEligibleVisitors()
  }, [])

  const fetchEligibleVisitors = async () => {
    setLoading(true)
    setError('')
    
    try {
      const response = await axios.get(`${API_BASE}/visitors/eligible`, {
        headers: getAuthHeaders()
      })
      setVisitors(response.data.visitors || [])
    } catch (err) {
      console.error('Error fetching eligible visitors:', err)
      setError(err.response?.data?.message || 'Failed to load visitors')
    } finally {
      setLoading(false)
    }
  }

  const handleSearch = async () => {
    if (!searchQuery.trim()) {
      fetchEligibleVisitors()
      return
    }

    setLoading(true)
    setError('')
    
    try {
      const response = await axios.get(`${API_BASE}/visitors/search?q=${encodeURIComponent(searchQuery)}`, {
        headers: getAuthHeaders()
      })
      // Filter to only show approved, not checked-in visitors
      const eligible = (response.data.visitors || []).filter(v => 
        v.status === 'approved' && !v.entryTime && !v.exitTime
      )
      setVisitors(eligible)
    } catch (err) {
      console.error('Error searching visitors:', err)
      setError(err.response?.data?.message || 'Search failed')
    } finally {
      setLoading(false)
    }
  }

  const handleCheckIn = async (visitorId) => {
    setCheckinLoading(true)
    setError('')
    setSuccess('')
    
    try {
      const response = await axios.post(`${API_BASE}/visitors/checkin`, {
        visitorId
      }, {
        headers: getAuthHeaders()
      })
      
      // Remove the checked-in visitor from the list
      setVisitors(prev => prev.filter(v => v._id !== visitorId))
      
      // Refresh eligible visitors list
      await fetchEligibleVisitors()
      
      if (onSuccess) {
        onSuccess(response.data.visitor)
      }
      
      setSuccess('Check-in successful')
    } catch (err) {
      console.error('Check-in failed:', err)
      setError(err.response?.data?.message || 'Check-in failed')
    } finally {
      setCheckinLoading(false)
    }
  }

  const getVisitTypeLabel = (visitType) => {
    if (!visitType || visitType === 'walkin') return 'Walk-in'
    if (visitType === 'scheduled') return 'Scheduled'
    return visitType.charAt(0).toUpperCase() + visitType.slice(1)
  }

  const getStatusLabel = (status) => {
    return status.charAt(0).toUpperCase() + status.slice(1)
  }

  const handleRowClick = (visitor) => {
    // Don't change entryTime - just show preview
    setSelectedVisitor(visitor)
    setShowPreview(true)
  }

  const handlePreviewClose = () => {
    setShowPreview(false)
    setSelectedVisitor(null)
  }

  const handleConfirmCheckin = () => {
    if (selectedVisitor) {
      handleCheckIn(selectedVisitor._id)
      setShowPreview(false)
      setSelectedVisitor(null)
    }
  }

  if (loading && visitors.length === 0) {
    return (
      <div className="vms-panel p-6">
        <h3 className="text-xl font-semibold text-ink mb-4">Security Check-in</h3>
        <div className="text-center py-8 text-muted">
          Loading eligible visitors...
        </div>
      </div>
    )
  }

  return (
    <div className="vms-panel p-6">
      <h3 className="text-xl font-semibold text-ink mb-4">Security Check-in</h3>
      
      {error && (
        <div className="bg-status-danger/10 border border-status-danger text-status-danger p-3 rounded mb-4" role="alert">
          {error}
        </div>
      )}
      
      {success && (
        <div className="bg-status-success/10 border border-status-success text-status-success p-3 rounded mb-4" role="alert">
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
              fetchEligibleVisitors()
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
          <p>No eligible visitors found.</p>
          <p className="text-sm mt-2">All approved visitors have already checked in.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-subtle">
              <tr>
                <th className="px-4 py-2 text-left text-muted">Name</th>
                <th className="px-4 py-2 text-left text-muted">Host</th>
                <th className="px-4 py-2 text-left text-muted">Purpose</th>
                <th className="px-4 py-2 text-left text-muted">Type</th>
                <th className="px-4 py-2 text-left text-muted">Status</th>
                <th className="px-4 py-2 text-left text-muted">Ref Code</th>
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
                  <td className="px-4 py-2 text-muted">{visitor.purpose}</td>
                  <td className="px-4 py-2 text-muted">{getVisitTypeLabel(visitor.visitType)}</td>
                  <td className="px-4 py-2">
                    <span className="px-2 py-0.5 rounded text-xs font-medium bg-emerald-400/20 text-emerald-400">
                      {getStatusLabel(visitor.status)}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-muted font-mono text-xs">
                    {visitor.referenceCode || 'N/A'}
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

      {/* QR Scan toggle */}
      <div className="mt-4 pt-4 border-t border-subtle">
        <button
          onClick={() => {
            // Reset to show all eligible visitors
            setSearchQuery('')
            fetchEligibleVisitors()
          }}
          className="text-sm text-muted hover:text-ink"
        >
          Reset search
        </button>
      </div>

      {/* Visitor Preview Modal */}
      {showPreview && selectedVisitor && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={handlePreviewClose}>
          <div className="bg-surface border border-subtle rounded-lg max-w-md w-full p-6" onClick={(e) => e.stopPropagation()}>
            <h4 className="text-lg font-semibold text-ink mb-4 flex items-center gap-2">
              Visitor Details
            </h4>
            
            <div className="space-y-3 text-sm">
              <div>
                <span className="text-muted">Name:</span>
                <span className="text-ink font-medium ml-2">{selectedVisitor.name}</span>
              </div>
              
              <div>
                <span className="text-muted">Email:</span>
                <span className="text-ink ml-2 font-mono text-xs break-all">{selectedVisitor.email}</span>
              </div>
              
              <div>
                <span className="text-muted">Phone:</span>
                <span className="text-ink ml-2">{selectedVisitor.phone}</span>
              </div>
              
              <div>
                <span className="text-muted">Host:</span>
                <span className="text-ink ml-2">{selectedVisitor.hostName}</span>
              </div>
              
              <div>
                <span className="text-muted">Host Email:</span>
                <span className="text-ink ml-2 font-mono text-xs break-all">{selectedVisitor.hostEmail}</span>
              </div>
              
              <div>
                <span className="text-muted">Purpose:</span>
                <span className="text-ink ml-2">{selectedVisitor.purpose}</span>
              </div>
              
              <div>
                <span className="text-muted">Visit Type:</span>
                <span className="text-ink ml-2">{getVisitTypeLabel(selectedVisitor.visitType)}</span>
              </div>
              
              <div>
                <span className="text-muted">Approval Status:</span>
                <span className="text-ink ml-2">
                  <span className="px-2 py-0.5 rounded text-xs font-medium bg-emerald-400/20 text-emerald-400">
                    {getStatusLabel(selectedVisitor.status)}
                  </span>
                </span>
              </div>
              
              <div>
                <span className="text-muted">Reference Code:</span>
                <span className="text-ink ml-2 font-mono text-xs">{selectedVisitor.referenceCode || 'N/A'}</span>
              </div>
              
              <div>
                <span className="text-muted">Entry Eligibility:</span>
                <span className="text-ink ml-2 text-emerald-400 font-medium">✓ Eligible for check-in</span>
              </div>
              
              {selectedVisitor.passCode && (
                <div>
                  <span className="text-muted">Pass Code:</span>
                  <span className="text-ink ml-2 font-mono text-xs">{selectedVisitor.passCode}</span>
                </div>
              )}
            </div>
            
            <div className="mt-6 flex gap-3 justify-end">
              <button
                onClick={handlePreviewClose}
                className="px-4 py-2 rounded-md text-sm text-muted bg-subtle hover:text-ink"
              >
                Close
              </button>
              <button
                onClick={handleConfirmCheckin}
                disabled={checkinLoading}
                className="px-4 py-2 rounded-md text-sm text-white bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50"
              >
                {checkinLoading ? 'Checking in...' : 'Confirm Check-in'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}