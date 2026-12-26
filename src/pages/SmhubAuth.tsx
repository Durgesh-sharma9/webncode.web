import { useEffect, useState } from 'react'
import { initializeApp, getApps } from 'firebase/app'
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInAnonymously,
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

  useEffect(() => {
    if (!school) return
    const unsubTasks = onSnapshot(collection(db, 'schools', school.schoolId, 'tasks'), (snap) => {
      setTasks(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TaskItem, 'id'>) })))
    })
    const unsubVendors = onSnapshot(collection(db, 'schools', school.schoolId, 'vendors'), (snap) => {
      setVendors(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VendorItem, 'id'>) })))
    })
    return () => {
      unsubTasks()
      unsubVendors()
    }
  }, [school])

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

  const handleDemoLogin = async () => {
    setError('')
    try {
      await signInAnonymously(auth)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Demo login failed.')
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
        await setDoc(doc(db, 'schools', sid), {
          schoolName: schoolName.trim(),
          campusSub: campusSub.trim() || 'Main Campus • Maintenance Hub',
          adminName: adminName.trim(),
          emailOrPhone: email.trim(),
          ownerUid: cred.user.uid,
          isActive: true,
          isDemo: false,
          createdAt: serverTimestamp(),
        })
        setSchool({
          schoolId: sid,
          schoolName: schoolName.trim(),
          campusSub: campusSub.trim() || 'Main Campus • Maintenance Hub',
          isActive: true,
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
      await setDoc(doc(db, 'schools', sid), {
        schoolName: schoolName.trim(),
        campusSub: campusSub.trim() || 'Main Campus • Maintenance Hub',
        adminName: disp,
        emailOrPhone: mail,
        ownerUid: user.uid,
        isActive: true,
        isDemo: false,
        createdAt: serverTimestamp(),
      })
      setSchool({
        schoolId: sid,
        schoolName: schoolName.trim(),
        campusSub: campusSub.trim() || 'Main Campus • Maintenance Hub',
        isActive: true,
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

  return (
    <div className="min-h-screen bg-[#FCF3F6] flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        <div className="text-center space-y-1">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-[#6D5BFF] to-[#EC4899] text-white font-extrabold text-xl flex items-center justify-center shadow-md">
            SM
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">School Maintenance Hub</h1>
          <p className="text-xs text-slate-500">Multi-School SaaS • Web &amp; Android Google Auth</p>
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
          <div className="bg-white border border-[#F1E4EA] rounded-2xl p-5 shadow-sm space-y-4">
            <button
              type="button"
              onClick={handleGoogleLogin}
              className="w-full py-2.5 px-4 rounded-xl border border-[#E5D6DE] bg-white hover:bg-slate-50 flex items-center justify-center gap-2.5 font-bold text-sm text-slate-800 shadow-sm"
            >
              <span className="text-blue-600 font-extrabold text-base">G</span>
              <span>Continue with Google</span>
            </button>

            <button
              type="button"
              onClick={handleDemoLogin}
              className="w-full py-2 px-4 rounded-xl bg-[#F3EEFF] text-[#5B21B6] font-bold text-xs border border-purple-200 hover:bg-purple-100"
            >
              ⚡ Quick Demo Login (JD International School)
            </button>

            <div className="flex bg-[#FBF7F9] p-1 rounded-xl border border-[#F1E4EA]">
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
