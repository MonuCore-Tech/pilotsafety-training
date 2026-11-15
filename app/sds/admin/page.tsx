export const dynamic = 'force-dynamic'

import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import PilotHeader from '../../components/PilotHeader'
import { adminTokenOk, getProvidedAdminToken } from '@/lib/sds-admin'
import { loadPendingSubmissions } from '@/lib/sds-review'
import { sdsServiceClient } from '@/lib/sds-server'
import SdsAdminClient from './SdsAdminClient'

type PageProps = {
  searchParams: { token?: string }
}

export default async function SdsAdminPage({ searchParams }: PageProps) {
  const headerList = headers()
  const request = new Request('http://local/sds/admin', {
    headers: {
      'x-sds-admin-token': headerList.get('x-sds-admin-token') || '',
      authorization: headerList.get('authorization') || '',
      cookie: headerList.get('cookie') || '',
    },
  })
  const provided = getProvidedAdminToken(
    request,
    new URLSearchParams(searchParams.token ? { token: searchParams.token } : {})
  )

  if (!adminTokenOk(provided)) notFound()

  const pending = await loadPendingSubmissions(sdsServiceClient())

  return (
    <div className="app-container">
      <PilotHeader subtitle="SDS Admin" />
      <SdsAdminClient token={provided as string} pending={JSON.parse(JSON.stringify(pending))} />
    </div>
  )
}
