/* ===== CONFIGURACIÓN DEL EMBUDO (lo único que hay que tocar) =====
   AFFILIATE_URL: tu HotLink de Hotmart cuando aprueben la afiliación
                  (ej. https://go.hotmart.com/XXXXXXXX). Mientras tanto apunta
                  a la página pública de ventas del curso (sin comisión).
   COUPON:        tu cupón de descuento con tu nombre (ej. "MATI10"). Vacío = no se muestra.
   COUPON_TEXT:   qué da el cupón (ej. "10% de descuento"). Opcional.
   COUPON_UNTIL:  fecha de vencimiento real del cupón, "AAAA-MM-DD". Vacío = sin cuenta regresiva.
   El PDF y los mails apuntan a /ia-comercios/curso/, que redirige acá: no hay que rehacerlos. */
window.FUNNEL = {
  /* PENDING: true mientras Hotmart no aprueba la afiliación. El botón del curso manda a WhatsApp
     (así ninguna venta sale sin comisión). Al aprobar: poner el HotLink en AFFILIATE_URL y PENDING en false. */
  PENDING: true,
  PENDING_MSG: "Hola Mati, quiero el link del Curso de Claude 🙌",
  AFFILIATE_URL: "https://go.hotmart.com/W108531139H",
  COUPON: "",
  COUPON_TEXT: "",
  COUPON_UNTIL: "",
  PRICE_USD: 67,
  WHATSAPP: "5492615592708",
  PDF: "/ia-comercios/30-prompts-ia-comercios.pdf"
};
