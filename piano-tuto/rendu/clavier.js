// Géométrie du clavier, en mètres. L'arrière des touches est en z = 0, l'avant en z = LONG_BLANCHE.
export const LARG = 0.0235, LONG_BLANCHE = 0.150, LONG_NOIRE = 0.095, HAUT_NOIRE = 0.0115;
const NOIRES = new Set([1, 3, 6, 8, 10]);
const RANG = [0, 0.5, 1, 1.5, 2, 3, 3.5, 4, 4.5, 5, 5.5, 6];
const DECAL = { 1: -0.08, 3: 0.08, 6: -0.1, 8: 0, 10: 0.1 };
export const estNoire = p => NOIRES.has(p % 12);
// Position d'une touche en « nombre de touches blanches » depuis Do0.
export const rang = p => Math.floor(p / 12) * 7 + RANG[p % 12] + (DECAL[p % 12] || 0);
