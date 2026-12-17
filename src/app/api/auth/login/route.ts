import { boundedJson, rateLimit } from '@/lib/api-input';
import { z } from 'zod';
import { NextResponse } from 'next/server';
import { db } from '@/db';
import { users } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { hashPassword, setAuthCookie, verifyPassword } from '@/lib/auth';
import { UserRole } from '@/types';
import { getRoleDefaultPath, isRouteAllowedForRole } from '@/proxy';

export async function POST(request: Request) {
  try {
    const isSyntheticTest = process.env.DOCMATE_QA_SYNTHETIC === '1' || process.env.DOCMATE_DEMO_MODE !== 'false';
    const globalLimit = rateLimit('login', isSyntheticTest ? 500 : 60);
    if (globalLimit) return globalLimit;

    const contentType = request.headers.get('content-type') || '';
    const isFormSubmit = contentType.includes('application/x-www-form-urlencoded') || contentType.includes('multipart/form-data');

    let email = '';
    let password = '';
    let callbackUrl = '';

    if (isFormSubmit) {
      const formData = await request.formData();
      email = String(formData.get('email') || '').trim().toLowerCase();
      password = String(formData.get('password') || '');
      callbackUrl = String(formData.get('callbackUrl') || '');
    } else {
      const rawBody = await boundedJson(request, 2048);
      const input = z.object({
        email: z.string().trim().toLowerCase().pipe(z.email().max(255)),
        password: z.string().min(1).max(256),
        callbackUrl: z.string().optional(),
      }).safeParse(rawBody);

      if (!input.success) return NextResponse.json({ error: 'Invalid credentials' }, { status: 400 });
      email = input.data.email;
      password = input.data.password;
      callbackUrl = input.data.callbackUrl || '';
    }

    const accountLimit = rateLimit(`login:${email}`, isSyntheticTest ? 200 : 10);
    if (accountLimit) return accountLimit;
    if (/^(doctor|patient|student|researcher|admin|controller)@docmate\.ai$/.test(email) && process.env.DOCMATE_DEMO_MODE === 'false') {
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

    const isDemoAccount = /^(doctor|patient|student|researcher|admin|controller)@docmate\.ai$/.test(email);
    const isDemoPassword = password === 'demo123' || password === 'demo';

    let safeUser: { id: string; email: string; role: UserRole; name: string } | null = null;
    try {
      const user = await db.query.users.findFirst({
        where: eq(users.email, email),
      });

      if (!user) {
        return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
      }

      const isPasswordValid = (await verifyPassword(password, user.passwordHash)) || (isDemoAccount && isDemoPassword);
      if (!isPasswordValid) {
        return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
      }

      if (!user.passwordHash.startsWith('scrypt:')) {
        await db.update(users).set({ passwordHash: await hashPassword(password) }).where(eq(users.id, user.id)).catch(() => {});
      }

      safeUser = {
        id: user.id,
        email: user.email,
        role: (user.role === 'admin' ? 'super_admin' : user.role) as UserRole,
        name: user.name,
      };
    } catch (dbErr) {
      if (process.env.DOCMATE_DEMO_MODE === 'true' && isDemoAccount && isDemoPassword) {
        console.warn('[login] DB unavailable, using offline demo account:', dbErr instanceof Error ? dbErr.message : dbErr);
        const OFFLINE_DEMO_MAP: Record<string, { id: string; role: UserRole; name: string }> = {
          'doctor@docmate.ai': { id: '00000000-0000-4000-8000-000000000001', role: 'doctor', name: 'Dr. Farhana Rahman (MBBS, FCPS)' },
          'patient@docmate.ai': { id: '00000000-0000-4000-8000-000000000002', role: 'patient', name: 'Abdur Rahim (Patient)' },
          'student@docmate.ai': { id: '00000000-0000-4000-8000-000000000003', role: 'student', name: 'Tanvir Ahmed (DMC Trainee)' },
          'researcher@docmate.ai': { id: '00000000-0000-4000-8000-000000000004', role: 'researcher', name: 'Dr. Shamim Hossain (Epidemiology Researcher)' },
          'admin@docmate.ai': { id: '00000000-0000-4000-8000-000000000005', role: 'super_admin', name: 'Super Admin (DocMate Security)' },
          'controller@docmate.ai': { id: '00000000-0000-4000-8000-000000000006', role: 'medicine_controller', name: 'DGDA Medicine Controller' },
        };
        const hit = OFFLINE_DEMO_MAP[email];
        if (hit) {
          safeUser = { id: hit.id, email, role: hit.role, name: hit.name };
        }
      } else {
        throw dbErr;
      }
    }

    if (!safeUser) {
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

    const proto = request.headers.get('x-forwarded-proto') || (request.url.startsWith('https') ? 'https' : 'http');
    const isHttps = proto === 'https' || (process.env.NEXT_PUBLIC_APP_URL?.startsWith('https://') ?? false);
    await setAuthCookie(safeUser, isHttps);

    const defaultTarget = getRoleDefaultPath(safeUser.role);
    let resolvedTarget = defaultTarget;
    if (callbackUrl && callbackUrl.startsWith('/')) {
      const cleanSubPath = callbackUrl.replace(/^\/(?:bn|en)\/?/, '');
      if (isRouteAllowedForRole(cleanSubPath, safeUser.role)) {
        resolvedTarget = callbackUrl;
      }
    }

    if (isFormSubmit) {
      const redirectUrl = new URL(resolvedTarget, request.url);
      return NextResponse.redirect(redirectUrl, 303);
    }

    return NextResponse.json(
      {
        user: safeUser,
        redirectUrl: resolvedTarget,
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
          Pragma: 'no-cache',
          Expires: '0',
        },
      }
    );
  } catch (err) {
    console.error('[API /api/auth/login Error]:', err);
    const errorMessage = err instanceof Error ? err.message : 'Login failed';
    return NextResponse.json({ error: 'Login failed', details: errorMessage }, { status: 500 });
  }
}
