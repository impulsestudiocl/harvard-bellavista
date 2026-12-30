// Lo que comparten todas las páginas: menú, pedido lateral, avisos y analítica.
import { DIAS, diaDe, fechaLarga, hhmm } from './horario.js';
import { LOCAL, esc, pesos } from './local.js';
import { carro, guardar, leer, lineasDe, ponerCarro, ponerLinea, problemas, total } from './datos.js';
import { nombreMesas, personas } from './correos.js';
import { ZONAS } from './reservas.js';
import { noVale } from './productos.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
/** 'vie' para una fecha: de ahí salen los colores de cada noche en el CSS. */
export const diaId = (fecha) => DIAS[diaDe(fecha)].id;

// ---------- Analítica: cuenta en este navegador y, si hay identificador, también en Google Analytics ----------
const GA = [leer('ajustes', {}).analytics, LOCAL.analytics].find((id) => /^G-[A-Z0-9]{4,}$/.test(id ?? '')) ?? '';
function gtag() { (window.dataLayer ||= []).push(arguments); }
if (GA) {
  document.head.append(Object.assign(document.createElement('script'), { async: true, src: `https://www.googletagmanager.com/gtag/js?id=${GA}` }));
  gtag('js', new Date());
  gtag('config', GA);
}
/** Nombres de evento de Google Analytics 4, para que el embudo de ventas se arme solo. */
export function evento(nombre, datos = {}) {
  const cuenta = leer('actividad', {});
  guardar('actividad', { ...cuenta, [nombre]: (cuenta[nombre] ?? 0) + 1 });
  if (GA && nombre !== 'page_view') gtag('event', nombre, datos); // page_view ya lo manda Google
}

// ---------- Avisos ----------
let reloj;
export function avisar(texto) {
  let caja = $('#aviso');
  if (!caja) document.body.append(caja = Object.assign(document.createElement('p'), { id: 'aviso', className: 'aviso', role: 'status' }));
  caja.textContent = texto;
  caja.classList.add('ver');
  clearTimeout(reloj);
  reloj = setTimeout(() => caja.classList.remove('ver'), 3200);
}

// ---------- Piezas que se repiten ----------
export const cantidad = (p, n) => `
  <div class="cantidad" data-id="${esc(p.id)}">
    <button type="button" data-suma="-1" aria-label="Quitar uno de ${esc(p.nombre)}">−</button>
    <output aria-label="Cantidad">${n}</output>
    <button type="button" data-suma="1" aria-label="Agregar uno de ${esc(p.nombre)}"${n >= 20 ? ' disabled' : ''}>+</button>
  </div>`;

// Los fondos de las tarjetas usan los mismos colores de las noches
const COLOR = { Promos: 'sab', Baldes: 'mie', 'Para mezclar': 'vie', Pisco: 'mar', Ron: 'lun', Vodka: 'dom', Whisky: 'jue' };
const color = (p) => COLOR[p.detalle.split(',')[0]] ?? COLOR[p.tipo] ?? 'vie';
/** Tarjeta de un producto. n = cuántos van en el pedido; mesa = la reserva elegida, para saber si corre esa noche. */
export function tarjeta(p, n, mesa) {
  const noVa = p.estado === 'Agotado' ? 'Agotado por hoy' : noVale(p, mesa?.fecha, mesa?.llegada);
  const horas = p.vale ? `<p class="cuando">Lunes a jueves, de ${hhmm(p.vale.desde)} a ${hhmm(p.vale.hasta)}</p>` : '';
  return `<li class="trago${noVa ? ' no-va' : ''}">
    <div class="trago-foto${p.tipo === 'Micheladas' || p.id === 'cinco-tragos' ? ' real' : ''}" data-dia="${color(p)}"><img src="${esc(p.foto)}" loading="lazy" alt="">${horas}</div>
    <h3>${esc(p.nombre)}</h3>
    <p>${esc(p.detalle)}</p>
    <div class="trago-compra"><b>${pesos(p.precio)}</b>
      ${noVa ? `<span>${esc(noVa)}</span>` : n ? cantidad(p, n) : `<button type="button" class="boton" data-agregar="${esc(p.id)}" aria-label="Agregar ${esc(p.nombre)}">Agregar</button>`}</div>
  </li>`;
}

/** Resumen corto de la mesa elegida: "viernes 2 de enero" y "22:00, 6 personas, Mesa 5 en Patio". */
export const lineaMesa = (r) => `${hhmm(r.llegada)}, ${personas(r.gente)}, ${nombreMesas(r.mesas)} en ${ZONAS[r.zona].nombre}`;

export function listaPedido(lineas) {
  return `<ul class="lineas">${lineas.map((l) => `
    <li${l.estado === 'Agotado' ? ' class="falta"' : ''}>
      <img src="${esc(l.foto)}" alt="" width="56" height="64">
      <div><b>${esc(l.nombre)}</b><span>${pesos(l.precio)}</span></div>
      ${cantidad(l, l.n)}
    </li>`).join('')}</ul>`;
}

// Los botones + y − funcionan igual en la carta, en el pedido lateral y al pagar
document.addEventListener('click', (e) => {
  const boton = e.target.closest('[data-suma], [data-agregar]');
  if (!boton) return;
  const id = boton.dataset.agregar ?? boton.closest('[data-id]').dataset.id;
  const paso = Number(boton.dataset.suma ?? 1);
  const n = (carro().lineas[id] ?? 0) + paso;
  ponerLinea(id, n);
  const [linea] = lineasDe({ [id]: 1 });
  if (paso > 0 && linea) evento('add_to_cart', { currency: 'CLP', value: linea.precio, items: [{ item_id: id, item_name: linea.nombre, price: linea.precio }] });
  if (boton.dataset.agregar) avisar(`${linea.nombre} va en tu pedido`);
  // El botón tocado se vuelve a dibujar: el foco vuelve a su reemplazo
  const de = boton.closest('[data-pinta]');
  if (de) $(`[data-id="${CSS.escape(id)}"] [data-suma="${paso}"], [data-agregar="${CSS.escape(id)}"]`, de)?.focus({ preventScroll: true });
});

// ---------- Menú y pedido lateral ----------
const menu = $('#menu');
menu?.addEventListener('click', () => { if (menu.matches(':popover-open')) menu.hidePopover(); });

const abrir = $('#ver-pedido');
if (abrir) {
  document.body.insertAdjacentHTML('beforeend', `
    <dialog class="pedido" id="pedido" aria-labelledby="pedido-titulo" data-pinta>
      <header><h2 class="grita" id="pedido-titulo">Tu pedido</h2><button type="button" class="cerrar" data-cerrar>Cerrar</button></header>
      <div id="pedido-cuerpo"></div>
    </dialog>`);
  const lado = $('#pedido');
  abrir.addEventListener('click', () => lado.showModal());
  lado.addEventListener('click', (e) => {
    if (e.target === lado || e.target.closest('[data-cerrar]')) lado.close();
    if (e.target.closest('[data-soltar]')) ponerCarro({ reserva: null, para: null });
  });

  const pintar = () => {
    const c = carro();
    const lineas = lineasDe(c.lineas);
    const mesa = c.reserva;
    const n = lineas.reduce((s, l) => s + l.n, 0);
    abrir.innerHTML = `Pedido${n || mesa ? `<b>${n + (mesa ? 1 : 0)}</b>` : ''}`;
    abrir.setAttribute('aria-label', n || mesa ? `Ver tu pedido: ${n} productos${mesa ? ' y una mesa' : ''}` : 'Ver tu pedido, está vacío');
    const malas = problemas(lineas, mesa ?? {});
    $('#pedido-cuerpo').innerHTML = `
      ${mesa ? `<div class="pedido-mesa" data-dia="${diaId(mesa.fecha)}"><b class="grita">${fechaLarga(mesa.fecha)}</b><span>${esc(lineaMesa(mesa))}</span>
        ${c.para ? `<small>Se suma a tu reserva ${esc(c.para)}</small>` : ''}<button type="button" data-soltar>Quitar mesa</button></div>` : ''}
      ${lineas.length ? listaPedido(lineas) : ''}
      ${malas.map((m) => `<p class="ojo">${esc(m)}</p>`).join('')}
      ${!lineas.length && !mesa ? `<p class="vacio">Todavía no hay nada. Reserva una mesa o deja pedida una botella para cuando llegues.</p>` : ''}
      <footer>
        ${lineas.length ? `<p class="total">Total <b>${pesos(total(lineas))}</b></p>` : ''}
        ${lineas.length || mesa ? `<a class="boton" href="pagar.html">${lineas.length ? 'Ir a pagar' : 'Confirmar reserva'}</a>` : ''}
        ${mesa ? '' : '<a class="boton boton-morado" href="reservas.html">Reservar mesa</a>'}
        ${lineas.length ? '' : '<a class="boton boton-morado" href="carta.html">Ver la carta</a>'}
      </footer>`;
  };
  document.addEventListener('carro', pintar);
  addEventListener('storage', pintar);
  pintar();
}

if (LOCAL.demo) document.body.insertAdjacentHTML('afterbegin', '<p class="demo">Demostración: las reservas y los pagos son simulados. <a href="panel.html">Ver el panel del local</a></p>');
evento('page_view');
