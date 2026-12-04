import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { fromLaunch, fromToken } from '../supabase/functions/telegram-auth/verify.mjs';
import { createPet } from '../pet.mjs';

globalThis.crypto = webcrypto;
const pair = await crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify']);
const publicKey = Buffer.from(await crypto.subtle.exportKey('raw', pair.publicKey)).toString('hex');
const now = Date.now();
const bot = '8838736979';
const user = '{"id":12345}';
const date = Math.floor(now / 1000).toString();
const signature = await crypto.subtle.sign('Ed25519', pair.privateKey, Buffer.from(bot + ':WebAppData\nauth_date=' + date + '\nuser=' + user));
const data = new URLSearchParams({ user, signature: Buffer.from(signature).toString('base64url'), auth_date: date });
const launch = await fromLaunch(data.toString(),bot,now/1000,publicKey);
assert.equal(launch.id, '12345');
await assert.rejects(fromLaunch(data.toString(),'123',now/1000,publicKey));
await assert.rejects(fromLaunch(data.toString(),bot,now/1000+86401,publicKey));
await assert.rejects(fromLaunch(data.toString()+'&user=x',bot,now/1000,publicKey));
await assert.rejects(fromLaunch(data.toString(),bot));
for (const alg of ['RS256','ES256']) {
  const params = alg==='RS256' ? {name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'} : {name:'ECDSA',namedCurve:'P-256'};
  const keys = await crypto.subtle.generateKey(params,true,['sign','verify']);
  const jwk = await crypto.subtle.exportKey('jwk',keys.publicKey);
  const claims = {iss:'https://oauth.telegram.org',aud:bot,id:12345,sub:'different-subject',iat:+date,exp:+date+120};
  async function signed(overrides) {
    const encode = obj => Buffer.from(JSON.stringify(obj)).toString('base64url');
    const body = encode({alg,kid:'test'})+'.'+encode({...claims,...overrides});
    const sig = await crypto.subtle.sign({...params,hash:'SHA-256'},keys.privateKey,Buffer.from(body));
    return body+'.'+Buffer.from(sig).toString('base64url');
  }
  const verify = token => fromToken(token,bot,now/1000,async()=>jwk);
  assert.equal((await verify(await signed({}))).id,launch.id);
  for (const invalid of [{aud:'other'},{id:null},{iss:'other'},{iat:+date-610},{exp:+date-1}]) {
    await assert.rejects(verify(await signed(invalid)));
  }
}
const { telegramCloud } = await import('../telegram-cloud.mjs');
let row;
const request = async (method, body) => {
  if (method === 'GET') return { status: row ? 200 : 404, ok: !!row, json: async () => row };
  const incoming = body;
  if (incoming.revision !== (row?.revision || 0)) return {status: 409};
  row = {revision: incoming.revision + 1, pet: incoming.pet};
  return {ok: true, json: async () => row};
};
const settle = () => new Promise(resolve => setImmediate(resolve));
let firstPet, secondPet;
const first = telegramCloud(p => firstPet = p, () => {}, request);
const second = telegramCloud(p => secondPet = p, () => {}, request);
assert.equal(await first.pull(), null);
first.save(createPet('Пиксель'));
await settle();
await second.pull();
assert.equal(secondPet.name, 'Пиксель');
second.save({...secondPet, games: 1});
await settle();
first.save({...row.pet, games: 0});
await settle();
assert.equal(firstPet.games, 1);
assert.equal(row.pet.games, 1);
console.log('OK: подпись, бот, срок входа, второй клиент и конфликт версий');
