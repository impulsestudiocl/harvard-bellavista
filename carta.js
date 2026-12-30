// Carta publicada por Harvard (marea.pro/harvardbellavista). Para cambiar un precio, se edita solo aquí.
export const MICHELADAS = [
  ['michelada', 'Michelada', 'Limón, sal y merkén'],
  ['chilena', 'Chilena', 'Limón, sal, tabasco y merkén'],
  ['mexican', 'The Real Mexican', 'Clamato, limón, salsa Maggi, salsa Valentina, tajín y chamoy'],
  ['notansanta', 'No tan santa', 'Jugo de tomate, tabasco, sal, merkén y ají amarillo'],
  ['pasion', 'Pasión Harvard', 'Limón, maracuyá y granadina', 'dulce'],
  ['besomango', 'Beso Mango', 'Limón, pulpa de mango y granadina', 'dulce'],
  ['delacasa', 'De la casa', 'Limón, maracuyá, pulpa de mango y sal'],
  ['maggi', 'Maggi', 'Sal, tajín, limón, salsa Maggi, soya y jugo de tomate'],
  ['chelada', 'Chelada', 'Limón y sal'],
  ['sinculpa', 'Sin culpa', 'Sin alcohol, ármala como quieras'],
  ['misteriosa', 'Misteriosa', 'Nadie te va a decir qué trae'],
];
export const PRECIO_MICHELADA = 3000;

// Promos de lunes a jueves, publicadas en Instagram. Horas en minutos desde las 00:00.
export const PROMOS = {
  'chela-infinita': { nombre: 'Chela infinita', detalle: 'Toda la Becker que puedas', precio: 11990, desde: 960, hasta: 1140 },
  'cinco-tragos': { nombre: '5 tragos', detalle: 'Gin, mojito, margarita, schop o piscola', precio: 14990, desde: 960, hasta: 1260 },
};

// Cada tabla: columnas de precio y filas [nombre, detalle, ...precios]. null = no aplica.
export const CARTA = {
  cervezas: [
    { titulo: 'Schop', cols: ['Valor', 'Jue a sáb desde las 20:00'], filas: [
      ['Schop Becker', '', 2500, 3500], ['Vaso michelado', '', 2500, null], ['Schop chelado', '', 3000, null]] },
    { titulo: 'De litro', cols: ['Valor', 'Jue a sáb desde las 20:00'], filas: [
      ['Royal Guard', '1.000 cc', 5000, 6000], ['Heineken', '1.000 cc', 5000, 6000],
      ['Stella Artois', '1.000 cc', 5000, 6000], ['Budweiser', '1.000 cc', 5000, 6000]] },
    { titulo: 'Botella', cols: ['Valor'], filas: [
      ['Kross', 'Golden, Pils o Stout, 710 cc', 6000], ['Austral Calafate', '500 cc', 6000], ['Kunstmann Torobayo', '500 cc', 6000],
      ['Corona', '330 cc', 4000], ['Budweiser', '330 cc', 4000], ['Stella Artois', '330 cc', 4000],
      ['Mistral Ice', '', 4000], ['Spirit', '', 4000], ['Capel Ice', '', 4000]] },
    { titulo: 'Baldes de 10', cols: ['Valor'], filas: [
      ['Stella Artois', '', 30000], ['Corona', '', 35000], ['Sol', '', 35000], ['Spirit', '', 40000], ['Mistral Ice', '', 40000]] },
  ],
  tragos: [
    { titulo: 'Preparados', cols: ['Valor', 'Happy hour'], filas: [
      ['Mojito tradicional', '', 6000, 3000], ['Mojito sabores', 'Maracuyá, frambuesa o mango', 6000, 3000],
      ['Mojito Spirit', 'Con Mistral Ice, Spirit o Capel Ice', 8000, null], ['Mojito Corona', '', 9000, null],
      ['Mojito XL', '500 cc', 7000, null], ['Piña colada', '', 6000, null],
      ['Daiquiri', 'Tradicional, maracuyá, frambuesa o mango', 5000, 3000], ['Caipirinha', '', 5000, 3000],
      ['Caipiroska', '', 5000, 3000], ['Pisco sour', '', 4000, null], ['Margarita Blue', '', 5000, 3000]] },
    { titulo: 'Más preparados', cols: ['Valor', 'Happy hour'], filas: [
      ['Laguna Azul', '', 5000, 3000], ['Clavo oxidado', '', 7000, null], ['Frambuesa colada', '', 5000, null],
      ['Mango colado', '', 5000, 3000], ['Ramazzotti', '', 6500, 3000], ['Aperol', '', 6500, 3000],
      ['Ruso blanco', '', 6000, null], ['Gin tonic', 'Tanqueray o Beefeater', 8000, null]] },
  ],
  destilados: [
    { titulo: 'Pisco, ron, vodka y tequila', cols: ['Valor', 'Happy hour', 'Botella 700 cc'], filas: [
      ['Alto del Carmen 35°', '', 5000, 3000, 45000], ['Mistral 35°', '', 5000, 3000, 45000],
      ['Havana Club', '', 5500, 3000, 55000], ['Pampero', '', 5500, 3000, 55000], ['Barceló', '', 5500, 3000, 55000],
      ['Santa Teresa', '', 5500, 3000, 55000], ['Absolut Blue', '', 5500, 3000, 55000], ['Absolut Raspberri', '', 5500, 3000, 55000],
      ['Absolut Mango', '', 5500, 3000, 55000], ['Doña Camila', '', 3000, null, 45000]] },
    { titulo: 'Whisky', cols: ['Valor', 'Botella 700 cc'], filas: [
      ["Ballantine's", '', 6000, 50000], ['Johnnie Walker Rojo', '', 6000, 55000], ['Johnnie Walker Negro', '', 7000, 80000],
      ['Chivas Regal', '', 7500, 70000], ["Jack Daniel's N.º 7", '', 7500, 75000], ["Jack Daniel's Honey", '', 7500, 80000],
      ["Jack Daniel's Apple", '', 7500, 80000], ["Buchanan's", '', 7500, 80000], ['Old Parr', '', 7500, 80000]] },
    { titulo: 'Para bajar el trago', cols: ['Valor'], filas: [
      ['Jugos', '', 3500], ['Bebidas', '', 2500], ['Red Bull', '', 4000], ['Bebida grande', '', 10000]] },
  ],
};
