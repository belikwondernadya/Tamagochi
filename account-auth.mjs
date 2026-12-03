const url = 'https://jupazylwksjsxtnoifpu.supabase.co';
const publishableKey = 'sb_publishable_7pJunjX-QQLAY2JWM0joSQ_u5RVb7EW';
const client = window.supabase.createClient(url, publishableKey, {
  auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true }
});
export const auth = client.auth;

export async function issueLinkCode() {
  const {data, error} = await client.rpc('issue_pet_link');
  if (error) throw error;
  return data;
}

export async function login() {
  const { error } = await auth.signInWithOAuth({
    provider: 'custom:telegram', options: { redirectTo: location.origin + location.pathname, scopes: 'openid profile' }
  });
  if (error) throw error;
}

// Pin each request to the account that opened the game, including during token refresh.
export function accountRequests(owner) {
  return async (method, body) => {
    const { data: { session } } = await auth.getSession();
    if (!session || session.user.id !== owner) return new Response(null, {status: 401});
    const write = method === 'PUT';
    const path = write ? 'rpc/save_account_pet' : 'account_pet_saves?select=revision,pet';
    const result = await fetch(url + '/rest/v1/' + path, {
      method: write ? 'POST' : 'GET',
      headers: { apikey: publishableKey, Authorization: 'Bearer ' + session.access_token, 'Content-Type': 'application/json' },
      body: write ? JSON.stringify({expected: body.revision, snapshot: body.pet}) : undefined,
      signal: AbortSignal.timeout(12000), keepalive: write
    });
    if (!result.ok) return result;
    const value = await result.json();
    if (write) return value === null ? new Response(null, {status: 409}) : Response.json({revision: value});
    return value.length ? Response.json(value[0]) : new Response(null, {status: 404});
  };
}
