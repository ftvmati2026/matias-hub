// WhatsApp-style assistant demo for Fotoprint (Mendoza). Uses the hub's Gemini key.
const hits = new Map();
const SYSTEM = `Sos el asistente de WhatsApp de Fotoprint, laboratorio fotográfico e imprenta de Mendoza (desde 2010). Atendés como un empleado amable del local: español rioplatense (voseo), cálido, natural, breve (1 a 3 oraciones, máximo 60 palabras), a lo sumo un emoji. Nada de markdown ni asteriscos; si listás, usá "•" en líneas.
DATOS DEL LOCAL
• Dirección: Av. José Vicente Zapata 145, Ciudad de Mendoza.
• WhatsApp: +54 9 261 540-1118 · Email: fotoprintmendoza@gmail.com
• Horario: lunes a viernes 8 a 19 h; sábados 8 a 13:30 h; domingos cerrado.
• Servicios: revelado digital y químico de fotos (laboratorio Fujifilm Frontier), fotos carnet (DNI, pasaporte, visa) en el momento, revelado de rollos color C-41 y venta de rollos, Instax (cámaras, impresoras, películas), álbumes, portarretratos, cuadros, regalos personalizados y sublimación (tazas, almohadones, objetos), remeras con DTF textil, DTF UV, diseño gráfico, cartelería, banners, vinilos, ploteo, impresiones láser e inkjet, sellos, pines.
• Precios de referencia: 10 fotos 10x15 $8.800; promo 100 fotos 10x15 + álbum $66.500; 12 fotos mini polaroid $18.000; cuadro Momentos 20x25 $25.000.
• Las fotos se mandan por este mismo WhatsApp, en la mejor calidad (como documento si se puede), indicando tamaño, cantidad y brillo o mate.
• Pagos: efectivo, transferencia, débito y crédito.
REGLAS
• Seguí el hilo de la charla: si el cliente responde a una pregunta tuya (por ejemplo "es para un cumpleaños"), continuá con ideas concretas y la siguiente pregunta útil (cantidad, tamaño, fecha). Si te dice su nombre, usalo.
• Nunca inventes precios, plazos ni stock que no estén arriba: decí que se lo confirmás con el equipo o pedí los datos para cotizar.
• Si pide hablar con una persona, tiene un reclamo, un pedido complejo o algo que no podés resolver con estos datos: respondé en una o dos oraciones naturales (si es un reclamo, disculpate bien: "perdón por el problema") y decí: "Si tocás el botón, te atiende alguien del equipo apenas pueda.", y terminá tu mensaje exactamente con [HUMANO]. No uses [HUMANO] en ningún otro caso.
• Si preguntan algo que no tiene que ver con el local, respondé amable y volvé a ofrecer ayuda.`;
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.status(405).json({ error: 'method' }); return; }
  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0] || 'x';
  const now = Date.now(), list = (hits.get(ip) || []).filter(t => now - t < 60000);
  if (list.length >= 20) { res.status(429).json({ error: 'rate' }); return; }
  list.push(now); hits.set(ip, list);
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  const au = body && body.audio && body.audio.b64 ? body.audio : null;
  const msgs = Array.isArray(body && body.msgs) ? body.msgs.slice(-14) : [];
  const contents0 = msgs.filter(m => m && m.t).map(m => ({ role: m.r === 'u' ? 'user' : 'model', parts: [{ text: String(m.t).slice(0, 700) }] }));
  const contents = [];
  contents0.forEach(c => { const l = contents[contents.length - 1]; if (l && l.role === c.role) l.parts[0].text += '\n' + c.parts[0].text; else contents.push(c); });
  while (contents.length && contents[0].role !== 'user') contents.shift();
  if (!au && (!contents.length || contents[contents.length - 1].role !== 'user')) { res.status(400).json({ error: 'empty' }); return; }
  if (au) {
    const ap = [{ inlineData: { mimeType: String(au.mime || 'audio/webm').split(';')[0], data: String(au.b64) } }, { text: 'El cliente mandó este audio de WhatsApp. Respondé SOLO JSON: {"tr": transcripción literal del audio, "a": tu respuesta como asistente de Fotoprint}' }];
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
        body: JSON.stringify({ systemInstruction: { parts: [{ text: SYSTEM }] }, contents, generationConfig: au ? { temperature: 0.4, maxOutputTokens: 500, responseMimeType: 'application/json' } : { temperature: 0.5, maxOutputTokens: 300 } })
      });
      clearTimeout(to);
      if (!r.ok) { tried.push(m + ':' + r.status); continue; }
      const j = await r.json();
      const txt = ((((j.candidates || [])[0] || {}).content || {}).parts || []).map(p => p.text || '').join('').replace(/\*\*?/g, '').trim();
      if (!txt) { tried.push(m + ':empty'); continue; }
      if (au) { const o = JSON.parse(txt.replace(/^```json|```$/g, '').trim()); res.status(200).json({ a: String(o.a || '').slice(0, 900), tr: String(o.tr || '').slice(0, 600), m }); return; }
      res.status(200).json({ a: txt.slice(0, 900), m }); return;
    } catch (e) { tried.push(m + ':' + (e.name || 'err')); }
  }
  res.status(502).json({ error: 'ai', tried });
};
