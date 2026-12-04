import publicKey from './telegram-public-key.mjs';
import { createClient } from 'npm:@supabase/supabase-js@2.49.8';
import { fromLaunch, fromToken, InvalidProof } from './verify.mjs';

const bot = '8838736979';
const origin = 'https://belikwondernadya.github.io';
const cors = {
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Cache-Control': 'no-store'
};
const reply = (status: number, body: object) => Response.json(body,{status,headers:cors});
const db = createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{
  auth:{autoRefreshToken:false,persistSession:false}
});

async function lookup(id: string, subject: string | null) {
  const {data,error} = await db.rpc('telegram_user_lookup',{p_telegram_id:id,p_subject:subject});
  if (error) throw error;
  return data;
}

Deno.serve(async req => {
  if (req.method==='OPTIONS') return new Response(null,{headers:cors});
  if (req.method!=='POST') return reply(405,{error:'method'});
  try {
    let input;
    try { input = await req.json(); } catch { return reply(401,{error:'bad_signature'}); }
    const {initData,idToken} = input || {};
    const proof = initData ?? idToken;
    if (typeof proof!=='string' || !proof || proof.length>16000 || (initData!=null && idToken!=null)) return reply(401,{error:'bad_signature'});
    const player = initData ? await fromLaunch(initData,bot,Date.now()/1000,publicKey) : await fromToken(idToken,bot);
    const email = 'telegram-'+player.id+'@noreply.belikwondernadya.github.io';
    const admin = db.auth.admin;
    const metadata = {app_metadata:{telegram_id:player.id},user_metadata:player.profile};
    let owner = await lookup(player.id,player.sub);
    if (!owner) {
      const created = await admin.createUser({email,email_confirm:true,...metadata});
      owner = created.data.user?.id ?? await lookup(player.id,player.sub);
      if (!owner) throw new Error('create user');
    }
    const claim = await db.from('telegram_accounts').upsert({telegram_id:player.id,owner},{
      onConflict:'telegram_id',ignoreDuplicates:true
    });
    if (claim.error) throw new Error('bind user');
    const binding = await db.from('telegram_accounts').select('owner').eq('telegram_id',player.id).single();
    if (!binding.data) throw new Error('resolve binding');
    owner = binding.data.owner;
    const current = await admin.getUserById(owner);
    if (!current.data.user) throw new Error('lookup user');
    const changed = await admin.updateUserById(owner,{
      ...metadata,...(!current.data.user.email ? {email,email_confirm:true} : {})
    });
    if (changed.error || !changed.data.user?.email) throw new Error('update user');
    const restored = await db.rpc('telegram_restore_save',{p_owner:owner,p_id:player.id,p_subject:player.sub});
    if (restored.error) throw new Error('restore save');
    const link = await admin.generateLink({type:'magiclink',email:changed.data.user.email});
    if (link.error || link.data.user?.id!==owner || !link.data.properties?.hashed_token) throw new Error('issue session');
    return reply(200,{token_hash:link.data.properties.hashed_token});
  } catch (error) {
    if (error instanceof InvalidProof) return reply(401,{error:error.message});
    return reply(500,{error:'auth_failed',detail:'Account service temporarily unavailable'});
  }
});
