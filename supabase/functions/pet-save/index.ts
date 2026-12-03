import { telegramOwner } from './telegram.mjs';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, PUT, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'content-type, x-save-token, x-telegram-init-data, x-pet-account',
  'Cache-Control': 'no-store',
};
function reply(status: number, data: unknown) {
  return Response.json(data, { status, headers: cors });
}
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (!['GET', 'PUT', 'POST'].includes(req.method)) return reply(405, {});
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const headers = { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', Prefer: 'return=representation' };
  let identity;
  if (req.headers.has('x-telegram-init-data')) {
    const settings = new URL('/rest/v1/tamagochi_bot?select=bot_id&singleton=eq.true', Deno.env.get('SUPABASE_URL'));
    const config = await fetch(settings, { headers });
    if (!config.ok) return reply(503, {});
    const [bot] = await config.json();
    if (!bot) return reply(503, { error: 'bot_unconfigured' });
    identity = await telegramOwner(req.headers.get('x-telegram-init-data'), bot.bot_id);
    if (!identity) return reply(401, {});
  } else {
    identity = req.headers.get('x-save-token') || '';
    if (!/^[0-9a-f]{64}$/.test(identity)) return reply(401, {});
  }
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(identity));
  const owner = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
  const base = Deno.env.get('SUPABASE_URL');
  let ownerColumn = 'owner_hash';
  let recordOwner = owner;
  let table = 'pet_saves';
  if (req.method === 'POST' || req.headers.get('x-pet-account') === 'linked') {
    if (!req.headers.has('x-telegram-init-data')) return reply(401, {});
    if (req.method === 'POST') {
      const code = await req.text();
      if (!/^[0-9A-F]{12}$/.test(code)) return reply(400, {});
      const result = await fetch(new URL('/rest/v1/rpc/redeem_pet_link', base), {
        method: 'POST', headers, body: JSON.stringify({code, verified_hash: owner})
      });
      if (!result.ok) return reply(503, {});
      return reply(await result.json() ? 200 : 409, {});
    }
    const lookup = new URL('/rest/v1/telegram_pet_links', base);
    lookup.searchParams.set('select', 'owner');
    lookup.searchParams.set('launch_hash', 'eq.' + owner);
    const res = await fetch(lookup, {headers});
    if (!res.ok) return reply(503, {});
    const [link] = await res.json();
    if (!link) return reply(428, {});
    ownerColumn = 'owner';
    recordOwner = link.owner;
    table = 'account_pet_saves';
  }
  const url = new URL('/rest/v1/' + table, base);
  url.searchParams.set('select', 'revision,pet');
  if (req.method === 'GET') {
    url.searchParams.set(ownerColumn, 'eq.' + recordOwner);
    const res = await fetch(url, { headers });
    if (!res.ok) return reply(503, {});
    const [row] = await res.json();
    return reply(row ? 200 : 404, row || {});
  }
  const raw = await req.text();
  if (raw.length > 32768) return reply(413, {});
  let incoming;
  try { incoming = JSON.parse(raw); } catch { return reply(400, {}); }
  const {revision, pet} = incoming || {};
  if (!Number.isSafeInteger(revision) || revision < 0 || typeof pet?.name !== 'string' || !pet.name.trim() ||
      !['energy','food','joy'].every(k => Number.isInteger(pet[k]) && pet[k] >= 0 && pet[k] <= 100)) return reply(400, {});
  const body = { pet, revision: revision + 1, ...(table === 'pet_saves' ? {updated_at: new Date().toISOString()} : {}) };
  if (revision) {
    url.searchParams.set(ownerColumn, 'eq.' + recordOwner);
    url.searchParams.set('revision', 'eq.' + revision);
  }
  const res = await fetch(url, { headers, method: revision ? 'PATCH' : 'POST',
    body: JSON.stringify(revision ? body : {...body, [ownerColumn]: recordOwner}) });
  if (res.status === 409) return reply(409, {});
  if (!res.ok) return reply(503, {});
  const [row] = await res.json();
  return row ? reply(200, {revision: row.revision}) : reply(409, {});
});
