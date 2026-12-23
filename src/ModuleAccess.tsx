import { useCallback, useEffect, useMemo, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { CheckCircle2, RefreshCw, UploadCloud, X, ScanText } from 'lucide-react'
import { createWorker } from 'tesseract.js'
import { supabase } from './lib/supabase'

export type ModuleKey = 'finance' | 'property_crm' | 'website_manager'
type AccessRow = {
  trial_started_at: string
  trial_ends_at: string
  finance_unlocked: boolean
  property_crm_unlocked: boolean
  website_manager_unlocked: boolean
}
type Order = {
  id: string
  user_id: string
  module_key: ModuleKey
  amount_idr: number
  status: 'pending' | 'approved' | 'rejected'
  proof_path: string
  scan_data: Record<string, unknown> | null
  admin_note: string | null
  created_at: string
}

export const MODULE_PRICES: Record<ModuleKey, number> = {
  finance: 99000,
  property_crm: 555000,
  website_manager: 199000,
}
export const MODULE_LABELS: Record<ModuleKey, string> = {
  finance: 'Finance',
  property_crm: 'Property CRM',
  website_manager: 'Website Manager',
}
const ADMIN_EMAIL = 'nourmaand@gmail.com'
const money = (value: number) => new Intl.NumberFormat('id-ID', {
  style: 'currency', currency: 'IDR', maximumFractionDigits: 0,
}).format(value)

export function useModuleEntitlements(user: User) {
  const [access, setAccess] = useState<AccessRow | null>(null)
  const [accessLoading, setAccessLoading] = useState(true)
  const [accessError, setAccessError] = useState('')
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const refresh = useCallback(async () => {
    setAccessLoading(true)
    const { error: ensureError } = await supabase.rpc('ensure_module_trial_for_user')
    const { data, error } = await supabase
      .from('module_access')
      .select('trial_started_at,trial_ends_at,finance_unlocked,property_crm_unlocked,website_manager_unlocked')
      .eq('user_id', user.id)
      .maybeSingle()
    if (error) setAccessError(ensureError ? `${ensureError.message} · ${error.message}` : error.message)
    else {
      setAccess(data as AccessRow | null)
      setAccessError('')
    }
    setAccessLoading(false)
  }, [user.id])

  useEffect(() => {
    void refresh()
    const channel = supabase.channel(`module-access-${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'module_access', filter: `user_id=eq.${user.id}` }, () => void refresh())
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [refresh, user.id])

  const isAdmin = (user.email || '').toLowerCase() === ADMIN_EMAIL
  const trialRemainingMs = access?.trial_ends_at ? Math.max(0, new Date(access.trial_ends_at).getTime() - now) : 0
  const trialActive = trialRemainingMs > 0
  const hasAccess = useCallback((key: ModuleKey) => {
    if (isAdmin || trialActive) return true
    if (!access) return false
    return key === 'finance' ? access.finance_unlocked
      : key === 'property_crm' ? access.property_crm_unlocked
      : access.website_manager_unlocked
  }, [access, isAdmin, trialActive])
  return { access, accessLoading, accessError, refresh, isAdmin, trialActive, trialRemainingMs, hasAccess }
}

type Props = {
  user: User
  moduleKey: ModuleKey
  onClose: () => void
  onAccessChanged: () => void
}

export default function ModuleAccessModal({ user, moduleKey, onClose, onAccessChanged }: Props) {
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [orders, setOrders] = useState<Order[]>([])
  const [proofUrls, setProofUrls] = useState<Record<string, string>>({})
  const [adminNote, setAdminNote] = useState('')
  const [scanProgress, setScanProgress] = useState('')
  const isAdmin = (user.email || '').toLowerCase() === ADMIN_EMAIL

  const loadOrders = useCallback(async () => {
    let query = supabase.from('module_orders').select('*').order('created_at', { ascending: false }).limit(100)
    if (!isAdmin) query = query.eq('user_id', user.id)
    const { data, error } = await query
    if (error) { setMessage(error.message); return }
    const rows = (data || []) as Order[]
    setOrders(rows)
    if (isAdmin) {
      const urls: Record<string, string> = {}
      await Promise.all(rows.filter(row => row.status === 'pending').map(async row => {
        const { data: signed } = await supabase.storage.from('module-payment-proofs').createSignedUrl(row.proof_path, 300)
        if (signed?.signedUrl) urls[row.id] = signed.signedUrl
      }))
      setProofUrls(urls)
    }
  }, [isAdmin, user.id])

  useEffect(() => {
    void loadOrders()
    const channel = supabase.channel(`module-orders-${user.id}-${isAdmin ? 'admin' : 'user'}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'module_orders' }, () => void loadOrders())
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [loadOrders, user.id, isAdmin])

  const pending = useMemo(() => orders.filter(order => order.status === 'pending'), [orders])

  async function submitProof() {
    if (!file) { setMessage('Pilih bukti transfer terlebih dahulu.'); return }
    if (file.size > 5 * 1024 * 1024) { setMessage('Ukuran file maksimal 5 MB.'); return }
    if (!['image/jpeg', 'image/png', 'application/pdf'].includes(file.type)) {
      setMessage('Gunakan JPG, PNG, atau PDF.'); return
    }
    setBusy(true); setMessage('')
    try {
      let scanData: Record<string, unknown> = {
        scan_status: 'manual_review_required',
        note: 'PDF belum dipindai OCR. Admin wajib memeriksa dokumen secara manual.',
      }
      if (file.type.startsWith('image/')) {
        setScanProgress('Menyiapkan OCR…')
        const worker = await createWorker('ind+eng', 1, {
          logger: event => {
            if (event.status === 'recognizing text') setScanProgress('Membaca bukti transfer… ' + Math.round(event.progress * 100) + '%')
          },
        })
        try {
          const result = await worker.recognize(file)
          const extractedText = (result.data.text || '').replace(/\s+/g, ' ').trim()
          const normalized = extractedText.toLowerCase()
          const expectedAmount = String(MODULE_PRICES[moduleKey])
          const amountMatch = [...extractedText.matchAll(/(?:rp\.?\s*)?([0-9][0-9.,]*)/gi)].some(match => {
            let digits = (match[1] || '').replace(/[^0-9]/g, '')
            const raw = match[1] || ''
            if (/[.,]00$/.test(raw)) digits = digits.slice(0, -2)
            return digits === expectedAmount
          })
          const accountDigits = extractedText.replace(/\D/g, '')
          const accountMatch = accountDigits.includes('0374818216')
          const transferKeyword = /transfer|berhasil|sukses|transaksi|pengirim|penerima|bca|bank/i.test(normalized)
          scanData = {
            scan_status: 'ocr_completed',
            confidence: Math.round(result.data.confidence || 0),
            extracted_text: extractedText.slice(0, 12000),
            indicators: [
              { key: 'amount_match', label: amountMatch ? 'Nominal sesuai terdeteksi' : 'Nominal belum terbaca dengan yakin', passed: amountMatch },
              { key: 'destination_account_match', label: accountMatch ? 'Nomor rekening tujuan terdeteksi' : 'Nomor rekening belum terbaca dengan yakin', passed: accountMatch },
              { key: 'transfer_keyword_found', label: transferKeyword ? 'Kata terkait transfer terdeteksi' : 'Kata terkait transfer belum terdeteksi', passed: transferKeyword },
            ],
            note: 'Indikator OCR bukan bukti keaslian pembayaran. Admin wajib mencocokkan mutasi rekening.',
          }
        } finally {
          await worker.terminate()
        }
      }
      setScanProgress('Mengunggah bukti…')
      const orderId = crypto.randomUUID()
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-')
      const path = user.id + '/' + orderId + '/' + safeName
      const { error: uploadError } = await supabase.storage.from('module-payment-proofs').upload(path, file, { upsert: false, contentType: file.type })
      if (uploadError) throw uploadError
      const { error: orderError } = await supabase.from('module_orders').insert({
        id: orderId, user_id: user.id, module_key: moduleKey,
        amount_idr: MODULE_PRICES[moduleKey], status: 'pending',
        proof_path: path, scan_data: scanData,
      })
_status: 'not_scanned', note: 'Menunggu integrasi OCR/AI. Bukti tetap harus diverifikasi admin.' },
      })
      if (orderError) {
        await supabase.storage.from('module-payment-proofs').remove([path])
        throw orderError
      }
      setFile(null)
      setScanProgress('')
      setMessage('Bukti berhasil dikirim. Akses akan aktif setelah admin memverifikasi pembayaran.')
      await loadOrders()
      onAccessChanged()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Gagal mengirim bukti pembayaran.')
    } finally { setBusy(false); setScanProgress('') }
  }

  async function review(order: Order, status: 'approved' | 'rejected') {
    setBusy(true); setMessage('')
    const { error } = await supabase.from('module_orders').update({
      status, admin_note: adminNote.trim() || null, reviewed_by: user.id, reviewed_at: new Date().toISOString(),
    }).eq('id', order.id).eq('status', 'pending')
    if (error) setMessage(error.message)
    else {
      setMessage(status === 'approved' ? 'Pembayaran disetujui. Trigger database akan membuka modul.' : 'Pembayaran ditolak. Modul tetap terkunci.')
      setAdminNote('')
      await loadOrders()
      onAccessChanged()
    }
    setBusy(false)
  }

  return <div className="module-access-backdrop" role="presentation" onClick={onClose}>
    <section className="module-access-modal" role="dialog" aria-modal="true" aria-label="Akses modul dan pembayaran" onClick={event => event.stopPropagation()}>
      <header className="module-access-header">
        <div><span className="module-access-eyebrow">{isAdmin ? 'ADMIN VERIFICATION' : 'MODULE ACCESS'}</span><h2>{isAdmin ? 'Verifikasi pembayaran' : `Buka akses ${MODULE_LABELS[moduleKey]}`}</h2></div>
        <button type="button" onClick={onClose} aria-label="Tutup"><X size={20}/></button>
      </header>

      {!isAdmin && <div className="module-access-payment">
        <div className="module-access-price"><span>Biaya akses modul</span><strong>{money(MODULE_PRICES[moduleKey])}</strong></div>
        <div className="module-access-bank"><span>Transfer ke rekening BCA</span><strong>0374818216</strong><small>a.n. NOUR MAANDHITO</small></div>
        <label className="module-access-upload"><UploadCloud size={22}/><strong>{file ? file.name : 'Pilih bukti transfer'}</strong><small>JPG, PNG, atau PDF · Maksimal 5 MB</small><input type="file" accept="image/jpeg,image/png,application/pdf" onChange={event => setFile(event.target.files?.[0] || null)}/></label>
        <button type="button" className="module-access-primary" disabled={busy || !file} onClick={() => void submitProof()}>{busy ? (scanProgress || 'Memproses…') : 'Kirim bukti pembayaran'}</button>
        <p className="module-access-disclaimer"><ScanText size={15}/> Foto JPG/PNG dibaca OCR lokal di perangkat. PDF diperiksa manual. Hasil OCR hanya indikator awal, bukan validasi keaslian; akses tetap menunggu persetujuan admin dan pencocokan mutasi rekening.</p>
      </div>}

      <div className="module-access-orders">
        <h3>{isAdmin ? `Menunggu verifikasi (${pending.length})` : 'Riwayat pembayaran'}</h3>
        {orders.length === 0 ? <p className="module-access-empty">Belum ada pengajuan pembayaran.</p> : orders.map(order => <article className="module-access-order" key={order.id}>
          <div className="module-access-order-top"><strong>{MODULE_LABELS[order.module_key]}</strong><span className={`module-access-status ${order.status}`}>{order.status === 'pending' ? 'Menunggu' : order.status === 'approved' ? 'Disetujui' : 'Ditolak'}</span></div>
          <strong>{money(Number(order.amount_idr))}</strong>
          <small>{new Date(order.created_at).toLocaleString('id-ID')}</small>
          {isAdmin && order.scan_data && <div className="module-access-scan">
            <strong>Hasil OCR: {String(order.scan_data.scan_status || 'Belum dipindai')}</strong>
            {typeof order.scan_data.confidence === 'number' && <small>Confidence OCR: {Math.round(order.scan_data.confidence)}%</small>}
            {Array.isArray(order.scan_data.indicators) && order.scan_data.indicators.map((item, index) => {
              const indicator = item as { key?: string; label?: string; passed?: boolean }
              return <small key={indicator.key || index} className={indicator.passed ? 'passed' : 'unconfirmed'}>{indicator.passed ? 'TERBACA' : 'PERLU CEK'} · {indicator.label || 'Indikator'}</small>
            })}
            {typeof order.scan_data.note === 'string' && <small>{order.scan_data.note}</small>}
            {typeof order.scan_data.extracted_text === 'string' && <details><summary>Lihat teks hasil OCR</summary><p>{order.scan_data.extracted_text}</p></details>}
          </div>}
          {isAdmin && order.status === 'pending' && <>
            {proofUrls[order.id] && <a href={proofUrls[order.id]} target="_blank" rel="noreferrer">Lihat bukti transfer</a>}
            <textarea value={adminNote} onChange={event => setAdminNote(event.target.value)} placeholder="Catatan admin (opsional)" rows={2}/>
            <div className="module-access-review"><button type="button" disabled={busy} onClick={() => void review(order, 'rejected')}>Tolak</button><button type="button" disabled={busy} onClick={() => void review(order, 'approved')}><CheckCircle2 size={15}/> Setujui</button></div>
          </>}
          {!isAdmin && order.admin_note && <small>Catatan: {order.admin_note}</small>}
        </article>)}
      </div>
      {message && <p className="module-access-message" role="status">{message}</p>}
      <button type="button" className="module-access-refresh" onClick={() => void loadOrders()}><RefreshCw size={15}/> Perbarui status</button>
    </section>
  </div>
}
