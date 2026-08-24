import { NextRequest, NextResponse } from 'next/server';
import { getGoogleAuthUrl } from '@/lib/google-calendar';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const url = getGoogleAuthUrl();
  if (url === '#') {
    return NextResponse.json({ error: 'Google Calendar OAuth is not configured.' }, { status: 500 });
  }
  return NextResponse.redirect(url);
}
