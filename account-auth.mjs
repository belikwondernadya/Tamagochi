const url = 'https://jupazylwksjsxtnoifpu.supabase.co';
const publishableKey = 'sb_publishable_7pJunjX-QQLAY2JWM0joSQ_u5RVb7EW';
const client = window.supabase.createClient(url, publishableKey, {
  auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true }
});
export const auth = client.auth;

export async function telegramSignIn(credentials) {
  const {data,error} = await client.functions.invoke('telegram-auth',{body:credentials});
  if (error || !data?.token_hash) throw new Error('Не удалось подтвердить данные Telegram. Попробуй войти снова.');
  const result = await auth.verifyOtp({token_hash:data.token_hash,type:'email'});
  if (result.error) throw new Error('Не удалось открыть сессию. Повтори вход.');
}

export function popupLogin() {
  return new Promise((resolve,reject) => {
    if (!window.Telegram?.Login?.auth) return reject(new Error('Не загрузилось окно Telegram. Обнови страницу.'));
    window.Telegram.Login.auth({client_id:8838736979,lang:'ru',scope:['profile']}, result => {
      if (!result?.id_token) return reject(new Error('Вход через Telegram не завершён.'));
      telegramSignIn({idToken:result.id_token}).then(resolve,reject);
    });
  });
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
