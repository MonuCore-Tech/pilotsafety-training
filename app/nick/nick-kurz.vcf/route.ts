import { NextResponse } from 'next/server'
import { NICK_VCARD, NICK_VCARD_FILENAME } from '../vcard'

// Static so NFC taps are served from the CDN, not a serverless invocation.
export const dynamic = 'force-static'

export function GET() {
  return new NextResponse(NICK_VCARD, {
    status: 200,
    headers: {
      // text/vcard (not text/x-vcard) is what iOS Safari and Android Chrome
      // use to open the native add-contact sheet. The URL ends in .vcf and
      // this response sets the download filename. Do not add a download
      // attribute on the link — that sends iOS to Files instead of Contacts.
      'Content-Type': 'text/vcard',
      'Content-Disposition': `attachment; filename="${NICK_VCARD_FILENAME}"`,
      'Cache-Control': 'public, max-age=86400',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex',
    },
  })
}
