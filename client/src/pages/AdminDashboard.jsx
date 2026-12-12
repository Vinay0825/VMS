import React, { useState, useEffect } from 'react'
import { Users, UserCheck, Clock, QrCode, CheckCircle2, ClipboardList, AlertCircle, Activity, Mail, FileText, History } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import AdminShell from '../components/admin/AdminShell'
import AlertBanner from '../components/ui/AlertBanner'
import StatCard from '../components/StatusCard'
import AdminHosts from '../components/admin/AdminHosts'
import axios from 'axios'

export default function AdminDashboard() {
  const { user, logout } = useAuth()
  const [activeTab, setActiveTab] = useState('overview')
  const [visitors, setVisitors] = useState([])
  const [users, setUsers] = useState([])
  const [auditLogs, setAuditLogs] = useState([])
  const [reportData, setReportData] = useState(null)
  const [loading, setLoading] = useState({
    visitors: false,
    users: false,
    audit: false,
    report: false,
  })
  const [error, setError] = useState('')
  const [statsLoading, setStatsLoading] = useState(false)

  // Filter states for Visitors tab
  const [statusFilter, setStatusFilter] = useState('')
  const [hostFilter, setHostFilter] = useState('')
  const [dateRange, setDateRange] = useState({ start: '', end: '' })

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

  // Fetch visitors with optional filters
  const fetchVisitors = async () => {
    setLoading(prev => ({ ...prev, visitors: true }))
    try {
      const params = new URLSearchParams()
      if (statusFilter) params.append('status', statusFilter)
      if (hostFilter) params.append('hostName', hostFilter)
      if (dateRange.start) params.append('startDate', dateRange.start)
      if (dateRange.end) params.append('endDate', dateRange.end)
      
      const response = await axios.get(`${API_BASE}/visitors?${params.toString()}`, {
        headers: getAuthHeaders()
      })
      setVisitors(response.data.visitors || [])
    } catch (err) {
      console.error('Error fetching visitors:', err)
      setError('Failed to load visitors')
    } finally {
      setLoading(prev => ({ ...prev, visitors: false }))
    }
  }

  // Fetch users
  const fetchUsers = async () => {
    setLoading(prev => ({ ...prev, users: true }))
    try {
      const response = await axios.get(`${API_BASE}/admin/users`, {
        headers: getAuthHeaders()
      })
      setUsers(response.data.users || [])
    } catch (err) {
      console.error('Error fetching users:', err)
      setError('Failed to load users')
    } finally {
      setLoading(prev => ({ ...prev, users: false }))
    }
  }

  // Fetch audit logs
  const fetchAuditLogs = async () => {
    setLoading(prev => ({ ...prev, audit: true }))
    try {
      const response = await axios.get(`${API_BASE}/admin/audit-logs`, {
        headers: getAuthHeaders()
      })
      setAuditLogs(response.data.logs || [])
    } catch (err) {
      console.error('Error fetching audit logs:', err)
    } finally {
      setLoading(prev => ({ ...prev, audit: false }))
    }
  }

  // Fetch visit report
  const fetchReport = async () => {
    setLoading(prev => ({ ...prev, report: true }))
    try {
      const response = await axios.get(`${API_BASE}/visitors/report`, {
        headers: getAuthHeaders()
      })
      setReportData(response.data)
    } catch (err) {
      console.error('Error fetching report:', err)
    } finally {
      setLoading(prev => ({ ...prev, report: false }))
    }
  }

  // Overview stats state
  const [overviewStats, setOverviewStats] = useState({ total: 0, active: 0, pending: 0 })

  // Fetch overview stats from API
  const fetchOverviewStats = async () => {
    setStatsLoading(true)
    try {
      const response = await axios.get(`${API_BASE}/visitors/report`, {
        headers: getAuthHeaders()
      })
      const data = response.data
      const total = data.total || 0
      const active = data.stats?.byStatus?.approved || 0
      const pending = data.stats?.byStatus?.pending || 0
      setOverviewStats({ total, active, pending })
      setError('') // Clear any previous error
    } catch (err) {
      console.error('Error fetching overview stats:', err)
      // Show error once with retry
      setError('Failed to load overview statistics. Please try again.')
      // Keep previous values instead of resetting to zeros
    } finally {
      setStatsLoading(false)
    }
  }

  useEffect(() => {
    if (activeTab === 'overview') {
      fetchOverviewStats()
    }
    if (activeTab === 'visitors') {
      fetchVisitors()
    }
    if (activeTab === 'hosts') {
      // Hosts tab is handled by AdminHosts component
    }
    if (activeTab === 'users') {
      fetchUsers()
    }
    if (activeTab === 'audit') {
      fetchAuditLogs()
    }
    if (activeTab === 'reports') {
      fetchReport()
    }
  }, [activeTab])

  // Calculate overview stats from API data
  const totalVisitors = overviewStats.total
  const activePasses = overviewStats.active
  const pendingApprovals = overviewStats.pending

  // Handle filter changes for visitors tab
  const handleFilterChange = () => {
    if (activeTab === 'visitors') {
      fetchVisitors()
    }
  }

  const handleRoleChange = async (userId, newRole) => {
    try {
      await axios.patch(`${API_BASE}/admin/users/${userId}/role`, 
        { role: newRole },
        { headers: getAuthHeaders() }
      )
      fetchUsers()
    } catch (err) {
      console.error('Error updating user:', err)
      setError('Failed to update user role')
    }
  }

  const handleResendPass = async (visitorId) => {
    try {
      await axios.post(`${API_BASE}/visitors/resend-pass`, 
        { visitorId },
        { headers: getAuthHeaders() }
      )
      alert('QR pass resent to visitor email')
    } catch (err) {
      console.error('Error resending pass:', err)
      alert('Failed to resend pass')
    }
  }

  const handleDeleteUser = async (userId, email) => {
    if (window.confirm(`Delete user ${email}?`)) {
      try {
        await axios.delete(`${API_BASE}/admin/users/${userId}`, {
          headers: getAuthHeaders()
        })
        fetchUsers()
      } catch (err) {
        console.error('Error deleting user:', err)
        alert('Failed to delete user')
      }
    }
  }

  // Render Overview Tab
  const renderOverview = () => {
    if (statsLoading) {
      return (
        <div className="space-y-6">
          <h2 className="text-2xl font-semibold text-ink">Administration Overview</h2>
          <div className="text-center py-8 text-muted">Loading statistics...</div>
        </div>
      )
    }

    return (
      <div className="space-y-6">
        <h2 className="text-2xl font-semibold text-ink">Administration Overview</h2>
        
        {error && (
          <div className="flex items-center gap-3 mb-4">
            <AlertBanner variant="error" message={error} onDismiss={() => setError('')} />
            <button
              onClick={fetchOverviewStats}
              className="px-3 py-1.5 text-sm rounded-md bg-accent text-white hover:bg-accent/80"
            >
              Retry
            </button>
          </div>
        )}

        {/* Operational Status Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <StatCard
            title="Total Visitors"
            value={totalVisitors}
            icon={Users}
            variant="default"
          />
          <StatCard
            title="Active Passes"
            value={activePasses}
            icon={QrCode}
            variant="default"
          />
          <StatCard
            title="Pending Approvals"
            value={pendingApprovals}
            icon={Clock}
            variant="warning"
          />
        </div>

        {/* Recent Activity */}
        <div className="vms-panel p-4">
          <h3 className="text-lg font-semibold text-ink mb-3">Recent Activity</h3>
          {visitors.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-subtle">
                  <tr>
                    <th className="px-3 py-2 text-left text-muted">Name</th>
                    <th className="px-3 py-2 text-left text-muted">Host</th>
                    <th className="px-3 py-2 text-left text-muted">Status</th>
                    <th className="px-3 py-2 text-left text-muted">Entry</th>
                  </tr>
                </thead>
                <tbody>
                  {visitors.slice(0, 10).map(visitor => (
                    <tr key={visitor._id} className="border-t border-subtle/50">
                      <td className="px-3 py-2 text-ink">{visitor.name}</td>
                      <td className="px-3 py-2 text-muted">{visitor.hostName}</td>
                      <td className="px-3 py-2">
                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                          visitor.status === 'approved' ? 'bg-status-success/10 text-status-success' :
                          visitor.status === 'denied' ? 'bg-status-danger/10 text-status-danger' :
                          'bg-status-warning/10 text-status-warning'
                        }`}>
                          {visitor.status}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-muted">
                        {visitor.entryTime ? new Date(visitor.entryTime).toLocaleString() : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-8 text-muted">
              <Activity size={48} className="mx-auto mb-2" aria-hidden="true" />
              <p className="text-sm">No visitor activity recorded</p>
              <p className="text-xs text-dim mt-1">Activity will appear here when visitors check in</p>
            </div>
          )}
        </div>
      </div>
    )
  }

  // Render Visitors Tab
  const renderVisitors = () => {
    if (loading.visitors) {
      return <div className="text-center py-8 text-muted">Loading visitors...</div>
    }

    return (
      <div className="space-y-6">
        <h2 className="text-2xl font-semibold text-ink">Visitor Management</h2>
        
        {/* Filters */}
        <div className="vms-panel p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); handleFilterChange() }}
              className="vms-input py-1 px-2 text-sm"
              aria-label="Filter by status"
            >
              <option value="">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="denied">Denied</option>
            </select>
            <input
              type="text"
              value={hostFilter}
              onChange={(e) => { setHostFilter(e.target.value); handleFilterChange() }}
              placeholder="Filter by host name..."
              className="vms-input py-1 px-2 text-sm"
              aria-label="Filter by host name"
            />
            <div className="flex items-center gap-2">
              <label className="text-sm text-muted">From:</label>
              <input
                type="date"
                value={dateRange.start}
                onChange={(e) => { setDateRange({ ...dateRange, start: e.target.value }); handleFilterChange() }}
                className="vms-input py-1 px-2 text-sm"
              />
              <label className="text-sm text-muted">To:</label>
              <input
                type="date"
                value={dateRange.end}
                onChange={(e) => { setDateRange({ ...dateRange, end: e.target.value }); handleFilterChange() }}
                className="vms-input py-1 px-2 text-sm"
              />
            </div>
          </div>
          <button
            onClick={() => {
              setStatusFilter('')
              setHostFilter('')
              setDateRange({ start: '', end: '' })
              fetchVisitors()
            }}
            className="vms-btn-secondary text-sm px-3 py-1.5 rounded-md"
          >
            Clear Filters
          </button>
        </div>
        
        {visitors.length > 0 ? (
          <div className="vms-panel overflow-x-auto">
            <table className="w-full">
              <thead className="bg-subtle">
                <tr>
                  <th className="px-4 py-2 text-left text-muted">Name</th>
                  <th className="px-4 py-2 text-left text-muted">Email</th>
                  <th className="px-4 py-2 text-left text-muted">Host</th>
                  <th className="px-4 py-2 text-left text-muted">Purpose</th>
                  <th className="px-4 py-2 text-left text-muted">Status</th>
                  <th className="px-4 py-2 text-left text-muted">Created</th>
                  <th className="px-4 py-2 text-left text-muted">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visitors.map(visitor => (
                  <tr key={visitor._id} className="border-t border-subtle/50">
                    <td className="px-4 py-2 text-ink">{visitor.name}</td>
                    <td className="px-4 py-2 text-dim text-sm font-mono">{visitor.email}</td>
                    <td className="px-4 py-2 text-ink">{visitor.hostName}</td>
                    <td className="px-4 py-2 text-muted">{visitor.purpose}</td>
                    <td className="px-4 py-2">
                      <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                        visitor.status === 'approved' ? 'bg-status-success/10 text-status-success' :
                        visitor.status === 'denied' ? 'bg-status-danger/10 text-status-danger' :
                        'bg-status-warning/10 text-status-warning'
                      }`}>
                        {visitor.status}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-muted text-sm">
                      {new Date(visitor.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-2">
                      {visitor.status === 'approved' && (
                        <button
                          onClick={() => handleResendPass(visitor._id)}
                          className="text-accent hover:text-accent-hover text-sm font-medium"
                        >
                          Resend Pass
                        </button>
                      )}
                      {visitor.status !== 'approved' && (
                        <span className="text-xs text-muted" title="Only approved visitors receive QR passes">
                          —
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-12 text-muted">
            <ClipboardList size={48} className="mx-auto mb-3" aria-hidden="true" />
            <p className="text-lg font-medium text-ink">No visitors registered</p>
            <p className="text-sm text-dim">Visitor registrations will appear here</p>
          </div>
        )}
      </div>
    )
  }

  // Render Users Tab
  const renderUsers = () => {
    if (loading.users) {
      return <div className="text-center py-8 text-muted">Loading users...</div>
    }

    return (
      <div className="space-y-6">
        <h2 className="text-2xl font-semibold text-ink">User Management</h2>
        
        {users.length > 0 ? (
          <div className="vms-panel overflow-x-auto">
            <table className="w-full">
              <thead className="bg-subtle">
                <tr>
                  <th className="px-4 py-2 text-left text-muted">Email</th>
                  <th className="px-4 py-2 text-left text-muted">Role</th>
                  <th className="px-4 py-2 text-left text-muted">Created</th>
                  <th className="px-4 py-2 text-left text-muted">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map(user => (
                  <tr key={user._id} className="border-t border-subtle/50">
                    <td className="px-4 py-2 text-ink font-mono">{user.email}</td>
                    <td className="px-4 py-2">
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                          user.role === 'admin' ? 'bg-accent/10 text-accent' : 'bg-subtle text-muted'
                        }`}>
                          {user.role}
                        </span>
                        <button
                          onClick={() => handleRoleChange(user._id, user.role === 'admin' ? 'security' : 'admin')}
                          className="text-accent hover:text-accent-hover text-xs font-medium"
                        >
                          {user.role === 'admin' ? 'Make Security' : 'Make Admin'}
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-2 text-muted text-sm">
                      {new Date(user.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-2">
                      <button
                        onClick={() => handleDeleteUser(user._id, user.email)}
                        className="text-status-danger hover:text-status-danger/80 text-sm font-medium"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-12 text-muted">
            <Users size={48} className="mx-auto mb-3" aria-hidden="true" />
            <p className="text-lg font-medium text-ink">No users found</p>
            <p className="text-sm text-dim">User accounts will appear here</p>
          </div>
        )}
      </div>
    )
  }

  // Render Audit Logs Tab
  const renderAuditLogs = () => {
    if (loading.audit) {
      return <div className="text-center py-8 text-muted">Loading audit logs...</div>
    }

    return (
      <div className="space-y-6">
        <h2 className="text-2xl font-semibold text-ink">Audit Logs</h2>
        
        {auditLogs.length > 0 ? (
          <div className="vms-panel overflow-x-auto">
            <table className="w-full">
              <thead className="bg-subtle">
                <tr>
                  <th className="px-4 py-2 text-left text-muted">Timestamp</th>
                  <th className="px-4 py-2 text-left text-muted">User</th>
                  <th className="px-4 py-2 text-left text-muted">Action</th>
                  <th className="px-4 py-2 text-left text-muted">Details</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.slice(0, 50).map(log => (
                  <tr key={log.timestamp} className="border-t border-subtle/50">
                    <td className="px-4 py-2 text-muted text-sm">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td className="px-4 py-2 text-muted text-sm font-mono">
                      {log.userId.slice(0, 8)}...
                    </td>
                    <td className="px-4 py-2 text-ink text-sm">{log.action}</td>
                    <td className="px-4 py-2">
                      <details className="text-xs text-dim">
                        <summary className="cursor-pointer">View details</summary>
                        <pre className="mt-1">{JSON.stringify(log.details, null, 2)}</pre>
                      </details>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-12 text-muted">
            <History size={48} className="mx-auto mb-3" aria-hidden="true" />
            <p className="text-lg font-medium text-ink">No audit logs recorded</p>
            <p className="text-sm text-dim">Actions will create log entries</p>
          </div>
        )}
      </div>
    )
  }

  // Render Reports Tab
  const renderReports = () => {
    if (loading.report) {
      return <div className="text-center py-8 text-muted">Loading report...</div>
    }

    return (
      <div className="space-y-6">
        <h2 className="text-2xl font-semibold text-ink">Visit Reports</h2>
        
        {reportData ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <StatCard
                title="Total Visitors"
                value={reportData.total || 0}
                icon={Users}
                variant="default"
              />
              <StatCard
                title="Approved"
                value={reportData.stats?.byStatus?.approved || 0}
                icon={UserCheck}
                variant="success"
              />
              <StatCard
                title="Pending"
                value={reportData.stats?.byStatus?.pending || 0}
                icon={Clock}
                variant="warning"
              />
            </div>

            <div className="vms-panel p-4 flex items-center gap-4">
              <button
                onClick={async () => {
                  try {
                    const response = await axios.get(`${API_BASE}/visitors/report?format=csv`, {
                      headers: getAuthHeaders(),
                      responseType: 'blob'
                    })
                    const url = window.URL.createObjectURL(new Blob([response.data]))
                    const link = document.createElement('a')
                    link.href = url
                    link.download = 'visit-report.csv'
                    window.location.href = url
                  } catch (err) {
                    console.error('Error exporting CSV:', err)
                    alert('Failed to export CSV. Please try again.')
                  }
                }}
                className="vms-btn-primary"
              >
                <Mail size={16} className="mr-2" />
                Export CSV
              </button>
            </div>
          </div>
        ) : (
          <div className="text-center py-12 text-muted">
            <FileText size={48} className="mx-auto mb-3" aria-hidden="true" />
            <p className="text-lg font-medium text-ink">No report data available</p>
            <p className="text-sm text-dim">Generate a report using the admin interface</p>
          </div>
        )}
      </div>
    )
  }

  // Render Hosts Tab with AdminHosts component
  const renderHosts = () => (
    <AdminHosts />
  )

  return (
    <AdminShell activeTab={activeTab} onTabChange={setActiveTab}>
      {error && (
        <AlertBanner
          variant="error"
          message={error}
          onDismiss={() => setError('')}
        />
      )}

      {activeTab === 'overview' && renderOverview()}
      {activeTab === 'visitors' && renderVisitors()}
      {activeTab === 'hosts' && renderHosts()}
      {activeTab === 'users' && renderUsers()}
      {activeTab === 'audit' && renderAuditLogs()}
      {activeTab === 'reports' && renderReports()}
    </AdminShell>
  )
}