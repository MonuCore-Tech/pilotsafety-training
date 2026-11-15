import { Suspense } from 'react'
import TOSClient from './TOSClient'
import PageLoading from '../components/PageLoading'

export default function TOSPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <TOSClient />
    </Suspense>
  )
}
