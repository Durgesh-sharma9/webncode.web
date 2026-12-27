import { useEffect, useState } from 'react'
import { initializeApp, getApps } from 'firebase/app'
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signOut,
  type User,
} from 'firebase/auth'
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  collection,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore'

const firebaseConfig = {
  apiKey: 'AIzaSyAgjyD9W7bHRxGjkZ5iZ8QnFkuW-ry1DJA',
  authDomain: 'school-maint-hub-26.firebaseapp.com',
  projectId: 'school-maint-hub-26',
  storageBucket: 'school-maint-hub-26.firebasestorage.app',
  messagingSenderId: '825716164756',
  appId: '1:825716164756:web:3eec6674aee2c8362d0c81',
}

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig)
const auth = getAuth(app)
const db = getFirestore(app)

interface SchoolMeta {
  schoolId: string
  schoolName: string
  campusSub: string
  isActive: boolean
  planId?: string
  planStatus?: string
  planExpiresAt?: number
  trialStartedAt?: number
}

interface TaskItem {
  id: string
  title: string
  location: string
  category: string
  priority: string
  status: string
  dueDate: string
  cost?: number
  actualPayment?: number | null
}

interface VendorItem {
  id: string
  name: string
  trade: string
  phone: string
}

export default function SmhubAuth() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [mode, setMode] = useState<'login' | 'signup'>('login')

  // Email/Password fields
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [schoolName, setSchoolName] = useState('')
  const [campusSub, setCampusSub] = useState('Main Campus • Maintenance Hub')
  const [adminName, setAdminName] = useState('')

  // Post-Google setup
  const [needsSetup, setNeedsSetup] = useState(false)
  const [school, setSchool] = useState<SchoolMeta | null>(null)
  const [tasks, setTasks] = useState<TaskItem[]>([])
  const [vendors, setVendors] = useState<VendorItem[]>([])

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u)
      setError('')
      if (!u) {
        setSchool(null)
        setNeedsSetup(false)
        setTasks([])
        setVendors([])
        setLoading(false)
        return
      }
      if (u.isAnonymous) {
        setSchool({
          schoolId: 'demo_jdis',
          schoolName: 'JD International School',
          campusSub: 'Main Campus • Maintenance Hub',
          isActive: true,
          planId: 'trial',
          planStatus: 'active',
          planExpiresAt: Date.now() + 14 * 86400000,
        })
        setNeedsSetup(false)
        setLoading(false)
        return
      }
      try {
        const userSnap = await getDoc(doc(db, 'users', u.uid))
        if (userSnap.exists()) {
          const sid = userSnap.data().schoolId as string
          const schSnap = await getDoc(doc(db, 'schools', sid))
          if (schSnap.exists()) {
            const d = schSnap.data()
            if (d.isActive === false) {
              setError('This school account is suspended by Super Admin.')
              await signOut(auth)
              setLoading(false)
              return
            }
            setSchool({
              schoolId: sid,
              schoolName: d.schoolName || 'School',
              campusSub: d.campusSub || 'Main Campus • Maintenance Hub',
              isActive: true,
              planId: d.planId || 'trial',
              planStatus: d.planStatus || 'active',
              planExpiresAt: typeof d.planExpiresAt === 'number' ? d.planExpiresAt : 0,
              trialStartedAt: typeof d.trialStartedAt === 'number' ? d.trialStartedAt : 0,
            })
            setNeedsSetup(false)
          } else {
            setNeedsSetup(true)
          }
        } else {
          setNeedsSetup(true)
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to load school profile.')
      }
      setLoading(false)
    })
    return () => unsub()
  }, [])

  const [payingPlan, setPayingPlan] = useState<string | null>(null)
  const [payMsg, setPayMsg] = useState('')
  const [urlParams] = useState(() => {
    try {
      const p = new URLSearchParams(window.location.search)
      return {
        plan: p.get('plan') || '',
        schoolId: p.get('schoolId') || '',
        schoolName: p.get('schoolName') || '',
        email: p.get('email') || '',
      }
    } catch {
      return { plan: '', schoolId: '', schoolName: '', email: '' }
    }
  })
  const requestedPlan = urlParams.plan
  const [showWebLogin, setShowWebLogin] = useState(false)

  useEffect(() => {
    if (!school) return
    const unsubSchool = onSnapshot(doc(db, 'schools', school.schoolId), (snap) => {
      if (snap.exists()) {
        const d = snap.data()
        setSchool((prev) =>
          prev
            ? {
                ...prev,
                schoolName: d.schoolName || prev.schoolName,
                campusSub: d.campusSub || prev.campusSub,
                planId: d.planId || 'trial',
                planStatus: d.planStatus || 'active',
                planExpiresAt: typeof d.planExpiresAt === 'number' ? d.planExpiresAt : prev.planExpiresAt,
                trialStartedAt: typeof d.trialStartedAt === 'number' ? d.trialStartedAt : prev.trialStartedAt,
              }
            : prev
        )
      }
    })
    const unsubTasks = onSnapshot(collection(db, 'schools', school.schoolId, 'tasks'), (snap) => {
      setTasks(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TaskItem, 'id'>) })))
    })
    const unsubVendors = onSnapshot(collection(db, 'schools', school.schoolId, 'vendors'), (snap) => {
      setVendors(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VendorItem, 'id'>) })))
    })
    return () => {
      unsubSchool()
      unsubTasks()
      unsubVendors()
    }
  }, [school?.schoolId])

  const loadRazorpayScript = () =>
    new Promise<boolean>((resolve) => {
      if ((window as unknown as { Razorpay?: unknown }).Razorpay) {
        resolve(true)
        return
      }
      const script = document.createElement('script')
      script.src = 'https://checkout.razorpay.com/v1/checkout.js'
      script.onload = () => resolve(true)
      script.onerror = () => resolve(false)
      document.body.appendChild(script)
    })

  const handleUpgradePlan = async (planId: 'monthly_49' | 'yearly_199', targetSchoolId?: string) => {
    const activeSchoolId = targetSchoolId || school?.schoolId || urlParams.schoolId
    if (!activeSchoolId || (user?.isAnonymous && !targetSchoolId && !urlParams.schoolId)) {
      setError('Please sign in with your school account to purchase a plan.')
      return
    }
    setError('')
    setPayMsg('')
    setPayingPlan(planId)
    try {
      const ok = await loadRazorpayScript()
      if (!ok) throw new Error('Failed to load Razorpay checkout SDK.')

      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (user && !user.isAnonymous) {
        const idToken = await user.getIdToken()
        headers.Authorization = `Bearer ${idToken}`
      }
      const orderRes = await fetch('/api/campusfix/create-order', {
        method: 'POST',
        headers,
        body: JSON.stringify({ planId, schoolId: activeSchoolId }),
      })
      const orderData = await orderRes.json()
      if (!orderRes.ok || !orderData.ok) {
        throw new Error(orderData.message || 'Could not create payment order.')
      }

      const RazorpayCtor = (window as unknown as { Razorpay: new (opts: Record<string, unknown>) => { open: () => void } }).Razorpay
      const rzp = new RazorpayCtor({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency || 'INR',
        name: 'CampusFix • Web n Code',
        description: planId === 'yearly_199' ? 'Yearly Pro Plan (₹199/year)' : 'Monthly Pro Plan (₹49/month)',
        order_id: orderData.orderId,
        prefill: {
          name: school?.schoolName || urlParams.schoolName || 'School Admin',
          email: user?.email || urlParams.email || '',
        },
        theme: { color: '#0F2952' },
        handler: async (resp: {
          razorpay_order_id: string
          razorpay_payment_id: string
          razorpay_signature: string
        }) => {
          try {
            const verifyHeaders: Record<string, string> = { 'Content-Type': 'application/json' }
            if (user && !user.isAnonymous) {
              const freshToken = await user.getIdToken()
              verifyHeaders.Authorization = `Bearer ${freshToken}`
            }
            const verifyRes = await fetch('/api/campusfix/verify-payment', {
              method: 'POST',
              headers: verifyHeaders,
              body: JSON.stringify({
                planId,
                schoolId: activeSchoolId,
                razorpay_order_id: resp.razorpay_order_id,
                razorpay_payment_id: resp.razorpay_payment_id,
                razorpay_signature: resp.razorpay_signature,
              }),
            })
            const verifyData = await verifyRes.json()
            if (!verifyRes.ok || !verifyData.ok) {
              setError(verifyData.message || 'Payment verification failed.')
            } else {
              setPayMsg('Payment verified! Your CampusFix plan is now active and unlocked in the Android app.')
            }
          } catch (e: unknown) {
            setError(e instanceof Error ? e.message : 'Payment verification error.')
          } finally {
            setPayingPlan(null)
          }
        },
        modal: {
          ondismiss: () => setPayingPlan(null),
        },
      })
      rzp.open()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Payment initialization failed.')
      setPayingPlan(null)
    }
  }

  const handleGoogleLogin = async () => {
    setError('')
    try {
      const provider = new GoogleAuthProvider()
      provider.setCustomParameters({ prompt: 'select_account' })
      await signInWithPopup(auth, provider)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.')
    }
  }

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, email.trim(), password)
      } else {
        if (!schoolName.trim() || !adminName.trim()) {
          setError('Please enter School Name and Admin Name.')
          return
        }
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password)
        const sid = `sch_${Date.now().toString(36)}`
        await setDoc(doc(db, 'users', cred.user.uid), {
          schoolId: sid,
          role: 'school_admin',
          email: email.trim(),
          displayName: adminName.trim(),
          createdAt: serverTimestamp(),
        })
        const nowMs = Date.now()
        await setDoc(doc(db, 'schools', sid), {
          schoolName: schoolName.trim(),
          campusSub: campusSub.trim() || 'Main Campus • Maintenance Hub',
          adminName: adminName.trim(),
          emailOrPhone: email.trim(),
          ownerUid: cred.user.uid,
          isActive: true,
          isDemo: false,
          planId: 'trial',
          planStatus: 'active',
          trialStartedAt: nowMs,
          planExpiresAt: nowMs + 14 * 86400000,
          createdAt: serverTimestamp(),
        })
        setSchool({
          schoolId: sid,
          schoolName: schoolName.trim(),
          campusSub: campusSub.trim() || 'Main Campus • Maintenance Hub',
          isActive: true,
          planId: 'trial',
          planStatus: 'active',
          planExpiresAt: nowMs + 14 * 86400000,
          trialStartedAt: nowMs,
        })
        setNeedsSetup(false)
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Authentication failed.')
    }
  }

  const handleCompleteSetup = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !schoolName.trim()) {
      setError('Please enter your School Name.')
      return
    }
    setError('')
    try {
      const sid = `sch_${Date.now().toString(36)}`
      const disp = adminName.trim() || user.displayName || 'School Admin'
      const mail = user.email || `${user.uid}@smhub.webncode.in`
      await setDoc(doc(db, 'users', user.uid), {
        schoolId: sid,
        role: 'school_admin',
        email: mail,
        displayName: disp,
        createdAt: serverTimestamp(),
      })
      const nowMs = Date.now()
      await setDoc(doc(db, 'schools', sid), {
        schoolName: schoolName.trim(),
        campusSub: campusSub.trim() || 'Main Campus • Maintenance Hub',
        adminName: disp,
        emailOrPhone: mail,
        ownerUid: user.uid,
        isActive: true,
        isDemo: false,
        planId: 'trial',
        planStatus: 'active',
        trialStartedAt: nowMs,
        planExpiresAt: nowMs + 14 * 86400000,
        createdAt: serverTimestamp(),
      })
      setSchool({
        schoolId: sid,
        schoolName: schoolName.trim(),
        campusSub: campusSub.trim() || 'Main Campus • Maintenance Hub',
        isActive: true,
        planId: 'trial',
        planStatus: 'active',
        planExpiresAt: nowMs + 14 * 86400000,
        trialStartedAt: nowMs,
      })
      setNeedsSetup(false)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not save school workspace.')
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FCF3F6] flex items-center justify-center text-slate-700 font-semibold">
        Loading School Maintenance Hub...
      </div>
    )
  }

  if (user && school && !needsSetup) {
    const openCount = tasks.filter((t) => t.status !== 'Completed').length
    const paidTotal = tasks
      .filter((t) => t.status === 'Completed' && typeof t.actualPayment === 'number')
      .reduce((acc, t) => acc + (t.actualPayment || 0), 0)

    return (
      <div className="min-h-screen bg-[#FCF3F6] text-slate-800 p-4 md:p-8">
        <div className="max-w-5xl mx-auto space-y-5">
          <div className="bg-white border border-[#F1E4EA] rounded-2xl p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">{school.schoolName}</h1>
              <p className="text-xs text-slate-500">
                {school.campusSub} • Signed in as {user.isAnonymous ? 'Demo User' : user.email}
              </p>
            </div>
            <button
              onClick={() => signOut(auth)}
              className="px-4 py-2 rounded-xl bg-red-50 text-red-700 font-bold text-xs border border-red-200 hover:bg-red-100"
            >
              Logout
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-white border border-[#F1E4EA] rounded-2xl p-4 shadow-sm">
              <div className="text-xs text-slate-500 font-semibold">Total Tasks</div>
              <div className="text-2xl font-extrabold text-indigo-600 mt-1">{tasks.length}</div>
            </div>
            <div className="bg-white border border-[#F1E4EA] rounded-2xl p-4 shadow-sm">
              <div className="text-xs text-slate-500 font-semibold">Open Work</div>
              <div className="text-2xl font-extrabold text-amber-600 mt-1">{openCount}</div>
            </div>
            <div className="bg-white border border-[#F1E4EA] rounded-2xl p-4 shadow-sm">
              <div className="text-xs text-slate-500 font-semibold">Vendors</div>
              <div className="text-2xl font-extrabold text-blue-600 mt-1">{vendors.length}</div>
            </div>
            <div className="bg-white border border-[#F1E4EA] rounded-2xl p-4 shadow-sm">
              <div className="text-xs text-slate-500 font-semibold">Total Paid</div>
              <div className="text-2xl font-extrabold text-emerald-600 mt-1">
                ₹{paidTotal.toLocaleString('en-IN')}
              </div>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
              {error}
            </div>
          )}
          {payMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
              {payMsg}
            </div>
          )}
          {(requestedPlan === 'monthly_49' || requestedPlan === 'yearly_199') && (
            <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-semibold">
              Selected from CampusFix App: {requestedPlan === 'yearly_199' ? 'Yearly Pro Plan (₹199/yr)' : 'Monthly Pro Plan (₹49/mo)'} — Click the Pay button below to activate.
            </div>
          )}

          {/* Subscription & Plans Card */}
          {(() => {
            const currentPlanId = school.planId || 'trial'
            const isPaid = currentPlanId === 'monthly_49' || currentPlanId === 'yearly_199'
            const expiresAt = school.planExpiresAt || 0
            const nowMs = Date.now()
            const isExpired = school.planStatus === 'expired' || (expiresAt > 0 && nowMs > expiresAt)
            const daysLeft = expiresAt > nowMs ? Math.ceil((expiresAt - nowMs) / 86400000) : 0
            const planLabel =
              currentPlanId === 'yearly_199'
                ? 'Yearly Pro Plan (₹199/yr)'
                : currentPlanId === 'monthly_49'
                ? 'Monthly Pro Plan (₹49/mo)'
                : '14-Day Free Trial'

            return (
              <div className="bg-white border border-[#F1E4EA] rounded-2xl overflow-hidden shadow-sm">
                <div className="bg-gradient-to-r from-[#14B8A6] to-[#2DD4BF] text-white px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm">CampusFix Subscription &amp; Plans</div>
                    <div className="text-[11px] opacity-90">
                      Current: {planLabel} • {isExpired ? 'Expired' : `${daysLeft} days remaining`}
                    </div>
                  </div>
                  <span
                    className={`text-xs px-3 py-1 rounded-full font-bold ${
                      isExpired ? 'bg-red-600 text-white' : 'bg-white/25 text-white'
                    }`}
                  >
                    {isExpired ? 'Expired' : isPaid ? 'Pro Active' : 'Free Trial'}
                  </span>
                </div>

                <div className="p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="rounded-xl border border-[#F1E4EA] bg-[#FBF7F9] p-4 flex flex-col justify-between">
                    <div>
                      <div className="text-xs font-bold text-slate-500 uppercase">Free Trial</div>
                      <div className="text-2xl font-extrabold text-slate-900 mt-1">₹0 <span className="text-xs font-semibold text-slate-500">/ 14 days</span></div>
                      <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
                        <li>• Up to 10 Maintenance Tasks</li>
                        <li>• Up to 5 Vendors</li>
                        <li>• Cloud Sync &amp; WhatsApp Reminders</li>
                      </ul>
                    </div>
                    <div className="mt-4 text-xs font-bold text-slate-500">
                      {currentPlanId === 'trial' ? '✓ Included on Signup' : 'Starter Tier'}
                    </div>
                  </div>

                  <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 flex flex-col justify-between">
                    <div>
                      <div className="text-xs font-bold text-indigo-600 uppercase">Monthly Plan</div>
                      <div className="text-2xl font-extrabold text-slate-900 mt-1">₹49 <span className="text-xs font-semibold text-slate-500">/ month</span></div>
                      <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
                        <li>• Unlimited Tasks &amp; Vendors</li>
                        <li>• Photo Attachments &amp; Follow-ups</li>
                        <li>• PDF / CSV Statement Exports</li>
                      </ul>
                    </div>
                    <button
                      type="button"
                      disabled={payingPlan !== null || user.isAnonymous}
                      onClick={() => handleUpgradePlan('monthly_49')}
                      className="mt-4 w-full py-2.5 rounded-xl bg-gradient-to-r from-[#6D5BFF] to-[#8B5CF6] text-white text-xs font-bold shadow disabled:opacity-50"
                    >
                      {payingPlan === 'monthly_49' ? 'Processing...' : 'Pay ₹49 with Razorpay'}
                    </button>
                  </div>

                  <div className="rounded-xl border-2 border-emerald-400 bg-emerald-50/40 p-4 flex flex-col justify-between relative">
                    <span className="absolute -top-2.5 right-3 bg-emerald-600 text-white text-[10px] font-extrabold px-2.5 py-0.5 rounded-full">
                      BEST VALUE • SAVE ₹389
                    </span>
                    <div>
                      <div className="text-xs font-bold text-emerald-700 uppercase">Yearly Plan</div>
                      <div className="text-2xl font-extrabold text-slate-900 mt-1">₹199 <span className="text-xs font-semibold text-slate-500">/ year</span></div>
                      <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
                        <li>• Unlimited Tasks &amp; Vendors (365 days)</li>
                        <li>• Full Cloud Sync across Devices</li>
                        <li>• Priority Support &amp; All Updates</li>
                      </ul>
                    </div>
                    <button
                      type="button"
                      disabled={payingPlan !== null || user.isAnonymous}
                      onClick={() => handleUpgradePlan('yearly_199')}
                      className="mt-4 w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-xs font-bold shadow disabled:opacity-50"
                    >
                      {payingPlan === 'yearly_199' ? 'Processing...' : 'Pay ₹199 with Razorpay'}
                    </button>
                  </div>
                </div>
              </div>
            )
          })()}

          <div className="bg-white border border-[#F1E4EA] rounded-2xl overflow-hidden shadow-sm">
            <div className="bg-gradient-to-r from-[#6D5BFF] to-[#8B5CF6] text-white px-5 py-3 flex items-center justify-between">
              <span className="font-bold text-sm">Live Synced Maintenance Tasks</span>
              <span className="text-xs bg-white/20 px-3 py-1 rounded-full font-semibold">
                {tasks.length} Records
              </span>
            </div>
            <div className="divide-y divide-pink-50">
              {tasks.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  No tasks yet. Add tasks from the Android app and they will appear here live!
                </div>
              ) : (
                tasks.map((t) => (
                  <div key={t.id} className="p-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-sm text-slate-900">{t.title}</div>
                      <div className="text-xs text-slate-500">
                        {t.location} • {t.category} • Due {t.dueDate}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-purple-50 text-purple-700">
                        {t.priority}
                      </span>
                      <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700">
                        {t.status}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Direct App-Redirect Checkout (no re-login needed)
  if (!user && urlParams.schoolId && !showWebLogin) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="w-full max-w-lg space-y-4">
          <div className="text-center space-y-1">
            <h1 className="text-2xl font-extrabold text-[#0F2952]">
              Campus<span className="text-[#F97316]">Fix</span> Checkout
            </h1>
            <p className="text-xs text-slate-600 font-semibold">
              {urlParams.schoolName || 'Your School'} • ID: {urlParams.schoolId}
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
              {error}
            </div>
          )}
          {payMsg && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold text-center">
              {payMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div
              className={`bg-white rounded-2xl p-5 shadow-sm flex flex-col justify-between border-2 ${
                requestedPlan === 'monthly_49' ? 'border-[#0F2952]' : 'border-slate-200'
              }`}
            >
              <div>
                <div className="text-xs font-bold text-indigo-600 uppercase">Monthly Pro</div>
                <div className="text-3xl font-extrabold text-slate-900 mt-1">
                  ₹49 <span className="text-xs font-semibold text-slate-500">/ month</span>
                </div>
                <p className="text-xs text-slate-600 mt-2">
                  Unlimited tasks &amp; vendors for 30 days.
                </p>
              </div>
              <button
                type="button"
                disabled={payingPlan !== null}
                onClick={() => handleUpgradePlan('monthly_49', urlParams.schoolId)}
                className="mt-4 w-full py-2.5 rounded-xl bg-[#0F2952] text-white text-xs font-bold shadow disabled:opacity-50"
              >
                {payingPlan === 'monthly_49' ? 'Opening Razorpay...' : 'Pay ₹49 with Razorpay'}
              </button>
            </div>

            <div
              className={`bg-white rounded-2xl p-5 shadow-sm flex flex-col justify-between border-2 relative ${
                requestedPlan === 'yearly_199' ? 'border-emerald-600' : 'border-emerald-300'
              }`}
            >
              <span className="absolute -top-2.5 right-3 bg-emerald-600 text-white text-[10px] font-extrabold px-2.5 py-0.5 rounded-full">
                BEST VALUE
              </span>
              <div>
                <div className="text-xs font-bold text-emerald-700 uppercase">Yearly Pro</div>
                <div className="text-3xl font-extrabold text-slate-900 mt-1">
                  ₹199 <span className="text-xs font-semibold text-slate-500">/ year</span>
                </div>
                <p className="text-xs text-slate-600 mt-2">
                  Unlimited tasks &amp; vendors for 365 days. Save ₹389/yr.
                </p>
              </div>
              <button
                type="button"
                disabled={payingPlan !== null}
                onClick={() => handleUpgradePlan('yearly_199', urlParams.schoolId)}
                className="mt-4 w-full py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold shadow disabled:opacity-50"
              >
                {payingPlan === 'yearly_199' ? 'Opening Razorpay...' : 'Pay ₹199 with Razorpay'}
              </button>
            </div>
          </div>

          <div className="text-center">
            <button
              type="button"
              onClick={() => setShowWebLogin(true)}
              className="text-xs text-slate-500 underline hover:text-slate-800"
            >
              Or sign in to view full school dashboard
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        <div className="text-center space-y-1">
          <h1 className="text-2xl font-extrabold text-[#0F2952]">
            Campus<span className="text-[#F97316]">Fix</span>
          </h1>
          <p className="text-xs text-slate-500">Vendor &amp; Task Management Portal</p>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-semibold rounded-xl p-3">
            {error}
          </div>
        )}

        {needsSetup && user ? (
          <form
            onSubmit={handleCompleteSetup}
            className="bg-white border border-[#F1E4EA] rounded-2xl p-5 shadow-sm space-y-3"
          >
            <h2 className="font-extrabold text-base text-slate-900">Complete School Setup</h2>
            <p className="text-xs text-slate-500">Signed in with Google as {user.email}</p>
            <div>
              <label className="text-xs font-bold text-slate-700">School Name *</label>
              <input
                type="text"
                required
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                placeholder="e.g., JD International School"
                className="mt-1 w-full px-3 py-2 border border-[#E5D6DE] rounded-xl text-sm outline-none focus:border-[#6D5BFF]"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700">Campus / Branch</label>
              <input
                type="text"
                value={campusSub}
                onChange={(e) => setCampusSub(e.target.value)}
                className="mt-1 w-full px-3 py-2 border border-[#E5D6DE] rounded-xl text-sm outline-none focus:border-[#6D5BFF]"
              />
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => signOut(auth)}
                className="flex-1 py-2.5 rounded-xl border border-[#E5D6DE] text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#6D5BFF] to-[#8B5CF6] text-white text-xs font-bold shadow"
              >
                Create School Workspace
              </button>
            </div>
          </form>
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
            {(requestedPlan === 'monthly_49' || requestedPlan === 'yearly_199') && (
              <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-semibold">
                Sign in with your school account to activate{' '}
                <strong>
                  {requestedPlan === 'yearly_199' ? 'Yearly Pro Plan (₹199/year)' : 'Monthly Pro Plan (₹49/month)'}
                </strong>
                .
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleLogin}
              className="w-full py-2.5 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center gap-2.5 font-bold text-sm text-slate-800 shadow-sm"
            >
              <span className="text-blue-600 font-extrabold text-base">G</span>
              <span>Continue with Google</span>
            </button>

            <div className="flex bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`flex-1 py-2 rounded-lg text-xs font-bold ${
                  mode === 'login' ? 'bg-[#6D5BFF] text-white' : 'text-slate-600'
                }`}
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => setMode('signup')}
                className={`flex-1 py-2 rounded-lg text-xs font-bold ${
                  mode === 'signup' ? 'bg-[#6D5BFF] text-white' : 'text-slate-600'
                }`}
              >
                Create School
              </button>
            </div>

            <form onSubmit={handleEmailAuth} className="space-y-3">
              {mode === 'signup' && (
                <>
                  <input
                    type="text"
                    required
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                    placeholder="School Name *"
                    className="w-full px-3 py-2 border border-[#E5D6DE] rounded-xl text-sm"
                  />
                  <input
                    type="text"
                    required
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="Admin Name *"
                    className="w-full px-3 py-2 border border-[#E5D6DE] rounded-xl text-sm"
                  />
                </>
              )}
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email *"
                className="w-full px-3 py-2 border border-[#E5D6DE] rounded-xl text-sm"
              />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min 6 chars) *"
                className="w-full px-3 py-2 border border-[#E5D6DE] rounded-xl text-sm"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#6D5BFF] to-[#8B5CF6] text-white font-bold text-sm shadow"
              >
                {mode === 'login' ? 'Login to School' : 'Create School Workspace'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  )
}
