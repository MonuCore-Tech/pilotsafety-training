import type { Metadata } from 'next'
import PilotHeader from '../components/PilotHeader'
import { NICK_VCARD_PATH } from './vcard'

const PHONE_DISPLAY = '(865) 776-2076'
const PHONE_URI = '+18657762076'
const EMAIL = 'nick.kurz@pilottravelcenters.com'

export const metadata: Metadata = {
  title: 'Nick Kurz',
  description: 'Sr. Construction Superintendent, Pilot Travel Centers',
  robots: {
    index: false,
    follow: false,
  },
}

export default function NickContactPage() {
  return (
    <div className="app-container">
      <PilotHeader subtitle="Contact" />
      <main className="nick-card">
        <h1 className="nick-name">Nick Kurz</h1>
        <p className="nick-title">Sr. Construction Superintendent</p>
        <p className="nick-company">Pilot Travel Centers</p>

        <div className="nick-actions">
          <a className="btn-primary nick-save" href={NICK_VCARD_PATH} type="text/vcard">
            Save contact
          </a>
          <a className="nick-action" href={`tel:${PHONE_URI}`}>
            <span className="nick-action-label">Call</span>
            <span className="nick-action-value">{PHONE_DISPLAY}</span>
          </a>
          <a className="nick-action" href={`sms:${PHONE_URI}`}>
            <span className="nick-action-label">Text</span>
            <span className="nick-action-value">{PHONE_DISPLAY}</span>
          </a>
          <a className="nick-action" href={`mailto:${EMAIL}`}>
            <span className="nick-action-label">Email</span>
            <span className="nick-action-value">{EMAIL}</span>
          </a>
        </div>
      </main>
    </div>
  )
}
