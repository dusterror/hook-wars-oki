import type { Lang } from './content';

/** Drawn height of each picture. */
export const HEIGHTS: Readonly<Record<string, number>> = { bread: 177, fish: 201, mushroom: 177, cheese: 165, apple: 177, carrot: 201, banana: 189, book: 177, key: 189 };

/** What recognisers commonly return instead of a word. */
const MISHEARD: Readonly<Record<Lang, Readonly<Record<string, readonly string[]>>>> = {
  en: { bread: ['bred', 'breads', 'brad', 'breath'], fish: ['fishes'], cheese: ['chees', 'cheez'], apple: ['apples'], banana: ['bananas'], carrot: ['carrots', 'karat', 'carat'], book: ['books', 'brook'], key: ['keys', 'kee', 'ki'], mushroom: ['mushrooms'], one: ['1'], a: ['8', 'uh', 'hey'], I: ['eye'], read: ['red'], red: ['read'], ate: ['8', 'eight'], to: ['2', 'two', 'too'], for: ['4', 'four'], no: ['know'], buy: ['by', 'bye'], busy: ['bizzy'], cook: ['cooks', 'cooked'], help: ['helps'], tired: ['tire', 'tires'], train: ['trains'], ticket: ['tickets'], bridge: ['bridges'], avoid: ['avoids'], improve: ['improves', 'improved'], achieve: ['achieves', 'achieved'], truth: ['truths'], decision: ['decisions'], deadline: ['deadlines'], experience: ['experiences'], nine: ['9'], our: ['hour'], told: ['tolled'] },
  es: { pan: ['panes', 'van'], pez: ['pes', 'ves', 'vez', 'peces', 'pescado'], queso: ['quesos', 'beso'], plátano: ['platanos', 'banana'], seta: ['setas', 'zeta', 'ceta'], llave: ['llaves', 'yave'], libro: ['libros'], manzana: ['manzanas'], zanahoria: ['zanahorias'], un: ['1', 'uno'], una: ['1'], vive: ['bibe'], hay: ['ahi', 'ay'], a: ['ah', 'ha'], nueve: ['9'], cocinar: ['cocina'], ayudar: ['ayuda'], comprar: ['compra'], billete: ['billetes'], hoy: ['oy'], ya: ['lla'] },
};
/** Lower case without accents, so "Plátano" and "platano" compare equal. */
export const fold = (s: string): string => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
export const tokens = (text: string): string[] => fold(text).match(/[\p{L}\p{N}]+/gu) ?? [];

/** True when the heard tokens contain the expected word, allowing common mishearings. */
export function isSaid(heard: readonly string[], expected: string, lang: Lang): boolean {
  if (!expected) return false;
  const accepted = [expected, ...(MISHEARD[lang][expected] ?? [])].map(fold);
  return heard.some((t) => accepted.includes(t));
}
