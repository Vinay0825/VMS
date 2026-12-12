import React, { useState, useEffect } from 'react'
import { UserCheck, User, Shield, Mail, X, Key } from 'lucide-react'
import axios from 'axios'

export default function AdminHosts({ onHostCreated }) {
  const [hosts, setHosts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [showUserProvisionForm, setShowUserProvisionForm] = useState(false)
  const [provisionHostId, setProvisionHostId] = useState(null)
  const [provisionPassword, setProvisionPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [newHost, setNewHost] = useState({
    fullName: '',
    email: '',
    department: '',
    phone: ''
  })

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

  const fetchHosts = async () => {
    setLoading(true)
    try {
      const response = await axios.get(`${API_BASE}/admin/hosts`, {
        headers: getAuthHeaders()
      })
      setHosts(response.data.hosts || [])
    } catch (err) {
      console.error('Error fetching hosts:', err)
      setError('Failed to load hosts')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchHosts()
  }, [])

  const handleCreateHost = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setError('')

    try {
      const response = await axios.post(`${API_BASE}/admin/hosts`, newHost, {
        headers: getAuthHeaders()
      })
      setHosts(prev => [...prev, response.data.host])
      setNewHost({ fullName: '', email: '', department: '', phone: '' })
      setShowCreateForm(false)
      onHostCreated?.(response.data.host)
    } catch (err) {
      console.error('Error creating host:', err)
      setError(err.response?.data?.message || 'Failed to create host')
    } finally {
      setSubmitting(false)
    }
  }

  const handleProvisionHostLogin = async (e) => {
    e.preventDefault()
    if (!provisionHostId || !provisionPassword) return
    
    setSubmitting(true)
    setError('')

    try {
      const response = await axios.post(`${API_BASE}/admin/hosts/${provisionHostId}/user`, {
        password: provisionPassword
      }, {
        headers: getAuthHeaders()
      })
      
      // Update the host in the list
      setHosts(prev => prev.map(h => 
        h._id === provisionHostId 
          ? { ...h, userId: response.data.user.id } 
          : h
      ))
      
      alert(`Login created for ${hosts.find(h => h._id === provisionHostId)?.fullName}. Email: ${hosts.find(h => h._id === provisionHostId)?.email}`)
      setShowUserProvisionForm(false)
      setProvisionHostId(null)
      setProvisionPassword('')
    } catch (err) {
      console.error('Error provisioning host login:', err)
      setError(err.response?.data?.message || 'Failed to provision host login')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeactivateHost = async (hostId, hostName) => {
    if (!window.confirm(`Deactivate host "${hostName}"? This will prevent new visitor registrations.`)) {
      return
    }

    try {
      await axios.patch(`${API_BASE}/admin/hosts/${hostId}/deactivate`, {}, {
        headers: getAuthHeaders()
      })
      setHosts(prev => prev.map(h => 
        h._id === hostId ? { ...h, isActive: false } : h
      ))
    } catch (err) {
      console.error('Error deactivating host:', err)
      setError('Failed to deactivate host')
    }
  }

  const handleUpdateHost = async (hostId, updates) => {
    try {
      const response = await axios.patch(`${API_BASE}/admin/hosts/${hostId}`, updates, {
        headers: getAuthHeaders()
      })
      setHosts(prev => prev.map(h => h._id === hostId ? response.data.host : h))
    } catch (err) {
      console.error('Error updating host:', err)
      setError('Failed to update host')
    }
  }

  const activeHost = hosts.find(h => h._id === provisionHostId)

  if (loading) {
    return (
      <div className="text-center py-8 text-muted">Loading hosts...</div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-semibold text-ink">Trusted Hosts</h2>
        <div className="flex gap-2">
          <button
            onClick={() => setShowUserProvisionForm(true)}
            className="vms-btn-secondary text-sm px-3 py-1.5 rounded-md"
          >
            <Shield size={16} className="mr-2" />
            Provision Host Login
          </button>
          <button
            onClick={() => setShowCreateForm(true)}
            className="vms-btn-primary text-sm px-3 py-1.5 rounded-md"
          >
            <User size={16} className="mr-2" />
            Add Host
          </button>
        </div>
      </div>

      {error && (
        <div className="vms-panel p-4 bg-status-danger/10 border border-status-danger text-sm rounded-md">
          {error}
        </div>
      )}

      {showCreateForm && (
        <div className="vms-panel p-4 border border-subtle">
          <h3 className="text-lg font-semibold text-ink mb-4 flex items-center gap-2">
            <UserCheck size={20} />
            Create New Host
          </h3>
          <form onSubmit={handleCreateHost} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-ink mb-1">Full Name *</label>
                <input
                  type="text"
                  value={newHost.fullName}
                  onChange={e => setNewHost({...newHost, fullName: e.target.value})}
                  className="vms-input"
                  placeholder="John Doe"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-ink mb-1">Email *</label>
                <input
                  type="email"
                  value={newHost.email}
                  onChange={e => setNewHost({...newHost, email: e.target.value})}
                  className="vms-input"
                  placeholder="john@example.com"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-ink mb-1">Department</label>
                <input
                  type="text"
                  value={newHost.department}
                  onChange={e => setNewHost({...newHost, department: e.target.value})}
                  className="vms-input"
                  placeholder="Sales"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-ink mb-1">Phone</label>
                <input
                  type="text"
                  value={newHost.phone}
                  onChange={e => setNewHost({...newHost, phone: e.target.value})}
                  className="vms-input"
                  placeholder="+1 555-1234"
                />
              </div>
            </div>
            <div className="flex items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={submitting || !newHost.fullName || !newHost.email}
                className="vms-btn-primary text-sm px-3 py-1.5 rounded-md"
              >
                {submitting ? 'Creating...' : 'Create Host'}
              </button>
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="vms-btn-secondary text-sm px-3 py-1.5 rounded-md"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {showUserProvisionForm && (
        <div className="vms-panel p-4 border border-subtle">
          <h3 className="text-lg font-semibold text-ink mb-4 flex items-center gap-2">
            <Key size={20} />
            Provision Host Login Account
          </h3>
          <p className="text-sm text-muted mb-3">
            Create a login account for an existing trusted host. The host will use their registered email to log in.
          </p>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-ink mb-1">Select Host</label>
              <select
                value={provisionHostId || ''}
                onChange={e => setProvisionHostId(e.target.value)}
                className="vms-input"
              >
                <option value="">-- Select a host --</option>
                {hosts.filter(h => h.isActive).map(host => (
                  <option key={host._id} value={host._id}>
                    {host.fullName} ({host.email})
                  </option>
                ))}
                {hosts.filter(h => !h.isActive).length > 0 && (
                  <option value="" disabled>-- Only active hosts can have logins --</option>
                )}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-ink mb-1">Password *</label>
              <input
                type="password"
                value={provisionPassword}
                onChange={e => setProvisionPassword(e.target.value)}
                className="vms-input"
                placeholder="Enter secure password"
                required
                minLength={6}
              />
              <p className="text-xs text-muted mt-1">Minimum 6 characters</p>
            </div>
          </div>
          
          {activeHost && (
            <div className="mt-3 p-3 bg-subtle rounded text-sm">
              <p><strong>Host:</strong> {activeHost.fullName}</p>
              <p><strong>Email:</strong> {activeHost.email}</p>
              {activeHost.userId && (
                <p className="text-emerald-400"><strong>Status:</strong> Login provisioned</p>
              )}
            </div>
          )}
          
          <div className="flex items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={submitting || !provisionHostId || !provisionPassword}
              className="vms-btn-primary text-sm px-3 py-1.5 rounded-md"
              onClick={handleProvisionHostLogin}
            >
              {submitting ? 'Creating...' : 'Create Login'}
            </button>
            <button
              type="button"
              onClick={() => setShowUserProvisionForm(false)}
              className="vms-btn-secondary text-sm px-3 py-1.5 rounded-md"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Hosts List */}
      {hosts.length === 0 ? (
        <div className="text-center py-12 text-muted">
          <UserCheck size={48} className="mx-auto mb-3" aria-hidden="true" />
          <p className="text-lg font-medium text-ink">No hosts registered</p>
          <p className="text-sm text-dim">Click "Add Host" to create trusted hosts for visitor registration</p>
        </div>
      ) : (
        <div className="vms-panel overflow-x-auto">
          <table className="w-full">
            <thead className="bg-subtle">
              <tr>
                <th className="px-4 py-2 text-left text-muted">Name</th>
                <th className="px-4 py-2 text-left text-muted">Email</th>
                <th className="px-4 py-2 text-left text-muted">Department</th>
                <th className="px-4 py-2 text-left text-muted">Login</th>
                <th className="px-4 py-2 text-left text-muted">Status</th>
                <th className="px-4 py-2 text-left text-muted">Created</th>
                <th className="px-4 py-2 text-left text-muted">Actions</th>
              </tr>
            </thead>
            <tbody>
              {hosts.map(host => (
                <tr key={host._id} className="border-t border-subtle/50">
                  <td className="px-4 py-2 text-ink">{host.fullName}</td>
                  <td className="px-4 py-2 text-dim text-sm font-mono">{host.email}</td>
                  <td className="px-4 py-2 text-muted">{host.department || '—'}</td>
                  <td className="px-4 py-2">
                    {host.userId ? (
                      <span className="text-xs text-emerald-400 font-medium">Created</span>
                    ) : (
                      <span className="text-xs text-muted">—</span>
                    )}
                  </td>
                  <td className="px-4 py-2">
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                      host.isActive 
                        ? 'bg-status-success/10 text-status-success' 
                        : 'bg-status-danger/10 text-status-danger'
                    }`}>
                      {host.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-muted text-sm">
                    {new Date(host.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-2">
                    {host.isActive && !host.userId && (
                      <button
                        onClick={() => {
                          setProvisionHostId(host._id)
                          setShowUserProvisionForm(true)
                        }}
                        className="text-accent hover:text-accent-hover text-sm font-medium mr-2"
                      >
                        Create Login
                      </button>
                    )}
                    {host.userId && (
                      <span className="text-xs text-muted mr-2">—</span>
                    )}
                    {host.isActive ? (
                      <button
                        onClick={() => handleDeactivateHost(host._id, host.fullName)}
                        className="text-status-danger hover:text-status-danger/80 text-sm font-medium"
                      >
                        Deactivate
                      </button>
                    ) : (
                      <button
                        onClick={() => handleUpdateHost(host._id, { isActive: true })}
                        className="text-accent hover:text-accent-hover text-sm font-medium"
                      >
                        Reactivate
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}