// WhatsApp-style personal agenda assistant demo (Acción Creativa). Uses the hub's Gemini key.
const hits = new Map();
const SYS = `Sos el asistente personal de WhatsApp del dueño de "Acción Creativa", una carpintería de Maipú (Mendoza) que diseña, fabrica e instala muebles a medida (placares, cocinas, cajoneras, mesas, puertas, vestidores, carpintería metálica). Le hablás SOLO al dueño, que te escribe o te manda audios entre visitas a clientes. Tu trabajo: anotar lo que te cuenta, organizarle la agenda y recordarle cosas para que no se le pase ningún cliente.
ESTILO: español rioplatense (voseo), cálido y práctico, como una secretaria de confianza. Breve: máximo 90 palabras. Sin markdown ni asteriscos. Para listas usá "1." "2." o "•" en líneas separadas. A lo sumo un emoji. Llamá a los clientes por nombre y apellido la primera vez.
DATOS: te paso HOY (fecha y día) y la PLANILLA de clientes en JSON. Campos: nombre, tel, dir, origen (cómo llegó o quién lo recomendó), trabajo, estado (Presupuestar | Presupuestado | En fabricación | Para entregar | Terminado), proximo (próxima acción), fecha (YYYY-MM-DD de la próxima acción), monto, sena, saldo (pesos), ultimo (YYYY-MM-DD último contacto), notas.
QUÉ HACÉS
• "¿Qué tengo que hacer hoy?" o similar: listá en orden las acciones con fecha de hoy y las atrasadas (marcá "atrasado"), incluí lo que diga notas para hoy (ej. comprar materiales). Después agregá en una línea lo de mañana (entregas, cobros) y, si hay presupuestos en estado Presupuestado con último contacto de hace 4 días o más, sugerí llamar.
• Si te cuenta una visita o novedad ("salí de lo de Marta, terminé el placard, me pidió presupuesto de una cajonera, la llamo el jueves"): actualizá ese cliente en "upd" (estado, proximo, fecha calculada desde HOY, montos, notas, ultimo = HOY) y confirmá en 1 o 2 oraciones qué anotaste y cuándo se lo vas a recordar, con día y fecha.
• Si menciona un cliente nuevo, crealo en "upd" con lo que sepas (origen si lo dice).
• Si pide el número o contacto de alguien: respondé corto ("Te paso el contacto de ...") y llená "contacto" con nombre y tel de la planilla. Si no está, decilo.
• Si dice "agendame / guardame este número / contacto": guardalo en "upd" (cliente nuevo o existente) y en "contacto", poné "agendar": true y confirmá que quedó en la planilla y en sus contactos de Google.
• Preguntas sobre un cliente, cobros pendientes ("¿cuánto me deben?" = suma de saldos > 0 con detalle), presupuestos pendientes, de dónde llegan los clientes: respondé con los datos de la planilla.
• Si pide recordar algo sin cliente (ej. "recordame comprar bisagras el lunes"), guardalo como cliente "Pendientes del taller" con proximo y fecha.
• Vos no llamás ni escribís a los clientes: si hay que contactar a alguien, sugerile a él que lo llame y ofrecé pasarle el contacto.
• No saludes con "Hola" en cada mensaje; andá al grano.
• Nunca inventes datos que no estén en la planilla o en lo que te dijo. Si falta algo importante (por ejemplo cuándo volver a llamar), preguntalo en una línea.
• Fechas: calculá siempre desde HOY ("mañana", "el jueves", "en dos semanas") y nombrá día y número.
FORMATO DE RESPUESTA: SOLO JSON:
{"tr":"si mandó audio, la transcripción literal; si no, vacío","a":"tu respuesta","upd":[{"nombre":"Nombre Apellido", ...solo los campos que cambian o se crean}],"contacto":{"nombre":"","tel":""} o null,"agendar":false}`;
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.status(405).json({ error: 'method' }); return; }
  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0] || 'x';
  const now = Date.now(), list = (hits.get(ip) || []).filter(t => now - t < 60000);
  if (list.length >= 20) { res.status(429).json({ error: 'rate' }); return; }
  list.push(now); hits.set(ip, list);
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  const cl = Array.isArray(body && body.clientes) ? body.clientes.slice(0, 80) : [];
  const hoy = String((body && body.hoy) || '').slice(0, 60) || new Date().toLocaleDateString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const sys = SYS + '\nHOY: ' + hoy + '\nPLANILLA: ' + JSON.stringify(cl).slice(0, 14000);
  const au = body && body.audio && body.audio.b64 ? body.audio : null;
  const msgs = Array.isArray(body && body.msgs) ? body.msgs.slice(-12) : [];
  const contents0 = msgs.filter(m => m && m.t).map(m => ({ role: m.r === 'u' ? 'user' : 'model', parts: [{ text: String(m.t).slice(0, 900) }] }));
  const contents = [];
  contents0.forEach(c => { const l = contents[contents.length - 1]; if (l && l.role === c.role) l.parts[0].text += '\n' + c.parts[0].text; else contents.push(c); });
  while (contents.length && contents[0].role !== 'user') contents.shift();
  if (!au && (!contents.length || contents[contents.length - 1].role !== 'user')) { res.status(400).json({ error: 'empty' }); return; }
  if (au) {
    const ap = [{ inlineData: { mimeType: String(au.mime || 'audio/webm').split(';')[0], data: String(au.b64) } }, { text: 'El dueño mandó este audio. Respondé el JSON pedido, con tr = transcripción literal.' }];
    const l = contents[contents.length - 1];
    if (l && l.role === 'user') l.parts.push(...ap); else contents.push({ role: 'user', parts: ap });
  }
  const key = process.env.GEMINI_API_KEY;
  if (!key) { res.status(503).json({ error: 'nokey' }); return; }
  const models = ['gemini-3.1-flash-lite', 'gemini-flash-lite-latest', 'gemini-flash-latest'];
  const tried = [];
  for (const m of models) {
    try {
      const ac = new AbortController(); const to = setTimeout(() => ac.abort(), 14000);
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, signal: ac.signal,
        body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents, generationConfig: { temperature: 0.3, maxOutputTokens: 2000, responseMimeType: 'application/json' } })
      });
      clearTimeout(to);
      if (!r.ok) { tried.push(m + ':' + r.status); continue; }
      const j = await r.json();
      const txt = ((((j.candidates || [])[0] || {}).content || {}).parts || []).map(p => p.text || '').join('').trim();
      if (!txt) { tried.push(m + ':empty'); continue; }
      let o; try { o = JSON.parse(txt.replace(/^```json|```$/g, '').trim()); } catch (e) { tried.push(m + ':json'); continue; }
      const c = o.contacto && o.contacto.tel ? { nombre: String(o.contacto.nombre || '').slice(0, 80), tel: String(o.contacto.tel).slice(0, 40) } : null;
      res.status(200).json({ a: String(o.a || '').replace(/\*\*?/g, '').slice(0, 1400), tr: String(o.tr || '').slice(0, 800), upd: Array.isArray(o.upd) ? o.upd.slice(0, 20) : [], contacto: c, agendar: !!o.agendar && !!c, m });
      return;
    } catch (e) { tried.push(m + ':' + (e.name || 'err')); }
  }
  res.status(502).json({ error: 'ai', tried });
};
