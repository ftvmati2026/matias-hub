// Demo Fotoprint finalizada (31/12/2026).
module.exports = (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.status(410).end(JSON.stringify({ reply: 'Esta demo finalizó. Para tener el asistente funcionando hay que contratarlo: escribí a MatIAs Soluciones Inteligentes al WhatsApp +54 9 261 559-2708.' }));
};
