import { Suspense } from 'react'
import JSAClient from './JSAClient'
import PageLoading from '../components/PageLoading'

export default function JSAPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <JSAClient />
    </Suspense>
  )
}
