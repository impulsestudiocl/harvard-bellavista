// Vitrina de productos que se piden y pagan antes, y la carta completa del local.
import { CARTA } from './carta.js';
import { fechaLarga } from './horario.js';
import { esc, pesos } from './local.js';
import { TIPOS, celda } from './productos.js';
import { carro, catalogo } from './datos.js';
import { $, $$, evento, lineaMesa, tarjeta } from './comun.js';

const plano = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const filtro = { tipo: TIPOS.includes(new URLSearchParams(location.search).get('tipo')) ? new URLSearchParams(location.search).get('tipo') : '', texto: '' };

function pintar() {
  const { lineas, reserva } = carro();
  const palabras = plano(filtro.texto).split(/\s+/).filter(Boolean);
  const lista = catalogo().filter((p) => p.estado !== 'Oculto' && (!filtro.tipo || p.tipo === filtro.tipo)
    && palabras.every((w) => plano(`${p.nombre} ${p.tipo} ${p.detalle}`).includes(w)));
  const tarjetas = lista.map((p) => tarjeta(p, lineas[p.id] ?? 0, reserva));
  const ultima = lista.findLastIndex((p) => p.tipo === 'Micheladas');
  if (ultima > 0 && !palabras.length) tarjetas.splice(ultima + 1, 0, '<li class="dicho-carta grita" aria-hidden="true">Con micheladas no hay tristeza</li>');
  $('#vitrina').innerHTML = tarjetas.join('');
  $('#nada').hidden = lista.length > 0;
  $('#cuantos').textContent = `${lista.length} ${lista.length === 1 ? 'producto' : 'productos'}`;
  $('#para-quien').innerHTML = reserva
    ? `Te lo dejamos en tu mesa: <b>${fechaLarga(reserva.fecha)}, ${esc(lineaMesa(reserva))}</b>.`
    : 'Te lo llevan a la mesa que reserves, o lo retiras en la barra con tu código. <a href="reservas.html">Reservar mesa</a>';
  pintarCarta();
}

$('#tipos').innerHTML = ['', ...TIPOS].map((t) => `<button type="button" data-tipo="${t}" aria-pressed="${t === filtro.tipo}">${t || 'Todo'}</button>`).join('');
$('#tipos').addEventListener('click', ({ target }) => {
  const b = target.closest('[data-tipo]');
  if (!b) return;
  filtro.tipo = b.dataset.tipo;
  $$('#tipos button').forEach((x) => x.setAttribute('aria-pressed', x === b));
  pintar();
  if (filtro.tipo) evento('view_item_list', { item_list_name: filtro.tipo });
});
$('#buscar').addEventListener('input', ({ target }) => { filtro.texto = target.value; pintar(); });

// ---------- Carta completa ----------
// Si un precio de la tabla también se vende arriba, sale del catálogo: así un cambio en el panel se ve en los dos lados.
function pintarCarta() {
  const enVenta = new Map(catalogo().filter((p) => p.celda && p.estado === 'Disponible').map((p) => [p.celda, p]));
  for (const [id, tablas] of Object.entries(CARTA)) {
    $(`#panel-${id}`).innerHTML = tablas.map(({ titulo, cols, filas }) => `
      <table>
        <caption>${titulo}</caption>
        <thead><tr><th scope="col"><span class="oculto">Producto</span></th>${cols.map((c) => `<th scope="col">${c}</th>`).join('')}</tr></thead>
        <tbody>${filas.map(([nombre, detalle, ...precios]) => `
          <tr><th scope="row">${nombre}${detalle ? `<small>${detalle}</small>` : ''}</th>${precios.map((valor, i) => {
            const p = enVenta.get(celda(titulo, nombre, cols[i]));
            if (p) return `<td class="se-pide"><button type="button" data-agregar="${esc(p.id)}" aria-label="Agregar ${esc(p.nombre)} por ${pesos(p.precio)}">${pesos(p.precio)}<i aria-hidden="true">+</i></button></td>`;
            return `<td${cols[i] === 'Happy hour' ? ' class="happy"' : ''}>${valor == null ? '<span class="oculto">No aplica</span>' : pesos(valor)}</td>`;
          }).join('')}</tr>`).join('')}
        </tbody>
      </table>`).join('');
  }
}

const pestanas = $$('[role="tab"]');
function abrir(tab, foco) {
  pestanas.forEach((t) => {
    const si = t === tab;
    t.setAttribute('aria-selected', si);
    t.tabIndex = si ? 0 : -1;
    $(`#${t.getAttribute('aria-controls')}`).hidden = !si;
  });
  if (foco) tab.focus();
}
pestanas.forEach((t, i) => {
  t.addEventListener('click', () => abrir(t));
  t.addEventListener('keydown', (e) => {
    const paso = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (paso) { e.preventDefault(); abrir(pestanas[(i + paso + pestanas.length) % pestanas.length], true); }
  });
});

document.addEventListener('carro', pintar);
addEventListener('storage', pintar);
pintar();
