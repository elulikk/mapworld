// MapWorld — OpenStreetMap: la parte de la importación que no depende de la pantalla ni del canvas
// (consulta Overpass y clasificación de etiquetas en biomas, caminos e íconos). import.js la usa.
import { clamp } from './util.ts';
import type { KindName } from './terrain.ts';

/** Debajo de este ancho (km) se importa en escala Pueblo. */
export const TOWN_KM = 6;

/** Recuadro en grados. */
export interface Bounds { s: number; w: number; n: number; e: number }
/** Etiquetas de un elemento de OSM. */
export type Tags = Record<string, string | undefined>;
/** Punto [x, y] (ya proyectado al mapa). */
export type LonLat = [number, number];
/** Tramo de línea: lista de puntos. */
export type Chain = LonLat[];
/** [tipo de trazo de MapWorld, grosor] */
export type RoadClass = [string, number];

/** Consulta Overpass para el recuadro b (grados) de km de ancho: más detalle cuanto más chico. */
export function buildQuery(b: Bounds, km: number): string {
  const bb = [b.s, b.w, b.n, b.e].map((v) => v.toFixed(5)).join(',');
  const q: string[] = [];
  const wr = (f: string) => q.push('way' + f + ';', 'relation' + f + ';');
  if (km < TOWN_KM) { // escala Pueblo
    q.push('way["natural"="coastline"];', 'way["waterway"];', 'way["building"];', 'way["highway"];', 'way["barrier"~"^(fence|wall|hedge)$"];');
    wr('["natural"="water"]'); wr('["waterway"="riverbank"]');
    wr('["landuse"~"^(forest|grass|meadow|farmland|orchard|allotments)$"]');
    wr('["natural"~"^(wood|wetland|sand|beach|bare_rock|scree|grassland|heath)$"]');
    wr('["leisure"~"^(park|garden|pitch|swimming_pool)$"]');
    q.push('node["natural"~"^(tree|peak)$"];', 'node["waterway"="waterfall"];', 'node["place"];', 'node["shop"];',
      'node["amenity"~"^(place_of_worship|restaurant|cafe|bar|school|fountain|bench|fuel|ice_cream)$"];',
      'node["tourism"~"^(hotel|guest_house|hostel|chalet|viewpoint|camp_site|attraction|information|museum)$"];',
      'way["tourism"~"^(camp_site|hotel|guest_house|hostel)$"];', 'way["amenity"~"^(place_of_worship|school|restaurant|cafe)$"];');
    return '[out:json][timeout:150][bbox:' + bb + '];(' + q.join('') + ');out geom qt;';
  }
  q.push('way["natural"="coastline"];');
  wr('["natural"="water"]'); wr('["waterway"="riverbank"]'); wr('["natural"="glacier"]');
  q.push('way["waterway"="river"];');
  q.push('node["place"~"^(city|town|sea|ocean|state)$"];', 'node["natural"~"^(peak|volcano)$"];');
  if (km < 160) {
    wr('["landuse"="forest"]'); wr('["natural"="wood"]');
    wr('["natural"~"^(wetland|sand|beach|bare_rock|scree|desert)$"]');
    q.push('way["highway"~"^(motorway|trunk|primary)$"];', 'node["place"="village"];', 'node["natural"="bay"]["name"];');
  }
  if (km < 40) {
    wr('["landuse"~"^(grass|meadow)$"]'); wr('["natural"~"^(grassland|heath)$"]'); wr('["leisure"="park"]');
    q.push('way["highway"~"^(secondary|tertiary)$"];', 'way["waterway"="stream"];', 'node["place"="hamlet"];', 'node["historic"="castle"];');
  }
  if (km < 8) q.push('way["highway"~"^(residential|unclassified|track|path)$"];');
  return '[out:json][timeout:150][bbox:' + bb + '];(' + q.join('') + ');out geom qt;';
}

/** Bioma de un polígono de OSM (o null si no corresponde). */
export function polyClass(t: Tags): KindName | null {
  if (t.natural === 'water' || t.waterway === 'riverbank' || t.leisure === 'swimming_pool') return 'water';
  if (t.leisure === 'pitch' || t.leisure === 'garden' || /^(farmland|orchard|allotments)$/.test(t.landuse || '')) return 'grass';
  if (t.natural === 'glacier') return 'snow';
  if (t.landuse === 'forest' || t.natural === 'wood') return 'forest';
  if (t.natural === 'wetland') return 'swamp';
  if (t.natural === 'sand' || t.natural === 'beach' || t.natural === 'desert') return 'desert';
  if (t.natural === 'bare_rock' || t.natural === 'scree') return 'waste';
  if (t.landuse === 'grass' || t.landuse === 'meadow' || t.natural === 'grassland' || t.natural === 'heath' || t.leisure === 'park') return 'grass';
  return null;
}
/** Tipo de trazo y grosor de un camino en escala Mundo. */
export function roadClass(h: string | undefined): RoadClass {
  if (h === 'motorway' || h === 'trunk') return ['highway', 0.9];
  if (h === 'primary') return ['road', 1.1];
  if (h === 'secondary' || h === 'tertiary') return ['road', 0.8];
  if (h === 'track' || h === 'path') return ['trail', 0.8];
  return ['road', 0.55];
}
// Escala Pueblo: ancho real en metros convertido a píxeles del mapa (mpp = metros por píxel)
export function roadClassTown(t: Tags, mpp: number): RoadClass {
  const h = t.highway || '';
  if (/^(path|footway|steps|cycleway|bridleway|pedestrian|corridor)$/.test(h)) return ['trail', clamp(1.6 / mpp / 1.2, 0.7, 2.2)];
  const m = /^(motorway|trunk|primary)/.test(h) ? 12 : /^(secondary|tertiary)/.test(h) ? 9 : h === 'service' ? 4.5 : h === 'track' ? 4 : 7;
  const px = m / mpp;
  if (t.bridge && t.bridge !== 'no') return ['bridge', clamp(px / 12, 0.5, 3)];
  const unpaved = h === 'track' || /^(unpaved|dirt|gravel|ground|earth|grass|sand|compacted|fine_gravel|pebblestone)$/.test(t.surface || '');
  return unpaved ? ['dirt', clamp(px / 8, 0.4, 3)] : ['street', clamp(px / 9, 0.4, 3)];
}
/** Ícono de MapWorld para un punto de interés de OSM (o null). */
export function poiIcon(t: Tags): string | null {
  if (t.waterway === 'waterfall') return 'waterfall';
  const a = t.amenity, tr = t.tourism;
  if (a === 'place_of_worship') return 'church';
  if (a === 'school') return 'school';
  if (a === 'fountain') return 'fountain';
  if (a === 'bench') return 'bench';
  if (a === 'fuel') return 'car';
  if (/^(restaurant|cafe|bar|ice_cream)$/.test(a || '') || t.shop) return 'store';
  if (/^(hotel|guest_house|hostel|chalet)$/.test(tr || '')) return 'inn';
  if (tr === 'viewpoint') return 'lookout';
  if (tr === 'camp_site') return 'camp';
  if (/^(attraction|information|museum)$/.test(tr || '')) return 'sign';
  return null;
}

// Une tramos que comparten extremos en líneas (o anillos) más largos.
export function joinChains(lines: Chain[], rings?: boolean): Chain[] {
  const key = (p: LonLat) => Math.round(p[0] * 4) + ',' + Math.round(p[1] * 4);
  const pool = lines.filter((l) => l.length >= 2), used = new Uint8Array(pool.length), ends = new Map<string, number[]>();
  const add = (k: string, i: number) => { let a = ends.get(k); if (!a) ends.set(k, (a = [])); a.push(i); };
  pool.forEach((l, i) => { add(key(l[0]), i); add(key(l[l.length - 1]), i); });
  const out: Chain[] = [];
  for (let i = 0; i < pool.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    let chain = pool[i].slice();
    for (let pass = 0; pass < 2; pass++) {
      for (;;) {
        if (rings && chain.length > 2 && key(chain[0]) === key(chain[chain.length - 1])) break;
        const end = chain[chain.length - 1], ek = key(end), cand = ends.get(ek) || [];
        let found = false;
        for (const j of cand) {
          if (used[j]) continue;
          used[j] = 1; found = true;
          const l = pool[j];
          chain = chain.concat(key(l[0]) === ek ? l.slice(1) : l.slice(0, -1).reverse());
          break;
        }
        if (!found) break;
      }
      if (rings) break;
      chain.reverse();
    }
    out.push(chain);
  }
  return out;
}
