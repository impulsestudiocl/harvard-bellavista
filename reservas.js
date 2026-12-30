// Reglas para reservar mesa. Sin pantalla ni almacenamiento, para probarlas con `node --test`.
import { DIAS, diaDe, esFiesta, nocheEnCurso, sumarDias } from './horario.js';
import { MESAS } from './maqueta.js';

// Valores de ejemplo: el local debe confirmarlos antes de abrir las reservas.
export const REGLAS = {
  paso: 30,       // minutos entre una llegada y la siguiente
  dura: 180,      // minutos que se guarda la mesa
  ultima: 120,    // la última llegada es tantos minutos antes de cerrar
  anticipo: 60,   // para reservar hoy hay que hacerlo con este tiempo
  semanas: 5,     // semanas que muestra el calendario
  gente: 30,      // grupos más grandes se conversan por WhatsApp
  espera: 20,     // minutos que se espera a un grupo atrasado
};

export const ZONAS = {
  patio: { nombre: 'Patio', detalle: 'Al aire libre, con quitasoles y al lado de la barra' },
  terraza: { nombre: 'Terraza', detalle: 'Techada, subiendo la escalera' },
  disco: { nombre: 'Disco', detalle: 'Al borde de la pista', desde: 22 * 60, soloDisco: true },
};
export const mesa = (id) => MESAS.find((m) => m.id === id);
export const puestos = (ids) => ids.reduce((n, id) => n + mesa(id).puestos, 0);

// Mientras la reserva está en uno de estos estados, la mesa está tomada.
const TOMAN_MESA = ['Confirmada', 'Llegó'];

/** Minutos de llegada posibles. Después de medianoche pasan de 1440, porque sigue siendo la misma noche. */
export function llegadas(fecha, zona, ahora = new Date()) {
  const dia = DIAS[diaDe(fecha)];
  const { desde = 0, soloDisco } = ZONAS[zona];
  const hoy = nocheEnCurso(ahora);
  if (fecha < hoy.fecha || esFiesta(fecha) || (soloDisco && !dia.disco)) return [];
  const primera = Math.max(dia.abre, desde, fecha === hoy.fecha ? hoy.minuto + REGLAS.anticipo : 0);
  const lista = [];
  for (let m = Math.ceil(primera / REGLAS.paso) * REGLAS.paso; m <= dia.cierra - REGLAS.ultima; m += REGLAS.paso) lista.push(m);
  return lista;
}

/** Mesas tomadas para alguien que llega en ese minuto y se queda lo que dura una reserva. */
export const ocupadas = (reservas, llegada) =>
  new Set(reservas.filter((r) => TOMAN_MESA.includes(r.estado) && Math.abs(r.llegada - llegada) < REGLAS.dura).flatMap((r) => r.mesas));

const VECINAS = 4.2; // metros entre centros: más que eso, ya no se pueden juntar
/** Metros entre dos mesas. La maqueta se ve en ángulo, por eso el alto pesa distinto que el ancho. */
const metros = (a, b) => Math.hypot((a.x - b.x) * .179, (a.y - b.y) * .25);

/** Parte por la mesa pedida y le va sumando la vecina libre más cercana hasta que cabe el grupo. null si no alcanza. */
export function juntar(id, gente, tomadas) {
  const primera = mesa(id);
  if (!primera || tomadas.has(id)) return null;
  const juntas = [primera];
  let libres = MESAS.filter((m) => m.zona === primera.zona && m.id !== id && !tomadas.has(m.id)).sort((a, b) => metros(a, primera) - metros(b, primera));
  while (puestos(juntas.map((m) => m.id)) < gente) {
    const vecina = libres.find((m) => juntas.some((j) => metros(m, j) <= VECINAS));
    if (!vecina) return null;
    juntas.push(vecina);
    libres = libres.filter((m) => m !== vecina);
  }
  return juntas.map((m) => m.id);
}

/** La opción que ocupa menos mesas y deja menos puestos vacíos. null si la zona está llena para ese grupo. */
export function sugerir(zona, gente, tomadas) {
  const opciones = MESAS.filter((m) => m.zona === zona).map((m) => juntar(m.id, gente, tomadas)).filter(Boolean);
  return opciones.sort((a, b) => a.length - b.length || puestos(a) - puestos(b))[0] ?? null;
}

/** Motivo por el que no se puede tomar la reserva, o '' si está bien. Se revisa otra vez al confirmar. */
export function revisar({ fecha, llegada, zona, mesas, gente }, reservas, { ahora = new Date(), cerrada = false } = {}) {
  if (!Number.isInteger(gente) || gente < 1 || gente > REGLAS.gente) return `Por la página se reserva para 1 a ${REGLAS.gente} personas.`;
  if (cerrada || esFiesta(fecha)) return 'Esa noche no se reserva por la página.';
  if (!ZONAS[zona] || !llegadas(fecha, zona, ahora).includes(llegada)) return 'Esa hora ya no está disponible. Elige otra.';
  if (!mesas.length || mesas.some((id) => mesa(id)?.zona !== zona)) return 'Elige una mesa.';
  const tomadas = ocupadas(reservas, llegada);
  if (mesas.some((id) => tomadas.has(id))) return 'Alguien acaba de tomar esa mesa. Elige otra.';
  return puestos(mesas) < gente ? 'En esa mesa no cabe todo el grupo.' : '';
}

/** Semanas completas de lunes a domingo, desde la semana de la noche en curso. */
export function calendario(ahora = new Date()) {
  const hoy = nocheEnCurso(ahora).fecha;
  const lunes = sumarDias(hoy, -((diaDe(hoy) + 6) % 7));
  return Array.from({ length: REGLAS.semanas * 7 }, (_, i) => {
    const fecha = sumarDias(lunes, i);
    return { fecha, hoy: fecha === hoy, pasada: fecha < hoy, fiesta: esFiesta(fecha) };
  });
}

// ---------- Datos de ejemplo ----------
/** Números al azar que siempre salen iguales para la misma semilla. */
function azar(semilla) {
  let a = semilla;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const LETRAS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // sin 0/O ni 1/I/L, para dictarlo en la puerta
export const nuevoCodigo = (al = Math.random) => `HB-${Array.from({ length: 6 }, () => LETRAS[Math.floor(al() * LETRAS.length)]).join('')}`;

const LLENO = [.18, .1, .1, .12, .16, .26, .3]; // domingo a sábado
const auge = (m) => (m < 1020 ? .35 : m < 1200 ? .7 : m < 1440 ? 1 : .6);
const NOMBRES = ['Camila R.', 'Diego M.', 'Antonia P.', 'Benjamín S.', 'Fernanda L.', 'Joaquín C.', 'Valentina V.', 'Tomás G.', 'Javiera F.', 'Ignacio T.', 'Constanza B.', 'Nicolás H.', 'Catalina O.', 'Vicente A.', 'Martina Z.'];
export const MOTIVOS = ['Nada, porque sí', 'Un cumpleaños', 'Una despedida', 'Una junta de la pega', 'Un aniversario'];

const PEDIDOS = [{ havana: 1, bebida: 1 }, { 'balde-corona': 1 }, { alto: 1, bebida: 1 }, { 'm-pasion': 2, 'm-michelada': 2 }, { 'jw-negro': 1, redbull: 3 }, { 'balde-stella': 2 }];
/** Reservas inventadas para que la demostración no parta vacía. Cada noche tiene siempre las mismas. `pide` es lo que dejaron pagado. */
export function deEjemplo(fecha) {
  const dia = DIAS[diaDe(fecha)];
  const al = azar(Number(fecha.replaceAll('-', '')));
  const uno = (lista) => lista[Math.floor(al() * lista.length)];
  const salida = [];
  if (esFiesta(fecha)) return salida;
  for (const m of MESAS) {
    const { desde = 0, soloDisco } = ZONAS[m.zona];
    if (soloDisco && !dia.disco) continue;
    let llegada = Math.max(dia.abre, desde) + Math.floor(al() * 4) * REGLAS.paso;
    while (llegada <= dia.cierra - REGLAS.ultima) {
      if (al() < LLENO[diaDe(fecha)] * auge(llegada)) {
        const n = salida.length + 1;
        salida.push({
          codigo: nuevoCodigo(al), fecha, llegada, zona: m.zona, mesas: [m.id], gente: Math.max(2, m.puestos - Math.floor(al() * 3)),
          nombre: uno(NOMBRES), fono: `+569000000${String(n).padStart(2, '0')}`, correo: `reserva${n}@example.com`,
          motivo: al() < .5 ? MOTIVOS[0] : uno(MOTIVOS), nota: '', estado: 'Confirmada', ejemplo: true,
          ...(al() < .3 && { pide: uno(PEDIDOS) }),
        });
        llegada += REGLAS.dura + Math.floor(al() * 3) * REGLAS.paso;
      } else llegada += 60;
    }
  }
  return salida.sort((a, b) => a.llegada - b.llegada);
}
