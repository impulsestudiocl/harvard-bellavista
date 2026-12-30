// Correos automáticos. Aquí solo se arma el texto; enviarlos de verdad necesita un servidor.
import { fechaLarga, hhmm } from './horario.js';
import { LOCAL, esc, pesos } from './local.js';
import { REGLAS, ZONAS } from './reservas.js';

export const nombreMesas = (ids) => (ids.length > 1 ? `Mesas ${ids.slice(0, -1).join(', ')} y ${ids.at(-1)}` : `Mesa ${ids[0]}`);
export const personas = (n) => `${n} ${n === 1 ? 'persona' : 'personas'}`;
/** 'viernes 2 de enero, 22:00'. Pasada la medianoche avisa de qué madrugada se habla. */
export function cuando({ fecha, llegada }) {
  if (llegada == null) return fechaLarga(fecha);
  return `${fechaLarga(fecha)}, ${hhmm(llegada)}${llegada >= 1440 ? ' de la madrugada siguiente' : ''}`;
}

const fila = (que, valor) => `<tr><td style="padding:6px 16px 6px 0;color:#6b5a86">${que}</td><td style="padding:6px 0;font-weight:700">${valor}</td></tr>`;
const tabla = (filas) => `<table style="border-collapse:collapse;margin:16px 0">${filas.join('')}</table>`;
const boton = (texto, url) => `<p style="margin:24px 0"><a href="${url}" style="background:#ffe100;color:#14042e;padding:13px 20px;font-weight:700;text-decoration:none;display:inline-block">${texto}</a></p>`;

const hoja = (titulo, cuerpo) => `<!doctype html><html lang="es"><head><meta charset="utf-8"><base target="_blank"><title>${titulo}</title></head>
<body style="margin:0;background:#efe9f7;font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#14042e">
<div style="max-width:560px;margin:0 auto;background:#fff">
<div style="background:#14042e;padding:20px 28px"><img src="assets/img/logo.webp" width="180" alt="${LOCAL.nombre}" style="display:block"></div>
<div style="padding:28px"><h1 style="margin:0 0 12px;font-size:27px;line-height:1.15;color:#3b0a8f">${titulo}</h1>${cuerpo}</div>
<div style="background:#14042e;color:#fffdf2;padding:18px 28px;font-size:14px">${LOCAL.direccion}. Solo mayores de 18, con carnet.</div>
</div></body></html>`;

const datosReserva = (r) => [
  fila('Cuándo', cuando(r)), fila('Dónde', `${nombreMesas(r.mesas)}, ${ZONAS[r.zona].nombre}`), fila('Cuántos', personas(r.gente)),
];
function datosPedido(p) {
  return `${tabla([...p.lineas.map((l) => fila(`${l.n} × ${esc(l.nombre)}`, pesos(l.n * l.precio))), fila('Total', pesos(p.total))])}
<p style="color:#6b5a86;font-size:14px;margin:0">${pago(p.pago)}</p>`;
}
export const pago = ({ medio, cuotas, autorizacion }) =>
  `Webpay simulado con ${medio.toLowerCase()}${cuotas > 1 ? ` en ${cuotas} cuotas` : ''}, autorización ${autorizacion}. No se cobró nada.`;

/** Lo que recibe el cliente al reservar, al comprar o las dos cosas. suma: la reserva ya existía y solo agregó productos. */
export function correoCliente({ codigo, reserva, pedido, suma }) {
  const { nombre, fecha } = reserva ?? pedido;
  const titulo = suma || !reserva ? `Tu pedido para el ${fechaLarga(fecha)}` : `Nos vemos el ${fechaLarga(fecha)}`;
  return {
    asunto: `${titulo} (${codigo})`,
    html: hoja(titulo, `<p>Hola ${esc(nombre)}, muestra este código en la puerta:</p>
<p style="font-size:30px;font-weight:700;letter-spacing:2px;margin:8px 0">${codigo}</p>
${reserva ? tabla(datosReserva(reserva)) : ''}
${pedido ? `<h2 style="font-size:19px;margin:24px 0 0">${reserva ? 'Te espera en la mesa' : 'Lo retiras en la barra'}</h2>${datosPedido(pedido)}` : ''}
${boton('Ver o anular', `mi-reserva.html?c=${codigo}`)}
${reserva ? `<p>Guardamos la mesa ${REGLAS.espera} minutos. Si se atrasan, avisa por WhatsApp.</p>` : ''}`),
  };
}

/** Aviso para el local. */
export function correoLocal({ codigo, reserva, pedido, suma }) {
  const { nombre, fono, correo } = reserva ?? pedido;
  const titulo = reserva && !suma ? `Reserva nueva: ${personas(reserva.gente)}` : `Venta nueva: ${pesos(pedido.total)}`;
  return {
    asunto: `${titulo}, ${cuando(reserva ?? pedido)}`,
    html: hoja(titulo, `${tabla([fila('Código', codigo), fila('Nombre', esc(nombre)), fila('Celular', esc(fono)), fila('Correo', esc(correo)),
      ...(reserva ? [...datosReserva(reserva), fila('Celebran', esc(reserva.motivo)), ...(reserva.nota ? [fila('Nota', esc(reserva.nota))] : [])] : [fila('Para el', cuando(pedido))])])}
${pedido ? datosPedido(pedido) : ''}${boton('Abrir el panel', 'panel.html')}`),
  };
}

export function correoAnulada({ codigo, reserva, devolver }) {
  const titulo = reserva ? 'Tu reserva quedó anulada' : 'Tu pedido quedó anulado';
  return {
    asunto: `${titulo} (${codigo})`,
    html: hoja(titulo, `${reserva ? `<p>Soltamos la ${nombreMesas(reserva.mesas).toLowerCase()} del ${cuando(reserva)}.</p>` : ''}
${devolver ? `<p>Tienes una devolución pendiente por <b>${pesos(devolver)}</b>.</p>` : ''}
${boton('Reservar otro día', 'reservas.html')}`),
  };
}

export const correoContacto = ({ nombre, contacto, motivo, mensaje }) => ({
  asunto: `Mensaje de la página: ${motivo}`,
  html: hoja('Mensaje de la página', `${tabla([fila('Nombre', esc(nombre)), fila('Contacto', esc(contacto)), fila('Motivo', esc(motivo))])}<p>${esc(mensaje).replace(/\n/g, '<br>')}</p>`),
});
