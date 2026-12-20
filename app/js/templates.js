'use strict';
// MapWorld — plantillas: mundos de arranque completos (estilo, terreno, lugares con nombre, caminos, ríos y detalles).
// Para sumar una plantilla nueva alcanza con agregar un objeto a esta lista.
//   land: 'continent' | 'archi'      bias: { tt: + más cálido/seco, m: + más húmedo, volcano: cantidad }
//   places: lugares a ubicar (en orden de importancia)   names: nombres para esos lugares
//   road / road2: tipos de camino que los unen            rivers: cantidad de ríos
//   scatter: sellos sembrados sobre ciertos biomas        near: cosas cerca de los lugares (asadores, perros…)
(function (MW) {
  MW.TEMPLATES = [
    {
      id: 'reinos', name: 'Reinos del Norte', ico: '🏰', skin: 'pergamino', land: 'continent', bias: {},
      road: 'road', road2: 'trail', rivers: 3,
      places: ['city', 'castle', 'city', 'village', 'village', 'tower', 'port', 'port', 'dot', 'dot', 'ruin', 'cave'],
      names: ['Valdoria', 'Piedraalta', 'Puerto Gris', 'Bosquehondo', 'Rocanegra', 'Aguasclaras', 'Torre del Alba', 'Villaescarcha', 'Hondonada', 'Cardoso', 'Ventisca', 'Robledal'],
      regions: ['Reino de Eldmar', 'Marcas del Norte', 'Tierras Pardas'], seas: ['Mar de las Brumas', 'Golfo Plateado'],
      near: [{ k: 'camp', n: 2 }],
    },
    {
      id: 'piratas', name: 'Islas del Tesoro', ico: '🏴‍☠️', skin: 'aventura', land: 'archi', bias: { tt: 0.25, m: 0.05 },
      road: 'trail', rivers: 1,
      places: ['port', 'port', 'port', 'village', 'cave', 'camp', 'castle', 'village', 'ruin', 'tower'],
      names: ['Bahía Dorada', 'Puerto Ron', 'Refugio Coral', 'Aldea Palmera', 'Cueva del Tesoro', 'Campamento Garfio', 'Fuerte Calavera', 'Caleta Azul', 'Ruinas del Galeón', 'Faro Viejo'],
      regions: ['Isla Calavera', 'Islas del Coral'], seas: ['Mar de los Bucaneros', 'Arrecife del Sur'],
      scatter: [{ k: 'tree', n: 30, on: ['grass', 'land'] }, { k: 'rocks', n: 8, on: ['land', 'grass', 'desert'] }],
      near: [{ k: 'grill', n: 2 }, { k: 'dog', n: 2 }],
    },
    {
      id: 'japon', name: 'Archipiélago del Sol', ico: '⛩️', skin: 'japones', land: 'archi', bias: { m: 0.08, tt: -0.03 },
      road: 'road', rivers: 2,
      places: ['pagoda', 'castle', 'pagoda', 'temple', 'village', 'village', 'port', 'port', 'dot', 'tower'],
      names: ['Kawashima', 'Yamabe', 'Minato', 'Hanazono', 'Kurogane', 'Tsukiyama', 'Aokaze', 'Shirasagi', 'Momiji', 'Kiri'],
      regions: ['Provincia de Aokaze', 'Tierras del Sol Naciente'], seas: ['Mar del Este', 'Bahía de las Grullas'],
      scatter: [{ k: 'sakura', n: 45, on: ['grass', 'land'] }],
    },
    {
      id: 'oeste', name: 'Territorio Salvaje', ico: '🤠', skin: 'oeste', land: 'continent', bias: { tt: 0.35, m: -0.1 },
      road: 'road', road2: 'highway', rivers: 2,
      places: ['village', 'city', 'village', 'camp', 'camp', 'cave', 'ruin', 'tower', 'dot', 'dot'],
      names: ['Polvo Seco', 'San Cactus', 'Rancho Cuervo', 'Campamento Mula', 'Paso del Muerto', 'Mina del Diablo', 'Misión Vieja', 'Fuerte Coyote', 'Ojo de Agua', 'Las Espuelas'],
      regions: ['Territorio de Arenas Rojas', 'Cañón del Buitre'], seas: ['Lago Turquesa'],
      scatter: [{ k: 'cactus', n: 60, on: ['desert', 'waste', 'land'] }, { k: 'rocks', n: 15, on: ['desert', 'waste'] }],
      near: [{ k: 'grill', n: 4 }, { k: 'dog', n: 4 }],
    },
    {
      id: 'neon', name: 'Neo-Áurea 2099', ico: '🌃', skin: 'cyberpunk', land: 'continent', bias: { m: -0.06 },
      road: 'highway', road2: 'road', rivers: 1,
      places: ['city', 'city', 'city', 'tower', 'tower', 'port', 'castle', 'ruin', 'dot', 'dot', 'dot'],
      names: ['Distrito Neón', 'Megatorre Zenit', 'Sector 7', 'Nodo Delta', 'Torre Eco', 'Puerto Cromo', 'Ciudadela Omega', 'Barrio Chatarra', 'Zona Glitch', 'Mercado Negro', 'Estación Ion'],
      regions: ['Neo-Áurea', 'Páramo Radiactivo'], seas: ['Bahía Tóxica'],
    },
    {
      id: 'ceniza', name: 'Tierras de Ceniza', ico: '🌋', skin: 'oscuro', land: 'continent', bias: { m: -0.14, volcano: 3 },
      road: 'trail', road2: 'road', rivers: 2,
      places: ['castle', 'tower', 'tower', 'ruin', 'ruin', 'cave', 'village', 'dot', 'camp', 'temple'],
      names: ['Fortaleza Umbría', 'Torre Sombría', 'Atalaya Negra', 'Ruinas de Kael', 'Cripta Gris', 'Cueva del Dragón', 'Villa Penumbra', 'Paso Ceniza', 'Campamento Cuervo', 'Santuario Roto'],
      regions: ['Tierras de Ceniza', 'Reino Caído'], seas: ['Mar Muerto'],
      scatter: [{ k: 'rocks', n: 25, on: ['waste', 'land'] }],
    },
    {
      id: 'vapor', name: 'Imperio del Vapor', ico: '⚙️', skin: 'steampunk', land: 'continent', bias: { m: -0.02 },
      road: 'highway', road2: 'road', rivers: 2,
      places: ['city', 'city', 'tower', 'tower', 'port', 'port', 'castle', 'village', 'village', 'dot'],
      names: ['Engranópolis', 'Torre Reloj', 'Fundición Norte', 'Puerto Vapor', 'Muelle Latón', 'Ciudadela Cobre', 'Villa Tuerca', 'Colonia Remache', 'Mirador Pistón', 'Aldea Hollín'],
      regions: ['Imperio del Vapor', 'Minas de Carbón'], seas: ['Mar de Cobre'],
    },
    {
      id: 'pixel', name: 'Aventura 8-bit', ico: '👾', skin: 'pixel', land: 'archi', bias: {}, labelK: 0.62,
      road: 'road', rivers: 2,
      places: ['castle', 'village', 'village', 'cave', 'tower', 'port', 'temple', 'dot', 'camp'],
      names: ['Castillo Real', 'Aldea Inicio', 'Pueblo Musgo', 'Cueva del Jefe', 'Torre Final', 'Puerto Pixel', 'Templo Perdido', 'Granja', 'Campamento'],
      regions: ['Reino 8-Bit'], seas: ['Mar Azul'],
      near: [{ k: 'dog', n: 2 }],
    },
    {
      id: 'moderna', name: 'Isla Moderna', ico: '🏙️', skin: 'moderno', land: 'continent', bias: { m: 0.04 },
      road: 'highway', road2: 'road', rivers: 2,
      places: ['city', 'city', 'village', 'village', 'village', 'port', 'port', 'dot', 'dot', 'dot'],
      names: ['Ciudad Capital', 'Puerto Nuevo', 'Villa Verde', 'Lomas del Sol', 'Costa Azul', 'Bahía Norte', 'San Martín', 'Los Álamos', 'El Mirador', 'Río Claro'],
      regions: ['Provincia Central'], seas: ['Océano del Sur'],
      near: [{ k: 'grill', n: 2 }, { k: 'dog', n: 3 }],
    },
    // --- Mundos de género (originales, al estilo de los grandes juegos de rol y de mundo abierto)
    {
      id: 'nieves', name: 'Provincia de las Nieves Eternas', ico: '❄️', skin: 'pergamino', land: 'continent', bias: { tt: -0.35, m: 0.04 },
      road: 'road', road2: 'trail', rivers: 3,
      places: ['castle', 'city', 'city', 'village', 'village', 'port', 'tower', 'ruin', 'ruin', 'cave', 'temple', 'dot', 'camp'],
      names: ['Hrafnborg', 'Kaldvik', 'Ulfsgard', 'Isbrann', 'Jarnholt', 'Skeljavik', 'Atalaya del Lobo', 'Túmulo de los Reyes', 'Ruinas de Vindhjem', 'Cueva del Aliento Helado', 'Santuario del Cuerno', 'Ormstad', 'Campamento de los Gigantes'],
      regions: ['Provincia de Hjaldmark', 'Marca del Hielo', 'Tundra de Ulfr'], seas: ['Mar de los Témpanos', 'Bahía de Kald'],
      scatter: [{ k: 'pine', n: 40, on: ['snow', 'land', 'forest'] }, { k: 'rocks', n: 12, on: ['snow', 'waste'] }],
      near: [{ k: 'camp', n: 2 }],
    },
    {
      id: 'cazador', name: 'Reinos del Cazador de Monstruos', ico: '🐺', skin: 'oscuro', land: 'continent', bias: { m: 0.12, tt: -0.06 },
      road: 'road', road2: 'trail', rivers: 4,
      places: ['city', 'castle', 'village', 'village', 'village', 'port', 'tower', 'ruin', 'cave', 'camp', 'temple', 'dot'],
      names: ['Velgrad', 'Czarnobór', 'Mglista', 'Zórawin', 'Bagnisko', 'Puerto Krivoles', 'Wronia Wieża', 'Ruinas de Stara Kuźnia', 'Guarida de la Estriga', 'Campamento del Brujo', 'Círculo de Piedras', 'Dziki Bród'],
      regions: ['Reino de Wyzmar', 'Ciénagas de Bagno', 'Ducado del Sur'], seas: ['Mar del Norte Gris', 'Golfo de las Sirenas'],
      scatter: [{ k: 'tree', n: 35, on: ['forest', 'grass', 'land'] }, { k: 'rocks', n: 6, on: ['land', 'waste'] }],
      near: [{ k: 'camp', n: 2 }, { k: 'dog', n: 2 }],
    },
    {
      id: 'soleada', name: 'Costa Soleada', ico: '🌴', skin: 'cyberpunk', land: 'archi', bias: { tt: 0.2, m: 0.06 },
      road: 'highway', road2: 'road', rivers: 1,
      places: ['city', 'city', 'port', 'port', 'village', 'village', 'tower', 'castle', 'dot', 'dot', 'dot'],
      names: ['Downtown Sol', 'Playa Flamenco', 'Marina Coral', 'Puerto Neón', 'Barrio Viejo', 'Cayo Pelícano', 'Torre Palmera', 'Mansión del Capo', 'Aeródromo Sur', 'Muelle 9', 'Isla Estrella'],
      regions: ['Condado de Costa Soleada', 'Los Cayos'], seas: ['Océano Turquesa', 'Bahía de las Lanchas'],
      scatter: [{ k: 'tree', n: 30, on: ['grass', 'land', 'desert'] }],
      near: [{ k: 'grill', n: 3 }, { k: 'dog', n: 3 }],
    },
    {
      id: 'arenas', name: 'Arenas del Sultán', ico: '🏜️', skin: 'aventura', land: 'continent', bias: { tt: 0.5, m: -0.15 },
      road: 'trail', road2: 'road', rivers: 2,
      places: ['city', 'castle', 'temple', 'village', 'village', 'port', 'ruin', 'ruin', 'cave', 'camp', 'tower', 'dot'],
      names: ['Qasr al-Nur', 'Fortaleza de Ámbar', 'Templo del Sol Dormido', 'Oasis Zafiro', 'Wadi Sarab', 'Puerto Especias', 'Ruinas de Iram', 'Necrópolis Roja', 'Cueva de los Mil Ecos', 'Caravana del Halcón', 'Minarete Solitario', 'Pozo de Hama'],
      regions: ['Sultanato de Zahra', 'Mar de Dunas'], seas: ['Golfo de las Perlas'],
      scatter: [{ k: 'cactus', n: 20, on: ['desert', 'waste'] }, { k: 'rocks', n: 20, on: ['desert', 'waste'] }],
      near: [{ k: 'camp', n: 3 }],
    },
  ];
})(window.MW);
