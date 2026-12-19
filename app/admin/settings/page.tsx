export default function AdminSettingsPage() {
  return (
    <div className="space-y-6">
      <div className="fintech-card p-6 sm:p-7">
        <span className="text-xs font-bold tracking-[0.14em] uppercase text-[#00916E]">
          PLATFORM SETTINGS
        </span>
        <h1 className="mt-1.5 text-2xl sm:text-[32px] font-extrabold tracking-tight text-[#14243A]">
          Settings
        </h1>
        <p className="mt-1.5 text-sm sm:text-base text-slate-600">
          Platform configuration and operational preferences.
        </p>
      </div>
      <div className="fintech-card p-6 sm:p-7 text-sm text-slate-600 space-y-2.5">
        <p className="text-base font-bold text-[#14243A]">SY Financial Services · Facilitator Mode</p>
        <p className="leading-relaxed">
          Manual lead-collection and follow-up workflow active. Automated eligibility checks and customer document uploads are disabled by design.
        </p>
      </div>
    </div>
  )
}
