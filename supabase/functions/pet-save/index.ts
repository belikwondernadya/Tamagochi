import { telegramOwner } from './telegram.mjs';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, PUT, OPTIONS',
  'Access-Control-Allow-Headers': 'content-type, x-save-token, x-telegram-init-data',
  'Cache-Control': 'no-store',
};
function reply(status: number, data: unknown) {
  return Response.json(data, { status, headers: cors });
}
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (!['GET', 'PUT'].includes(req.method)) return reply(405, {});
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
  const url = new URL('/rest/v1/pet_saves', Deno.env.get('SUPABASE_URL'));
  url.searchParams.set('select', 'revision,pet');
  if (req.method === 'GET') {
    url.searchParams.set('owner_hash', 'eq.' + owner);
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
  const body = { pet, revision: revision + 1, updated_at: new Date().toISOString() };
  if (revision) {
    url.searchParams.set('owner_hash', 'eq.' + owner);
    url.searchParams.set('revision', 'eq.' + revision);
  }
  const res = await fetch(url, { headers, method: revision ? 'PATCH' : 'POST',
    body: JSON.stringify(revision ? body : {...body, owner_hash: owner}) });
  if (res.status === 409) return reply(409, {});
  if (!res.ok) return reply(503, {});
  const [row] = await res.json();
  return row ? reply(200, {revision: row.revision}) : reply(409, {});
});
