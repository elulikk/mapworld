// MapWorld — editor: tipos compartidos. Los .js con // @ts-check los usan con JSDoc:
//   /** @type {import('./types.ts').MapObject} */
import type { Terrain } from '../terrain.ts';

/** Tipo de objeto del mapa. */
export type ObjType = 'line' | 'stamp' | 'place' | 'label' | 'bldg';

/**
 * Objeto del mapa (trazo, sello, lugar, texto o edificio). Por ahora solo `t` y `k` tienen tipo:
 * el resto de los campos depende del tipo y se tipa con el formato de mundo v2 (Fase 0, punto 3).
 * Los campos que empiezan con _ son cachés de dibujo y no se guardan.
 */
export interface MapObject {
  t: ObjType;
  k?: string;
  [key: string]: any;
}

/** Escala del mapa: mundo (continentes) o pueblo (calles y edificios). */
export type Scale = 'world' | 'town';

/** Estado del mapa abierto (MW.state). */
export interface EditorState {
  w: number;
  h: number;
  skin: string;
  name: string;
  scale: Scale;
  terrain: Terrain;
  objects: MapObject[];
  /** Sube cuando cambian los trazos (invalida cachés de dibujo). */
  lineRev: number;
  /** Metros por unidad del mapa (solo en mapas de lugares reales). */
  mpp?: number | null;
}

/** Archivo .mapworld.json, formato v1. */
export interface MapFileV1 {
  app: 'MapWorld';
  v: 1;
  name: string;
  w: number;
  h: number;
  skin: string;
  scale?: Scale;
  mpp?: number | null;
  /** Grilla de biomas en RLE + base64 (Terrain.encode). */
  terrain: string;
  objects: MapObject[];
}

/** Herramienta del catálogo: grupo (`g`) y, si corresponde, tipo (`k`). */
export interface ToolItem {
  g: string;
  k?: string;
  label: string;
  ico?: string;
}
export interface ToolGroup {
  title: string;
  items: ToolItem[];
}

/** Rango de un deslizador de tamaño. */
export interface SizeSpec {
  min: number;
  max: number;
  step: number;
  label: string;
  fmt: (v: number) => string;
}

/** Punto en coordenadas del mapa; sx, sy: en la pantalla (CSS px). */
export interface MapPt { x: number; y: number; sx: number; sy: number }

/** Gesto en curso con el puntero. */
export type Drag =
  | { type: 'pan'; sx: number; sy: number; ox: number; oy: number }
  | { type: 'line'; pts: number[] }
  | { type: 'paint' | 'sbrush' | 'scatter' | 'bbrush'; last: MapPt }
  | { type: 'move'; obj: MapObject; last: MapPt; hist: boolean }
  | { type: 'erase'; hist: boolean };

/** Estado de la edición que comparten los módulos del editor (E en ctx.js). */
export interface EditState {
  dpr: number;
  /** Objeto elegido. */
  selected: MapObject | null;
  /** Gesto en curso (pintar, trazar, mover, desplazar…). */
  drag: Drag | null;
  /** Posición del puntero en el mapa. */
  cursor: MapPt | null;
  spaceDown: boolean;
  tool: { g: string; k: string };
  /** Ángulo de los textos nuevos (grados). */
  angle: number;
  stampMode: 'single' | 'brush';
}

declare global {
  /** Versión de package.json (la inyecta Vite). */
  const __APP_VERSION__: string;

  interface Window {
    /** Puente del APK de Android (carpeta android/, congelada). */
    AndroidBridge?: { save(base64: string, name: string, mime: string): void };
  }
}
