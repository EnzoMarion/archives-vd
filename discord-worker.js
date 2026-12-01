// Cloudflare Worker: configure secrets in the Worker dashboard, never in Vite.
import { handleCoach } from './coach-worker.js';

const guildId = '1467507513816518741';
const memberRoleId = '1467508539017924649';
const discordClientId = '1572935442855108730';
const enc = new TextEncoder();
const b64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const part = (data) => b64(enc.encode(JSON.stringify(data)));
const go = (url, cookie) => new Response(null, { status: 302, headers: { Location: url, 'Cache-Control': 'no-store', 'Set-Cookie': cookie } });
const cookieName = '__Host-archives_oauth';
const cookieSettings = 'Path=/; Secure; HttpOnly; SameSite=Lax';
const clear = `${cookieName}=; ${cookieSettings}; Max-Age=0`;

function allowedOrigins(env) {
  const origins = new Set();
  for (const value of [env.APP_ORIGIN, env.APP_LOCAL_ORIGIN]) {
    if (!value) continue;
    try {
      const url = new URL(value);
      if (url.protocol === 'https:' || (url.protocol === 'http:' && url.hostname === 'localhost')) {
        origins.add(url.origin);
      }
    } catch {
      // Ignore malformed configuration and fail closed if no origin is valid.
    }
  }
  return origins;
}

async function makeFirebaseToken(env, user) {
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    iss: env.FIREBASE_SERVICE_ACCOUNT_EMAIL, sub: env.FIREBASE_SERVICE_ACCOUNT_EMAIL,
    aud: 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit',
    iat: now, exp: now + 3600, uid: `discord:${user.id}`,
    claims: {
      discordMember: true, discordVerifiedUntil: (now + 7 * 86400) * 1000,
      discordName: (user.global_name || user.username).slice(0, 80),
      discordAvatar: user.avatar ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png` : '',
    },
  };
  const message = `${part({ alg: 'RS256', typ: 'JWT' })}.${part(payload)}`;
  // Accept a PEM copied from the JSON value, with or without its wrapping quotes.
  const pem = env.FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY.trim()
    .replace(/^"(.*)"$/s, '$1')
    .replace(/\\[nr]/g, '\n')
    .replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, '');
  const bytes = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', bytes, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  return `${message}.${b64(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, enc.encode(message)))}`;
}

export default { async fetch(request, env) {
  const url = new URL(request.url);
  const origins = allowedOrigins(env);
  if (url.pathname === '/coach') return handleCoach(request, env, origins);
  const [defaultOrigin] = origins;
  const callback = `${url.origin}/callback`;
  if (!defaultOrigin || !env.DISCORD_CLIENT_SECRET || !env.FIREBASE_SERVICE_ACCOUNT_EMAIL || !env.FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY) return new Response('Configuration manquante', { status: 503 });
  if (url.pathname === '/login') {
    const app = url.searchParams.get('return_origin') || defaultOrigin;
    if (!origins.has(app)) return new Response('Origine de connexion non autorisée', { status: 400 });
    const state = b64(crypto.getRandomValues(new Uint8Array(32)));
    const auth = new URL('https://discord.com/oauth2/authorize');
    auth.search = new URLSearchParams({ client_id: discordClientId, redirect_uri: callback, response_type: 'code', scope: 'identify guilds.members.read', state }).toString();
    return go(auth.href, `${cookieName}=${state}|${app}; ${cookieSettings}; Max-Age=600`);
  }
  if (url.pathname !== '/callback') return new Response('Not found', { status: 404 });
  const cookie = request.headers.get('Cookie')?.split(';').map((v) => v.trim()).find((v) => v.startsWith(`${cookieName}=`));
  const [state, app] = cookie?.slice(cookieName.length + 1).split('|') || [];
  if (!state || state !== url.searchParams.get('state') || !origins.has(app)) return go(`${defaultOrigin}/#discord_error=invalid_state`, clear);
  if (url.searchParams.get('error') === 'access_denied') return go(`${app}/#discord_error=access_denied`, clear);
  if (!url.searchParams.get('code')) return go(`${app}/#discord_error=invalid_state`, clear);
  let stage = 'discord_token_exchange';
  try {
    const tokenResponse = await fetch('https://discord.com/api/oauth2/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: discordClientId, client_secret: env.DISCORD_CLIENT_SECRET, grant_type: 'authorization_code', code: url.searchParams.get('code'), redirect_uri: callback }) });
    if (!tokenResponse.ok) throw new Error('oauth');
    const { access_token: token } = await tokenResponse.json();
    if (!token) throw new Error('missing_access_token');
    stage = 'discord_profile_lookup';
    const headers = { Authorization: `Bearer ${token}` };
    const [identityResponse, memberResponse] = await Promise.all([fetch('https://discord.com/api/users/@me', { headers }), fetch(`https://discord.com/api/users/@me/guilds/${guildId}/member`, { headers })]);
    if (memberResponse.status === 404) return go(`${app}/#discord_error=not_member`, clear);
    if (!memberResponse.ok) throw new Error('membership_lookup');
    if (!identityResponse.ok) throw new Error('identity');
    const member = await memberResponse.json();
    if (member.pending || !member.roles?.includes(memberRoleId)) return go(`${app}/#discord_error=missing_role`, clear);
    const user = await identityResponse.json();
    stage = 'firebase_token_signing';
    return go(`${app}/#discord_token=${encodeURIComponent(await makeFirebaseToken(env, user))}`, clear);
  } catch {
    // Keep logs free of OAuth codes, user data, and secret material.
    console.error(`discord_oauth_failure:${stage}`);
    return go(`${app}/#discord_error=${stage}_failed`, clear);
  }
} };
