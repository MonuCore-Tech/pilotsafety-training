// vCard 3.0 (RFC 2426). CRLF line endings are required by the spec and
// by the iOS / Android contact importers. Only the details Nick provided.
export const NICK_VCARD_FILENAME = 'nick-kurz.vcf'

export const NICK_VCARD_PATH = '/nick/nick-kurz.vcf'

export const NICK_VCARD = [
  'BEGIN:VCARD',
  'VERSION:3.0',
  'FN:Nick Kurz',
  'N:Kurz;Nick;;;',
  'TITLE:Sr. Construction Superintendent',
  'ORG:Pilot Travel Centers',
  'TEL;TYPE=CELL:+18657762076',
  'EMAIL;TYPE=WORK:nick.kurz@pilottravelcenters.com',
  'END:VCARD',
].join('\r\n') + '\r\n'
