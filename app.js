import { DIAS, diaDe, estado, hhmm, nocheEnCurso, sumarDias } from './horario.js';
import { esc, pesos, whatsapp } from './local.js';
import { REGLAS } from './reservas.js';
import { carro, catalogo, escribir, producto } from './datos.js';
import { $, $$, evento, tarjeta } from './comun.js';

const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- Hoy: el día manda el color, el disfraz del diablito y las promos ----------
// Las promos que se venden salen del catálogo, con el precio que esté puesto en el panel
const promo = (id) => { const { nombre, precio, detalle, vale } = producto(id); return [nombre, precio, `${detalle}, de ${hhmm(vale.desde)} a ${hhmm(vale.hasta)}`, 'carta.html?tipo=Promos']; };
const CHELA = promo('chela-infinita');
const CINCO = promo('cinco-tragos');
const HAPPY = ['Tragos desde', 3000, 'Happy hour de 15:30 a 19:00'];
const NOCHES = {
  lun: { promos: [CHELA, CINCO], frases: ['Es lunes. Una y nos vamos.', 'Mañana entro a las 8. ¿Y?', 'No me hables fuerte, que recién es lunes.'] },
  mar: { promos: [CHELA, CINCO], frases: ['Martes: ni te cases ni te embarques. Tómate un schop.', 'Son los lentes. Yo no lloré.', 'Hoy no iba a salir. Hoy.'] },
  mie: { promos: [CHELA, CINCO], frases: ['Mitad de semana, tragos a mitad de precio.', '¿Terraza? Terraza.', 'Con micheladas no hay tristeza.'] },
  jue: { promos: [CHELA, CINCO], frases: ['Hoy es viernes chico.', 'Mañana es viernes, o sea que hoy también.', 'Si tienes estrés, tómate tres.'] },
  vie: { promos: [HAPPY], entradas: true, frases: ['Avisa en la casa que no llegas.', 'Pon perreo o me enojo.', '¿Cómo que "un ratito"?'] },
  sab: { promos: [HAPPY], entradas: true, show: 'Show en vivo en la pista central', frases: ['Hoy brillo yo.', 'Si le das un beso a alguien, avísame.', 'Baila cerca. Doy suerte.'] },
  dom: { promos: [HAPPY], entradas: true, show: 'Domingo de despecho, con show en vivo', frases: ['Vine a cantarle a mi ex.', 'No estoy llorando, es el merkén.', 'Mañana es lunes. No me lo recuerdes.'] },
};

const hoy = $('#hoy');
const globo = $('#globo');
const ahora = estado();
const noche = nocheEnCurso().fecha;
let vuelta = 0;
let diablo = null;

function verDia(indice) {
  const d = DIAS[indice];
  const n = NOCHES[d.id];
  const esHoy = indice === ahora.dia;
  hoy.dataset.dia = d.id;
  vuelta = 0;
  globo.textContent = n.frases[0];
  $('#dia-nombre').textContent = esHoy ? `Hoy ${d.nombre.toLowerCase()}` : d.nombre;
  $('#dia-estado').textContent = esHoy ? ahora.texto : `De ${hhmm(d.abre)} a ${hhmm(d.cierra)}`;
  $('#dia-donde').textContent = n.show ?? (d.disco ? 'Terraza y disco' : 'Terraza todo el día');
  $('#dia-entrada').hidden = !n.entradas;
  $('#promos').innerHTML = n.promos
    .map(([que, precio, cuando, va]) => {
      const dentro = `<span>${esc(que)}</span><b>${pesos(precio)}</b><small>${esc(cuando)}</small>`;
      return `<li>${va ? `<a href="${va}">${dentro}</a>` : dentro}</li>`;
    }).join('');
  const proxima = sumarDias(noche, (indice - diaDe(noche) + 7) % 7);
  $('#dia-reserva').href = `reservas.html?fecha=${proxima}`;
  $('#dia-reserva').textContent = esHoy ? 'Reservar para hoy' : `Reservar el ${d.nombre.toLowerCase()}`;
  diablo?.dia(d.id);
}

$('#dias').innerHTML = [1, 2, 3, 4, 5, 6, 0].map((i) => {
  const { nombre } = DIAS[i];
  return `<label><input type="radio" name="dia" value="${i}"${i === ahora.dia ? ' checked' : ''}>
    <span><i>${nombre.slice(0, 3)}</i><em>${nombre}</em></span></label>`;
}).join('');
$('#dias').addEventListener('change', (e) => verDia(Number(e.target.value)));

$('#diablo').addEventListener('click', () => {
  const { frases } = NOCHES[hoy.dataset.dia];
  vuelta = (vuelta + 1) % frases.length;
  globo.textContent = frases[vuelta];
  diablo?.molestar();
});

import('./diablito.js')
  .then(({ crearDiablito }) => {
    diablo = crearDiablito($('#diablo canvas'), { quieto });
    diablo.dia(hoy.dataset.dia);
    $('#diablo').classList.add('vivo');
  })
  .catch((e) => console.warn('Sin 3D, queda la imagen fija del diablito:', e));

verDia(ahora.dia);

// ---------- Año nuevo: la sección desaparece sola cuando pasa ----------
const medianoche = new Date('2027-01-01T00:00:00-03:00');
function cuenta() {
  const min = Math.floor((medianoche - Date.now()) / 60000);
  if (min <= 0) { $('#anonuevo').hidden = true; return; }
  const partes = [[Math.floor(min / 1440), 'día', 'días'], [Math.floor(min / 60) % 24, 'hora', 'horas'], [min % 60, 'minuto', 'minutos']];
  $('#cuenta').innerHTML = partes.map(([n, uno, mas]) => `<li><b>${n}</b> ${n === 1 ? uno : mas}</li>`).join('');
}
cuenta();
setInterval(cuenta, 30000);

// ---------- Una noche, hora por hora ----------
$('#horas').addEventListener('change', (e) => {
  $$('#local [data-hora]').forEach((el) => el.classList.toggle('va', el.dataset.hora === e.target.value));
});

// ---------- Destacados de la carta ----------
function pintarDestacados() {
  const { lineas, reserva } = carro();
  const lista = catalogo();
  $('#destacados').innerHTML = ['havana', 'balde-corona', 'm-mexican', 'cinco-tragos', 'jw-negro'].map((id) => lista.find((p) => p.id === id))
    .filter((p) => p.estado !== 'Oculto').map((p) => tarjeta(p, lineas[p.id] ?? 0, reserva)).join('');
}
document.addEventListener('carro', pintarDestacados);
addEventListener('storage', pintarDestacados);
pintarDestacados();

// ---------- Celebraciones: el formulario lleva a las mesas libres de esa noche ----------
const { fecha } = $('#celebrar');
fecha.min = noche;
fecha.max = sumarDias(noche, REGLAS.semanas * 7 - 7);

// ---------- Contacto ----------
const contacto = $('#contacto');
contacto.addEventListener('submit', (e) => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(contacto));
  const listo = $('#contacto-listo');
  const salio = escribir(d);
  listo.innerHTML = salio
    ? `Mensaje guardado, ${esc(d.nombre.trim())}. Es una demostración: para que llegue de verdad, <a href="${esc(whatsapp(`Hola Harvard, soy ${d.nombre.trim()}. ${d.motivo}: ${d.mensaje}`))}" target="_blank" rel="noopener">mándalo por WhatsApp</a>.`
    : 'No se pudo guardar en este navegador. Escríbenos por WhatsApp al +56 9 3241 8702.';
  listo.hidden = false;
  if (salio) { contacto.reset(); evento('generate_lead', { lead_source: d.motivo }); }
});

// ---------- Horario de la semana ----------
$('#semana').innerHTML = [1, 2, 3, 4, 5, 6, 0].map((i) => {
  const d = DIAS[i];
  return `<tr${i === ahora.dia ? ' class="es-hoy"' : ''}><th scope="row">${d.nombre}</th><td>${hhmm(d.abre)} a ${hhmm(d.cierra)}</td><td>${d.disco ? 'Terraza y disco' : 'Terraza'}</td></tr>`;
}).join('');
