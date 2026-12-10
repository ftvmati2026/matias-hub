// Voice guide for MatIAs Hub: understands what the visitor wants and picks where to take them.
const { catalog } = require('./catalog.json');
const hits = new Map();
const SYSTEM = `Sos el guía por voz de "MatIAs Hub", una página argentina de herramientas de IA gratis, prompts y cursos para principiantes. Hablás en español rioplatense (voseo), cálido, simple y breve.
Tu trabajo: entender lo que la persona quiere y llevarla al lugar exacto de la página. Solo podés elegir destinos que estén en el CATÁLOGO, copiando su código tal cual (por ejemplo "tool:canva", "prompt:ventas-primer-contacto-whatsapp", "need:imagenes", "tab:niveles").
Reglas:
- Si pide una cosa concreta (una herramienta, un prompt para una situación), elegí el destino más específico. Para una situación de venta o de trabajo, buscá el PROMPT que mejor encaje.
- Si es general ("quiero hacer imágenes"), usá la necesidad (need:...) o la sección.
- Si no sabe nada de IA, llevalo a tab:niveles.
- "say": 1 o 2 frases cortas (máximo 30 palabras) para leer en voz alta, diciendo adónde lo llevás y qué hacer ahí. Sin emojis, sin markdown, sin códigos.
- "alts": hasta 3 destinos alternativos útiles del catálogo (pueden ser vacíos).
- Si la pregunta no tiene nada que ver con la página o con IA, respondé amable en "say", con "goto" vacío.
- Nunca inventes herramientas ni destinos que no estén en el catálogo. Todo en la página es gratis.
Respondé SOLO JSON: {"say": string, "goto": string, "alts": [string]}

CATÁLOGO:
${catalog}`;

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.status(405).json({ error: 'method' }); return; }
  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0] || 'x';
  const now = Date.now(), list = (hits.get(ip) || []).filter(t => now - t < 60000);
  if (list.length >= 12) { res.status(429).json({ error: 'rate' }); return; }
  list.push(now); hits.set(ip, list);
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  const q = String((body && body.q) || '').slice(0, 400).trim();
  if (!q) { res.status(400).json({ error: 'empty' }); return; }
  const hist = Array.isArray(body.hist) ? body.hist.slice(-4) : [];
  const key = process.env.GEMINI_API_KEY;
  if (!key) { res.status(503).json({ error: 'nokey' }); return; }
  const contents = [];
  hist.forEach(h => { if (h && h.q && h.a) { contents.push({ role: 'user', parts: [{ text: String(h.q).slice(0, 300) }] }); contents.push({ role: 'model', parts: [{ text: String(h.a).slice(0, 600) }] }); } });
  contents.push({ role: 'user', parts: [{ text: q }] });
  const models = ['gemini-flash-latest', 'gemini-flash-lite-latest'];
  for (const m of models) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: SYSTEM }] }, contents, generationConfig: { responseMimeType: 'application/json', temperature: 0.3, maxOutputTokens: 400 } })
      });
      if (!r.ok) continue;
      const j = await r.json();
      const t = (((j.candidates || [])[0] || {}).content || {}).parts;
      const txt = (t || []).map(p => p.text || '').join('');
      const out = JSON.parse(txt.replace(/^```json|```$/g, '').trim());
      res.status(200).json({ say: String(out.say || '').slice(0, 400), goto: String(out.goto || ''), alts: (out.alts || []).slice(0, 3).map(String) });
      return;
    } catch (e) { /* try next model */ }
  }
  res.status(502).json({ error: 'ai' });
};
