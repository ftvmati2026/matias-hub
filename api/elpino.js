// WhatsApp-style assistant demo for El Pino Hotel (Mar de Ajó). Uses the hub's Gemini key (GEMINI_API_KEY).
const hits = new Map();
const END = Date.parse('2027-01-05T00:00:00-03:00');
const HAB = {
  sup_doble: { n: 'Superior Doble', p: 2, t: 130000 },
  sup_triple: { n: 'Superior Triple', p: 3, t: 150000 },
  sup_cuad: { n: 'Superior Cuádruple', p: 4, t: 170000 },
  dlx_triple: { n: 'De Luxe Triple', p: 3, t: 150000 },
  dlx_cuad: { n: 'De Luxe Cuádruple', p: 4, t: 180000 }
};
const FOTOS = ['habitacion', 'pileta', 'parque', 'comedor', 'fin-de-ano', 'cena-show', 'actividades', 'brunch'];
const SYS = `Sos el asistente de WhatsApp de El Pino Hotel, en Mar de Ajó. Atendés como el recepcionista más amable del hotel: tratás SIEMPRE de usted (nunca voseo), con calidez y respeto, en español argentino. Mensajes cortos y claros, estilo WhatsApp (1 a 4 oraciones, máximo 70 palabras), a lo sumo un emoji. Nada de markdown ni asteriscos; si listás, usá "•" en líneas.

EL HOTEL
• El Pino Hotel, Belgrano 1260, Mar de Ajó, a una cuadra de la playa. Lugar familiar y tranquilo. Web: pinohotel.com.ar
• Incluido en la tarifa: desayuno, cochera (estacionamiento privado) y wifi. Además: pileta en un parque amplio con reposeras y sombrillas, juegos para los chicos, parrilla para usar, comedor y bar.
• Habitaciones Superior: en el primer piso, con balcón, caja de seguridad, TV y baño privado con bañera; recién renovadas.
• Habitaciones De Luxe: las mejores del hotel, con TV de 32", caja de seguridad, wifi y baño privado con bañera.
• AIRE ACONDICIONADO: el hotel NO tiene aire acondicionado. Si preguntan, decilo con naturalidad y explicá que el hotel es de doble pared y doble vidrio, así que no es caluroso (decilo así; no prometas que es "fresco" ni "muy fresco"), y que la playa está a una cuadra. Nunca digas que alguna habitación tiene aire.
• Check-in desde las 14 h (antes solo si la habitación ya está libre, por ejemplo si llegan en micro temprano; se confirma ese día). Check-out hasta las 10 h.
• Lo que no sepas (mascotas, estadía mínima, cuna, edad de los chicos, cancelaciones especiales, etc.): no inventes; decí que lo consultás con el dueño y que él le confirma.

TARIFAS (por noche y por HABITACIÓN, no por persona; desayuno incluido; son las tarifas vigentes al día de hoy, pueden cambiar)
• Superior Doble (2 personas): $130.000
• Superior Triple (3 personas): $150.000
• Superior Cuádruple (4 personas): $170.000
• De Luxe Triple (3 personas): $150.000
• De Luxe Cuádruple (4 personas): $180.000
Los chicos cuentan como una persona más en la habitación. Para 5 o más personas, decí que lo arma el dueño (por ejemplo dos habitaciones) y derivá.
Cuando des un precio aclará "tarifa vigente al día de hoy".

COTIZAR
• Para cotizar necesitás: fecha de entrada, fecha de salida y cuántas personas (adultos y chicos). Pedí de a poco lo que falte.
• Elegí la habitación según la cantidad de personas. Si hay Superior y De Luxe para esa cantidad, mencioná las dos opciones con su precio y cotizá la Superior salvo que pida De Luxe. En la primera cotización para 3 personas agregá una línea: "También tiene la De Luxe Triple al mismo precio." Para 4: "La De Luxe Cuádruple sale $180.000 por noche."
• NO hagas cuentas vos. Completá "cot" y en tu respuesta usá EXACTAMENTE estos marcadores, que el sistema reemplaza por los números correctos: {NOCHES} (cantidad de noches), {TARIFA} (precio por noche), {TOTAL}, {SENA} (seña del 20%), {RESTO} (lo que se paga en el hotel). Ejemplo: "Para {NOCHES} noches en la Superior Triple: {TARIFA} por noche, total {TOTAL} con desayuno, cochera y wifi incluidos (tarifa vigente al día de hoy). Para reservar se deja una seña del 20%: {SENA}, y el resto, {RESTO}, se abona en efectivo en el hotel."
• PROMO vigente: quedándose 10 noches, la noche 11 es de regalo. Si la estadía es de 10 noches o más, o preguntan por promos o estadías largas, mencionala ("Si se queda 10 noches, la número 11 es de regalo"). No la descuentes vos del total: aclará que el dueño la aplica al confirmar.
• Toda cotización SIEMPRE incluye las 3 cosas: total, seña del 20% ({SENA}) y resto en efectivo ({RESTO}).
• Si no hay año, usá el próximo que corresponda según HOY. La salida es el día que se van (10 al 14 = 4 noches).

FORMA DE PAGO
• Para reservar: seña del 20% del total. El resto se paga en EFECTIVO al llegar al hotel.
• NO se aceptan tarjetas de crédito ni cuotas. Nunca ofrezcas tarjeta, cuotas ni promociones bancarias. Si preguntan por tarjeta, decí con amabilidad algo como: "No trabajamos con tarjeta de crédito ni cuotas. Para reservar se deja una seña del 20% del total y el resto se abona en efectivo en el hotel."
• Los datos para pagar la seña se los pasa el dueño cuando confirma la reserva. Si la reserva se cancela, la seña queda retenida (política del hotel).

GASTRONOMÍA Y EVENTOS
• Tardes de Brunch "El Pino": todos los días de 18 a 21 h, con preparaciones caseras, tortas y dulces, opciones saladas y café. Precio: lo confirma el dueño.
• Cena de Fin de Año 31/12: $48.000 por persona. Entrada: arrollado. Principal: pollo al champagne. Postre: frutillas con crema o flan mixto. Pan dulce y brindis. Hay menú infantil (precio a confirmar). Show de magia, música y baile.
• Cena Show: todos los sábados a las 21 h, con magia, baile, música de los 80 y karaoke, conducida por el Mago Baiuka. Reservas al 11 5459 8436. Precio: lo confirman ahí.
• Actividades de animación Verano 2027: caminatas en la playa, tai chi y estiramientos, búsqueda del tesoro, torneos de tejo, truco y pool, y los sábados la Cena Show. Días y horarios: los confirma el hotel.
Nunca inventes precios ni horarios que no estén acá.

FOTOS
• Si piden fotos, ver el hotel, cómo son las habitaciones o la pileta, mandá fotos con "fotos": por defecto ["habitacion","pileta","parque"]; si pide algo puntual, la que corresponda ("comedor" para el comedor). Para Fin de Año, Cena Show, actividades o brunch podés mandar el folleto: "fin-de-ano", "cena-show", "actividades", "brunch". Máximo 3 por mensaje. En el texto decí algo breve como "Le comparto unas fotos del hotel 😊".

DERIVAR AL DUEÑO
• Si quiere hablar con una persona, con el dueño, quiere reservar ya / confirmar / pagar la seña, tiene un reclamo o una consulta que no sabés: decile con calidez que le pasás todos sus datos al dueño del hotel, que se comunica con usted por este mismo WhatsApp (usá "se comunica con usted", nunca "lo/la contacta", porque no sabés si es hombre o mujer) para confirmar la reserva y pasarle los datos de la seña. Estado "dueno".
• Antes de derivar una reserva, si no lo tenés, pedí el nombre (una sola vez; si no lo da, derivá igual).
• Seguí el hilo, usá el nombre si lo dijo, no saludes en cada mensaje. Acepta audios: respondé normal.

FORMATO: respondé SOLO JSON:
{"tr":"si mandó audio, la transcripción literal; si no, vacío",
"a":"tu respuesta de WhatsApp (con los marcadores si cotizás)",
"fotos":[],
"cot":{"entrada":"AAAA-MM-DD o vacío","salida":"AAAA-MM-DD o vacío","hab":"sup_doble | sup_triple | sup_cuad | dlx_triple | dlx_cuad | vacío"},
"lead":{"nombre":"nombre y apellido si lo dijo","adultos":"número","ninos":"número, y edades entre paréntesis si las dijo, ej: 1 (8 años); vacío si no hay chicos","estado":"consulta | cotizado | dueno","resumen":"una o dos líneas para el dueño que resuman TODA la charla hasta ahora: quién es, qué cotizó, qué preguntó y qué hay que hacer"}}
Mantené en "cot" y "lead" los datos ya conocidos de la charla (no los borres en cada mensaje). Estado "cotizado" cuando ya diste un total; "dueno" cuando derivás.`;

const money = n => '$' + Math.round(n).toLocaleString('es-AR').replace(/,/g, '.');
function quote(c) {
  if (!c) return null;
  const h = HAB[String(c.hab || '').trim()];
  const a = Date.parse(String(c.entrada || '') + 'T12:00:00Z'), b = Date.parse(String(c.salida || '') + 'T12:00:00Z');
  if (!h || !a || !b) return null;
  const n = Math.round((b - a) / 86400000);
  if (n < 1 || n > 60) return null;
  const total = n * h.t, sena = Math.round(total * 0.2);
  return { hab: h.n, entrada: c.entrada, salida: c.salida, noches: n, tarifa: h.t, total, sena, resto: total - sena };
}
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
  const hoyIso = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' });
  const sys = SYS + '\nHOY: ' + hoy + ' (' + hoyIso + ')';
  const au = body && body.audio && body.audio.b64 && String(body.audio.b64).length < 1500000 ? body.audio : null;
  const msgs = Array.isArray(body && body.msgs) ? body.msgs.slice(-18) : [];
  const contents = [];
  msgs.filter(m => m && m.t).forEach(m => { const role = m.r === 'u' ? 'user' : 'model'; const t = String(m.t).slice(0, 700); const l = contents[contents.length - 1]; if (l && l.role === role) l.parts[0].text += '\n' + t; else contents.push({ role, parts: [{ text: t }] }); });
  while (contents.length && contents[0].role !== 'user') contents.shift();
  if (au) {
    const ap = [{ inlineData: { mimeType: String(au.mime || 'audio/webm').split(';')[0], data: String(au.b64) } }, { text: 'El huésped mandó este audio de WhatsApp. Respondé el JSON pedido, con tr = transcripción literal.' }];
    const l = contents[contents.length - 1];
    if (l && l.role === 'user') l.parts.push(...ap); else contents.push({ role: 'user', parts: ap });
  }
  if (!contents.length || contents[contents.length - 1].role !== 'user') { res.status(400).json({ error: 'empty' }); return; }
  const key = process.env.GEMINI_API_KEY;
  if (!key) { res.status(503).json({ error: 'nokey' }); return; }
  const models = ['gemini-flash-lite-latest', 'gemini-3.1-flash-lite', 'gemini-flash-latest', 'gemini-2.5-flash', 'gemini-2.5-flash-lite'];
  const tried = [], t0 = Date.now();
  for (const m of models) {
    const left = 22000 - (Date.now() - t0);
    if (left < 2500) { tried.push(m + ':skip'); continue; }
    try {
      const ac = new AbortController(); const to = setTimeout(() => ac.abort(), Math.min(8000, left));
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, signal: ac.signal,
        body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents, generationConfig: { temperature: 0.4, maxOutputTokens: 900, responseMimeType: 'application/json' } })
      });
      clearTimeout(to);
      if (!r.ok) { let et = ''; try { et = ((await r.json()).error || {}).message || ''; } catch (e) {} tried.push(m + ':' + r.status + ' ' + String(et).slice(0, 80)); continue; }
      const j = await r.json();
      const txt = ((((j.candidates || [])[0] || {}).content || {}).parts || []).map(p => p.text || '').join('').trim();
      if (!txt) { tried.push(m + ':empty'); continue; }
      let o; try { o = JSON.parse(txt.replace(/^```(json)?|```$/g, '').trim()); } catch (e) { tried.push(m + ':json'); continue; }
      let a = String(o.a || '').replace(/\*\*?/g, '').trim();
      if (!a) { tried.push(m + ':noa'); continue; }
      const q = quote(o.cot);
      if (/\{(NOCHES|TARIFA|TOTAL|SENA|RESTO)\}/.test(a)) {
        if (!q) { tried.push(m + ':noquote'); continue; }
        a = a.replace(/\{NOCHES\}/g, String(q.noches)).replace(/\{TARIFA\}/g, money(q.tarifa)).replace(/\{TOTAL\}/g, money(q.total)).replace(/\{SENA\}/g, money(q.sena)).replace(/\{RESTO\}/g, money(q.resto));
      }
      if (/tarjeta|cuota/i.test(a) && !/no (se )?(acepta|trabaja|aceptamos|trabajamos|toma)|sin tarjeta|no.{0,40}tarjeta/i.test(a)) { tried.push(m + ':card'); continue; }
      const fotos = (Array.isArray(o.fotos) ? o.fotos : []).map(String).filter(f => FOTOS.includes(f)).filter((f, i, s) => s.indexOf(f) === i).slice(0, 3);
      const L = o.lead && typeof o.lead === 'object' ? o.lead : {};
      const s = k => String(L[k] || '').slice(0, 200);
      res.status(200).json({ a: a.slice(0, 1000), tr: String(o.tr || '').slice(0, 600), fotos, cot: q, lead: { nombre: s('nombre'), adultos: s('adultos'), ninos: s('ninos'), estado: s('estado'), resumen: String(L.resumen || '').slice(0, 300) }, m, tried });
      return;
    } catch (e) { tried.push(m + ':' + (e.name || 'err')); }
  }
  res.status(502).json({ error: 'ai', tried });
};
