import { Suspense } from 'react'
import WatchClient from './WatchClient'
import PageLoading from '../components/PageLoading'

export default function WatchPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <WatchClient />
    </Suspense>
  )
}
