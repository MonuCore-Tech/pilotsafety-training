import { Suspense } from 'react'
import PrivacyClient from './PrivacyClient'

export default function PrivacyPage() {
  return (
    <Suspense fallback={
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
        <p style={{ color: '#666' }}>Loading...</p>
      </div>
    }>
      <PrivacyClient />
    </Suspense>
  )
}
