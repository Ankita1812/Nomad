import { NextRequest, NextResponse } from 'next/server';
import dns from 'node:dns/promises';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { email?: string; provider?: string };
    const email = (body.email ?? '').trim().toLowerCase();
    const provider = (body.provider ?? 'email').toLowerCase();

    if (!email || !email.includes('@')) {
      return NextResponse.json(
        { ok: false, error: 'Please enter a valid email address.' },
        { status: 400 }
      );
    }

    const parts = email.split('@');
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      return NextResponse.json(
        { ok: false, error: 'Please enter a valid email address.' },
        { status: 400 }
      );
    }

    const [localRaw, domain] = parts;
    const baseLocal = localRaw.split('+')[0];

    if (provider === 'google' && domain !== 'gmail.com' && domain !== 'googlemail.com') {
      return NextResponse.json(
        {
          ok: false,
          error: 'Google Sign-In requires a valid @gmail.com or @googlemail.com email address.',
        },
        { status: 400 }
      );
    }

    if (domain === 'gmail.com' || domain === 'googlemail.com') {
      if (
        baseLocal.length < 4 ||
        baseLocal.length > 30 ||
        baseLocal.startsWith('.') ||
        baseLocal.endsWith('.') ||
        baseLocal.includes('..') ||
        !/^[a-z0-9.]+$/.test(baseLocal)
      ) {
        return NextResponse.json(
          {
            ok: false,
            error:
              'Invalid Gmail username. Gmail addresses use 4–30 letters (a–z), numbers (0–9), and single dots (.).',
          },
          { status: 400 }
        );
      }
    }

    try {
      const mxRecords = await Promise.race([
        dns.resolveMx(domain),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('ETIMEOUT')), 3500)
        ),
      ]);
      if (!mxRecords || mxRecords.length === 0) {
        return NextResponse.json(
          {
            ok: false,
            error: `The email domain "@${domain}" cannot receive emails. Please check for typos.`,
          },
          { status: 400 }
        );
      }
      return NextResponse.json({
        ok: true,
        mxVerified: true,
        domain,
      });
    } catch (err) {
      const code = (err as { code?: string; message?: string })?.code ?? (err as Error)?.message;
      if (code === 'ENOTFOUND' || code === 'ENODATA' || code === 'NXDOMAIN') {
        return NextResponse.json(
          {
            ok: false,
            error: `The email domain "@${domain}" does not exist. Please check your email spelling.`,
          },
          { status: 400 }
        );
      }
      // Offline / DNS timeout fallback: format checks already passed
      return NextResponse.json({
        ok: true,
        mxVerified: false,
        offlineFallback: true,
        domain,
      });
    }
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Unable to validate email right now.' },
      { status: 400 }
    );
  }
}
