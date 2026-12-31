'use client';

import React, { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { demoRoleFromNextPath, safeInternalNextPath } from '@/lib/demo-auth-shared';

function LoginForm() {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = safeInternalNextPath(searchParams.get('next'), '/advisor');
  const role = demoRoleFromNextPath(nextPath);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin, next: nextPath, role }),
      });
      if (!res.ok) {
        const payload = (await res.json().catch(() => null)) as { error?: string } | null;
        if (res.status === 429) {
          setError(payload?.error || 'Too many authentication attempts. Please retry later.');
        } else if (res.status === 503) {
          setError(payload?.error || 'Demo access is not configured.');
        } else {
          setError('Invalid access PIN. Please check with the demo presenter.');
        }
        setLoading(false);
        return;
      }
      // Binary API routes (e.g. /api/proposals/[id]/pdf) require full navigation, not soft App Router push
      if (nextPath.startsWith('/api/')) {
        window.location.assign(nextPath);
        return;
      }
      router.push(nextPath);
      router.refresh();
    } catch {
      setError('Unable to verify PIN right now.');
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#F5F7F8] flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white border border-[#E2E6EA] border-l-4 border-l-[#00A758] p-8">
        <div className="bg-[#282B3E] text-white px-4 py-3 mb-6">
          <div className="text-xs uppercase tracking-widest text-[#00A758] font-semibold">
            Executive Prototype
          </div>
          <h1 className="text-lg font-bold mt-0.5">One Manulife · HK Wealth &amp; Protection</h1>
        </div>

        <p className="text-sm text-[#5B6172] mb-6">
          Enter the stakeholder access PIN to launch the Advisor Workspace, Client App, and
          Split-Screen Executive Stage. All profiles use synthetic Hong Kong demonstration data.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="pin" className="block text-xs font-semibold uppercase text-[#282B3E] mb-1.5">
              Demo Access PIN
            </label>
            <input
              id="pin"
              type="password"
              inputMode="numeric"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Enter 6-digit PIN"
              required
              className="w-full border border-[#E2E6EA] px-3 py-2.5 text-[#1E202B] text-base tracking-widest focus:outline-none focus:border-[#00A758]"
            />
          </div>

          {error ? (
            <div className="text-xs font-medium text-[#EC6453] border-l-2 border-[#EC6453] pl-2.5 py-1">
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#00A758] hover:bg-[#008f4b] disabled:opacity-60 text-white font-semibold py-2.5 px-4 text-sm transition-colors cursor-pointer min-h-[44px]"
          >
            {loading ? 'Verifying...' : 'Enter Executive Demo'}
          </button>
        </form>
      </div>
    </main>
  );
}

export default function ExecutiveDemoLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F5F7F8]" />}>
      <LoginForm />
    </Suspense>
  );
}
