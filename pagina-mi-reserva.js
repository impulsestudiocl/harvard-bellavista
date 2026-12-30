// La entrada con su código, lo pagado y los correos. Se llega con ?c=CÓDIGO o buscándolo.
import { fechaLarga, hhmm, nocheEnCurso, sumarDias } from './horario.js';
import { LOCAL, esc, pesos } from './local.js';
import { REGLAS, ZONAS } from './reservas.js';
import { anular, buscar, leer, ponerCarro } from './datos.js';
import { nombreMesas, pago, personas } from './correos.js';
import { $, avisar, diaId, evento } from './comun.js';

const pide = new URLSearchParams(location.search);
const lugar = $('#pagina');

const dato = (que, valor) => `<div><dt>${que}</dt><dd>${valor}</dd></div>`;

function pintar(codigo) {
  const boleta = buscar(codigo);
  $('#buscador').hidden = Boolean(boleta);
  $('#error').hidden = Boolean(boleta) || !codigo;
  if (!boleta) return;
  const { reserva: r, pedidos } = boleta;
  const { fecha, estado } = r ?? pedidos[0];
  const viva = r ? r.estado === 'Confirmada' : pedidos.some((p) => p.estado === 'Pagado');
  const porVenir = fecha >= nocheEnCurso().fecha;
  const sirve = viva || r?.estado === 'Llegó';
  lugar.dataset.dia = diaId(fecha);
  lugar.classList.toggle('anulada', estado === 'Anulada' || (!r && !viva));

  const titulo = !viva && r?.estado !== 'Llegó' ? (r?.estado === 'No llegó' ? 'No llegaron a esta' : 'Esta quedó anulada') : pide.has('lista') ? '¡Listo! Nos vemos el' : 'Nos vemos el';
  const madrugada = r?.llegada >= 1440 ? `<p>Ojo: las ${hhmm(r.llegada)} ya son del ${fechaLarga(sumarDias(fecha, 1), { weekday: 'long', day: 'numeric' })}.</p>` : '';
  $('#detalle').innerHTML = `
    <div class="entrada">
      <img class="entrada-diablo" src="assets/img/diablito.webp" width="900" height="760" alt="">
      <div>
        <h1 class="grita"><small>${titulo}</small><span>${fechaLarga(fecha)}</span></h1>
        <dl>${r ? dato('Llegada', hhmm(r.llegada)) + dato('Grupo', personas(r.gente)) + dato(ZONAS[r.zona].nombre, nombreMesas(r.mesas)) + dato('A nombre de', esc(r.nombre))
          : dato('Dónde', 'En la barra') + dato('A nombre de', esc(pedidos[0].nombre))}</dl>
        ${madrugada}
      </div>
      <div class="talon">${sirve ? '<div class="qr" id="qr" aria-hidden="true"></div><p>Muestra este código en la puerta</p>' : '<p>Este código ya no sirve</p>'}<b class="codigo">${esc(codigo)}</b></div>
    </div>
    <div class="acciones">
      ${viva && porVenir ? `
        ${r ? '<button class="boton" type="button" id="calendario">Agregar al calendario</button>' : ''}
        <a class="boton" id="compartir" target="_blank" rel="noopener">Mandar al grupo</a>
        ${r ? '<button class="boton" type="button" id="sumar">Agregar tragos</button>' : ''}
        <a class="boton boton-tinta" href="${LOCAL.mapa}" target="_blank" rel="noopener">Cómo llegar</a>
        <button class="boton boton-tinta" type="button" id="anular">Anular</button>` : '<a class="boton" href="reservas.html">Reservar otra noche</a>'}
    </div>
    <div class="dos">
      ${pedidos.length ? pedidos.map(vale).join('') : `<div class="boleta"><h2>Antes de venir</h2><p>Guardamos la mesa ${REGLAS.espera} minutos desde tu hora de llegada. Traigan carnet: entran solo mayores de 18.</p><p>La reserva es gratis. Lo que consuman se paga allá.</p></div>`}
      ${correo(codigo)}
    </div>`;
  conectar(boleta);
  if (sirve) ponerQr(codigo);
}

/** Comprobante de compra, con los datos que Transbank pide mostrar. */
const vale = (p) => `
  <div class="boleta">
    <h2>${['Por devolver', 'Devuelto'].includes(p.estado) ? 'Lo que habías pagado' : p.reserva ? 'Te espera en la mesa' : 'Lo retiras en la barra'}</h2>
    <ul class="lineas">${p.lineas.map((l) => `<li><b>${l.n} ×</b><div>${esc(l.nombre)}</div><span>${pesos(l.n * l.precio)}</span></li>`).join('')}</ul>
    <p class="total">Total <b>${pesos(p.total)}</b></p>
    <p>${pago(p.pago)}<br>Orden ${p.codigo}, ${new Date(p.creado).toLocaleString('es-CL', { dateStyle: 'medium', timeStyle: 'short', hourCycle: 'h23' })}</p>
    ${p.estado === 'Pagado' ? '' : `<p class="ojo">${p.estado === 'Por devolver' ? 'Devolución pendiente' : p.estado}</p>`}
  </div>`;

function correo(codigo) {
  const ultimo = leer('correos', []).find((c) => c.asunto.includes(codigo));
  if (!ultimo) return '';
  return `<details class="correo-vista"><summary>Ver el correo que te llegaría</summary>
    <p>Para ${esc(ultimo.para)}<br><b>${esc(ultimo.asunto)}</b></p>
    <iframe title="Correo de confirmación" sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox" srcdoc="${esc(ultimo.html)}"></iframe></details>`;
}

async function ponerQr(texto) {
  try {
    const { default: qrcode } = await import('https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/+esm');
    const qr = qrcode(0, 'M');
    qr.addData(texto);
    qr.make();
    $('#qr').innerHTML = qr.createSvgTag({ scalable: true, margin: 0 });
  } catch {
    $('#qr').hidden = true; // sin conexión basta el código escrito
  }
}

/** Evento de calendario con la hora local de Santiago. */
function archivoCalendario({ codigo, fecha, llegada, gente, mesas, zona }) {
  const punto = (min) => `${sumarDias(fecha, Math.floor(min / 1440)).replaceAll('-', '')}T${hhmm(min).replace(':', '')}00`;
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Harvard Bellavista//Reservas//ES', 'BEGIN:VEVENT', `UID:${codigo}@harvardbellavista`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART:${punto(llegada)}`, `DTEND:${punto(llegada + REGLAS.dura)}`,
    `SUMMARY:Harvard Bellavista\\, ${personas(gente)}`, `DESCRIPTION:Código ${codigo}\\, ${nombreMesas(mesas)} en ${ZONAS[zona].nombre}`,
    `LOCATION:${LOCAL.direccion.replaceAll(',', '\\,')}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}

function conectar({ codigo, reserva: r, pedidos }) {
  $('#calendario')?.addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([archivoCalendario(r)], { type: 'text/calendar' }));
    Object.assign(document.createElement('a'), { href: url, download: `harvard-${codigo}.ics` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  const compartir = $('#compartir');
  if (compartir) {
    const texto = r ? `Tenemos mesa en el Harvard el ${fechaLarga(r.fecha)} a las ${hhmm(r.llegada)}. ${nombreMesas(r.mesas)} en ${ZONAS[r.zona].nombre.toLowerCase()}, código ${codigo}. Pío Nono 148. Traigan carnet.`
      : `Dejé pagado un pedido en el Harvard para el ${fechaLarga(pedidos[0].fecha)}. Código ${codigo}, se retira en la barra.`;
    compartir.href = `https://wa.me/?text=${encodeURIComponent(texto)}`;
    compartir.addEventListener('click', () => evento('share', { method: 'whatsapp' }));
  }
  $('#sumar')?.addEventListener('click', () => {
    const { fecha, llegada, zona, mesas, gente } = r;
    ponerCarro({ reserva: { fecha, llegada, zona, mesas, gente }, para: codigo });
    location.href = 'carta.html';
  });
  $('#anular')?.addEventListener('click', async ({ currentTarget: b }) => {
    if (!b.dataset.seguro) { // anular pide un segundo toque
      b.dataset.seguro = 1;
      b.textContent = 'Toca otra vez para anular';
      setTimeout(() => { delete b.dataset.seguro; b.textContent = 'Anular'; }, 4000);
      return;
    }
    const devolver = await anular(codigo);
    pintar(codigo);
    avisar(devolver ? `Anulada. Quedan ${pesos(devolver)} por devolver` : 'Anulada. Soltamos la mesa');
  });
}

$('#buscador').addEventListener('submit', (e) => {
  e.preventDefault();
  const codigo = e.target.codigo.value.trim().toUpperCase();
  history.replaceState(null, '', `?c=${encodeURIComponent(codigo)}`);
  pintar(codigo);
});
const inicial = (pide.get('c') ?? '').trim().toUpperCase();
$('#buscador').codigo.value = inicial;
pintar(inicial);
