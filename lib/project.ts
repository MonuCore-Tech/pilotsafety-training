/**
 * Jobsitech project this training site is bound to.
 * When the site is retargeted, update PILOT_PROJECT_ID and PILOT_PROJECT_LABEL
 * together (or set the env vars) so the header and enroll API stay in sync.
 *
 * Project row: Pilot | Plant City #1357
 * id: aca2f684-b09f-4c6a-b884-acdfe77c9751
 */
export const PILOT_PROJECT_ID =
  process.env.NEXT_PUBLIC_PILOT_PROJECT_ID ??
  process.env.PILOT_PROJECT_ID ??
  'aca2f684-b09f-4c6a-b884-acdfe77c9751'

export const PILOT_ORGANIZATION_ID =
  process.env.PILOT_ORGANIZATION_ID ??
  '94cd13db-ba95-4def-9196-27d186097448'

/** Visible site identifier. Proper name — same wording in English and Spanish. */
export const PILOT_PROJECT_LABEL =
  process.env.NEXT_PUBLIC_PILOT_PROJECT_LABEL ??
  'Pilot #1357 | Plant City, Florida'
