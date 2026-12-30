// Datos de contacto, resumen y pago. Webpay es una simulación: no pide tarjeta y no cobra.
import { fechaLarga, nocheEnCurso } from './horario.js';
import { esc, pesos } from './local.js';
import { MOTIVOS, calendario, revisar } from './reservas.js';
import { buscar, carro, catalogo, cerradas, confirmar, guardar, leer, lineasDe, ponerCarro, problemas, reservasDe, total } from './datos.js';
import { $, $$, diaId, evento, lineaMesa, listaPedido } from './comun.js';

const f = $('#datos');
const error = $('#error');
const caja = $('#webpay');
const noches = calendario().filter((d) => !d.pasada && !d.fiesta && !cerradas()[d.fecha]);

// ---------- Datos: se recuerdan los de la última vez, o los de la reserva a la que se le suman productos ----------
const previa = carro().para ? buscar(carro().para)?.reserva : null;
const antes = previa ?? leer('persona', {});
for (const campo of ['nombre', 'fono', 'correo']) f[campo].value = antes[campo] ?? '';
f.motivo.innerHTML = MOTIVOS.map((m) => `<option${m === carro().motivo ? ' selected' : ''}>${m}</option>`).join('');
f.noche.innerHTML = noches.map((d) => `<option value="${d.fecha}">${fechaLarga(d.fecha)}${d.hoy ? ' (hoy)' : ''}</option>`).join('');
if (carro().noche) f.noche.value = carro().noche;

const cita = () => carro().reserva ?? { fecha: f.noche.value };
const fallar = (texto) => { error.textContent = texto; error.hidden = !texto; if (texto) error.scrollIntoView({ block: 'center' }); };

function pintar() {
  const c = carro();
  const lineas = lineasDe(c.lineas);
  const monto = total(lineas);
  const nada = !lineas.length && !c.reserva;
  $('#con-pedido').hidden = nada;
  $('#sin-pedido').hidden = !nada;
  if (nada) return;

  $('#pagina').dataset.dia = diaId(cita().fecha);
  $$('[data-solo=mesa]').forEach((x) => { x.hidden = !c.reserva || Boolean(c.para); });
  $$('[data-solo=barra]').forEach((x) => { x.hidden = Boolean(c.reserva); });
  $('#boton').textContent = monto ? `Pagar ${pesos(monto)} con Webpay` : 'Confirmar reserva';

  const mesa = c.reserva;
  const malas = problemas(lineas, cita());
  const sugeridos = catalogo().filter((p) => ['bebida', 'balde-corona', 'm-pasion', 'havana'].includes(p.id) && p.estado === 'Disponible' && !c.lineas[p.id]).slice(0, 3);
  $('#boleta').innerHTML = `
    ${mesa ? `<div class="pedido-mesa" data-dia="${diaId(mesa.fecha)}"><b class="grita">${fechaLarga(mesa.fecha)}</b><span>${esc(lineaMesa(mesa))}</span>
      ${c.para ? `<small>Se suma a tu reserva ${esc(c.para)}</small>` : '<a href="reservas.html">Cambiar mesa u hora</a>'}</div>`
      : `<div class="pedido-mesa" data-dia="${diaId(cita().fecha)}"><b class="grita">Retiro en la barra</b><span>${fechaLarga(cita().fecha)}</span><a href="reservas.html">Mejor reservar una mesa</a></div>`}
    ${lineas.length ? listaPedido(lineas) : '<p>La reserva es gratis. Lo que consuman se paga allá.</p>'}
    ${malas.map((m) => `<p class="ojo">${esc(m)}</p>`).join('')}
    ${lineas.length ? `<p class="total">Total <b>${pesos(monto)}</b></p>` : ''}
    ${sugeridos.length ? `<div><h2>${lineas.length ? 'Todavía cabe algo más' : '¿Algo esperándolos en la mesa?'}</h2>
      <ul class="tentar">${sugeridos.map((p) => `<li><img src="${esc(p.foto)}" alt="" width="44" height="50"><span>${esc(p.nombre)}<br>${pesos(p.precio)}</span><button type="button" data-agregar="${esc(p.id)}" aria-label="Agregar ${esc(p.nombre)}">Agregar</button></li>`).join('')}</ul></div>` : ''}`;
}
document.addEventListener('carro', pintar);
addEventListener('storage', pintar);
f.noche.addEventListener('change', () => ponerCarro({ noche: f.noche.value }));

const pedido = () => {
  const c = carro();
  const { nombre, fono, correo, motivo, nota } = Object.fromEntries(new FormData(f));
  return {
    reserva: c.para ? null : c.reserva, para: c.para, noche: c.reserva ? null : f.noche.value, lineas: c.lineas,
    persona: { nombre, fono, correo, motivo, nota },
  };
};

async function terminar(pago) {
  const p = pedido();
  const codigo = await confirmar({ ...p, pago });
  guardar('persona', { nombre: p.persona.nombre, fono: p.persona.fono, correo: p.persona.correo });
  if (pago) evento('purchase', { transaction_id: codigo, currency: 'CLP', value: total(lineasDe(p.lineas)) });
  if (p.reserva) evento('generate_lead', { value: p.reserva.gente });
  ponerCarro({ lineas: {}, reserva: null, para: null, noche: null, motivo: null });
  location.href = `mi-reserva.html?c=${codigo}&lista=1`;
}

f.addEventListener('submit', async (e) => {
  e.preventDefault();
  fallar('');
  const p = pedido();
  const lineas = lineasDe(p.lineas);
  // Se revisa antes de abrir el pago, para no cobrar algo que no se puede cumplir
  const [mala] = problemas(lineas, cita());
  if (mala) return fallar(mala);
  if (cita().fecha < nocheEnCurso().fecha) return fallar('Esa noche ya pasó. Elige otra.');
  if (p.reserva) {
    const mal = revisar(p.reserva, await reservasDe(p.reserva.fecha), { cerrada: cerradas()[p.reserva.fecha] });
    if (mal) return fallar(mal);
  }
  if (!lineas.length) return terminar().catch((x) => fallar(x.message));
  $$('.monto', caja).forEach((x) => { x.textContent = pesos(total(lineas)); });
  $('#webpay-boton').textContent = `Pagar ${pesos(total(lineas))}`;
  paso('elige');
  caja.showModal();
  evento('begin_checkout', { currency: 'CLP', value: total(lineas) });
});

// ---------- Webpay simulado ----------
// Aquí se conecta Transbank: un servidor crea la transacción y el navegador se va a la dirección de Webpay que devuelva.
const paso = (cual) => $$('[data-paso]', caja).forEach((x) => { x.hidden = x.dataset.paso !== cual; });
const medios = $('#medios');
medios.addEventListener('change', () => { $('.cuotas', medios).hidden = medios.medio.value !== 'Crédito'; });
medios.addEventListener('submit', async (e) => {
  e.preventDefault();
  const rechazar = e.submitter?.dataset.rechaza != null;
  paso('espera');
  await new Promise((r) => setTimeout(r, 1800));
  if (!caja.open) return; // cerró la ventana mientras esperaba
  if (rechazar) return paso('no');
  const medio = medios.medio.value;
  try {
    await terminar({ medio, cuotas: medio === 'Crédito' ? Number(medios.cuotas.value) : 1, autorizacion: String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e6).padStart(6, '0') });
  } catch (x) {
    caja.close();
    fallar(`${x.message} No se cobró nada.`);
  }
});
caja.addEventListener('click', ({ target }) => {
  if (target.closest('[data-otra]')) paso('elige');
  if (target.closest('[data-salir]')) caja.close();
});

pintar();
