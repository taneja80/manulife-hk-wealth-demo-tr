import { NextRequest, NextResponse } from 'next/server';

const COOKIE_NAME = 'manulife_demo_auth';

export async function POST(req: NextRequest) {
  const { pin } = await req.json();
  const expectedPin = process.env.DEMO_ACCESS_PIN;

  if (!expectedPin || String(pin).trim() === expectedPin.trim()) {
    const res = NextResponse.json({ ok: true });
    res.cookies.set(COOKIE_NAME, expectedPin || 'unlocked', {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });
    return res;
  }

  return NextResponse.json({ error: 'Invalid executive demo PIN.' }, { status: 401 });
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(COOKIE_NAME);
  return res;
}
