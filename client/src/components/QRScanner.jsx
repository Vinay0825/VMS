import React, { useState } from 'react'
import axios from 'axios'

export default function QRScanner({ onSuccess }) {
  const [qrData, setQrData] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [verification, setVerification] = useState({ 
    loading: false, 
    result: null, 
    error: '' 
  })
  const [checkinLoading, setCheckinLoading] = useState(false)
  const [searchResults, setSearchResults] = useState([])
  const [searchLoading, setSearchLoading] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [showSearch, setShowSearch] = useState(false)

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

  // Step 1: Verify QR pass (read-only)
  const handleVerify = async () => {
    if (!qrData.trim()) {
      setVerification({ loading: false, result: null, error: 'Please scan or enter a qr code' })
      return
    }
    
    setVerification({ loading: true, result: null, error: '' })
    
    try {
      const response = await axios.post(`${API_BASE}/visitors/verify-pass`, { qrData }, {
        headers: getAuthHeaders()
      })
      
      // Read-only verification - no check-in performed
      setVerification({ 
        loading: false, 
        result: response.data.visitor, 
        error: '' 
      })
    } catch (err) {
      setVerification({ 
        loading: false, 
        result: null, 
        error: err.response?.data?.message || 'Invalid QR code' 
      })
    }
  }

  // Search by name, email, or reference code
  const handleSearch = async () => {
    if (!searchQuery.trim() || searchQuery.length < 2) {
      setSearchError('Enter at least 2 characters to search')
      return
    }
    
    setSearchLoading(true)
    setSearchError('')
    setSearchResults([])
    
    try {
      const response = await axios.get(`${API_BASE}/visitors/search?q=${encodeURIComponent(searchQuery)}`, {
        headers: getAuthHeaders()
      })
      setSearchResults(response.data.visitors || [])
    } catch (err) {
      setSearchError(err.response?.data?.message || 'Search failed')
    } finally {
      setSearchLoading(false)
    }
  }

  // Check-in from search result (handles both regular and scheduled visitors)
  const handleCheckInFromSearch = async (visitorId) => {
    setCheckinLoading(true)
    setVerification({ loading: false, result: null, error: '' })
    
    try {
      const response = await axios.post(`${API_BASE}/visitors/checkin`, { 
        visitorId 
      }, {
        headers: getAuthHeaders()
      })
      
      setSearchResults([])
      setSearchQuery('')
      setShowSearch(false)
      
      if (onSuccess) onSuccess(response.data.visitor)
    } catch (err) {
      setVerification({ 
        loading: false, 
        result: null, 
        error: err.response?.data?.message || 'Check-in failed' 
      })
    } finally {
      setCheckinLoading(false)
    }
  }

  // Step 2: Confirm check-in (explicit action)
  const handleConfirmCheckin = async () => {
    if (!verification.result?.id) return
    
    setCheckinLoading(true)
    
    try {
      const response = await axios.post(`${API_BASE}/visitors/checkin`, { 
        visitorId: verification.result.id 
      }, {
        headers: getAuthHeaders()
      })
      
      setVerification({ loading: false, result: null, error: '' })
      setQrData('')
      
      if (onSuccess) onSuccess(response.data.visitor)
    } catch (err) {
      setCheckinLoading(false)
      setVerification({ 
        loading: false, 
        result: null, 
        error: err.response?.data?.message || 'Check-in failed' 
      })
    }
  }

  const handleInputChange = (e) => {
    setQrData(e.target.value)
    // Clear verification result when input changes
    if (verification.result) setVerification({ loading: false, result: null, error: '' })
  }

  const handleSearchInputChange = (e) => {
    setSearchQuery(e.target.value)
    if (searchError) setSearchError('')
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !verification.result && !showSearch)
      handleVerify()
  }

  const getStatusColor = (status) => {
    const colors = {
      'pending': 'bg-yellow-500/20 text-yellow-200',
      'scheduled': 'bg-blue-500/20 text-blue-200',
      'approved': 'bg-emerald-500/20 text-emerald-200',
      'denied': 'bg-red-500/20 text-red-200'
    }
    return colors[status] || 'bg-gray-500/20 text-gray-200'
  }

  return (
    <div className="vms-panel p-6 sm:p-8">
      <h3 className="text-xl font-semibold text-ink mb-4">QR Check-in</h3>

      {/* Toggle between QR and Search modes */}
      <div className="flex gap-2 mb-4">
        <button
          type="button"
          onClick={() => setShowSearch(false)}
          className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
            !showSearch 
              ? 'bg-accent text-white' 
              : 'bg-subtle text-muted hover:text-ink'
          }`}
        >
          QR Scan
        </button>
        <button
          type="button"
          onClick={() => setShowSearch(true)}
          className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
            showSearch 
              ? 'bg-accent text-white' 
              : 'bg-subtle text-muted hover:text-ink'
          }`}
        >
          Search by Name/Email
        </button>
      </div>

      {/* Search Mode */}
      {showSearch ? (
        <div className="space-y-4">
          {searchError && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-200 p-3 rounded mb-4" role="alert">
              {searchError}
            </div>
          )}
          
          <div>
            <label className="block text-sm font-medium text-ink mb-2" htmlFor="searchQuery">
              Search by name, email, or reference code
            </label>
            <input
              type="text"
              id="searchQuery"
              value={searchQuery}
              onChange={handleSearchInputChange}
              className="vms-input"
              placeholder="Visitor name, email, or reference code"
              disabled={searchLoading}
            />
            <button
              type="button"
              onClick={handleSearch}
              disabled={searchLoading || !searchQuery.trim()}
              className="mt-2 vms-btn-primary w-full"
            >
              {searchLoading ? 'Searching...' : 'Search'}
            </button>
          </div>

          {/* Search Results */}
          {searchResults.length > 0 && (
            <div className="mt-4">
              <h4 className="text-sm font-medium text-ink mb-2">Matching Visitors</h4>
              <div className="max-h-60 overflow-y-auto">
                {searchResults.map(visitor => (
                  <div key={visitor._id} className="border border-subtle rounded-lg p-3 mb-2 bg-subtle/30">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="text-ink font-medium">{visitor.name}</p>
                        <p className="text-xs text-muted">
                          {visitor.email} • {visitor.phone}
                        </p>
                        <p className="text-xs text-muted">Host: {visitor.hostName}</p>
                        <p className="text-xs text-muted">Purpose: {visitor.purpose}</p>
                      </div>
                      <span className={`px-2 py-0.5 rounded text-xs font-medium ${getStatusColor(visitor.status)}`}>
                        {visitor.status}
                      </span>
                    </div>
                    
                    {visitor.referenceCode && (
                      <div className="mt-2 text-xs text-muted">
                        Ref: <code className="font-mono bg-subtle/50 px-1 rounded">{visitor.referenceCode}</code>
                      </div>
                    )}
                    
                    <div className="mt-3 flex gap-2">
                      {visitor.status === 'approved' && (
                        <button
                          onClick={() => handleCheckInFromSearch(visitor._id)}
                          disabled={checkinLoading}
                          className="flex-1 px-3 py-1.5 text-sm rounded-md bg-emerald-400 text-white hover:bg-emerald-300 disabled:opacity-50"
                        >
                          {checkinLoading ? 'Checking in...' : 'Check-in'}
                        </button>
                      )}
                      {visitor.status === 'scheduled' && (
                        <button
                          onClick={() => {
                            setVerification({ 
                              loading: false, 
                              result: {
                                id: visitor._id,
                                name: visitor.name,
                                hostName: visitor.hostName,
                                purpose: visitor.purpose,
                                status: visitor.status,
                                email: visitor.email
                              },
                              error: ''
                            })
                            setShowSearch(false)
                          }}
                          className="flex-1 px-3 py-1.5 text-sm rounded-md bg-amber-400 text-white hover:bg-amber-300"
                        >
                          View & Approve
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          
          {searchResults.length === 0 && !searchLoading && searchQuery.length >= 2 && !searchError && (
            <div className="text-center py-8 text-muted">
              <p>No matching visitors found</p>
            </div>
          )}
        </div>
      ) : (
        /* QR Mode */
        <div className="space-y-4">
          {!verification.result && (
            <>
              {verification.error && (
                <div className="bg-red-500/10 border border-red-500/30 text-red-200 p-3 rounded mb-4" role="alert">
                  {verification.error}
                </div>
              )}
              
              <div>
                <label className="block text-sm font-medium text-ink mb-2" htmlFor="qrData">
                  Paste QR data or scan
                </label>
                <input
                  type="text"
                  id="qrData"
                  value={qrData}
                  onChange={handleInputChange}
                  onKeyDown={handleKeyDown}
                  className="vms-input"
                  placeholder="QR code data"
                  disabled={verification.loading}
                  autoComplete="one-time-code"
                />
              </div>
              
              <button
                type="button"
                onClick={handleVerify}
                disabled={verification.loading || !qrData.trim()}
                className="vms-btn-primary w-full"
              >
                {verification.loading ? 'Verifying...' : 'Verify Pass'}
              </button>
            </>
          )}

          {/* Step 2: Preview & Confirm Check-in */}
          {verification.result && (
            <div className="space-y-4">
              <div className="bg-surface border border-subtle rounded-lg p-4">
                <h4 className="text-sm font-medium text-ink mb-3">Visitor Preview</h4>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <span className="text-muted">Name:</span>
                    <span className="text-ink font-medium ml-2">{verification.result.name}</span>
                  </div>
                  <div>
                    <span className="text-muted">Host:</span>
                    <span className="text-ink ml-2">{verification.result.hostName}</span>
                  </div>
                  <div>
                    <span className="text-muted">Purpose:</span>
                    <span className="text-ink ml-2">{verification.result.purpose || 'Available'}</span>
                  </div>
                  <div>
                    <span className="text-muted">Status:</span>
                    <span className={`${getStatusColor(verification.result.status)} font-medium ml-2 px-2 py-0.5 rounded text-xs`}>
                      {verification.result.status}
                    </span>
                  </div>
                </div>
              </div>
              
              <button
                type="button"
                onClick={handleConfirmCheckin}
                disabled={checkinLoading}
                className="vms-btn-primary w-full"
              >
                {checkinLoading ? 'Checking in...' : 'Confirm Check-in'}
              </button>
              
              <button
                type="button"
                onClick={() => setVerification({ loading: false, result: null, error: '' })}
                className="vms-btn-secondary w-full"
              >
                Scan Different QR
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}