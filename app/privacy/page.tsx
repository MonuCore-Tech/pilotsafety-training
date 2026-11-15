import { Suspense } from 'react'
import PrivacyClient from './PrivacyClient'
import PageLoading from '../components/PageLoading'

export default function PrivacyPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <PrivacyClient />
    </Suspense>
  )
}
