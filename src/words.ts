/** `sounds` lists what speech recognition commonly returns for the word. */
export type Word = { readonly id: string; readonly sounds: readonly string[]; readonly height: number; readonly ru: string };

export const WORDS: readonly Word[] = [
  { id: 'bread', sounds: ['bread', 'bred', 'breads', 'brad', 'breath'], height: 177, ru: 'хлеб' },
  { id: 'fish', sounds: ['fish', 'fishes', 'fisch'], height: 201, ru: 'рыба' },
  { id: 'mushroom', sounds: ['mushroom', 'mushrooms', 'mashroom'], height: 177, ru: 'гриб' },
  { id: 'cheese', sounds: ['cheese', 'cheeses', 'chees', 'cheez'], height: 165, ru: 'сыр' },
  { id: 'apple', sounds: ['apple', 'apples', 'appel'], height: 177, ru: 'яблоко' },
  { id: 'carrot', sounds: ['carrot', 'carrots', 'karat', 'carat'], height: 201, ru: 'морковь' },
  { id: 'banana', sounds: ['banana', 'bananas'], height: 189, ru: 'банан' },
  { id: 'book', sounds: ['book', 'books', 'brook'], height: 177, ru: 'книга' },
  { id: 'key', sounds: ['key', 'keys', 'kee', 'ki'], height: 189, ru: 'ключ' },
];
export const GRANNY = 'granny';
export const GRANNY_HEIGHT = 225;

export const tokens = (text: string): string[] => text.toLowerCase().match(/[a-z]+/g) ?? [];

/** True when the heard tokens contain the expected word, allowing common mishearings. */
export function isSaid(heard: readonly string[], expected: string): boolean {
  const word = expected.toLowerCase();
  const sounds = WORDS.find((w) => w.id === word)?.sounds ?? [word];
  return heard.some((t) => sounds.includes(t));
}
