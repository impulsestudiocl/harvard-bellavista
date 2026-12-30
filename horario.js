// Horario publicado por Harvard en su Instagram (destacado "Horario 2026").
// Minutos desde las 00:00; si pasa de 1440, cierra en la madrugada siguiente. Índice = getDay().
export const DIAS = [
  { id: 'dom', nombre: 'Domingo', abre: 930, cierra: 1680, disco: true },
  { id: 'lun', nombre: 'Lunes', abre: 750, cierra: 1560, disco: false },
  { id: 'mar', nombre: 'Martes', abre: 750, cierra: 1560, disco: false },
  { id: 'mie', nombre: 'Miércoles', abre: 750, cierra: 1560, disco: false },
  { id: 'jue', nombre: 'Jueves', abre: 750, cierra: 1620, disco: false },
  { id: 'vie', nombre: 'Viernes', abre: 750, cierra: 1725, disco: true },
  { id: 'sab', nombre: 'Sábado', abre: 750, cierra: 1725, disco: true },
];

const FIESTAS = ['12-24', '12-25', '12-31', '1-1'];
/** Noches con horario especial, que no se reservan por la página. Recibe 'AAAA-MM-DD'. */
export const esFiesta = (iso) => FIESTAS.includes(iso.slice(5).split('-').map(Number).join('-'));

// Fechas como texto 'AAAA-MM-DD': así el día no se corre según la zona horaria del teléfono.
const alMediodia = (iso) => new Date(`${iso}T12:00:00Z`);
export const diaDe = (iso) => alMediodia(iso).getUTCDay();
export const sumarDias = (iso, n) => new Date(alMediodia(iso).getTime() + n * 864e5).toISOString().slice(0, 10);
export const fechaLarga = (iso, formato = { weekday: 'long', day: 'numeric', month: 'long' }) =>
  alMediodia(iso).toLocaleDateString('es-CL', { ...formato, timeZone: 'UTC' }).replace(',', '');

export const hhmm = (min) =>
  `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

export function enSantiago(fecha) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Santiago', hourCycle: 'h23',
      year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
    }).formatToParts(fecha).map(({ type, value }) => [type, value]),
  );
  return {
    dia: new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay(),
    minuto: p.hour * 60 + Number(p.minute),
    iso: `${p.year}-${p.month.padStart(2, '0')}-${p.day.padStart(2, '0')}`,
  };
}

/** Noche en curso: a la 01:00 del jueves todavía es la noche del miércoles, y su minuto es 1500. */
export function nocheEnCurso(ahora = new Date()) {
  const { dia, minuto, iso } = enSantiago(ahora);
  const sigue = minuto < DIAS[(dia + 6) % 7].cierra - 1440;
  return sigue ? { fecha: sumarDias(iso, -1), minuto: minuto + 1440 } : { fecha: iso, minuto };
}

export function estado(ahora = new Date()) {
  const { dia, minuto, iso } = enSantiago(ahora);
  const noche = diaDe(nocheEnCurso(ahora).fecha);
  if (esFiesta(iso)) {
    return { dia: noche, abierto: null, texto: 'Horario especial de fiestas, confírmalo en Instagram' };
  }
  if (noche === dia && minuto < DIAS[dia].abre) {
    return { dia: noche, abierto: false, texto: `Cerrado, abre a las ${hhmm(DIAS[dia].abre)}` };
  }
  return { dia: noche, abierto: true, texto: `Abierto ahora, cierra a las ${hhmm(DIAS[noche].cierra)}` };
}
