const utf8 = new TextEncoder();
export class InvalidProof extends Error {}
function requireProof(condition, reason = 'bad_signature') {
  if (!condition) throw new InvalidProof(reason);
}
function decode(s) {
  requireProof(typeof s === 'string' && /^[A-Za-z0-9_-]+={0,2}$/.test(s));
  try { return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')), c => c.charCodeAt(0)); }
  catch { throw new InvalidProof('bad_signature'); }
}
function parse(text) {
  try { return JSON.parse(text); } catch { throw new InvalidProof('bad_signature'); }
}
function player(id, name, username, photo, sub = null) {
  requireProof((typeof id === 'string' || typeof id === 'number') && /^[1-9]\d{0,15}$/.test(String(id)) && Number.isSafeInteger(Number(id)), 'no_profile_scope');
  return { id: String(id), sub, profile: {name, username, picture: photo} };
}
export async function fromLaunch(raw, bot, now, keyHex) {
  const fields = new Map();
  for (const pair of raw.split('&')) {
    const pos = pair.indexOf('=');
    requireProof(pos > 0);
    let name, value;
    try { name = decodeURIComponent(pair.slice(0,pos)); value = decodeURIComponent(pair.slice(pos+1)); }
    catch { throw new InvalidProof('bad_signature'); }
    requireProof(!fields.has(name)); fields.set(name,value);
  }
  const signature = decode(fields.get('signature'));
  fields.delete('signature'); fields.delete('hash');
  const message = bot + ':WebAppData\n' + [...fields.keys()].sort().map(k => k + '=' + fields.get(k)).join('\n');
  const key = await crypto.subtle.importKey('raw',Uint8Array.from(keyHex.match(/../g), b=>parseInt(b,16)),'Ed25519',false,['verify']);
  requireProof(await crypto.subtle.verify('Ed25519',key,signature,utf8.encode(message)));
  const date = Number(fields.get('auth_date'));
  requireProof(Number.isInteger(date) && date >= now-86400 && date <= now+60,'expired');
  const u = parse(fields.get('user'));
  return player(u?.id,[u?.first_name,u?.last_name].filter(Boolean).join(' '),u?.username,u?.photo_url);
}

let keys = [], fetched = 0;
async function signingKey(kid) {
  const find = () => keys.find(k => k.kid === kid);
  if (!find() || Date.now()-fetched > 3600000) {
    const r = await fetch('https://oauth.telegram.org/.well-known/jwks.json', {signal: AbortSignal.timeout(6000)});
    if (!r.ok) throw new Error('Telegram keys unavailable');
    keys = (await r.json()).keys; fetched = Date.now();
  }
  return find();
}
export async function fromToken(token, bot, now = Date.now()/1000, lookup = signingKey) {
  const parts = token.split('.');
  requireProof(parts.length === 3);
  const json = s => parse(new TextDecoder().decode(decode(s)));
  const header = json(parts[0]);
  requireProof(['RS256','ES256'].includes(header?.alg) && typeof header.kid === 'string');
  const jwk = await lookup(header.kid);
  const rsa = header.alg === 'RS256';
  requireProof(jwk && (!jwk.alg || jwk.alg === header.alg) && (rsa ? jwk.kty==='RSA' : jwk.kty==='EC' && jwk.crv==='P-256'));
  const algorithm = rsa ? {name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'} : {name:'ECDSA',namedCurve:'P-256'};
  const key = await crypto.subtle.importKey('jwk',jwk,algorithm,false,['verify']);
  requireProof(await crypto.subtle.verify(rsa ? algorithm : {name:'ECDSA',hash:'SHA-256'},key,decode(parts[2]),utf8.encode(parts[0]+'.'+parts[1])));
  const p = json(parts[1]);
  requireProof(p?.iss==='https://oauth.telegram.org' && (p.aud===bot || (Array.isArray(p.aud) && p.aud.length===1 && p.aud[0]===bot)) && typeof p.sub==='string' && p.sub.length>0);
  requireProof(Number.isInteger(p.exp) && p.exp>now && Number.isInteger(p.iat) && p.iat>=now-600 && p.iat<=now+60,'expired');
  return player(p.id,p.name,p.preferred_username,p.picture,p.sub);
}
