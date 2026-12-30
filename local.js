// Datos del local y formato de textos, compartidos por todas las páginas.
export const LOCAL = {
  nombre: 'Harvard Bellavista',
  direccion: 'Pío Nono 148, Bellavista, Recoleta',
  whatsapp: '56932418702',
  entradas: 'https://www.passline.com/linkpass/harvardbellavista',
  mapa: 'https://www.google.com/maps/dir/?api=1&destination=Terraza+Harvard+P%C3%ADo+Nono+148+Recoleta',
  analytics: '', // identificador de Google Analytics 4, empieza con G-. Vacío: no se carga nada de Google
  correo: '', // donde llegan los avisos de reservas y ventas
  demo: true, // avisa en cada página que las reservas y los pagos son simulados
};
export const pesos = (n) => `$${n.toLocaleString('es-CL')}`;
export const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const whatsapp = (texto) => `https://wa.me/${LOCAL.whatsapp}?text=${encodeURIComponent(texto)}`;
