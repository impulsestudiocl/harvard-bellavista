// Panel del local: noche, pedidos, productos, correos, visitas y guía. Lee y escribe lo mismo que ven los clientes en este navegador.
import { DIAS, diaDe, esFiesta, fechaLarga, hhmm, nocheEnCurso, sumarDias } from './horario.js';
import { esc, pesos } from './local.js';
import { MESAS } from './maqueta.js';
import { ESTADOS, TIPOS, TOPE } from './productos.js';
import { MOTIVOS, REGLAS, ZONAS, juntar, llegadas, mesa, ocupadas, sugerir } from './reservas.js';
import { anular, buscar, cambiarPedido, cambiarReserva, catalogo, cerradas, confirmar, guardar, leer, reservasDe } from './datos.js';
import { nombreMesas, pago, personas } from './correos.js';
import { $, $$, avisar, diaId } from './comun.js';

const HOY = nocheEnCurso().fecha;
let noche = HOY;
let lista = [];

/** Lo que no se puede deshacer pide un segundo toque. */
function confirmarToque(boton, hacer) {
  if (boton.dataset.seguro) return hacer();
  const antes = boton.textContent;
  boton.dataset.seguro = 1;
  boton.textContent = 'Toca otra vez';
  setTimeout(() => { delete boton.dataset.seguro; boton.textContent = antes; }, 3500);
}

// ---------- Pestañas ----------
const PINTA = { noche: pintarNoche, pedidos: pintarPedidos, productos: pintarProductos, correos: pintarCorreos, visitas: pintarVisitas, guia: () => {} };
function abrir(id) {
  $$('#pestanas a').forEach((a) => { if (a.hash === `#${id}`) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  $$('main > section').forEach((s) => { s.hidden = s.id !== `ver-${id}`; });
  PINTA[id]();
}
const actual = () => (location.hash.slice(1) in PINTA ? location.hash.slice(1) : 'noche');
addEventListener('hashchange', () => abrir(actual()));
addEventListener('storage', () => PINTA[actual()]()); // otra pestaña reservó o compró

// ---------- Noche ----------
const pedidosDe = (codigo) => leer('pedidos', []).filter((p) => p.reserva === codigo);

async function pintarNoche() {
  lista = await reservasDe(noche);
  const cerrada = Boolean(cerradas()[noche]);
  $('#noche-fecha').value = noche;
  $('#noche-titulo').textContent = fechaLarga(noche);
  $('#noche-barra').dataset.dia = diaId(noche);
  $('#noche-hoy').hidden = noche === HOY;
  $('#cerrar-noche').textContent = cerrada ? 'Abrir reservas de esta noche' : 'Cerrar reservas de esta noche';
  $('#cerrar-noche').hidden = esFiesta(noche) || noche < HOY;
  $('#noche-aviso').textContent = cerrada ? 'Cerrada: nadie puede reservar esta noche por la página.' : esFiesta(noche) ? 'Fecha especial: no se reserva por la página.' : '';
  const activas = lista.filter((r) => r.estado === 'Confirmada' || r.estado === 'Llegó');
  const adentro = lista.filter((r) => r.estado === 'Llegó');
  const suma = (rs) => rs.reduce((n, r) => n + r.gente, 0);
  $('#noche-resumen').innerHTML = `<b>${activas.length}</b> ${activas.length === 1 ? 'reserva' : 'reservas'}, <b>${suma(activas)}</b> personas. Llegaron <b>${suma(adentro)}</b>.`;
  pintarMesas(activas);
  pintarLista();
}

/** Libro de mesas: una fila por mesa y un bloque por reserva. */
function pintarMesas(activas) {
  const dia = DIAS[diaDe(noche)];
  const largo = dia.cierra - dia.abre;
  const pos = (m) => ((m - dia.abre) / largo) * 100;
  const horas = [];
  for (let h = Math.ceil(dia.abre / 60) * 60; h < dia.cierra; h += 60) horas.push(h);
  const ya = noche === HOY ? nocheEnCurso().minuto : -1;
  $('#mesas').innerHTML = `
    <div class="fila cabeza"><span></span><div>${horas.map((h) => `<i style="left:${pos(h)}%">${hhmm(h).slice(0, 2)}</i>`).join('')}</div></div>
    ${Object.entries(ZONAS).filter(([, z]) => !z.soloDisco || dia.disco).map(([id, z]) => `<h3>${z.nombre}</h3>${MESAS.filter((m) => m.zona === id).map((m) => `
      <div class="fila"><span>Mesa ${m.id} <small>${m.puestos}</small></span><div style="--hora:${(60 / largo) * 100}%;--parte:${pos(horas[0])}%">
        ${ya > dia.abre && ya < dia.cierra ? `<u style="left:${pos(ya)}%"></u>` : ''}
        ${activas.filter((r) => r.mesas.includes(m.id)).map((r) => `<button type="button" data-ir="${r.codigo}" class="${r.estado === 'Llegó' ? 'llego' : ''}" style="left:${pos(r.llegada)}%;width:${Math.min(REGLAS.dura / largo, 1 - (r.llegada - dia.abre) / largo) * 100}%" title="${hhmm(r.llegada)}, ${esc(r.nombre)}, ${personas(r.gente)}">${esc(r.nombre)}</button>`).join('')}
      </div></div>`).join('')}`).join('')}`;
}

function pintarLista() {
  const q = $('#buscar-reserva').value.trim().toLowerCase();
  const filas = lista.filter((r) => !q || `${r.codigo} ${r.nombre} ${r.fono}`.toLowerCase().includes(q));
  $('#lista').innerHTML = filas.map((r) => {
    const pagado = pedidosDe(r.codigo).filter((p) => p.estado === 'Pagado' || p.estado === 'Entregado');
    const acciones = r.estado === 'Confirmada'
      ? '<button type="button" class="si" data-estado="Llegó">Llegó</button><button type="button" data-estado="No llegó">No llegó</button><button type="button" data-anular>Anular</button>'
      : r.estado === 'Anulada' ? '' : '<button type="button" data-estado="Confirmada">Deshacer</button>';
    return `<li id="r-${r.codigo}" data-codigo="${r.codigo}" class="e-${r.estado === 'Llegó' ? 'llego' : r.estado === 'Confirmada' ? 'espera' : 'fuera'}">
      <b class="hora">${hhmm(r.llegada)}</b>
      <div><b>${esc(r.nombre)}</b><span>${personas(r.gente)}, ${nombreMesas(r.mesas).toLowerCase()} en ${ZONAS[r.zona].nombre.toLowerCase()}${r.motivo && r.motivo !== MOTIVOS[0] ? `. ${esc(r.motivo)}` : ''}</span>
        ${r.nota ? `<em>${esc(r.nota)}</em>` : ''}
        ${pagado.map((p) => `<span class="dejo">Dejó pagado: ${p.lineas.map((l) => `${l.n} ${esc(l.nombre)}`).join(', ')}${p.estado === 'Entregado' ? ' (entregado)' : ''}</span>`).join('')}
        <small>${r.codigo}, ${r.ejemplo ? 'de ejemplo' : `<a href="https://wa.me/${r.fono.slice(1)}" target="_blank" rel="noopener">${r.fono}</a>`}</small></div>
      <div class="acciones">${r.estado === 'Confirmada' ? '' : `<strong>${r.estado}</strong>`}${acciones}</div>
    </li>`;
  }).join('') || `<li class="nadie">${q ? 'Nadie con ese nombre o código esta noche.' : 'Todavía no hay reservas para esta noche.'}</li>`;
}

const irA = (fecha) => { if (/^\d{4}-\d{2}-\d{2}$/.test(fecha)) { noche = fecha; $('#buscar-reserva').value = ''; pintarNoche(); } };
$('#noche-antes').addEventListener('click', () => irA(sumarDias(noche, -1)));
$('#noche-despues').addEventListener('click', () => irA(sumarDias(noche, 1)));
$('#noche-hoy').addEventListener('click', () => irA(HOY));
$('#noche-fecha').addEventListener('change', (e) => irA(e.target.value));
$('#cerrar-noche').addEventListener('click', () => {
  const { [noche]: estaba, ...resto } = cerradas();
  guardar('cerradas', estaba ? resto : { ...resto, [noche]: true });
  pintarNoche();
  avisar(estaba ? 'Reservas abiertas' : 'Reservas cerradas. Las que ya estaban siguen');
});
function mostrar(codigo) {
  const fila = $(`#r-${codigo}`);
  fila?.scrollIntoView({ block: 'center' });
  fila?.classList.add('destaca');
  setTimeout(() => fila?.classList.remove('destaca'), 1800);
}
$('#mesas').addEventListener('click', ({ target }) => { const b = target.closest('[data-ir]'); if (b) mostrar(b.dataset.ir); });
$('#buscar-reserva').addEventListener('input', async ({ target }) => {
  const codigo = target.value.trim().toUpperCase();
  const otra = /^HB-\w{6}$/.test(codigo) && buscar(codigo)?.reserva;
  if (otra && otra.fecha !== noche) { // el código es de otra noche: se cambia a esa
    noche = otra.fecha;
    await pintarNoche();
    avisar(`Ese código es del ${fechaLarga(noche)}`);
  }
  pintarLista();
});
$('#lista').addEventListener('click', ({ target }) => {
  const codigo = target.closest('[data-codigo]')?.dataset.codigo;
  if (target.dataset.estado) { cambiarReserva(codigo, target.dataset.estado); pintarNoche(); }
  if ('anular' in target.dataset) confirmarToque(target, async () => {
    const devolver = await anular(codigo);
    await pintarNoche();
    avisar(devolver ? `Anulada. Quedan ${pesos(devolver)} por devolver en Pedidos` : 'Anulada y mesa suelta');
  });
});

// ---------- Anotar una reserva ----------
const nueva = $('#nueva');
const fn = $('#form-nueva');
fn.zona.innerHTML = Object.entries(ZONAS).map(([id, z]) => `<option value="${id}">${z.nombre}</option>`).join('');
fn.motivo.innerHTML = MOTIVOS.map((m) => `<option>${m}</option>`).join('');
async function opciones() {
  const reservas = await reservasDe(noche);
  const horas = llegadas(noche, fn.zona.value);
  const antes = Number(fn.llegada.value) || 1260;
  const cual = horas.includes(antes) ? antes : horas[0];
  fn.llegada.innerHTML = horas.map((h) => `<option value="${h}"${h === cual ? ' selected' : ''}>${hhmm(h)}</option>`).join('');
  const gente = Number(fn.gente.value);
  const tomadas = ocupadas(reservas, cual);
  const justa = sugerir(fn.zona.value, gente, tomadas);
  const elegida = fn.mesa.value;
  fn.mesa.innerHTML = `<option value="">${justa ? `La mejor: ${nombreMesas(justa).toLowerCase()}` : 'No queda mesa a esa hora'}</option>${MESAS.filter((m) => m.zona === fn.zona.value).map((m) => {
    const ids = juntar(m.id, gente, tomadas);
    return `<option value="${m.id}"${ids ? '' : ' disabled'}${String(m.id) === elegida && ids ? ' selected' : ''}>Mesa ${m.id}, ${m.puestos} puestos${tomadas.has(m.id) ? ', ocupada' : ''}</option>`;
  }).join('')}`;
}
$('#anotar').addEventListener('click', async () => {
  $('#nueva-error').hidden = true;
  $('#nueva-noche').textContent = fechaLarga(noche);
  await opciones();
  nueva.showModal();
});
fn.addEventListener('change', ({ target }) => { if (['zona', 'llegada', 'gente', 'mesa'].includes(target.name)) opciones(); });
fn.addEventListener('submit', async (e) => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(fn));
  const gente = Number(d.gente);
  const tomadas = ocupadas(await reservasDe(noche), Number(d.llegada));
  const mesas = d.mesa ? juntar(Number(d.mesa), gente, tomadas) : sugerir(d.zona, gente, tomadas);
  try {
    const codigo = await confirmar({ local: true, persona: d, reserva: { fecha: noche, llegada: Number(d.llegada), zona: d.zona, mesas: mesas ?? [], gente } });
    nueva.close();
    fn.reset();
    await pintarNoche();
    mostrar(codigo);
    avisar(`Anotada con el código ${codigo}`);
  } catch (x) {
    $('#nueva-error').textContent = x.message;
    $('#nueva-error').hidden = false;
  }
});
$$('[data-cerrar]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));

// ---------- Pedidos ----------
function pintarPedidos() {
  const todos = leer('pedidos', []).sort((a, b) => b.creado - a.creado);
  const ver = $('#ver-estado').value;
  const suma = (estados) => todos.filter((p) => estados.includes(p.estado)).reduce((n, p) => n + p.total, 0);
  const n = todos.filter((p) => ['Pagado', 'Entregado'].includes(p.estado)).length;
  $('#pedidos-resumen').innerHTML = `<b>${pesos(suma(['Pagado', 'Entregado']))}</b> vendidos en ${n} ${n === 1 ? 'pedido' : 'pedidos'}. <b>${pesos(suma(['Por devolver']))}</b> por devolver.`;
  $('#pedidos').innerHTML = todos.filter((p) => !ver || p.estado === ver).map((p) => {
    const r = p.reserva && buscar(p.reserva)?.reserva;
    const accion = { Pagado: ['Entregado', 'Marcar entregado'], Entregado: ['Pagado', 'Deshacer'], 'Por devolver': ['Devuelto', 'Marcar devuelto'] }[p.estado];
    return `<li data-codigo="${p.codigo}" class="e-${p.estado === 'Entregado' ? 'llego' : p.estado === 'Pagado' ? 'espera' : 'fuera'}">
      <b class="hora">${pesos(p.total)}</b>
      <div><b>${esc(p.nombre)}</b><span>${p.lineas.map((l) => `${l.n} × ${esc(l.nombre)}`).join(', ')}</span>
        <span>${fechaLarga(p.fecha)}, ${r ? `${hhmm(r.llegada)}, ${nombreMesas(r.mesas).toLowerCase()}` : 'retira en la barra'}</span>
        <small>${p.codigo}. ${pago(p.pago)}${p.ejemplo ? ' Es de ejemplo.' : ''}</small></div>
      <div class="acciones"><strong>${p.estado}</strong>${accion ? `<button type="button" class="${p.estado === 'Entregado' ? '' : 'si'}" data-pedido="${accion[0]}">${accion[1]}</button>` : ''}</div></li>`;
  }).join('') || '<li class="nadie">No hay pedidos en este estado.</li>';
}
$('#ver-estado').addEventListener('change', pintarPedidos);
$('#pedidos').addEventListener('click', ({ target }) => {
  if (!target.dataset.pedido) return;
  cambiarPedido(target.closest('[data-codigo]').dataset.codigo, target.dataset.pedido);
  pintarPedidos();
});

// ---------- Productos ----------
const cambios = () => ({ editados: {}, nuevos: [], ...leer('catalogo', {}) });
const visibles = () => catalogo().filter((p) => p.estado !== 'Oculto').length;
const opcionesDe = (lista, elegida) => lista.map((x) => `<option${x === elegida ? ' selected' : ''}>${x}</option>`).join('');
$('#tipo').insertAdjacentHTML('beforeend', opcionesDe(TIPOS));
$('#form-producto').tipo.innerHTML = opcionesDe(TIPOS);

function pintarProductos() {
  const q = $('#buscar-producto').value.trim().toLowerCase();
  const tipo = $('#tipo').value;
  const n = visibles();
  $('#productos-resumen').innerHTML = `<b>${n}</b> de ${TOPE} productos a la venta. ${n >= TOPE ? 'Para sumar otro, oculta uno.' : `${TOPE - n === 1 ? 'Cabe 1' : `Caben ${TOPE - n}`} más.`}`;
  $('#sumar-producto').disabled = n >= TOPE;
  $('#productos').innerHTML = catalogo().filter((p) => (!tipo || p.tipo === tipo) && p.nombre.toLowerCase().includes(q)).map((p) => `
    <li data-id="${esc(p.id)}" class="${p.estado === 'Disponible' ? '' : 'apagado'}">
      <img src="${esc(p.foto)}" alt="" width="52" height="58" loading="lazy">
      <label><span class="oculto">Nombre</span><input name="nombre" value="${esc(p.nombre)}" maxlength="40"></label>
      <label class="precio"><span class="oculto">Precio de ${esc(p.nombre)}</span>$<input name="precio" inputmode="numeric" value="${p.precio.toLocaleString('es-CL')}"></label>
      <label><span class="oculto">Estado de ${esc(p.nombre)}</span><select name="estado">${opcionesDe(ESTADOS, p.estado)}</select></label>
      ${p.propio ? '<button type="button" data-borrar>Borrar</button>' : ''}</li>`).join('') || '<li class="nadie">Nada con ese nombre.</li>';
}
$('#buscar-producto').addEventListener('input', pintarProductos);
$('#tipo').addEventListener('change', pintarProductos);
$('#productos').addEventListener('change', ({ target }) => {
  const { id } = target.closest('[data-id]').dataset;
  const p = catalogo().find((x) => x.id === id);
  let valor = target.value.trim();
  if (target.name === 'precio') {
    valor = Number(valor.replace(/\D/g, ''));
    if (!valor) { avisar('Escribe un precio en pesos'); return pintarProductos(); }
  }
  if (target.name === 'nombre' && !valor) { avisar('El nombre no puede quedar vacío'); return pintarProductos(); }
  if (target.name === 'estado' && p.estado === 'Oculto' && valor !== 'Oculto' && visibles() >= TOPE) { avisar(`El plan incluye ${TOPE} productos. Oculta otro primero`); return pintarProductos(); }
  const c = cambios();
  guardar('catalogo', { ...c, editados: { ...c.editados, [id]: { ...c.editados[id], [target.name]: valor } } });
  pintarProductos();
  avisar('Guardado. Ya se ve en la carta');
});
$('#productos').addEventListener('click', ({ target }) => {
  if (!('borrar' in target.dataset)) return;
  confirmarToque(target, () => {
    const { id } = target.closest('[data-id]').dataset;
    const c = cambios();
    guardar('catalogo', { ...c, nuevos: c.nuevos.filter((p) => p.id !== id) });
    pintarProductos();
  });
});
$('#original').addEventListener('click', ({ target }) => confirmarToque(target, () => { guardar('catalogo', {}); pintarProductos(); avisar('Volvió la carta original'); }));

/** Achica la foto a 480 px para que quepa en el navegador. */
async function achicar(archivo) {
  const img = await createImageBitmap(archivo);
  const k = Math.min(1, 480 / Math.max(img.width, img.height));
  const lienzo = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) });
  lienzo.getContext('2d').drawImage(img, 0, 0, lienzo.width, lienzo.height);
  return lienzo.toDataURL('image/webp', .8);
}
const fp = $('#form-producto');
$('#sumar-producto').addEventListener('click', () => $('#nuevo-producto').showModal());
fp.addEventListener('submit', async (e) => {
  e.preventDefault();
  const error = $('#producto-error');
  try {
    const precio = Number(fp.precio.value.replace(/\D/g, ''));
    if (!precio) throw new Error('Escribe un precio en pesos.');
    const foto = await achicar(fp.foto.files[0]).catch(() => { throw new Error('No se pudo leer esa foto. Prueba con un JPG o PNG.'); });
    const c = cambios();
    const producto = { id: `nuevo-${Date.now().toString(36)}`, tipo: fp.tipo.value, nombre: fp.nombre.value.trim(), detalle: fp.detalle.value.trim(), precio, foto, propio: true };
    if (!guardar('catalogo', { ...c, nuevos: [producto, ...c.nuevos] })) throw new Error('No queda espacio en este navegador para otra foto.');
    fp.reset();
    error.hidden = true;
    $('#nuevo-producto').close();
    pintarProductos();
    avisar(`${producto.nombre} ya está a la venta`);
  } catch (x) { error.textContent = x.message; error.hidden = false; }
});

// ---------- Correos ----------
function pintarCorreos() {
  const correos = leer('correos', []);
  $('#correos').innerHTML = correos.map((c, i) => `<li><button type="button" data-correo="${i}"><b>${esc(c.asunto)}</b><span>Para ${esc(c.para)}</span><small>${new Date(c.enviado).toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short', hourCycle: 'h23' })}</small></button></li>`).join('')
    || '<li class="nadie">Aparecen al reservar, comprar, anular o escribir desde la página.</li>';
  $('#correo').hidden = !correos.length;
  if (correos.length) leerCorreo(0);
}
function leerCorreo(i) {
  $$('[data-correo]').forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.correo) === i));
  $('#correo').srcdoc = leer('correos', [])[i].html;
}
$('#correos').addEventListener('click', ({ target }) => { const b = target.closest('[data-correo]'); if (b) leerCorreo(Number(b.dataset.correo)); });

// ---------- Visitas ----------
const EMBUDO = [['page_view', 'Páginas vistas'], ['add_to_cart', 'Productos agregados'], ['begin_checkout', 'Llegaron a pagar'], ['purchase', 'Compras pagadas'], ['generate_lead', 'Mesas reservadas']];
const fa = $('#form-ajustes');
function pintarVisitas() {
  const a = leer('actividad', {});
  const tope = Math.max(1, ...EMBUDO.map(([k]) => a[k] ?? 0));
  $('#embudo').innerHTML = EMBUDO.map(([k, nombre]) => `<li><span>${nombre}</span><i><u style="width:${((a[k] ?? 0) / tope) * 100}%"></u></i><b>${a[k] ?? 0}</b></li>`).join('');
  const { analytics = '', correo = '' } = leer('ajustes', {});
  fa.analytics.value = analytics;
  fa.correo.value = correo;
}
fa.addEventListener('submit', (e) => {
  e.preventDefault();
  guardar('ajustes', { analytics: fa.analytics.value.trim().toUpperCase(), correo: fa.correo.value.trim() });
  avisar('Guardado en este navegador');
});
$('#de-cero').addEventListener('click', ({ target }) => confirmarToque(target, () => {
  for (const k of ['reservas', 'pedidos', 'correos', 'cerradas', 'catalogo', 'actividad', 'carro', 'persona', 'ajustes']) localStorage.removeItem(`harvard:${k}`);
  pintarVisitas();
  avisar('La demostración partió de cero');
}));

abrir(actual());
