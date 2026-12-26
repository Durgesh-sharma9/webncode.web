export default function SmhubPrivacy() {
  return (
    <div className="min-h-screen bg-[#FCF3F6] text-slate-800 py-10 px-4">
      <div className="max-w-3xl mx-auto bg-white border border-[#F1E4EA] rounded-2xl shadow-sm p-6 md:p-10 space-y-6">
        <div className="border-b border-[#F1E4EA] pb-4">
          <span className="inline-block text-xs font-bold px-3 py-1 rounded-full bg-[#F3EEFF] text-[#5B21B6] mb-2">
            Privacy Policy
          </span>
          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900">
            School Maintenance Hub
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Effective Date: December 27, 2026 • Published by Web n Code Technologies (webncode.in)
          </p>
        </div>

        <section className="space-y-2 text-sm leading-relaxed text-slate-700">
          <h2 className="text-base font-extrabold text-slate-900">1. Overview</h2>
          <p>
            School Maintenance Hub (&ldquo;the App&rdquo;, package{' '}
            <code>com.jdis.maintenancehub</code>) is a multi-school campus maintenance and vendor
            management application developed by <strong>Web n Code Technologies</strong>. This Privacy
            Policy explains how we collect, use, store, and protect information when schools and
            authorized staff use the Android app or web portal.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-slate-700">
          <h2 className="text-base font-extrabold text-slate-900">2. Information We Collect</h2>
          <ul className="list-disc pl-5 space-y-1">
            <li>
              <strong>Account &amp; School Information:</strong> School name, campus/branch name,
              admin name, email address, and phone number provided during sign-up or Google Sign-In.
            </li>
            <li>
              <strong>Operational Maintenance Data:</strong> Maintenance tasks, campus locations,
              vendor/technician contact details (name, trade, phone number), follow-up visit notes,
              payment records, and compressed task photos uploaded by authorized school staff.
            </li>
            <li>
              <strong>Local Notifications &amp; Preferences:</strong> Reminder schedules and notification
              preferences stored locally on your device.
            </li>
          </ul>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-slate-700">
          <h2 className="text-base font-extrabold text-slate-900">3. How We Use Information</h2>
          <ul className="list-disc pl-5 space-y-1">
            <li>To authenticate school administrators via Firebase Authentication (Email/Password and Google Sign-In).</li>
            <li>To store and sync each school&apos;s maintenance tasks, vendors, and payment ledger securely in Google Cloud Firestore, isolated per school workspace.</li>
            <li>To send local scheduled maintenance and vendor visit reminder notifications on your device.</li>
            <li>To generate CSV/PDF maintenance and payment statements requested by the school.</li>
          </ul>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-slate-700">
          <h2 className="text-base font-extrabold text-slate-900">4. Data Sharing &amp; Third-Party Services</h2>
          <p>
            We do <strong>not</strong> sell or rent school or vendor data to third parties. The App
            uses <strong>Google Firebase</strong> (Firebase Authentication and Cloud Firestore) to
            provide secure authentication and real-time cloud synchronization. When you choose to call
            or message a vendor via WhatsApp, the App opens your device&apos;s dialer or WhatsApp
            with the message you initiate.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-slate-700">
          <h2 className="text-base font-extrabold text-slate-900">5. Data Security &amp; Retention</h2>
          <p>
            All cloud data is transmitted over HTTPS/TLS and protected by strict tenant-isolated
            Firestore Security Rules so each school can access only its own workspace. Users may
            request account or data deletion at any time.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-slate-700">
          <h2 className="text-base font-extrabold text-slate-900">6. Contact Us</h2>
          <p>
            For privacy questions, support, or data deletion requests, contact{' '}
            <strong>Web n Code Technologies</strong> at{' '}
            <a
              href="mailto:webncodetechnologies@gmail.com"
              className="text-[#6D5BFF] font-semibold underline"
            >
              webncodetechnologies@gmail.com
            </a>{' '}
            or visit{' '}
            <a href="https://webncode.in" className="text-[#6D5BFF] font-semibold underline">
              https://webncode.in
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  )
}
