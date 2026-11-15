import PilotHeader from './PilotHeader'

export default function PageLoading() {
  return (
    <div className="app-container">
      <PilotHeader />
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '40vh' }}>
        <p style={{ color: '#666' }}>Loading...</p>
      </div>
    </div>
  )
}
