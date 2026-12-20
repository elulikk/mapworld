'use strict';
// MapWorld — mapas de ejemplo: lugares reales (datos de OpenStreetMap, ODbL) que inspiraron mundos de videojuegos.
// Cada uno es un .mapworld.json ya generado en examples/ (se generan con el modo «Mundo real»).
// No se copian mapas de juegos: son los lugares reales, dibujados con los estilos de MapWorld.
(function (MW) {
  MW.EXAMPLES = [
    { id: 'los-angeles', name: 'Los Ángeles', ico: '🌴', skin: 'moderno', desc: 'La ciudad real detrás de Los Santos (GTA San Andreas y GTA V)' },
    { id: 'miami', name: 'Miami', ico: '🌆', skin: 'cyberpunk', desc: 'Playas y bahías que inspiraron Vice City' },
    { id: 'nueva-york', name: 'Nueva York', ico: '🗽', skin: 'moderno', desc: 'La base de Liberty City (GTA III y GTA IV)' },
    { id: 'chicago', name: 'Chicago', ico: '🏙️', skin: 'steampunk', desc: 'La ciudad de Watch Dogs y del Chicago de los gánsteres' },
    { id: 'fiordos', name: 'Fiordos de Noruega', ico: '❄️', skin: 'pergamino', desc: 'Montañas, fiordos y nieve: el paisaje nórdico que inspiró Skyrim' },
    { id: 'skye', name: 'Isla de Skye', ico: '🌊', skin: 'oscuro', desc: 'Islas escocesas como las que inspiraron Skellige (The Witcher 3)' },
    { id: 'masuria', name: 'Lagos de Masuria', ico: '🐺', skin: 'pixel', desc: 'Bosques y lagos de Polonia, la tierra de The Witcher' },
    { id: 'toscana', name: 'Toscana', ico: '🍷', skin: 'pergamino', desc: 'Florencia y Siena, el escenario de Assassin\'s Creed II (y de Toussaint)' },
    { id: 'tsushima', name: 'Isla de Tsushima', ico: '⛩️', skin: 'japones', desc: 'La isla real de Ghost of Tsushima' },
    { id: 'monument-valley', name: 'Monument Valley', ico: '🤠', skin: 'oeste', desc: 'Mesetas y cañones del Lejano Oeste, como en Red Dead Redemption' },
    { id: 'cicladas', name: 'Islas Cícladas', ico: '🏛️', skin: 'aventura', desc: 'El mar Egeo de Assassin\'s Creed Odyssey' },
  ];
})(window.MW);
