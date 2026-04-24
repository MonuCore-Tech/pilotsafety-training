import { Suspense } from 'react'
import JSAClient from './JSAClient'

export default function JSAPage() {
  return (
    <Suspense fallback={
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
        <p style={{ color: '#666' }}>Loading...</p>
      </div>
    }>
      <JSAClient />
    </Suspense>
  )
}
