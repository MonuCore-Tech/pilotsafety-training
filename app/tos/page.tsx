import { Suspense } from 'react'
import TOSClient from './TOSClient'

export default function TOSPage() {
  return (
    <Suspense fallback={
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
        <p style={{ color: '#666' }}>Loading...</p>
      </div>
    }>
      <TOSClient />
    </Suspense>
  )
}
