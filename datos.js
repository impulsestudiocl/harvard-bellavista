// Todo lo que la página guarda. En esta demostración vive solo en este navegador (localStorage).
// Para abrir de verdad, las funciones async pasan a llamar a un servidor; el resto de la página no cambia.
import { esFiesta, nocheEnCurso } from './horario.js';
import { LOCAL } from './local.js';
import { conCambios, noVale } from './productos.js';
import { deEjemplo, nuevoCodigo, revisar } from './reservas.js';
import { correoAnulada, correoCliente, correoContacto, correoLocal } from './correos.js';

export function leer(clave, vacio) {
  try { return JSON.parse(localStorage.getItem(`harvard:${clave}`)) ?? vacio; } catch { return vacio; }
}
/** Devuelve false si el navegador no deja guardar (modo privado o sin espacio). */
export function guardar(clave, valor) {
  try { localStorage.setItem(`harvard:${clave}`, JSON.stringify(valor)); return true; } catch { return false; }
}
function guardarOAvisar(clave, valor) {
  if (!guardar(clave, valor)) throw new Error('Este navegador no deja guardar datos. Prueba fuera del modo privado.');
}

// ---------- Catálogo ----------
export const catalogo = () => conCambios(leer('catalogo', {}));
export const producto = (id) => catalogo().find((p) => p.id === id);

// ---------- Carro: productos, la mesa elegida y la noche ----------
export const carro = () => ({ lineas: {}, ...leer('carro', {}) });
export function ponerCarro(cambio) {
  guardar('carro', { ...carro(), ...cambio });
  if (typeof document !== 'undefined') document.dispatchEvent(new CustomEvent('carro'));
}
export function ponerLinea(id, n) {
  const { [id]: _, ...lineas } = carro().lineas;
  ponerCarro({ lineas: n > 0 ? { ...lineas, [id]: Math.min(n, 20) } : lineas });
}
export function lineasDe(lineas) {
  const lista = catalogo();
  return Object.entries(lineas).map(([id, n]) => ({ p: lista.find((x) => x.id === id), n }))
    .filter(({ p }) => p && p.estado !== 'Oculto')
    .map(({ p, n }) => ({ ...p, n, subtotal: n * p.precio }));
}
export const total = (lineas) => lineas.reduce((s, l) => s + l.subtotal, 0);
/** Qué impide vender esas líneas para esa noche. */
export const problemas = (lineas, { fecha, llegada } = {}) =>
  lineas.map((l) => (l.estado === 'Agotado' ? `${l.nombre} se agotó.` : noVale(l, fecha, llegada))).filter(Boolean);

// ---------- Reservas y pedidos ----------
export const cerradas = () => leer('cerradas', {});
const todas = () => leer('reservas', {});

/** Reservas de una noche. La primera vez que se mira, la llena con las de ejemplo. */
export async function reservasDe(fecha) {
  const r = todas();
  if (!r[fecha]) {
    const ejemplos = deEjemplo(fecha);
    r[fecha] = ejemplos.map(({ pide, ...x }) => x);
    guardar('reservas', r);
    const vendidos = ejemplos.filter((x) => x.pide).map(({ pide, codigo, nombre, fono, correo }, i) => pedidoDe({
      codigo, reserva: codigo, fecha, nombre, fono, correo, items: lineasDe(pide), ejemplo: true, creado: Date.now() - (i + 1) * 37e5,
      pago: { medio: ['Débito', 'Crédito', 'Prepago'][i % 3], cuotas: 1, autorizacion: String(120000 + i * 731) },
    }));
    if (vendidos.length) guardar('pedidos', [...leer('pedidos', []), ...vendidos]);
  }
  return r[fecha];
}
const pedidoDe = ({ items, ...p }) => ({
  ...p, lineas: items.map(({ id, nombre, n, precio }) => ({ id, nombre, n, precio })), total: total(items), estado: 'Pagado',
});

export function buscar(codigo) {
  const c = codigo.trim().toUpperCase();
  const reserva = Object.values(todas()).flat().find((r) => r.codigo === c);
  const pedidos = leer('pedidos', []).filter((p) => p.codigo === c || p.reserva === c);
  return reserva || pedidos.length ? { codigo: c, reserva, pedidos } : null;
}

/** Celular chileno como +569XXXXXXXX, o null. */
export function celular(t) {
  const n = String(t ?? '').replace(/\D/g, '').replace(/^56/, '');
  return /^9\d{8}$/.test(n) ? `+56${n}` : null;
}

export const enviar = (para, { asunto, html }) =>
  guardar('correos', [{ para, asunto, html, enviado: Date.now() }, ...leer('correos', [])].slice(0, 80));
const alLocal = () => leer('ajustes', {}).correo || LOCAL.correo || 'Correo del local (por definir)';

/**
 * Registra la reserva, la compra o las dos juntas, y manda los correos. Revisa todo otra vez, porque mientras la persona
 * pagaba alguien pudo tomar la mesa o agotarse un producto. Si algo falla lanza un Error con el motivo y no guarda nada.
 * para: código de una reserva que ya existe, cuando solo se le suman productos.
 * local: la anota el personal desde el panel, así que el correo es opcional.
 */
export async function confirmar({ reserva, para, noche, lineas = {}, persona, pago, local = false }, ahora = new Date()) {
  const previa = para ? buscar(para)?.reserva : null;
  if (para && previa?.estado !== 'Confirmada') throw new Error('Esa reserva ya no está activa. Reserva de nuevo.');
  const cita = previa ?? reserva ?? { fecha: noche };
  if (!cita.fecha || cita.fecha < nocheEnCurso(ahora).fecha || esFiesta(cita.fecha)) throw new Error('Elige para qué noche es.');
  const items = lineasDe(lineas);
  const [problema] = problemas(items, cita);
  if (problema) throw new Error(problema);
  if (!reserva && !items.length) throw new Error('Tu pedido está vacío.');
  if (items.length && !pago) throw new Error('Falta el pago.');
  const quien = { nombre: persona.nombre.trim(), correo: (persona.correo ?? '').trim(), fono: celular(persona.fono) };
  if (!quien.nombre || !quien.fono || !(quien.correo.includes('@') || (local && !quien.correo))) throw new Error('Revisa tu nombre, correo y celular.');

  const codigo = nuevoCodigo();
  const antes = todas();
  let nueva, pedido;
  if (reserva && !previa) {
    const lista = await reservasDe(reserva.fecha);
    const mal = revisar(reserva, lista, { ahora, cerrada: cerradas()[reserva.fecha] });
    if (mal) throw new Error(mal);
    const { fecha, llegada, zona, mesas, gente } = reserva;
    nueva = { codigo, fecha, llegada, zona, mesas, gente, ...quien, motivo: persona.motivo ?? '', nota: (persona.nota ?? '').trim(), estado: 'Confirmada' };
    guardarOAvisar('reservas', { ...todas(), [fecha]: [...lista, nueva].sort((a, b) => a.llegada - b.llegada) });
  }
  if (items.length) {
    pedido = pedidoDe({ codigo, reserva: previa?.codigo ?? nueva?.codigo ?? null, fecha: cita.fecha, ...quien, items, pago, creado: ahora.getTime() });
    try { guardarOAvisar('pedidos', [pedido, ...leer('pedidos', [])]); } catch (e) { guardar('reservas', antes); throw e; }
  }
  const boleta = { codigo: previa?.codigo ?? codigo, reserva: nueva ?? previa, pedido, suma: Boolean(previa) };
  if (quien.correo) enviar(quien.correo, correoCliente(boleta));
  if (!local) enviar(alLocal(), correoLocal(boleta));
  return boleta.codigo;
}

export function cambiarReserva(codigo, estado) {
  const r = todas();
  for (const fecha of Object.keys(r)) r[fecha] = r[fecha].map((x) => (x.codigo === codigo ? { ...x, estado } : x));
  guardar('reservas', r);
}
export const cambiarPedido = (codigo, estado) =>
  guardar('pedidos', leer('pedidos', []).map((p) => (p.codigo === codigo ? { ...p, estado } : p)));

/** Suelta la mesa y deja por devolver lo que ya estaba pagado y sin entregar. */
export async function anular(codigo) {
  const { reserva, pedidos } = buscar(codigo);
  if (reserva) cambiarReserva(codigo, 'Anulada');
  const pagados = pedidos.filter((p) => p.estado === 'Pagado');
  pagados.forEach((p) => cambiarPedido(p.codigo, 'Por devolver'));
  const devolver = pagados.reduce((s, p) => s + p.total, 0);
  const { correo } = reserva ?? pedidos[0];
  if (correo) enviar(correo, correoAnulada({ codigo, reserva, devolver }));
  return devolver;
}

export const escribir = (mensaje) => enviar(alLocal(), correoContacto(mensaje));
