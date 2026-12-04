'use client'

import { useState } from 'react'
import { FileText, Upload, X } from 'lucide-react'
import { SAMPLE_POLICY_LIST } from '@/data/sample-competitor-policies'
import { getFallbackMode } from '@/lib/demo-state'
import { hkd } from '@/lib/format'
import type { ExternalPolicyGapResult, ExtractedPolicyTerms } from '@/lib/types'
import { modeLabel } from '@/lib/api-client'

type XrayResult = {
  mode: string
  fileName: string
  extractedTerms: ExtractedPolicyTerms
  deterministicGaps: ExternalPolicyGapResult
}

export function PolicyXray({ clientId, maskBrands = false, onClose, onAdd }: { clientId: string; maskBrands?: boolean; onClose: () => void; onAdd: (gap: string, result: XrayResult) => void }) {
  const [result, setResult] = useState<XrayResult | null>(null)
  const [fileName, setFileName] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [active, setActive] = useState('')

  async function scan(form: FormData) {
    setBusy(true)
    setError('')
    form.set('clientId', clientId)
    form.set('fallbackMode', String(getFallbackMode()))
    const response = await fetch('/api/ai/policy-xray', { method: 'POST', body: form })
    const payload = await response.json()
    setBusy(false)
    if (!response.ok) {
      setError(payload.error || 'The policy could not be read.')
      return
    }
    setResult(payload)
  }

  function chooseSample(key: string) {
    setActive(key)
    const form = new FormData()
    form.set('sampleKey', key)
    void scan(form)
  }

  function upload(file?: File) {
    if (!file) return
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setFileName('Please choose a PDF file.')
      return
    }
    if (file.size > 4 * 1024 * 1024) {
      setFileName('PDF must be under 4 MB.')
      return
    }
    setFileName(file.name)
    const form = new FormData()
    form.set('file', file)
    void scan(form)
  }

  const insurer = maskBrands ? 'Existing External Policy' : result?.extractedTerms.insurerName || result?.fileName
  const gap = result?.deterministicGaps

  return <div className="modal-backdrop" onClick={onClose}><div className="modal xray-modal" role="dialog" aria-modal="true" aria-labelledby="xray-title" onClick={(event) => event.stopPropagation()}><div className="modal-head"><div><div className="eyebrow"><span/> EXTERNAL POLICY X-RAY</div><h2 id="xray-title">See the gaps more clearly.</h2></div><button aria-label="Close policy X-ray" onClick={onClose}><X size={20}/></button></div><p>Upload a competitor schedule under 4 MB, or open one of the three Hong Kong samples. The gap figure is calculated here, not by the model.</p>{!maskBrands && <label className="upload-zone" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); upload(event.dataTransfer.files[0]) }}><Upload size={20}/><b>Drop a PDF here or browse files</b><span>{fileName || 'PDF files only · 4 MB maximum'}</span><input type="file" accept="application/pdf,.pdf" onChange={(event) => upload(event.target.files?.[0])}/></label>}<h3>Try a sample policy</h3><div className="sample-buttons">{SAMPLE_POLICY_LIST.map((sample) => <button key={sample.key} className={active === sample.key ? 'sample-active' : ''} onClick={() => chooseSample(sample.key)}><FileText size={15}/>{maskBrands ? 'Existing External Policy' : sample.label}</button>)}</div>{busy && <p className="small-disclaimer">Reading the schedule…</p>}{error && <p className="small-disclaimer">{error}</p>}{result && gap && <div className="xray-result"><span className="eyebrow">{modeLabel(result.mode)}</span><h3>{insurer}</h3><p>{maskBrands ? 'Schedule details are shown without the external brand.' : result.extractedTerms.planName}</p>{!maskBrands && result.extractedTerms.citations[0] && <p>{result.extractedTerms.citations[0].pageOrSection} · {result.extractedTerms.citations[0].verbatimSnippet}</p>}<div className="gap-labels"><span>Effective cover: <b>{hkd(gap.existingEffectiveCoverHkd)}</b></span><span>Benchmark: <b>{hkd(gap.hkBenchmarkAmountHkd)}</b></span></div><div className="gap-track"><i style={{ width: `${Math.min(100, Math.round((gap.existingEffectiveCoverHkd / Math.max(gap.hkBenchmarkAmountHkd, 1)) * 100))}%` }}/></div><p><b className={gap.severity === 'Critical' ? 'alert-text' : ''}>{gap.severity} gap: {hkd(gap.estimatedOutOfPocketGapHkd)}</b></p>{gap.keyFindings.map((finding) => <p key={finding}>{finding}</p>)}<p className="small-disclaimer">{gap.hkBenchmarkLabel}. {gap.recommendedManulifeSolution}</p><button className="primary-button" onClick={() => { onAdd(`${gap.severity} gap of ${hkd(gap.estimatedOutOfPocketGapHkd)} against ${gap.hkBenchmarkLabel}.`, result); onClose() }}>Add gap closure to proposal</button></div>}</div></div>
}
