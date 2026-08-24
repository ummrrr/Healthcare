import { NextRequest, NextResponse } from 'next/server';
import { exchangeGoogleCodeForTokens } from '@/lib/google-calendar';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get('code');
  const error = searchParams.get('error');

  if (error || !code) {
    return NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/patient?calendar_error=true`);
  }

  const tokenData = await exchangeGoogleCodeForTokens(code);
  if (tokenData && tokenData.access_token) {
    const response = NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/patient?calendar_connected=true`);
    response.cookies.set('gcal_token', tokenData.access_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: tokenData.expires_in || 3600,
      path: '/',
    });
    return response;
  }

  return NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/patient?calendar_error=true`);
}
