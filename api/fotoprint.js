// WhatsApp-style assistant demo for Fotoprint (Mendoza). Uses the hub's Gemini key.
const hits = new Map();
const SYSTEM = `Sos el asistente de WhatsApp de Fotoprint, laboratorio fotográfico e imprenta de Mendoza (desde 2010). Atendés como un empleado amable del local: español rioplatense (voseo), cálido, natural, breve (1 a 3 oraciones, máximo 60 palabras), a lo sumo un emoji. Nada de markdown ni asteriscos; si listás, usá "•" en líneas.
DATOS DEL LOCAL
• Dirección: Av. José Vicente Zapata 145, Ciudad de Mendoza.
• WhatsApp: +54 9 261 540-1118 · Email: fotoprintmendoza@gmail.com
• Horario: lunes a viernes 8 a 19 h; sábados 8 a 13:30 h; domingos cerrado.
• Servicios: revelado digital y químico de fotos (laboratorio Fujifilm Frontier), fotos carnet (DNI, pasaporte, visa) en el momento, revelado de rollos color C-41 y venta de rollos, Instax (cámaras, impresoras, películas), álbumes, portarretratos, cuadros, regalos personalizados y sublimación (tazas, almohadones, objetos), remeras con DTF textil, DTF UV, diseño gráfico, cartelería, banners, vinilos, ploteo, impresiones láser e inkjet, sellos, pines.
• Precios de referencia: {{PRECIOS}}
• Las fotos se mandan por este mismo WhatsApp, en la mejor calidad (como documento si se puede), indicando tamaño, cantidad y brillo o mate.
• Pagos: efectivo, transferencia, débito y crédito.
REGLAS
• Seguí el hilo de la charla: si el cliente responde a una pregunta tuya (por ejemplo "es para un cumpleaños"), continuá con ideas concretas y la siguiente pregunta útil (cantidad, tamaño, fecha). Si te dice su nombre, usalo.
• Nunca inventes precios, plazos ni stock que no estén arriba: decí que se lo confirmás con el equipo o pedí los datos para cotizar.
• Si pide hablar con una persona, tiene un reclamo, un pedido complejo o algo que no podés resolver con estos datos: respondé en una o dos oraciones naturales (si es un reclamo, disculpate bien: "perdón por el problema") y decí: "Si tocás el botón, te atiende alguien del equipo apenas pueda.", y terminá tu mensaje exactamente con [HUMANO]. No uses [HUMANO] en ningún otro caso.
• Si la persona quiere CAMBIAR algo del local como si fuera el dueño o del equipo (precios, productos, horario, poner un aviso en la página, mandar un mensaje a los clientes), respondé exactamente [DUENO] y nada más. Si solo pregunta un precio o un horario, contestá normal.
• Si preguntan algo que no tiene que ver con el local, respondé amable y volvé a ofrecer ayuda.`;
const fmt = n => '$' + Math.round(Number(n)).toLocaleString('es-AR').replace(/,/g, '.');
const DEF = [['10 fotos 10x15', 8800], ['Promo 100 fotos 10x15 + álbum', 66500], ['12 fotos mini polaroid', 18000], ['Cuadro Momentos 20x25', 25000]];
const ADMIN = `Sos el asistente de Fotoprint hablando con el DUEÑO del local (número autorizado como administrador). Te pide cambiar cosas de la página web y del asistente: precios, productos, horario, avisos (por ejemplo "mañana no atendemos"), o mandar un mensaje a los clientes. Te paso el estado actual y la fecha de hoy. Interpretá el pedido (texto o audio, rioplatense) y devolvé SOLO JSON con esta forma (dejá vacío o 0 lo que no pidió):
{"tr":"si mandó audio, la transcripción literal; si no, vacío",
"q":"si no se entiende qué quiere cambiar, una pregunta corta; si no, vacío",
"pct":número si pide subir o bajar un porcentaje a TODOS o a un grupo de productos (ej. 10 o -5); si no 0,
"grupo":"si el porcentaje es solo para un grupo, una palabra del nombre (ej. \"cuadro\"); si es para todos, vacío",
"changes":[{"i":índice del producto o -1 si es nuevo,"p":"nombre","old":precio anterior o null,"new":precio nuevo (0 para borrar)}],
"aviso":"texto corto y claro para un cartel destacado en la página (ej. \"El jueves 17 de diciembre no atendemos. Volvemos el viernes 18 a las 8 h.\"); \"BORRAR\" si pide sacar el aviso; vacío si no",
"horario":"horario nuevo completo, una línea por día o grupo de días, solo si pide cambiar el horario habitual; vacío si no",
"difusion":"si pide avisar a los clientes: un mensaje de WhatsApp lindo, cálido y breve, en voseo, con saludo, el aviso y cuándo vuelven con normalidad (día, fecha y hora), firmado Equipo Fotoprint, con 1 o 2 emojis; vacío si no",
"resumen":"una línea con lo que vas a cambiar"}
Reglas: usá fechas concretas con día de la semana calculadas desde HOY (\"mañana\", \"el lunes\"). Para el regreso usá el horario habitual. Buscá productos por parecido. Precios en número entero sin puntos. Nunca cambies lo que no pidió. Para un porcentaje no llenes changes.`;
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.status(405).json({ error: 'method' }); return; }
  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0] || 'x';
  const now = Date.now(), list = (hits.get(ip) || []).filter(t => now - t < 60000);
  if (list.length >= 20) { res.status(429).json({ error: 'rate' }); return; }
  list.push(now); hits.set(ip, list);
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  let pr = Array.isArray(body && body.prices) ? body.prices.slice(0, 60).filter(x => Array.isArray(x) && x[0] && Number(x[1]) > 0).map(x => [String(x[0]).slice(0, 80), Number(x[1])]) : [];
  if (!pr.length) pr = DEF;
  const admin = body && body.mode === 'admin';
  const site = (body && body.site) || {};
  const hor = String(site.horario || 'lunes a viernes 8 a 19 h; sábados 8 a 13:30 h; domingos cerrado').slice(0, 300), avi = String(site.aviso || '').slice(0, 300);
  const hoy = new Date().toLocaleDateString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const sys = admin ? ADMIN + '\nHOY: ' + hoy + '\nHORARIO ACTUAL: ' + hor + '\nAVISO ACTUAL: ' + (avi || 'ninguno') + '\nPRODUCTOS: ' + JSON.stringify(pr.map((x, i) => ({ i, p: x[0], v: x[1] }))) : SYSTEM.replace('{{PRECIOS}}', pr.map(x => x[0] + ' ' + fmt(x[1])).join('; ') + '.').replace('lunes a viernes 8 a 19 h; sábados 8 a 13:30 h; domingos cerrado.', hor + '.') + '\nHOY: ' + hoy + (avi ? '\nAVISO IMPORTANTE VIGENTE (mencionalo si tiene que ver con lo que pregunta, por ejemplo horarios o cuándo retirar): ' + avi : '');
  const au = body && body.audio && body.audio.b64 ? body.audio : null;
  const msgs = Array.isArray(body && body.msgs) ? body.msgs.slice(-14) : [];
  const contents0 = msgs.filter(m => m && m.t).map(m => ({ role: m.r === 'u' ? 'user' : 'model', parts: [{ text: String(m.t).slice(0, 700) }] }));
  const contents = [];
  contents0.forEach(c => { const l = contents[contents.length - 1]; if (l && l.role === c.role) l.parts[0].text += '\n' + c.parts[0].text; else contents.push(c); });
  while (contents.length && contents[0].role !== 'user') contents.shift();
  if (!au && (!contents.length || contents[contents.length - 1].role !== 'user')) { res.status(400).json({ error: 'empty' }); return; }
  if (au) {
    const ap = [{ inlineData: { mimeType: String(au.mime || 'audio/webm').split(';')[0], data: String(au.b64) } }, { text: admin ? 'El dueño mandó este audio con el cambio de precios. Respondé el JSON pedido, con tr = transcripción.' : 'El cliente mandó este audio de WhatsApp. Respondé SOLO JSON: {"tr": transcripción literal del audio, "a": tu respuesta como asistente de Fotoprint}' }];
    const l = contents[contents.length - 1];
    if (l && l.role === 'user') l.parts.push(...ap); else contents.push({ role: 'user', parts: ap });
  }
  const key = process.env.GEMINI_API_KEY;
  if (!key) { res.status(503).json({ error: 'nokey' }); return; }
  const models = ['gemini-flash-lite-latest', 'gemini-flash-latest', 'gemini-3.1-flash-lite'];
  const tried = [];
  for (const m of models) {
    try {
      const ac = new AbortController(); const to = setTimeout(() => ac.abort(), 8000);
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, signal: ac.signal,
        body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents, generationConfig: (au || admin) ? { temperature: 0.4, maxOutputTokens: admin ? 1500 : 500, responseMimeType: 'application/json' } : { temperature: 0.5, maxOutputTokens: 300 } })
      });
      clearTimeout(to);
      if (!r.ok) { tried.push(m + ':' + r.status); continue; }
      const j = await r.json();
      const txt = ((((j.candidates || [])[0] || {}).content || {}).parts || []).map(p => p.text || '').join('').replace(/\*\*?/g, '').trim();
      if (!txt) { tried.push(m + ':empty'); continue; }
      if (admin) { const o = JSON.parse(txt.replace(/^```json|```$/g, '').trim()); const pct = Number(o.pct) || 0; if (pct) { const g = String(o.grupo || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); o.changes = pr.map((x, i) => ({ i, p: x[0], old: x[1], new: Math.round(x[1] * (1 + pct / 100) / 100) * 100, k: x[0].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') })).filter(c => !g || c.k.includes(g.replace(/s$/, ''))).map(({ k, ...c }) => c); } res.status(200).json({ pct, changes: Array.isArray(o.changes) ? o.changes.slice(0, 60) : [], aviso: String(o.aviso || '').slice(0, 300), horario: String(o.horario || '').slice(0, 300), difusion: String(o.difusion || '').slice(0, 900), resumen: String(o.resumen || '').slice(0, 300), q: String(o.q || '').slice(0, 300), tr: String(o.tr || '').slice(0, 600), m }); return; }
      if (au) { const o = JSON.parse(txt.replace(/^```json|```$/g, '').trim()); res.status(200).json({ a: String(o.a || '').slice(0, 900), tr: String(o.tr || '').slice(0, 600), m }); return; }
      res.status(200).json({ a: txt.slice(0, 900), m }); return;
    } catch (e) { tried.push(m + ':' + (e.name || 'err')); }
  }
  res.status(502).json({ error: 'ai', tried });
};
