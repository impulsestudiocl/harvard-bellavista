// Elegir noche, hora y mesa sobre la maqueta. La gente sentada sale de las reservas de esa noche a esa hora.
import { fechaLarga, hhmm, sumarDias } from './horario.js';
import { whatsapp } from './local.js';
import { MESAS } from './maqueta.js';
import { REGLAS, ZONAS, calendario, juntar, llegadas, mesa, ocupadas, puestos, sugerir } from './reservas.js';
import { carro, cerradas, ponerCarro, reservasDe } from './datos.js';
import { nombreMesas, personas } from './correos.js';
import { $, $$, avisar, diaId, evento } from './comun.js';

const DE_NOCHE = 20 * 60; // desde esta hora la maqueta se ve con las luces prendidas
const form = $('#reserva');
const pide = new URLSearchParams(location.search);
const guardada = carro().para ? null : carro().reserva;
const dias = calendario();

const e = { gente: 4, zona: 'patio', llegada: 21 * 60, ...guardada, zonaElegida: Boolean(guardada), elegida: guardada?.mesas[0] ?? null, mesas: [], lista: [] };
const pedida = Number(pide.get('gente'));
if (pedida >= 1) e.gente = Math.min(Math.round(pedida), REGLAS.gente);
if (pide.get('motivo')) ponerCarro({ motivo: pide.get('motivo') });

const cerrada = (fecha) => Boolean(cerradas()[fecha]);
const conHoras = (fecha) => Object.keys(ZONAS).some((z) => llegadas(fecha, z).length);
const abierta = (fecha) => dias.some((d) => d.fecha === fecha) && !cerrada(fecha) && conHoras(fecha);
e.fecha = [pide.get('fecha'), guardada?.fecha].find((f) => f && dias.some((d) => d.fecha === f && !d.pasada))
  ?? dias.find((d) => !d.pasada && abierta(d.fecha))?.fecha;

// ---------- Calendario ----------
$('#calendario').innerHTML = dias.map((d, i) => {
  const n = Number(d.fecha.slice(8));
  const mes = i === 0 || n === 1 ? `<small>${fechaLarga(d.fecha, { month: 'short' }).slice(0, 3)}</small>` : '';
  const nota = d.fiesta ? ', horario especial' : cerrada(d.fecha) ? ', cerrada para reservas' : '';
  return `<label data-dia="${diaId(d.fecha)}" class="${d.fiesta ? 'fiesta' : ''}${cerrada(d.fecha) ? ' tapada' : ''}">
    <input type="radio" name="fecha" value="${d.fecha}"${d.pasada ? ' disabled' : ''}${d.fecha === e.fecha ? ' checked' : ''} aria-label="${fechaLarga(d.fecha)}${nota}">
    <span>${mes}${n}</span></label>`;
}).join('');

// ---------- Dibujo ----------
const tomadasA = (h) => ocupadas(e.lista, h);
const mesasDe = (zona) => MESAS.filter((m) => m.zona === zona);

/** Deja una hora válida para la zona: la misma si existe, si no la más cercana. */
function acomodarHora(horas) {
  if (!horas.includes(e.llegada)) e.llegada = horas.reduce((a, b) => (Math.abs(b - e.llegada) < Math.abs(a - e.llegada) ? b : a));
}

function pintarZonas() {
  const tomadas = tomadasA(e.llegada);
  $('#zonas').innerHTML = Object.entries(ZONAS).map(([id, z]) => {
    const abre = llegadas(e.fecha, id).length > 0;
    const libres = mesasDe(id).filter((m) => !tomadas.has(m.id)).length;
    const dice = abre ? `${libres} ${libres === 1 ? 'mesa libre' : 'mesas libres'}` : z.soloDisco ? 'Viernes a domingo' : 'Sin horas';
    return `<label><input type="radio" name="zona" value="${id}"${abre ? '' : ' disabled'}${id === e.zona ? ' checked' : ''}><span><b class="grita">${z.nombre}</b><small>${dice}</small></span></label>`;
  }).join('');
}

function pintarHoras(horas) {
  const todas = mesasDe(e.zona).length;
  $('#llegadas').innerHTML = horas.map((h) => {
    const tomadas = tomadasA(h);
    const lleno = mesasDe(e.zona).filter((m) => tomadas.has(m.id)).length / todas;
    const cabe = sugerir(e.zona, e.gente, tomadas);
    return `<label${h === 1440 ? ' class="madrugada"' : ''}><input type="radio" name="llegada" value="${h}"${h === e.llegada ? ' checked' : ''} aria-label="${hhmm(h)}${cabe ? '' : `, sin mesa para ${personas(e.gente)}`}">
      <span class="${cabe ? '' : 'lleno'}"><i style="height:${Math.round(lleno * 100)}%"></i>${hhmm(h)}</span></label>`;
  }).join('');
  const tira = $('#llegadas');
  const actual = $(':checked', tira)?.parentElement;
  if (actual) tira.scrollLeft = actual.offsetLeft - tira.clientWidth / 2 + actual.offsetWidth / 2;
}

const poligono = (puntos) => `<polygon points="${puntos.map((p) => p.join()).join(' ')}"/>`;
function pintarMaqueta() {
  const momento = e.zona === 'disco' || e.llegada >= DE_NOCHE ? 'noche' : 'dia';
  const base = `assets/img/mapa-${e.zona}-${momento}`;
  for (const estado of ['vacia', 'llena']) {
    const img = $(`#maqueta .${estado}`);
    if (img.dataset.base === base) continue;
    img.dataset.base = base;
    img.srcset = `${base}-${estado}-820.webp 820w, ${base}-${estado}-1500.webp 1500w`;
    img.src = `${base}-${estado}-820.webp`;
  }
  const tomadas = tomadasA(e.llegada);
  // Aparece sentada la gente de las mesas tomadas y también tu grupo
  $('#recorte').innerHTML = mesasDe(e.zona).filter((m) => tomadas.has(m.id) || e.mesas.includes(m.id)).map((m) => poligono(m.borde)).join('');
  $('#contorno').innerHTML = e.mesas.map((id) => poligono(mesa(id).aro)).join('');
  $('#mesas').innerHTML = mesasDe(e.zona).map((m) => {
    const toma = tomadas.has(m.id);
    const mia = e.mesas.includes(m.id);
    return `<label class="${toma ? 'tomada' : mia ? 'mia' : ''}" style="left:${m.x}%;top:${m.y}%">
      <input type="radio" name="mesa" value="${m.id}"${toma ? ' disabled' : ''}${m.id === e.mesas[0] ? ' checked' : ''} aria-label="Mesa ${m.id}, ${m.puestos} puestos, ${toma ? 'ocupada' : 'libre'}"><span>${m.id}</span></label>`;
  }).join('');
  const diablo = $('#diablo-mesa');
  const m = e.mesas.length && mesa(e.mesas[0]);
  diablo.hidden = !m;
  if (m && diablo.dataset.mesa !== `${m.id}`) {
    diablo.dataset.mesa = m.id;
    diablo.style.left = `${m.x}%`;
    diablo.style.top = `${m.y}%`;
    diablo.classList.remove('salta');
    void diablo.offsetWidth; // reinicia el salto
    diablo.classList.add('salta');
  }
}

/** Si no hay mesa a esa hora, propone la hora más cercana en la misma zona y otra zona a la misma hora. */
function salidas() {
  const horas = llegadas(e.fecha, e.zona).filter((h) => sugerir(e.zona, e.gente, tomadasA(h)));
  const cerca = horas.sort((a, b) => Math.abs(a - e.llegada) - Math.abs(b - e.llegada))[0];
  const otra = Object.keys(ZONAS).find((z) => z !== e.zona && llegadas(e.fecha, z).includes(e.llegada) && sugerir(z, e.gente, tomadasA(e.llegada)));
  return [
    cerca != null && `<button type="button" class="boton" data-hora="${cerca}">${ZONAS[e.zona].nombre} a las ${hhmm(cerca)}</button>`,
    otra && `<button type="button" class="boton" data-zona="${otra}">${ZONAS[otra].nombre} a las ${hhmm(e.llegada)}</button>`,
  ].filter(Boolean).join('');
}

function pintarResumen() {
  const listo = e.mesas.length > 0;
  $('#resumen').classList.toggle('listo', listo);
  $('#seguir').disabled = $('#sumar').disabled = !listo;
  $('#resumen-cuando').textContent = `${fechaLarga(e.fecha)}${listo ? `, ${hhmm(e.llegada)}` : ''}`;
  const madrugada = e.llegada >= 1440 ? ` Es la madrugada del ${fechaLarga(sumarDias(e.fecha, 1), { weekday: 'long' })}.` : '';
  $('#resumen-que').textContent = listo
    ? `${personas(e.gente)}, ${nombreMesas(e.mesas).toLowerCase()} en ${ZONAS[e.zona].nombre.toLowerCase()} (${puestos(e.mesas)} puestos).${madrugada}`
    : 'Elige una noche, una hora y una mesa libre.';
}

const DICHOS = [
  [1, 'Solo también se carretea.'], [2, 'Dos: cita o cahuín. Las dos sirven.'], [4, 'Mesa lista. Yo llego primero.'], [7, 'El que llega último paga el balde.'],
  [12, 'Avisa quién es el responsable. ¿Nadie? Perfecto.'], [20, 'Eso no es un grupo, es un curso.'], [REGLAS.gente, '¿Dejaron a alguien en la casa?'],
];

async function pintar({ nuevaNoche = false } = {}) {
  const bloqueo = $('#bloqueo');
  form.gente.value = e.gente;
  $$('[data-gente]').forEach((b) => { b.disabled = b.dataset.gente < 0 ? e.gente <= 1 : e.gente >= REGLAS.gente; });
  $('#dicho').textContent = DICHOS.findLast(([n]) => n <= e.gente)[1];
  $('#pagina').dataset.dia = diaId(e.fecha);
  if (nuevaNoche) e.lista = await reservasDe(e.fecha);

  const dia = dias.find((d) => d.fecha === e.fecha);
  const nadie = !abierta(e.fecha);
  $('#salon').classList.toggle('sin-reserva', nadie);
  if (nadie) {
    e.mesas = [];
    const especial = e.fecha.endsWith('12-31');
    bloqueo.innerHTML = especial
      ? `<h2 class="grita">Esa noche es Un Año Más</h2><p>El 31 se entra con entrada, no con reserva de mesa.</p><a class="boton" href="https://www.passline.com/linkpass/harvardbellavista" target="_blank" rel="noopener">Ver entradas en Passline</a>`
      : dia.fiesta
        ? `<h2 class="grita">Horario especial</h2><p>El ${fechaLarga(e.fecha, { day: 'numeric', month: 'long' })} cambia el horario. Confírmalo antes de venir.</p><a class="boton" href="${whatsapp(`Hola Harvard, ¿abren el ${fechaLarga(e.fecha)}?`)}" target="_blank" rel="noopener">Preguntar por WhatsApp</a>`
        : `<h2 class="grita">${cerrada(e.fecha) ? 'Sin reservas esa noche' : 'Por hoy, ya no alcanza'}</h2><p>${cerrada(e.fecha) ? 'El local las cerró.' : 'Se reserva con una hora de anticipación.'} Elige otra noche en el calendario.</p>`;
    pintarResumen();
    return;
  }
  bloqueo.innerHTML = '';
  if (!llegadas(e.fecha, e.zona).length) e.zona = Object.keys(ZONAS).find((z) => llegadas(e.fecha, z).length);
  // Mientras no se haya elegido zona a mano, se parte por una que tenga mesa a esa hora
  if (!e.zonaElegida && !sugerir(e.zona, e.gente, tomadasA(e.llegada))) {
    e.zona = Object.keys(ZONAS).find((z) => llegadas(e.fecha, z).includes(e.llegada) && sugerir(z, e.gente, tomadasA(e.llegada))) ?? e.zona;
  }
  const horas = llegadas(e.fecha, e.zona);
  acomodarHora(horas);
  const tomadas = tomadasA(e.llegada);
  const mismaZona = e.elegida && mesa(e.elegida)?.zona === e.zona;
  e.mesas = (mismaZona && juntar(e.elegida, e.gente, tomadas)) || sugerir(e.zona, e.gente, tomadas) || [];
  if (!e.mesas.length) bloqueo.innerHTML = `<h2 class="grita">Lleno a las ${hhmm(e.llegada)}</h2><p>No queda mesa para ${personas(e.gente)} en ${ZONAS[e.zona].nombre.toLowerCase()}.</p><div>${salidas()}</div>`;
  $('#zona-detalle').textContent = ZONAS[e.zona].detalle;
  pintarZonas();
  pintarHoras(horas);
  pintarMaqueta();
  pintarResumen();
}

// ---------- Cambios ----------
/** Cada cambio vuelve a dibujar la lista; el foco del teclado sigue en la opción marcada. */
async function cambiar(cambio, opciones) {
  const foco = document.activeElement?.name;
  Object.assign(e, cambio);
  await pintar(opciones);
  if (['zona', 'llegada', 'mesa'].includes(foco)) $(`[name=${foco}]:checked`, form)?.focus({ preventScroll: true });
}
form.addEventListener('change', ({ target: { name, value } }) => {
  if (name === 'fecha') cambiar({ fecha: value }, { nuevaNoche: true });
  if (name === 'zona') cambiar({ zona: value, zonaElegida: true });
  if (name === 'llegada') cambiar({ llegada: Number(value) });
  if (name === 'gente') cambiar({ gente: Math.min(REGLAS.gente, Math.max(1, Math.round(Number(value)) || 1)) });
  if (name === 'mesa') {
    const id = Number(value);
    const alcanza = juntar(id, e.gente, tomadasA(e.llegada));
    if (!alcanza) avisar(`Desde la mesa ${id} no alcanza para ${personas(e.gente)}`);
    cambiar({ elegida: alcanza ? id : e.elegida });
  }
});
form.addEventListener('click', ({ target }) => {
  const b = target.closest('button');
  if (b?.dataset.gente) cambiar({ gente: Math.min(REGLAS.gente, Math.max(1, e.gente + Number(b.dataset.gente))) });
  if (b?.dataset.hora) cambiar({ llegada: Number(b.dataset.hora) });
  if (b?.dataset.zona) cambiar({ zona: b.dataset.zona, zonaElegida: true });
});
form.addEventListener('submit', (ev) => {
  ev.preventDefault();
  if (!e.mesas.length) return;
  const { fecha, llegada, zona, mesas, gente } = e;
  ponerCarro({ reserva: { fecha, llegada, zona, mesas, gente }, para: null });
  evento('select_content', { content_type: 'mesa', content_id: zona });
  location.href = ev.submitter?.id === 'sumar' ? 'carta.html' : 'pagar.html';
});
$('#muchos').href = whatsapp('Hola Harvard, somos más de 30 y queremos celebrar allá. ¿Cómo lo hacemos?');

if (!e.fecha) $('#salon').innerHTML = '<p>No hay noches abiertas en el calendario. Escríbenos por WhatsApp.</p>';
else pintar({ nuevaNoche: true });
