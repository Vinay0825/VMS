import React, { useState, useEffect } from 'react'
import axios from 'axios'

export default function ExpectedArrivals({ onSuccess }) {
  const [visits, setVisits] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedVisit, setSelectedVisit] = useState(null)
  const [checkinLoading, setCheckinLoading] = useState(false)
  const [approveLoading, setApproveLoading] = useState(false)
  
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
  
  useEffect(() => {
    fetchExpectedArrivals()
  }, [])
  
  const fetchExpectedArrivals = async () => {
    setLoading(true)
    setError('')
    
    try {
      const response = await axios.get(`${API_BASE}/scheduled/expected`, {
        headers: getAuthHeaders()
      })
      setVisits(response.data.visits || [])
    } catch (err) {
      setError('Failed to load expected arrivals')
    } finally {
      setLoading(false)
    }
  }
  
  const handleApprove = async (visit) => {
    setApproveLoading(true)
    setError('')
    
    try {
      await axios.post(`${API_BASE}/scheduled/approve`, {
        visitorId: visit._id
      }, {
        headers: getAuthHeaders()
      })
      
      setVisits(prev => prev.filter(v => v._id !== visit._id))
      // Refresh visits
      await fetchExpectedArrivals()
    } catch (err) {
      setError(err.response?.data?.message || 'Approval failed')
    } finally {
      setApproveLoading(false)
    }
  }
  
  const handleCheckIn = async (visit) => {
    setCheckinLoading(true)
    setError('')
    
    try {
      await axios.post(`${API_BASE}/scheduled/checkin`, {
        visitorId: visit._id
      }, {
        headers: getAuthHeaders()
      })
      
      setVisits(prev => prev.filter(v => v._id !== visit._id))
      if (onSuccess) onSuccess(visit)
    } catch (err) {
      setError(err.response?.data?.message || 'Check-in failed')
    } finally {
      setCheckinLoading(false)
    }
  }
  
  const getStatusColor = (status) => {
    const colors = {
      'scheduled': 'bg-blue-500/20 text-blue-200',
      'approved': 'bg-emerald-500/20 text-emerald-200',
      'denied': 'bg-red-500/20 text-red-200'
    }
    return colors[status] || 'bg-gray-500/20 text-gray-200'
  }
  
  const formatDate = (date) => {
    if (!date) return '—'
    try {
      return new Date(date).toLocaleLocaleString()
    } catch {
      return '—'
    }
  }
  
  // Consolidated render with proper loading/error/empty states
  if (loading) {
    return (
      <div className="vms-panel p-6">
        <h3 className="text-xl font-semibold text-ink mb-4">Expected Arrivals</h3>
        <div className="text-center py-8 text-muted">
          <p>Loading expected arrivals...</p>
        </div>
      </div>
    )
  }
  
  if (error) {
    return (
      <div className="vms-panel p-6">
        <h3 className="text-xl font-semibold text-ink mb-4">Expected Arrivals</h3>
        <div className="bg-red-500/10 border border-red-500/30 text-red-200 p-3 rounded mb-4" role="alert">
          {error}
        </div>
        <div className="text-center py-8 text-muted">
          <p>Unable to load expected arrivals</p>
        </div>
      </div>
    )
  }
  
  if (visits.length === 0) {
    return (
      <div className="vms-panel p-6">
        <h3 className="text-xl font-semibold text-ink mb-4">Expected Arrivals</h3>
        <div className="text-center py-8 text-muted">
          <p>No expected arrivals</p>
        </div>
      </div>
    )
  }
  
  return (
    <div className="vms-panel p-6">
      <h3 className="text-xl font-semibold text-ink mb-4">Expected Arrivals</h3>
      
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-subtle">
            <tr>
              <th className="px-3 py-2 text-left text-muted">Name</th>
              <th className="px-3 py-2 text-left text-muted">Host</th>
              <th className="px-3 py-2 text-left text-muted">Purpose</th>
              <th className="px-3 py-2 text-left text-muted">Scheduled</th>
              <th className="px-3 py-2 text-left text-muted">Status</th>
              <th className="px-3 py-2 text-left text-muted">Reference</th>
              <th className="px-3 py-2 text-left text-muted">Actions</th>
            </tr>
          </thead>
          <tbody>
            {visits.map(visit => (
              <tr key={visit._id} className="border-t border-subtle/50">
                <td className="px-3 py-2 text-ink font-medium">{visit.name}</td>
                <td className="px-3 py-2 text-muted">{visit.hostName}</td>
                <td className="px-3 py-2 text-muted">{visit.purpose}</td>
                <td className="px-3 py-2 text-muted text-sm">
                  {formatDate(visit.scheduledArrival)}
                </td>
                <td className="px-3 py-2">
                  <span className={`px-2 py-0.5 rounded text-xs font-medium ${getStatusColor(visit.status)}`}>
                    {visit.status}
                  </span>
                </td>
                <td className="px-3 py-2 text-muted font-mono text-xs">{visit.referenceCode}</td>
                <td className="px-3 py-2">
                  {visit.status === 'scheduled' && (
                    <button
                      onClick={() => setSelectedVisit(visit)}
                      className="text-accent hover:text-accent/80 text-sm mr-2"
                    >
                      View
                    </button>
                  )}
                  {visit.status === 'scheduled' && (
                    <button
                      onClick={() => handleApprove(visit)}
                      disabled={approveLoading}
                      className="text-amber-400 hover:text-amber-300 text-sm mr-2"
                    >
                      Approve
                    </button>
                  )}
                  {visit.status === 'approved' && (
                    <button
                      onClick={() => setSelectedVisit(visit)}
                      className="text-accent hover:text-accent/80 text-sm mr-2"
                    >
                      View
                    </button>
                  )}
                  {visit.status === 'approved' && (
                    <button
                      onClick={() => handleCheckIn(visit)}
                      disabled={checkinLoading}
                      className="text-emerald-400 hover:text-emerald-300 text-sm"
                    >
                      Check-in
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      
      {/* Preview Modal */}
      {selectedVisit && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-subtle rounded-lg p-6 w-full max-w-md mx-4">
            <h3 className="text-xl font-semibold text-ink mb-4">Visitor Details</h3>
            
            <div className="space-y-3">
              <div>
                <p className="text-xs text-muted">Name</p>
                <p className="text-ink font-medium">{selectedVisit.name}</p>
              </div>
              <div>
                <p className="text-xs text-muted">Host</p>
                <p className="text-ink">{selectedVisit.hostName}</p>
              </div>
              <div>
                <p className="text-xs text-muted">Email</p>
                <p className="text-ink">{selectedVisit.email}</p>
              </div>
              <div>
                <p className="text-xs text-muted">Phone</p>
                <p className="text-ink">{selectedVisit.phone}</p>
              </div>
              <div>
                <p className="text-xs text-muted">Purpose</p>
                <p className="text-ink">{selectedVisit.purpose}</p>
              </div>
              <div>
                <p className="text-xs text-muted">Scheduled Arrival</p>
                <p className="text-ink">{formatDate(selectedVisit.scheduledArrival)}</p>
              </div>
              <div>
                <p className="text-xs text-muted">Status</p>
                <span className={`px-2 py-0.5 rounded text-xs font-medium ${getStatusColor(selectedVisit.status)}`}>
                  {selectedVisit.status}
                </span>
              </div>
              <div>
                <p className="text-xs text-muted">Reference Code</p>
                <p className="text-ink font-mono">{selectedVisit.referenceCode}</p>
              </div>
            </div>
            
            <div className="mt-6 flex justify-end gap-2">
              {selectedVisit.status === 'scheduled' && (
                <button
                  onClick={() => {
                    handleApprove(selectedVisit)
                    setSelectedVisit(null)
                  }}
                  disabled={approveLoading}
                  className="px-4 py-2 text-sm text-ink bg-accent hover:bg-accent/80 rounded"
                >
                  Approve & Check-in
                </button>
              )}
              {selectedVisit.status === 'approved' && (
                <button
                  onClick={() => {
                    handleCheckIn(selectedVisit)
                    setSelectedVisit(null)
                  }}
                  disabled={checkinLoading}
                  className="px-4 py-2 text-sm text-ink bg-emerald-400 hover:bg-emerald-300 rounded"
                >
                  Check-in
                </button>
              )}
              <button
                onClick={() => setSelectedVisit(null)}
                className="px-4 py-2 text-sm text-muted hover:text-ink"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}