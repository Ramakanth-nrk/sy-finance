'use client'

import { useMemo, useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { CatalogueCategoryItem } from '@/components/ServicesCatalogue'

const TAB_CONFIG = [
  { key: 'loans', label: 'Loan Services' },
  { key: 'cibil', label: 'CIBIL Assistance' },
  { key: 'insurance', label: 'Insurance' },
] as const

type TabKey = (typeof TAB_CONFIG)[number]['key']

export default function IndicativeChecklistsSection({
  categories,
}: {
  categories: CatalogueCategoryItem[]
}) {
  const [activeTab, setActiveTab] = useState<TabKey>('loans')

  const activeItems = useMemo(() => {
    const matchedCategory = categories.find((cat) =>
      cat.slug.toLowerCase().includes(activeTab),
    )
    if (!matchedCategory) return []

    // Deduplicate active checklist items across services in this category while preserving order
    const seen = new Set<string>()
    const list: Array<{ documentName: string; description?: string | null }> = []
    for (const svc of matchedCategory.services) {
      for (const item of svc.checklists ?? []) {
        const norm = item.documentName.trim().toLowerCase()
        if (!seen.has(norm)) {
          seen.add(norm)
          list.push(item)
        }
        if (list.length >= 6) return list
      }
    }
    return list
  }, [categories, activeTab])

  return (
    <section className="py-16 sm:py-20 bg-white border-b border-[#E2E8F0]">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div>
            <span className="inline-block text-xs font-semibold tracking-[0.1em] uppercase text-[#08A85A]">
              INDICATIVE CHECKLISTS
            </span>
            <h2 className="mt-2 text-2xl sm:text-4xl font-extrabold text-[#14243A] m-0">
              Indicative Document Checklists
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-[#64748B] max-w-2xl m-0">
              Preview what an advisor may request later. Nothing is required when you submit your initial enquiry.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Checklist categories"
            className="flex items-center gap-1.5 bg-[#F5F8FC] border border-[#E2E8F0] rounded-xl p-1.5 overflow-x-auto max-w-full shrink-0"
          >
            {TAB_CONFIG.map((tab) => {
              const selected = activeTab === tab.key
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.key)}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${selected
                      ? 'bg-gradient-to-r from-[#292A87] to-[#08A85A] text-white shadow-xs'
                      : 'text-[#64748B] hover:text-[#292A87]'
                    }`}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="bg-[#F5F8FC]/65 border border-[#E2E8F0] rounded-2xl p-6 sm:p-8 shadow-[0_8px_28px_rgba(20,36,58,0.04)] space-y-6">
          {activeItems.length === 0 ? (
            <div className="py-6 text-center text-sm text-[#64748B]">
              No active checklist items are configured for this category yet. Our advisor will guide you directly during your callback.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-5">
              {activeItems.map((item) => (
                <div key={item.documentName} className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#08A85A]/12 text-[#08A85A] grid place-items-center mt-0.5 shrink-0">
                    <CheckCircle2 size={15} strokeWidth={2.2} />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-[#14243A] m-0">
                      {item.documentName}
                    </p>
                    {item.description && (
                      <p className="text-xs text-[#64748B] m-0 mt-0.5 leading-relaxed">
                        {item.description}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="pt-4 border-t border-[#E2E8F0]">
            <p className="text-xs text-[#64748B] m-0">
              Document requirements are indicative and may vary depending on the service and financial institution. Your advisor will confirm the exact requirements after your enquiry.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
