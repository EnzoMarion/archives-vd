// Cloudflare Worker: configure secrets in the Worker dashboard, never in Vite.
const guildId = '1467507513816518741';
const memberRoleId = '1467508539017924649';
const discordClientId = '1572935442855108730';
const enc = new TextEncoder();
const b64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const part = (data) => b64(enc.encode(JSON.stringify(data)));
const go = (url, cookie) => new Response(null, { status: 302, headers: { Location: url, 'Cache-Control': 'no-store', 'Set-Cookie': cookie } });
const clear = 'oauth_state=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0';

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
  const app = new URL(env.APP_ORIGIN).origin;
  const callback = `${url.origin}/callback`;
  if (!env.DISCORD_CLIENT_SECRET || !env.FIREBASE_SERVICE_ACCOUNT_EMAIL || !env.FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY) return new Response('Configuration manquante', { status: 503 });
  if (url.pathname === '/login') {
    const state = b64(crypto.getRandomValues(new Uint8Array(32)));
    const auth = new URL('https://discord.com/oauth2/authorize');
    auth.search = new URLSearchParams({ client_id: discordClientId, redirect_uri: callback, response_type: 'code', scope: 'identify guilds.members.read', state }).toString();
    return go(auth.href, `oauth_state=${state}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=600`);
  }
  if (url.pathname !== '/callback') return new Response('Not found', { status: 404 });
  const state = request.headers.get('Cookie')?.split(';').map((v) => v.trim()).find((v) => v.startsWith('oauth_state='))?.slice('oauth_state='.length);
  if (!state || state !== url.searchParams.get('state') || !url.searchParams.get('code')) return go(`${app}/#discord_error=invalid_state`, clear);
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
