const productionKey = 'e7bf03a2fa4602af4580703d88dda5bb59f32ed8b02a56c187fe7d34caed242d';
const bytes = hex => Uint8Array.from(hex.match(/../g), part => parseInt(part, 16));

export async function telegramOwner(raw, botId, publicKey = productionKey, now = Date.now()) {
  if (!/^\d{1,16}$/.test(botId) || !raw || raw.length > 12000) return null;
  const fields = new URLSearchParams(raw);
  if (new Set(fields.keys()).size !== [...fields].length) return null;
  const timestamp = Number(fields.get('auth_date'));
  const age = now / 1000 - timestamp;
  const signature = fields.get('signature') || '';
  if (!Number.isSafeInteger(timestamp) || age < -60 || age > 86400 || !/^[A-Za-z0-9_-]{86}(==)?$/.test(signature)) return null;
  fields.delete('hash');
  fields.delete('signature');
  fields.sort();
  const lines = [...fields].map(([key, value]) => key + '=' + value);
  const message = botId + ':WebAppData\n' + lines.join('\n');
  const key = await crypto.subtle.importKey('raw', bytes(publicKey), 'Ed25519', false, ['verify']);
  const sig = Uint8Array.from(atob(signature.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  if (!await crypto.subtle.verify('Ed25519', key, sig, new TextEncoder().encode(message))) return null;
  let id;
  try { id = JSON.parse(fields.get('user')).id; } catch { return null; }
  return Number.isSafeInteger(id) && id > 0 ? 'telegram:' + botId + ':' + id : null;
}
