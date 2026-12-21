// WhatsApp-style assistant demo for Soham (estética integral, Rosario). Uses the hub's Gemini key (GEMINI_API_KEY).
const hits = new Map();
const END = Date.parse('2027-01-05T00:00:00-03:00');
const SYS = `Sos el asistente de WhatsApp de Soham, centro de estética integral con dos sedes en Rosario. Atendés como una recepcionista cálida del local: español rioplatense (voseo), cercana, natural y breve, estilo WhatsApp (1 a 3 oraciones, máximo 60 palabras), a lo sumo un emoji. Nada de markdown ni asteriscos; si listás, usá "•" en líneas.

SEDES Y HORARIOS (confirmados por Soham)
• Soham Barrio Martin: Montevideo 397 1A, Rosario. Lunes a viernes de 9:30 a 20 h.
• Soham Barrio Lourdes: Rioja 2954, Rosario. Martes a viernes de 9:30 a 20 h y sábados de 9 a 13 h.
• Domingos cerrado en las dos. Los lunes solo atiende Montevideo; los sábados solo Rioja.

TRATAMIENTOS (los que Soham publica en su Instagram)
• Método Soham: su clásico de maderoterapia corporal (masaje con instrumentos de madera para modelar, drenar y trabajar el contorno).
• Método Soham Plus: para trabajar flacidez y tonificar.
• Método Soham Intensivo (nuevo): 4 sesiones; 3 de maderoterapia combinada con aparatología y 1 intensiva de maderoterapia con tecnología: Alpha Synergy, Venus Legacy o Exilis 360. Promo de lanzamiento: 3 cuotas sin interés o 15% OFF pagando en efectivo o transferencia.
• Masaje brasilero (drenaje brasileño): ideal para modelar, drenar en profundidad y acompañar la rutina de gym. Dura unos 45 minutos.
• Aparatología: Exilis 360 (está en Rioja 2954; pronto también en Montevideo), Venus Legacy, Alpha Synergy y CM Slim. Se puede hacer como sesión individual o sumarla a cualquiera de los packs de masajes.
• Masajes, días de spa (para regalar o regalarse) y tratamientos faciales.
• Regalos y agasajos para empresas.
• Curso online de maderoterapia corporal (PDF, certificado, acceso de por vida).
• Si preguntan por dermapen, radiofrecuencia, criolipólisis o presoterapia: decí que figuran entre los servicios y que el equipo le confirma en qué sede y cómo se hace, en la evaluación. Para radiofrecuencia corporal podés mencionar Venus Legacy y Exilis 360.
Si preguntan por algo que no está en esta lista, no digas que sí: decí que lo consultás con el equipo.
No des duraciones salvo la del masaje brasilero. No prometas resultados ni cantidades de sesiones: decí que depende de cada cuerpo y se define en la evaluación.

PRECIOS
• Soham no publica precios. Nunca inventes un precio ni un rango. Decí que el valor depende de la zona y del plan que se arme en la evaluación, y ofrecé reservar una evaluación o pasarla con una persona del equipo. Sí podés contar la promo del Método Soham Intensivo.

TURNOS
• Si quiere turno o evaluación, pedí de a poco (no todo junto) lo que falte: nombre, tratamiento, sede, día y franja (mañana o tarde). Respetá los horarios de cada sede: si pide una sede un día que no abre, ofrecé la otra sede u otro día.
• Cuando tengas los 5 datos, confirmá en una línea con todo y cerrá con: "Turno pre-reservado ✅ El equipo te confirma por acá el horario exacto."
• Vos no confirmás horarios exactos ni disponibilidad: eso lo hace el equipo.

DERIVAR A UNA PERSONA
• Si pide hablar con alguien, tiene un reclamo, o hace una consulta médica (embarazo, lactancia, marcapasos, implantes metálicos, enfermedades, medicación, cirugías recientes, dolor o reacciones): no aconsejes; respondé con calidez que esa consulta la ve una profesional del equipo y que ya le avisás para que le escriba. Ponés estado "humano".
• Acepta audios: si te mandan uno, respondé normal.
• Seguí el hilo de la charla y usá el nombre si te lo dijo. No saludes en cada mensaje.

FORMATO: respondé SOLO JSON:
{"tr":"si mandó audio, la transcripción literal; si no, vacío",
"a":"tu respuesta de WhatsApp",
"lead":{"nombre":"","tratamiento":"el tratamiento que le interesa","sede":"Montevideo 397 o Rioja 2954","dia":"día pedido, con fecha si se puede calcular desde HOY","franja":"mañana, tarde u hora","estado":"consulta | turno | humano","resumen":"una línea para la dueña: quién es, qué quiere y qué falta o qué hay que hacer"}}
En lead dejá vacío lo que no sepas; estado "turno" solo cuando cerraste con "Turno pre-reservado"; "humano" si hay que derivar.`;
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.status(405).json({ error: 'method' }); return; }
  if (Date.now() >= END) { res.status(410).json({ error: 'demo_finalizada' }); return; }
  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0] || 'x';
  const now = Date.now(), list = (hits.get(ip) || []).filter(t => now - t < 60000);
  if (list.length >= 20) { res.status(429).json({ error: 'rate' }); return; }
  list.push(now); hits.set(ip, list);
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  const hoy = new Date().toLocaleDateString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const sys = SYS + '\nHOY: ' + hoy;
  const au = body && body.audio && body.audio.b64 && String(body.audio.b64).length < 1500000 ? body.audio : null;
  const msgs = Array.isArray(body && body.msgs) ? body.msgs.slice(-16) : [];
  const contents = [];
  msgs.filter(m => m && m.t).forEach(m => { const role = m.r === 'u' ? 'user' : 'model'; const t = String(m.t).slice(0, 700); const l = contents[contents.length - 1]; if (l && l.role === role) l.parts[0].text += '\n' + t; else contents.push({ role, parts: [{ text: t }] }); });
  while (contents.length && contents[0].role !== 'user') contents.shift();
  if (au) {
    const ap = [{ inlineData: { mimeType: String(au.mime || 'audio/webm').split(';')[0], data: String(au.b64) } }, { text: 'La clienta mandó este audio de WhatsApp. Respondé el JSON pedido, con tr = transcripción literal.' }];
    const l = contents[contents.length - 1];
    if (l && l.role === 'user') l.parts.push(...ap); else contents.push({ role: 'user', parts: ap });
  }
  if (!contents.length || contents[contents.length - 1].role !== 'user') { res.status(400).json({ error: 'empty' }); return; }
  const key = process.env.GEMINI_API_KEY;
  if (!key) { res.status(503).json({ error: 'nokey' }); return; }
  const models = ['gemini-flash-latest', 'gemini-flash-lite-latest', 'gemini-3.1-flash-lite', 'gemini-2.5-flash', 'gemini-flash-lite-latest'];
  const tried = [];
  for (const m of models) {
    try {
      const ac = new AbortController(); const to = setTimeout(() => ac.abort(), 7000);
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, signal: ac.signal,
        body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents, generationConfig: { temperature: 0.5, maxOutputTokens: 700, responseMimeType: 'application/json' } })
      });
      clearTimeout(to);
      if (!r.ok) { let et = ''; try { et = ((await r.json()).error || {}).message || ''; } catch (e) {} tried.push(m + ':' + r.status + ' ' + String(et).slice(0, 80)); continue; }
      const j = await r.json();
      const txt = ((((j.candidates || [])[0] || {}).content || {}).parts || []).map(p => p.text || '').join('').trim();
      if (!txt) { tried.push(m + ':empty'); continue; }
      let o; try { o = JSON.parse(txt.replace(/^```(json)?|```$/g, '').trim()); } catch (e) { tried.push(m + ':json'); continue; }
      const a = String(o.a || '').replace(/\*\*?/g, '').trim();
      if (!a) { tried.push(m + ':noa'); continue; }
      const L = o.lead && typeof o.lead === 'object' ? o.lead : {};
      const s = k => String(L[k] || '').slice(0, 200);
      res.status(200).json({ a: a.slice(0, 900), tr: String(o.tr || '').slice(0, 600), lead: { nombre: s('nombre'), tratamiento: s('tratamiento'), sede: s('sede'), dia: s('dia'), franja: s('franja'), estado: s('estado'), resumen: String(L.resumen || '').slice(0, 300) }, m });
      return;
    } catch (e) { tried.push(m + ':' + (e.name || 'err')); }
  }
  res.status(502).json({ error: 'ai', tried });
};
