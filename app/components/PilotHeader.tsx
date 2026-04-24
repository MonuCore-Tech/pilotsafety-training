export default function PilotHeader({ subtitle }: { subtitle?: string }) {
  return (
    <div className="header">
      <div className="pilot-logo">
        <span>Pilot</span>
        <div className="pilot-logo-bar"></div>
      </div>
      <div className="header-title">
        {subtitle || 'Safety Training Program'}
      </div>
    </div>
  )
}
