// Leads del embudo /ia-comercios (guía "30 prompts de IA para comercios").
// Guarda en Upstash Redis (KV_REST_API_URL/TOKEN, store "matias-whatsapp-kv", prefijo icl:).
// POST {name,email,src,website}            -> guarda el lead
// POST {type:"click",src}                  -> cuenta un clic hacia el curso
// GET  ?key=LEADS_KEY[&format=csv|json]    -> exporta los leads (CSV listo para Brevo)
// GET  ?key=LEADS_KEY&del=<email>         -> borra un lead (pruebas o pedido de baja)
// GET  ?key=LEADS_KEY&delclicks=<src>      -> resetea contadores de una fuente
const P = 'icl:';
const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n);

async function redis(cmds) {
  const url = process.env.KV_REST_API_URL, tok = process.env.KV_REST_API_TOKEN;
  if (!url || !tok) throw new Error('nokv');
  const r = await fetch(url.replace(/\/$/, '') + '/pipeline', {
    method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds)
  });
  if (!r.ok) throw new Error('kv ' + r.status);
  return (await r.json()).map(x => x.result);
}

const csvCell = v => { v = String(v == null ? '' : v); return /[",;\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') {
      const key = String((req.query && req.query.key) || '');
      if (!process.env.LEADS_KEY || key !== process.env.LEADS_KEY) { res.status(401).json({ error: 'key' }); return; }
      if (req.query.del) { const e = String(req.query.del).toLowerCase(); await redis([['ZREM', P + 'leads', e], ['DEL', P + 'lead:' + e]]); res.status(200).json({ ok: true, borrado: e }); return; }
      if (req.query.delclicks) { await redis([['DEL', P + 'clicks:' + String(req.query.delclicks)], ['DEL', P + 'count:' + String(req.query.delclicks)]]); res.status(200).json({ ok: true }); return; }
      const [emails] = await redis([['ZRANGE', P + 'leads', '0', '-1']]);
      const rows = emails && emails.length ? await redis(emails.map(e => ['HGETALL', P + 'lead:' + e])) : [];
      const leads = rows.map(a => { const o = {}; for (let i = 0; i < (a || []).length; i += 2) o[a[i]] = a[i + 1]; return o; });
      const [kc] = await redis([['KEYS', P + 'clicks:*']]);
      const cv = kc && kc.length ? await redis(kc.map(k => ['GET', k])) : [];
      const clicks = {}; (kc || []).forEach((k, i) => { clicks[k.slice((P + 'clicks:').length)] = Number(cv[i]) || 0; });
      if (String(req.query.format || 'csv') === 'json') { res.status(200).json({ total: leads.length, clicks, leads }); return; }
      const head = ['EMAIL', 'NOMBRE', 'FUENTE', 'FECHA', 'PAIS', 'CIUDAD'];
      const body = leads.map(l => [l.email, l.name, l.src, l.date, l.country, l.city].map(csvCell).join(','));
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="leads-ia-comercios.csv"');
      res.status(200).send('\ufeff' + [head.join(','), ...body].join('\n'));
      return;
    }
    if (req.method !== 'POST') { res.status(405).json({ error: 'method' }); return; }
    let b = req.body;
    if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
    b = b || {};
    const src = clean(b.src, 40).toLowerCase().replace(/[^a-z0-9_.-]/g, '') || 'directo';
    if (b.type === 'click') { await redis([['INCR', P + 'clicks:' + src]]); res.status(200).json({ ok: true }); return; }
    if (clean(b.website, 50)) { res.status(200).json({ ok: true }); return; } // honeypot: bots
    const email = clean(b.email, 120).toLowerCase();
    const name = clean(b.name, 60);
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email) || name.length < 2) { res.status(400).json({ error: 'datos' }); return; }
    const ip = String(req.headers['x-forwarded-for'] || 'x').split(',')[0].trim();
    const [n] = await redis([['INCR', P + 'rl:' + ip], ['EXPIRE', P + 'rl:' + ip, '3600']]);
    if (n > 12) { res.status(429).json({ error: 'rate' }); return; }
    const ts = Date.now();
    const date = new Date(ts).toLocaleString('sv-SE', { timeZone: 'America/Argentina/Buenos_Aires' }).slice(0, 16);
    const country = clean(req.headers['x-vercel-ip-country'], 4);
    let city = ''; try { city = decodeURIComponent(clean(req.headers['x-vercel-ip-city'], 60)); } catch (e) {}
    const [isNew] = await redis([
      ['ZADD', P + 'leads', 'NX', String(ts), email],
      ['HSET', P + 'lead:' + email, 'email', email, 'name', name, 'src', src, 'date', date, 'country', country, 'city', city],
      ['INCR', P + 'count:' + src]
    ]);
    res.status(200).json({ ok: true, nuevo: isNew === 1 });
  } catch (e) {
    res.status(500).json({ error: 'server' });
  }
};
