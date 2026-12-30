// Lo que se pide y se paga por la página. Los precios salen de carta.js, así no quedan escritos dos veces.
import { CARTA, MICHELADAS, PRECIO_MICHELADA, PROMOS } from './carta.js';
import { diaDe, hhmm } from './horario.js';

export const TOPE = 30; // productos que incluye el plan
export const TIPOS = ['Promos', 'Micheladas', 'Baldes', 'Botellas', 'Para mezclar'];
export const ESTADOS = ['Disponible', 'Agotado', 'Oculto'];

export const celda = (tabla, nombre, columna) => `${tabla}|${nombre}|${columna}`;
function deCarta(id, tipo, nombre, detalle, tabla, enTabla, columna = 'Valor') {
  const { cols, filas } = Object.values(CARTA).flat().find((t) => t.titulo === tabla);
  const precio = filas.find(([n]) => n === enTabla)[2 + cols.indexOf(columna)];
  return { id, tipo, nombre, detalle, precio, celda: celda(tabla, enTabla, columna), foto: `assets/img/p-${id}.webp` };
}

const FUERTES = 'Pisco, ron, vodka y tequila';
const BOTELLAS = [
  ['alto', 'Alto del Carmen 35°', 'Pisco'], ['mistral', 'Mistral 35°', 'Pisco'],
  ['havana', 'Havana Club', 'Ron'], ['pampero', 'Pampero', 'Ron'], ['barcelo', 'Barceló', 'Ron'],
  ['absolut', 'Absolut Blue', 'Vodka'],
  ['ballantines', "Ballantine's", 'Whisky'], ['jw-rojo', 'Johnnie Walker Rojo', 'Whisky'],
  ['jw-negro', 'Johnnie Walker Negro', 'Whisky'], ['jack', "Jack Daniel's N.º 7", 'Whisky'],
];
const BALDES = [['stella', 'Stella Artois'], ['corona', 'Corona'], ['sol', 'Sol'], ['spirit', 'Spirit'], ['ice', 'Mistral Ice']];

export const PRODUCTOS = [
  ...Object.entries(PROMOS).map(([id, { nombre, detalle, precio, desde, hasta }]) =>
    ({ id, tipo: 'Promos', nombre, detalle, precio, vale: { dias: [1, 2, 3, 4], desde, hasta }, foto: `assets/img/p-${id}.webp` })),
  ...MICHELADAS.map(([id, nombre, detalle]) =>
    ({ id: `m-${id}`, tipo: 'Micheladas', nombre, detalle, precio: PRECIO_MICHELADA, foto: `assets/img/m-${id}.webp` })),
  ...BALDES.map(([id, n]) => deCarta(`balde-${id}`, 'Baldes', `Balde ${n}`, '10 botellas', 'Baldes de 10', n)),
  ...BOTELLAS.map(([id, n, clase]) => deCarta(id, 'Botellas', n, `${clase}, 700 cc`, clase === 'Whisky' ? 'Whisky' : FUERTES, n, 'Botella 700 cc')),
  deCarta('bebida', 'Para mezclar', 'Bebida grande', 'Para que rinda la botella', 'Para bajar el trago', 'Bebida grande'),
  deCarta('redbull', 'Para mezclar', 'Red Bull', 'Para el que dijo que se iba', 'Para bajar el trago', 'Red Bull'),
];

/** Catálogo con lo que se cambió en el panel: { editados: { id: { precio, nombre, estado } }, nuevos: [producto] }. */
export const conCambios = ({ editados = {}, nuevos = [] } = {}) =>
  [...nuevos, ...PRODUCTOS].map((p) => ({ estado: 'Disponible', ...p, ...editados[p.id] }));

/** Motivo por el que un producto no sirve para esa noche, o ''. Sin fecha todavía no se puede saber. */
export function noVale({ nombre, vale }, fecha, llegada) {
  if (!vale || !fecha) return '';
  if (!vale.dias.includes(diaDe(fecha))) return `${nombre} es solo de lunes a jueves.`;
  return llegada >= vale.hasta ? `${nombre} termina a las ${hhmm(vale.hasta)} y tu llegada es a las ${hhmm(llegada)}.` : '';
}
