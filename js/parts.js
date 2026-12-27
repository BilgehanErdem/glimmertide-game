// Small helpers shared by the files that build creatures.
import * as THREE from 'three';
import { G } from './models.js';

export const { PI } = Math, GOLD = '#ffd166', BONE = '#f3ead2', INK = '#1d1826', Z = [0, 0, 0];
export const spin = (n, fn) => Array.from({ length: n }, (_, i) => fn(i / n * PI * 2, i)), two = fn => [-1, 1].flatMap(fn);
export const group = (...kids) => { const g = new THREE.Group(); g.add(...kids); return g; };
export const eye = (x, y, z, s = 1, iris = INK, white = '#ffffff') => [[G.ball(0.3 * s, 12, 9), white, [x, y, z]], [G.ball(0.17 * s, 9, 7), iris, [x * 1.02, y, z + 0.19 * s]]];
export const brow = (x, y, z, w, c, s) => [G.box(w, 0.14, 0.16), c, [x, y, z], [0, 0, s * 0.35]];
