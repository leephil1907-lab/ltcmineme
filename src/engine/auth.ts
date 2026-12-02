// Account authentication — Supabase Auth (email + password) with email
// confirmation and password recovery.
//
// Integrity rules honoured here:
//  - No credentials are stored, logged or fabricated by this code. Sessions
//    persist in this browser only (supabase-js localStorage).
//  - Email links (confirmation + recovery) are pointed at the CURRENT
//    deployment origin via explicit redirect options — never at localhost.
//    The Supabase project's Site URL and redirect allow-list are configured
//    server-side to match the deployed domains.
//  - If the deployment has no Supabase credentials, every surface reports
//    "not configured" honestly instead of simulating an account system.
import { createClient, type Session, type SupabaseClient, type User } from '@supabase/supabase-js';
import { useEffect, useRef, useState } from 'react';

type Env = Record<string, string | undefined>;
const env: Env = (import.meta as unknown as { env?: Env }).env ?? {};

/**
 * True when this page load arrived from an email link — either a PKCE code
 * in the query string or an implicit-flow token in the hash fragment
 * (`#access_token=...&type=signup|recovery`), which is how Supabase delivers
 * confirmation and recovery links. Captured at module evaluation, before the
 * client initialises and strips it — this is what lets the app distinguish
 * "user just clicked their confirmation/recovery link" from an ordinary visit.
 */
export const ARRIVED_WITH_AUTH_LINK =
  typeof window !== 'undefined' &&
  (new URLSearchParams(window.location.search).has('code') ||
    window.location.hash.includes('access_token='));

/** Returns DB config when the deployment has been given Supabase credentials. */
export function authConfig(): { url: string; key: string } | null {
  const url = env.VITE_SUPABASE_URL;
  const key = env.VITE_SUPABASE_ANON_KEY;
  return url && key ? { url, key } : null;
}

let client: SupabaseClient | null = null;
let clientFailed = false;

/** Lazily-created singleton client. PKCE flow: email links land on the origin
 *  root with ?code=..., which detectSessionInUrl exchanges here. */
export function getSupabase(): SupabaseClient | null {
  if (client || clientFailed) return client;
  const cfg = authConfig();
  if (!cfg) { clientFailed = true; return null; }
  client = createClient(cfg.url, cfg.key, {
    auth: {
      flowType: 'implicit',
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  return client;
}

/**
 * Origin root of the current deployment (with trailing slash) — the
 * destination of every confirmation/recovery email link. The trailing slash
 * is deliberate: the project's redirect allow-list uses `/**` patterns and
 * `https://host/` matches them, while the bare origin does not (it is only
 * permitted as the Site URL fallback). Verified empirically against the
 * live project: allowed hosts are honoured, disallowed hosts fall back to
 * the production Site URL — never to localhost.
 */
export function authRedirectTo(): string {
  if (typeof window === 'undefined') return '';
  return `${window.location.origin}/`;
}

export interface AuthState {
  configured: boolean;
  ready: boolean;
  session: Session | null;
  user: User | null;
}

/** Reactive session state: ready once the initial session is resolved. */
export function useAuthState(): AuthState {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  useEffect(() => {
    const sb = getSupabase();
    if (!sb) { setReady(true); return; }
    let live = true;
    sb.auth.getSession().then(({ data }) => {
      if (live) { setSession(data.session); setReady(true); }
    });
    const { data } = sb.auth.onAuthStateChange((_event, s) => {
      if (live) setSession(s);
    });
    return () => { live = false; data.subscription.unsubscribe(); };
  }, []);
  return { configured: Boolean(authConfig()), ready, session, user: session?.user ?? null };
}

/** Subscribe to raw auth events (PASSWORD_RECOVERY, SIGNED_IN, ...). */
export function useAuthEvents(handler: (event: string, session: Session | null) => void): void {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const sb = getSupabase();
    if (!sb) return;
    const { data } = sb.auth.onAuthStateChange((event, session) => ref.current(event, session));
    return () => data.subscription.unsubscribe();
  }, []);
}

/** Translate provider errors into user-facing, honest guidance. */
export function mapAuthError(error: { message?: string; status?: number } | null): string {
  if (!error) return 'Something went wrong. Please try again.';
  const m = (error.message ?? '').toLowerCase();
  const status = error.status ?? 0;
  if (status === 429 || m.includes('rate limit')) {
    return 'Too many attempts in a short time. The mail provider is also rate-limited at platform scale — please wait a few minutes and try again.';
  }
  if (m.includes('invalid login credentials')) return 'Email or password is incorrect.';
  if (m.includes('email not confirmed')) {
    return 'Your email is not confirmed yet. Open the confirmation link we sent you, or use “Resend confirmation” on the sign-in screen.';
  }
  if (m.includes('already registered')) return 'An account with this email already exists. Sign in, or reset the password instead.';
  if (m.includes('password should be different')) return 'The new password must differ from the one you last used.';
  if (m.includes('at least 6 characters')) return 'Password must be at least 6 characters.';
  if (m.includes('pkce') || m.includes('code verifier') || m.includes('otp_expired')) {
    return 'This link is no longer valid — links can only be used once, in the browser that requested them, and they expire. Request a fresh email and try again.';
  }
  if (m.includes('session') || m.includes('jwt') || m.includes('token')) return 'Your session expired or this device is not signed in. Please sign in again.';
  if (m.includes('not found')) return 'We could not find an account matching that request.';
  if (m.includes('failed to fetch') || m.includes('networkerror') || m.includes('network')) {
    return 'Network error — check your connection and try again.';
  }
  if (m.includes('for security purposes')) return 'For security, this action is temporarily rate-limited. Try again shortly.';
  return error.message || 'Authentication failed. Please try again.';
}

export interface ActionResult { ok: boolean; error: string | null; }

export async function signUpWithEmail(
  email: string, password: string, displayName: string,
): Promise<ActionResult & { needsConfirmation: boolean }> {
  const sb = getSupabase();
  if (!sb) return { ok: false, error: 'not_configured', needsConfirmation: false };
  const { data, error } = await sb.auth.signUp({
    email: email.trim(),
    password,
    options: {
      emailRedirectTo: authRedirectTo(),
      data: { display_name: displayName.trim() || null },
    },
  });
  if (error) return { ok: false, error: mapAuthError(error), needsConfirmation: false };
  // Email confirmation is required on this project, so a fresh signup has no
  // session until the link is clicked. If that ever changes, data.session
  // appears and we sign the user straight in.
  return { ok: true, error: null, needsConfirmation: !data.session };
}

export async function signInWithPassword(email: string, password: string): Promise<ActionResult> {
  const sb = getSupabase();
  if (!sb) return { ok: false, error: 'not_configured' };
  const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
  return { ok: !error, error: error ? mapAuthError(error) : null };
}

export async function requestPasswordReset(email: string): Promise<ActionResult> {
  const sb = getSupabase();
  if (!sb) return { ok: false, error: 'not_configured' };
  const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: authRedirectTo() });
  return { ok: !error, error: error ? mapAuthError(error) : null };
}

export async function resendConfirmation(email: string): Promise<ActionResult> {
  const sb = getSupabase();
  if (!sb) return { ok: false, error: 'not_configured' };
  const { error } = await sb.auth.resend({
    type: 'signup',
    email: email.trim(),
    options: { emailRedirectTo: authRedirectTo() },
  });
  return { ok: !error, error: error ? mapAuthError(error) : null };
}

export async function updatePassword(newPassword: string): Promise<ActionResult> {
  const sb = getSupabase();
  if (!sb) return { ok: false, error: 'not_configured' };
  const { error } = await sb.auth.updateUser({ password: newPassword });
  return { ok: !error, error: error ? mapAuthError(error) : null };
}

export async function signOutNow(): Promise<void> {
  await getSupabase()?.auth.signOut();
}

export async function updateDisplayName(name: string): Promise<ActionResult> {
  const sb = getSupabase();
  if (!sb) return { ok: false, error: 'not_configured' };
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return { ok: false, error: 'Your session expired — please sign in again.' };
  const { error } = await sb
    .from('profiles')
    .upsert(
      { id: user.id, display_name: name.trim() || null, updated_at: new Date().toISOString() },
      { onConflict: 'id' },
    );
  return { ok: !error, error: error ? `Could not save your display name: ${error.message}` : null };
}
