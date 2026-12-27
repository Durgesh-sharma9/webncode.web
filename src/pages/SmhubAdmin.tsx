import { useEffect, useState } from 'react'

interface SchoolRow {
  schoolId: string
  schoolName: string
  campusSub: string
  adminName: string
  emailOrPhone: string
  isActive: boolean
  isDemo: boolean
  planId: string
  planStatus: string
  planExpiresAt: number
  trialStartedAt: number
  razorpayPaymentId: string
}

const TOKEN_KEY = 'campusfix_superadmin_jwt'

export default function SmhubAdmin() {
  const [token, setToken] = useState<string>(() => localStorage.getItem(TOKEN_KEY) || '')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [authError, setAuthError] = useState('')
  const [loading, setLoading] = useState(false)

  const [schools, setSchools] = useState<SchoolRow[]>([])
  const [totalRevenue, setTotalRevenue] = useState(0)
  const [search, setSearch] = useState('')
  const [planFilter, setPlanFilter] = useState('all')
  const [actionMsg, setActionMsg] = useState('')

  const fetchSchools = async (jwt: string) => {
    setLoading(true)
    setAuthError('')
    try {
      const res = await fetch('/api/campusfix/admin/schools', {
        headers: { Authorization: `Bearer ${jwt}` },
      })
      const data = await res.json()
      if (res.status === 401 || res.status === 403) {
        localStorage.removeItem(TOKEN_KEY)
        setToken('')
        setAuthError(data.message || 'Session expired. Please sign in again.')
        return
      }
      if (!res.ok || !data.ok) {
        setAuthError(data.message || 'Failed to load schools.')
        return
      }
      setSchools(data.schools || [])
      setTotalRevenue(data.totalRevenue || 0)
    } catch (e: unknown) {
      setAuthError(e instanceof Error ? e.message : 'Network error.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (token) {
      fetchSchools(token)
    }
  }, [token])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setAuthError('')
    setLoading(true)
    try {
      const res = await fetch('/api/campusfix/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      })
      const data = await res.json()
      if (!res.ok || !data.ok || !data.token) {
        setAuthError(data.message || 'Invalid credentials.')
        return
      }
      localStorage.setItem(TOKEN_KEY, data.token)
      setToken(data.token)
    } catch (e: unknown) {
      setAuthError(e instanceof Error ? e.message : 'Login failed.')
    } finally {
      setLoading(false)
    }
  }

  const handleUpdateSchool = async (
    schoolId: string,
    payload: { isActive?: boolean; planId?: string; days?: number }
  ) => {
    setActionMsg('')
    try {
      const res = await fetch('/api/campusfix/admin/update-school', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ schoolId, ...payload }),
      })
      const data = await res.json()
      if (!res.ok || !data.ok) {
        setAuthError(data.message || 'Update failed.')
        return
      }
      setActionMsg(`Updated ${schoolId} successfully.`)
      await fetchSchools(token)
    } catch (e: unknown) {
      setAuthError(e instanceof Error ? e.message : 'Update failed.')
    }
  }

  const handleLogout = () => {
    localStorage.removeItem(TOKEN_KEY)
    setToken('')
    setSchools([])
  }

  if (!token) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="text-center">
            <h1 className="text-2xl font-extrabold text-[#0F2952]">
              Campus<span className="text-[#F97316]">Fix</span> Super Admin
            </h1>
            <p className="text-xs text-slate-500 mt-1">Manage all schools, trials &amp; subscriptions</p>
          </div>

          {authError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
              {authError}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-3">
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Super Admin ID / Email"
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-[#0F2952]"
            />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-[#0F2952]"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-[#0F2952] text-white font-bold text-sm shadow disabled:opacity-50"
            >
              {loading ? 'Signing in...' : 'Sign In to Super Admin'}
            </button>
          </form>
        </div>
      </div>
    )
  }

  const nowMs = Date.now()
  const nonDemoSchools = schools.filter((s) => !s.isDemo)
  const paidSchools = nonDemoSchools.filter(
    (s) => (s.planId === 'monthly_49' || s.planId === 'yearly_199') && s.planExpiresAt > nowMs
  )
  const trialSchools = nonDemoSchools.filter((s) => s.planId === 'trial' || !s.planId)

  const filtered = nonDemoSchools.filter((s) => {
    const q = search.trim().toLowerCase()
    const matchQ =
      !q ||
      s.schoolName.toLowerCase().includes(q) ||
      s.emailOrPhone.toLowerCase().includes(q) ||
      s.schoolId.toLowerCase().includes(q) ||
      s.adminName.toLowerCase().includes(q)
    const isExpired = s.planStatus === 'expired' || (s.planExpiresAt > 0 && s.planExpiresAt < nowMs)
    const matchPlan =
      planFilter === 'all' ||
      (planFilter === 'expired' && isExpired) ||
      (planFilter === 'paid' && (s.planId === 'monthly_49' || s.planId === 'yearly_199') && !isExpired) ||
      s.planId === planFilter
    return matchQ && matchPlan
  })

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-800 p-4 md:p-8">
      <div className="max-w-6xl mx-auto space-y-5">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-extrabold text-[#0F2952]">
              Campus<span className="text-[#F97316]">Fix</span> Super Admin
            </h1>
            <p className="text-xs text-slate-500">All registered schools, active plans &amp; Razorpay revenue</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fetchSchools(token)}
              className="px-3.5 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs hover:bg-slate-200"
            >
              Refresh
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="px-3.5 py-2 rounded-xl bg-red-50 text-red-700 font-bold text-xs border border-red-200 hover:bg-red-100"
            >
              Logout
            </button>
          </div>
        </div>

        {authError && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
            {authError}
          </div>
        )}
        {actionMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
            {actionMsg}
          </div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
            <div className="text-xs text-slate-500 font-semibold">Total Schools</div>
            <div className="text-2xl font-extrabold text-[#0F2952] mt-1">{nonDemoSchools.length}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
            <div className="text-xs text-slate-500 font-semibold">Active Paid Plans</div>
            <div className="text-2xl font-extrabold text-emerald-600 mt-1">{paidSchools.length}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
            <div className="text-xs text-slate-500 font-semibold">Free Trials</div>
            <div className="text-2xl font-extrabold text-amber-600 mt-1">{trialSchools.length}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
            <div className="text-xs text-slate-500 font-semibold">Razorpay Revenue</div>
            <div className="text-2xl font-extrabold text-indigo-600 mt-1">
              ₹{totalRevenue.toLocaleString('en-IN')}
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-wrap gap-3 items-center">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search school name, admin, email, or ID..."
            className="flex-1 min-w-[220px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm outline-none focus:border-[#0F2952]"
          />
          <select
            value={planFilter}
            onChange={(e) => setPlanFilter(e.target.value)}
            className="px-3.5 py-2 border border-slate-200 rounded-xl text-sm bg-white"
          >
            <option value="all">All Plans</option>
            <option value="paid">All Paid Plans</option>
            <option value="trial">Free Trial</option>
            <option value="monthly_49">Monthly (₹49)</option>
            <option value="yearly_199">Yearly (₹199)</option>
            <option value="expired">Expired</option>
          </select>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500 font-bold">
                  <th className="py-3 px-4">School &amp; ID</th>
                  <th className="py-3 px-4">Admin &amp; Contact</th>
                  <th className="py-3 px-4">Plan</th>
                  <th className="py-3 px-4">Valid Until</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {loading && schools.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-500">
                      Loading schools...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-500">
                      No matching schools found.
                    </td>
                  </tr>
                ) : (
                  filtered.map((s) => {
                    const isExpired = s.planStatus === 'expired' || (s.planExpiresAt > 0 && s.planExpiresAt < nowMs)
                    const daysLeft =
                      s.planExpiresAt > nowMs ? Math.ceil((s.planExpiresAt - nowMs) / 86400000) : 0
                    const planLabel =
                      s.planId === 'yearly_199'
                        ? 'Yearly ₹199'
                        : s.planId === 'monthly_49'
                        ? 'Monthly ₹49'
                        : 'Free Trial'
                    const badgeCls =
                      s.planId === 'yearly_199'
                        ? 'bg-emerald-100 text-emerald-800'
                        : s.planId === 'monthly_49'
                        ? 'bg-indigo-100 text-indigo-800'
                        : 'bg-amber-100 text-amber-800'

                    return (
                      <tr key={s.schoolId} className="hover:bg-slate-50/60">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{s.schoolName}</div>
                          <div className="text-xs text-slate-500">{s.schoolId}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-800">{s.adminName}</div>
                          <div className="text-xs text-slate-500">{s.emailOrPhone}</div>
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${badgeCls}`}>
                            {planLabel}
                          </span>
                          {s.razorpayPaymentId && (
                            <div className="text-[10px] text-slate-400 mt-1">{s.razorpayPaymentId}</div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs">
                          {s.planExpiresAt > 0 ? (
                            <>
                              <div className="font-semibold">
                                {new Date(s.planExpiresAt).toLocaleDateString('en-IN', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric',
                                })}
                              </div>
                              <div className={isExpired ? 'text-red-600 font-bold' : 'text-slate-500'}>
                                {isExpired ? 'Expired' : `${daysLeft}d left`}
                              </div>
                            </>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                              s.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                            }`}
                          >
                            {s.isActive ? 'Active' : 'Suspended'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleUpdateSchool(s.schoolId, { isActive: !s.isActive })}
                              className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-100"
                            >
                              {s.isActive ? 'Suspend' : 'Activate'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleUpdateSchool(s.schoolId, { planId: 'monthly_49', days: 30 })}
                              className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100"
                            >
                              +30d ₹49
                            </button>
                            <button
                              type="button"
                              onClick={() => handleUpdateSchool(s.schoolId, { planId: 'yearly_199', days: 365 })}
                              className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold hover:bg-emerald-100"
                            >
                              +365d ₹199
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
