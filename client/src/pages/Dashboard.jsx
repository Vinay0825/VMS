import React, { useState, useEffect } from 'react'
import { Users, UserCheck, Clock, QrCode, CheckCircle2, ClipboardList, AlertCircle, Activity } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import AppShellSidebar from '../components/AppShellSidebar'
import AlertBanner from '../components/ui/AlertBanner'
import VisitorForm from '../components/VisitorForm'
import QRScanner from '../components/QRScanner'
import ExpectedArrivals from '../components/ExpectedArrivals'
import SecurityCheckIn from '../components/security/SecurityCheckIn'
import SecurityCheckOut from '../components/security/SecurityCheckOut'

export default function Dashboard() {
  const { user, logout } = useAuth()
  const [activeTab, setActiveTab] = useState('overview')
  const [justCheckedInVisitor, setJustCheckedInVisitor] = useState(null)
  const [loading, setLoading] = useState({ overview: true, checkins: true, checkouts: true, expected: false })
  const [error, setError] = useState('')

  // Real-time stats from backend
  const [stats, setStats] = useState({
    todayVisitors: 0,
    activePasses: 0,
    pendingApprovals: 0
  })
  
  const [recentCheckins, setRecentCheckins] = useState([])
  const [recentCheckouts, setRecentCheckouts] = useState([])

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

  // Fetch all stats on overview tab
  useEffect(() => {
    if (activeTab !== 'overview') return

    const fetchStats = async () => {
      setLoading({ overview: true, checkins: true, checkouts: true })
      setError('')
      
      try {
        const [todayRes, activeRes, pendingRes, checkinsRes, checkoutsRes] = await Promise.allSettled([
          fetch(`${API_BASE}/visitors/stats/today`, { headers: getAuthHeaders() }),
          fetch(`${API_BASE}/visitors/stats/active`, { headers: getAuthHeaders() }),
          fetch(`${API_BASE}/visitors/stats/pending`, { headers: getAuthHeaders() }),
          fetch(`${API_BASE}/visitors/recent-checkins`, { headers: getAuthHeaders() }),
          fetch(`${API_BASE}/visitors/recent-checkouts`, { headers: getAuthHeaders() })
        ])

        if (todayRes.status === 'fulfilled') {
          const data = await todayRes.value.json()
          setStats(prev => ({ ...prev, todayVisitors: data.count || 0 }))
        }

        if (activeRes.status === 'fulfilled') {
          const data = await activeRes.value.json()
          setStats(prev => ({ ...prev, activePasses: data.count || 0 }))
        }

        if (pendingRes.status === 'fulfilled') {
          const data = await pendingRes.value.json()
          setStats(prev => ({ ...prev, pendingApprovals: data.count || 0 }))
        }

        if (checkinsRes.status === 'fulfilled') {
          const data = await checkinsRes.value.json()
          setRecentCheckins(data.visitors || [])
        }

        if (checkoutsRes.status === 'fulfilled') {
          const data = await checkoutsRes.value.json()
          setRecentCheckouts(data.visitors || [])
        }
      } catch (e) {
        console.error('Error fetching stats:', e)
        setError('Failed to load statistics')
      } finally {
        setLoading({ overview: false, checkins: false, checkouts: false })
      }
    }

    fetchStats()
  }, [activeTab])

  // Quick action handlers (delegated to tab content)
  const handleRegisterSuccess = (visitorId) => {
    console.log('Visitor created:', visitorId)
  }

  const handleCheckInSuccess = (visitor) => {
    setJustCheckedInVisitor(visitor)
    // Refresh stats
    setActiveTab('overview')
  }

  const handleCheckOutSuccess = (visitor) => {
    setJustCheckedInVisitor(visitor)
    // Refresh stats
    setActiveTab('overview')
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

  return (
    <AppShellSidebar activeTab={activeTab} onTabChange={setActiveTab}>
      {/* Success Alert for just-check-in'd visitor */}
      {justCheckedInVisitor && (
        <AlertBanner
          variant="success"
          message={`Visitor check-in successful! Welcome ${justCheckedInVisitor.name}.`}
          onDismiss={() => setJustCheckedInVisitor(null)}
        />
      )}

      {error && (
        <AlertBanner
          variant="error"
          message={error}
          onDismiss={() => setError('')}
        />
      )}

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <h3 className="text-xl font-semibold text-ink">Security Overview</h3>
          
          {/* Operational Status Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="vms-panel p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-md bg-subtle flex items-center justify-center">
                  <Users size={18} className="text-muted" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs text-muted uppercase tracking-wider">Today's Visitors</p>
                  <p className="text-2xl font-semibold text-ink">
                    {loading.overview ? '-' : stats.todayVisitors}
                  </p>
                </div>
              </div>
            </div>
            
            <div className="vms-panel p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-md bg-subtle flex items-center justify-center">
                  <QrCode size={18} className="text-muted" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs text-muted uppercase tracking-wider">Active Passes</p>
                  <p className="text-2xl font-semibold text-ink">
                    {loading.overview ? '-' : stats.activePasses}
                  </p>
                </div>
              </div>
            </div>
            
            <div className="vms-panel p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-md bg-subtle flex items-center justify-center">
                  <Clock size={18} className="text-muted" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs text-muted uppercase tracking-wider">Pending Approvals</p>
                  <p className="text-2xl font-semibold text-ink">
                    {loading.overview ? '-' : stats.pendingApprovals}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Recent Activity - Check-ins */}
          <div className="vms-panel p-4">
            <h3 className="text-lg font-semibold text-ink mb-3 flex items-center gap-2">
              <CheckCircle2 size={18} className="text-accent" />
              Recent Check-ins
            </h3>
            {loading.checkins ? (
              <div className="text-center py-8 text-muted">
                <Activity size={48} className="mx-auto mb-2" aria-hidden="true" />
                <p className="text-sm">Loading check-ins...</p>
              </div>
            ) : recentCheckins.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-subtle">
                    <tr>
                      <th className="px-3 py-2 text-left text-muted">Name</th>
                      <th className="px-3 py-2 text-left text-muted">Host</th>
                      <th className="px-3 py-2 text-left text-muted">Entry</th>
                      <th className="px-3 py-2 text-left text-muted">Duration</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentCheckins.map(visitor => (
                      <tr key={visitor._id} className="border-t border-subtle/50">
                        <td className="px-3 py-2 text-ink">{visitor.name}</td>
                        <td className="px-3 py-2 text-muted">{visitor.hostName}</td>
                        <td className="px-3 py-2 text-muted text-sm">
                          {new Date(visitor.entryTime).toLocaleTimeString()}
                        </td>
                        <td className="px-3 py-2 text-muted text-sm">
                          {formatDuration(visitor.entryTime, visitor.exitTime)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-8 text-muted">
                <p className="text-sm">No active check-ins</p>
              </div>
            )}
          </div>

          {/* Recent Activity - Check-outs */}
          <div className="vms-panel p-4">
            <h3 className="text-lg font-semibold text-ink mb-3 flex items-center gap-2">
              <UserCheck size={18} className="text-accent" />
              Recent Check-outs
            </h3>
            {loading.checkouts ? (
              <div className="text-center py-8 text-muted">
                <Activity size={48} className="mx-auto mb-2" aria-hidden="true" />
                <p className="text-sm">Loading check-outs...</p>
              </div>
            ) : recentCheckouts.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-subtle">
                    <tr>
                      <th className="px-3 py-2 text-left text-muted">Name</th>
                      <th className="px-3 py-2 text-left text-muted">Host</th>
                      <th className="px-3 py-2 text-left text-muted">Entry</th>
                      <th className="px-3 py-2 text-left text-muted">Exit</th>
                      <th className="px-3 py-2 text-left text-muted">Duration</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentCheckouts.map(visitor => (
                      <tr key={visitor._id} className="border-t border-subtle/50">
                        <td className="px-3 py-2 text-ink">{visitor.name}</td>
                        <td className="px-3 py-2 text-muted">{visitor.hostName}</td>
                        <td className="px-3 py-2 text-muted text-sm">
                          {new Date(visitor.entryTime).toLocaleTimeString()}
                        </td>
                        <td className="px-3 py-2 text-muted text-sm">
                          {new Date(visitor.exitTime).toLocaleTimeString()}
                        </td>
                        <td className="px-3 py-2 text-muted text-sm">
                          {formatDuration(visitor.entryTime, visitor.exitTime)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-8 text-muted">
                <p className="text-sm">No check-outs recorded</p>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'register' && <VisitorForm onSuccess={handleRegisterSuccess} />}
       {activeTab === 'checkin' && <SecurityCheckIn onSuccess={handleCheckInSuccess} />}
       {activeTab === 'checkout' && <SecurityCheckOut onSuccess={handleCheckOutSuccess} />}
       {activeTab === 'expected' && (
         <ExpectedArrivals onSuccess={handleCheckInSuccess} />
       )}
     </AppShellSidebar>
  )
}