export default function PilotHeader({ subtitle }: { subtitle?: string }) {
  return (
    <div className="header">
      <img
        src="/pilot-logo.webp"
        alt="Pilot Flying J"
        className="h-14 w-auto"
      />
      <div className="header-title">
        {subtitle || 'Safety Training Program'}
      </div>
    </div>
  )
}
