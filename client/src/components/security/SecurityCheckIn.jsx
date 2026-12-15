import React, { useState, useEffect, useRef } from 'react'
import axios from 'axios'
import { getApiBase } from '../../utils/env'

export default function SecurityCheckIn({ onSuccess }) {
  const [visitors, setVisitors] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedVisitor, setSelectedVisitor] = useState(null)
  const [showPreview, setShowPreview] = useState(false)
  const [checkinLoading, setCheckinLoading] = useState(false)
  const [lastUpdated, setLastUpdated] = useState(null)
  
  // SSE event source reference for cleanup
  const sseControllerRef = useRef(null)
  const reconnectTimeoutRef = useRef(null)
  const reconnectAttemptsRef = useRef(0)
  const maxReconnectAttempts = 5
  const baseReconnectDelay = 1000 // 1 second base delay
  
  const API_BASE = getApiBase()

  const getAuthHeaders = () => {
    const token = localStorage.getItem('token')
    return {
      Authorization: token ? `Bearer ${token}` : '',
      'Content-Type': 'application/json'
    }
  }
  
  // Parse SSE event from text stream
  const parseSSEvent = (line) => {
    if (line.startsWith('event: ')) {
      return { type: line.slice(7).trim() }
    } else if (line.startsWith('data: ')) {
      return { data: line.slice(6) }
    }
    return null
  }
  
  // Calculate exponential backoff delay
  const getReconnectDelay = (attempts) => {
    return Math.min(baseReconnectDelay * Math.pow(2, attempts), 30000) // Max 30 seconds
  }

  // SSE setup for real-time updates using fetch with Authorization header
  useEffect(() => {
    const token = localStorage.getItem('token')
    if (!token) return
    
    let shouldContinue = true
    
    // Use fetch for SSE with Authorization header support
    const connectSSE = () => {
      if (!shouldContinue) return
      
      const url = `${API_BASE}/visitors/events`
      const response = new Response('') // Placeholder
      
      const controller = new AbortController()
      const signal = controller.signal
      
      sseControllerRef.current = controller
      
      fetch(url, {
        method: 'GET',
        headers: {
          'Accept': 'text/event-stream',
          'Authorization': `Bearer ${token}`
        },
        signal
      }).then(response => {
        if (!response.ok) {
          throw new Error('SSE connection failed')
        }
        
        const reader = response.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ''
        let eventType = null
        
        const processEvent = () => {
          if (!shouldContinue) return
          
          return reader.read().then(({ done, value }) => {
            if (done) {
              // Stream ended, try to reconnect
              if (shouldContinue) {
                handleReconnect()
              }
              return
            }
            
            // Decode the chunk and add to buffer
            const chunk = decoder.decode(value, { stream: true })
            buffer += chunk
            
            // Process complete lines
            const lines = buffer.split('\n')
            buffer = lines.pop() // Keep incomplete line in buffer
            
            for (const line of lines) {
              const trimmed = line.trim()
              if (trimmed === '') {
                // Empty line - fire the event
                if (eventType) {
                  const data = buffer
                  if (data) {
                    handleSSEEvent(eventType, JSON.parse(data))
                  }
                  eventType = null
                }
              } else if (trimmed.startsWith('event: ')) {
                eventType = trimmed.slice(7).trim()
              } else if (trimmed.startsWith('data: ')) {
                buffer = trimmed.slice(6)
              } else if (trimmed.startsWith(': ')) {
                // Ping comment - ignore
              }
            }
            
            // Continue processing
            processEvent()
          }).catch(err => {
            if (err.name !== 'AbortError') {
              console.error('SSE stream error:', err)
              if (shouldContinue) {
                handleReconnect()
              }
            }
          })
        }
        
        processEvent()
      }).catch(err => {
        if (err.name !== 'AbortError') {
          console.error('SSE connection error:', err)
          if (shouldContinue) {
            handleReconnect()
          }
        }
      })
    }
    
    // Handle SSE events
    const handleSSEEvent = (eventType, data) => {
      console.log('SSE event received:', eventType, data)
      
      switch (eventType) {
        case 'visitor_checked_in':
        case 'visitor_checked_out':
        case 'visitor_denied':
          setVisitors(prev => prev.filter(v => v._id !== data.visitorId))
          setLastUpdated(`Updated: ${new Date().toLocaleTimeString()}`)
          break
        case 'visitor_approved':
          // Refresh eligible visitors when approved
          fetchEligibleVisitors()
          break
      }
    }
    
    // Handle reconnection with backoff
    const handleReconnect = () => {
      if (!shouldContinue) return
      
      const attempts = reconnectAttemptsRef.current + 1
      reconnectAttemptsRef.current = attempts
      
      if (attempts > maxReconnectAttempts) {
        console.log('Max reconnection attempts reached')
        return
      }
      
      const delay = getReconnectDelay(attempts - 1)
      console.log(`Reconnecting in ${delay}ms (attempt ${attempts})`)
      
      reconnectTimeoutRef.current = setTimeout(() => {
        if (shouldContinue) {
          connectSSE()
        }
      }, delay)
    }
    
    // Start SSE connection
    connectSSE()
    
    // Cleanup on unmount
    return () => {
      shouldContinue = false
      if (sseControllerRef.current) {
        sseControllerRef.current.abort()
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current)
      }
    }
  }, [API_BASE])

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
      // Filter to only show approved, not checked in visitors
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
      
      setLastUpdated(`Checked in: ${new Date().toLocaleTimeString()}`)
    } catch (err) {
      console.error('Check-in failed:', err)
      // Keep preview open if check-in fails
      setError(err.response?.data?.message || 'Check-in failed')
    } finally {
      setCheckinLoading(false)
    }
  }

  const getVisitTypeLabel = (visitType) => {
    if (!visitType || visitType === 'walk_in') return 'Walk-in'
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
    setError('')
  }

  const handleConfirmCheckin = () => {
    if (selectedVisitor) {
      handleCheckIn(selectedVisitor._id)
      setShowPreview(false)
      setSelectedVisitor(null)
    }
  }

  const handleCheckInFromPreview = () => {
    if (selectedVisitor) {
      handleCheckIn(selectedVisitor._id)
      // Close preview after successful check-in
      if (!error) {
        setShowPreview(false)
        setSelectedVisitor(null)
      }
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
      
      {/* Real-time status indicator */}
      {lastUpdated && !loading && visitors.length > 0 && (
        <div className="text-xs text-muted mb-2">
          {lastUpdated}
        </div>
      )}
      
      {error && (
        <div className="bg-status-danger/10 border border-status-danger text-status-danger p-3 rounded mb-4" role="alert">
          {error}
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
          {visitors.length > 0 ? 'Refreshing...' : 'Loading...'}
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

      {/* Reset button */}
      <div className="mt-4 pt-4 border-t border-subtle">
        <button
          onClick={() => {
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
              
              {error && (
                <div className="bg-status-danger/10 border border-status-danger text-status-danger p-2 rounded text-sm">
                  {error}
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