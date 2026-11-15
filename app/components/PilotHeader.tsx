import { PILOT_PROJECT_LABEL } from '@/lib/project'

export default function PilotHeader({ subtitle }: { subtitle?: string }) {
  return (
    <div>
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
      <div className="project-id-bar">
        <span className="project-id-badge">{PILOT_PROJECT_LABEL}</span>
      </div>
    </div>
  )
}
