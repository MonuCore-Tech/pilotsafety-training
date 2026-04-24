import { Suspense } from 'react'
import ThankYouClient from './ThankYouClient'

export default function ThankYouPage() {
  return (
    <Suspense fallback={
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
        <p style={{ color: '#666' }}>Loading...</p>
      </div>
    }>
      <ThankYouClient />
    </Suspense>
  )
}
