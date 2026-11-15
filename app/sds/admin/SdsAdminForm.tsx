'use client'

import { useState } from 'react'

export default function SdsAdminForm({ token }: { token: string }) {
  const [status, setStatus] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const data = new FormData(form)
    setBusy(true)
    setStatus(null)
    try {
      const res = await fetch('/api/sds/admin', {
        method: 'POST',
        headers: { 'x-sds-admin-token': token },
        body: data,
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setStatus(json.error || `Upload failed (${res.status})`)
        return
      }
      setStatus(`Saved: ${json.product_name}`)
      form.reset()
    } catch {
      setStatus('Upload failed. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={{ padding: '24px 20px' }}>
      <h1 style={{ fontSize: '22px', fontWeight: 800, marginBottom: '8px' }}>
        Add an SDS PDF
      </h1>
      <p style={{ fontSize: '15px', color: '#444', marginBottom: '20px', lineHeight: 1.5 }}>
        Files are stored in the public <code>sds</code> bucket and appear on /sds for Pilot #1357 Plant City. PDF only.
      </p>
      <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div>
          <label htmlFor="product_name">Product name</label>
          <input id="product_name" name="product_name" type="text" required />
        </div>
        <div>
          <label htmlFor="manufacturer">Manufacturer</label>
          <input id="manufacturer" name="manufacturer" type="text" />
        </div>
        <div>
          <label htmlFor="trade">Trade / company</label>
          <input id="trade" name="trade" type="text" />
        </div>
        <div>
          <label htmlFor="hazard_notes">Hazard notes (optional)</label>
          <input id="hazard_notes" name="hazard_notes" type="text" />
        </div>
        <div>
          <label htmlFor="file">SDS PDF</label>
          <input id="file" name="file" type="file" accept="application/pdf,.pdf" required />
        </div>
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? 'Uploading…' : 'Add SDS'}
        </button>
      </form>
      {status && (
        <p style={{ marginTop: '16px', fontWeight: 600, color: '#1A1A1A' }}>{status}</p>
      )}
    </div>
  )
}
