// @ts-check
// MapWorld — punto de entrada. El orden importa: primero las bibliotecas de dibujo,
// después el editor (que publica MW.app) y por último los módulos que lo usan.
import '../css/style.css';
import './util.ts';
import './terrain.ts';
import './skins.js';
import './draw.js';
import './town.js';
import './render.js';
import './templates.js';
import './examples.js';
import './editor/index.js';
import './import.js';
import './props.js';
import { registerSW } from './pwa.js';

registerSW();
