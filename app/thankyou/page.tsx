import { Suspense } from 'react'
import ThankYouClient from './ThankYouClient'
import PageLoading from '../components/PageLoading'

export default function ThankYouPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <ThankYouClient />
    </Suspense>
  )
}
