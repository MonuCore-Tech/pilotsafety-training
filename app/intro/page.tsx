import { Suspense } from 'react'
import IntroClient from './IntroClient'
import PageLoading from '../components/PageLoading'

export default function IntroPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <IntroClient />
    </Suspense>
  )
}
