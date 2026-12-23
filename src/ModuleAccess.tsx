import { useCallback, useEffect, useMemo, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { CheckCircle2, Clock3, FileImage, LockKeyhole, RefreshCw, UploadCloud, X } from 'lucide-react'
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
  const [, setClock] = useState(Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 15000)
    return () => window.clearInterval(timer)
  }, [])

  const refresh = useCallback(async () => {
    setAccessLoading(true)
    const { data, error } = await supabase
      .from('module_access')
      .select('trial_started_at,trial_ends_at,finance_unlocked,property_crm_unlocked,website_manager_unlocked')
      .eq('user_id', user.id)
      .maybeSingle()
    if (error) setAccessError(error.message)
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
  const trialActive = Boolean(access?.trial_ends_at && Date.now() < new Date(access.trial_ends_at).getTime())
  const hasAccess = useCallback((key: ModuleKey) => {
    if (isAdmin || trialActive) return true
    if (!access) return false
    return key === 'finance' ? access.finance_unlocked
      : key === 'property_crm' ? access.property_crm_unlocked
      : access.website_manager_unlocked
  }, [access, isAdmin, trialActive])
  return { access, accessLoading, accessError, refresh, isAdmin, trialActive, hasAccess }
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
      const orderId = crypto.randomUUID()
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-')
      const path = `${user.id}/${orderId}/${safeName}`
      const { error: uploadError } = await supabase.storage.from('module-payment-proofs').upload(path, file, { upsert: false, contentType: file.type })
      if (uploadError) throw uploadError
      const { error: orderError } = await supabase.from('module_orders').insert({
        id: orderId, user_id: user.id, module_key: moduleKey,
        amount_idr: MODULE_PRICES[moduleKey], status: 'pending',
        proof_path: path, scan_data: { scan_status: 'not_scanned', note: 'Menunggu integrasi OCR/AI. Bukti tetap harus diverifikasi admin.' },
      })
      if (orderError) {
        await supabase.storage.from('module-payment-proofs').remove([path])
        throw orderError
      }
      setFile(null)
      setMessage('Bukti berhasil dikirim. Akses akan aktif setelah admin memverifikasi pembayaran.')
      await loadOrders()
      onAccessChanged()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Gagal mengirim bukti pembayaran.')
    } finally { setBusy(false) }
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
        <button type="button" className="module-access-primary" disabled={busy || !file} onClick={() => void submitProof()}>{busy ? 'Mengirim...' : 'Kirim bukti pembayaran'}</button>
        <p className="module-access-disclaimer"><FileImage size={15}/> Bukti transfer belum dipindai AI pada versi ini. Pengiriman bukti tidak otomatis membuka akses; admin tetap memeriksa pembayaran secara manual.</p>
      </div>}

      <div className="module-access-orders">
        <h3>{isAdmin ? `Menunggu verifikasi (${pending.length})` : 'Riwayat pembayaran'}</h3>
        {orders.length === 0 ? <p className="module-access-empty">Belum ada pengajuan pembayaran.</p> : orders.map(order => <article className="module-access-order" key={order.id}>
          <div className="module-access-order-top"><strong>{MODULE_LABELS[order.module_key]}</strong><span className={`module-access-status ${order.status}`}>{order.status === 'pending' ? 'Menunggu' : order.status === 'approved' ? 'Disetujui' : 'Ditolak'}</span></div>
          <strong>{money(Number(order.amount_idr))}</strong>
          <small>{new Date(order.created_at).toLocaleString('id-ID')}</small>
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
