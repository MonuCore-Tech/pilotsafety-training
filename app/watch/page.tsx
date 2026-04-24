import { Suspense } from 'react'
import WatchClient from './WatchClient'

export default function WatchPage() {
  return (
    <Suspense fallback={
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
        <p style={{ color: '#666' }}>Loading...</p>
      </div>
    }>
      <WatchClient />
    </Suspense>
  )
}
