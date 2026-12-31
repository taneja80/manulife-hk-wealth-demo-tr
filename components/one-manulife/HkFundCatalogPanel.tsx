'use client'

import { useMemo, useState } from 'react'
import { ALL_MANULIFE_HK_CATALOG, type CatalogShelf } from '@/data/hk-fund-catalog'
import { EpistemicBadge } from './EpistemicPrimitives'
import { useHkLocale } from './LanguageAndA11yProvider'

const SHELF_LABEL: Record<CatalogShelf | 'ALL', string> = {
  ALL: 'All shelves',
  MPF: 'MPF (29)',
  MGF_IFUNDS: 'MGF / iFUNDS',
  ILAS_WRAPPER: 'ILAS wrappers',
}

export function HkFundCatalogPanel({
  onModelForClient,
}: {
  onModelForClient?: () => void
} = {}) {
  const { locale } = useHkLocale()
  const [query, setQuery] = useState('')
  const [shelf, setShelf] = useState<CatalogShelf | 'ALL'>('ALL')

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return ALL_MANULIFE_HK_CATALOG.filter((item) => {
      if (shelf !== 'ALL' && item.shelf !== shelf) return false
      if (!q) return true
      const hay = `${item.code} ${item.nameEn} ${item.nameZhHk} ${item.category} ${item.regionFocus}`.toLowerCase()
      return hay.includes(q)
    })
  }, [query, shelf])

  return (
    <section className="panel queue-panel" aria-label="HK Fund Catalog">
      <div className="panel-title-row">
        <div>
          <div className="title-with-icon">
            <h2>HK Fund &amp; Compliance Shelf</h2>
          </div>
          <p>29 MPF + 15 flagship MGF/ILAS · Indicative HK Reference Figures</p>
        </div>
        <div className="flex items-center gap-2">
          {onModelForClient ? (
            <button
              type="button"
              onClick={onModelForClient}
              className="min-h-[34px] px-3 py-1 bg-[#00A758] hover:bg-[#008F4B] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              Model for Client →
            </button>
          ) : null}
          <EpistemicBadge kind="ILLUSTRATION" />
        </div>
      </div>
      <div className="table-toolbar">
        <div>
          <strong>Searchable read-only catalog</strong>
          <span>{rows.length} products shown</span>
        </div>
        <div className="table-actions flex flex-wrap gap-2">
          <label className="search-box">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="DIS148, MGRI, MGF-GMADI, Apollo…"
              aria-label="Search HK fund catalog"
            />
          </label>
          <select
            aria-label="Filter catalog shelf"
            className="filter-button"
            value={shelf}
            onChange={(event) => setShelf(event.target.value as CatalogShelf | 'ALL')}
          >
            {(Object.keys(SHELF_LABEL) as Array<CatalogShelf | 'ALL'>).map((key) => (
              <option key={key} value={key}>{SHELF_LABEL[key]}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>CODE</th>
              <th>SHELF</th>
              <th>FUND / PLAN</th>
              <th>RISK</th>
              <th>FEE %</th>
              <th>NOTE</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((item) => (
              <tr key={item.code}>
                <td><strong>{item.code}</strong></td>
                <td><small>{item.shelf}</small></td>
                <td>
                  <strong>{locale === 'en' ? item.nameEn : item.nameZhHk}</strong>
                  <small>{locale === 'en' ? item.nameZhHk : item.nameEn}</small>
                </td>
                <td>{item.riskClass}/6</td>
                <td>~{item.indicativeFeePct}%</td>
                <td><small>{locale === 'en' ? item.keyNoteEn : item.keyNoteZhHk}</small></td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="empty-state">No catalog entries match your search.</p>}
      </div>
      <div className="table-footer">
        <span>Indicative HK reference figures only — not a live quotation or solicitation.</span>
      </div>
    </section>
  )
}
