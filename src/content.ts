/** Languages that can be learned. Russian is used for translations only. */
export type Lang = 'en' | 'es' | 'kk' | 'de';
export type Level = 0 | 1 | 2;
type Text = Readonly<Record<Lang | 'ru', string>>;

export const ALL_LANGS: readonly { readonly id: Lang; readonly name: string; readonly speech: string }[] = [
  { id: 'en', name: 'English', speech: 'en-US' },
  { id: 'es', name: 'Español', speech: 'es-ES' },
  { id: 'kk', name: 'Қазақша', speech: 'kk-KZ' },
  { id: 'de', name: 'Deutsch', speech: 'de-DE' },
];
/** Languages offered to players. Kazakh and German stay hidden until their speech is tested by hand. */
const READY: readonly Lang[] = ['en', 'es'];
export const LANGS = ALL_LANGS.filter((l) => READY.includes(l.id));
export const LEVELS: readonly Level[] = [0, 1, 2];
export const LESSONS: readonly (readonly [string, string, string])[] = [
  ['bread', 'fish', 'cheese'],
  ['apple', 'banana', 'carrot'],
  ['book', 'key', 'mushroom'],
];

const row = (en: string, es: string, kk: string, de: string, ru: string): Text => ({ en, es, kk, de, ru });

export const NAMES: Readonly<Record<string, Text>> = {
  bread: row('bread', 'pan', 'нан', 'Brot', 'хлеб'),
  fish: row('fish', 'pez', 'балық', 'Fisch', 'рыба'),
  cheese: row('cheese', 'queso', 'ірімшік', 'Käse', 'сыр'),
  apple: row('apple', 'manzana', 'алма', 'Apfel', 'яблоко'),
  banana: row('banana', 'plátano', 'банан', 'Banane', 'банан'),
  carrot: row('carrot', 'zanahoria', 'сәбіз', 'Karotte', 'морковь'),
  book: row('book', 'libro', 'кітап', 'Buch', 'книга'),
  key: row('key', 'llave', 'кілт', 'Schlüssel', 'ключ'),
  mushroom: row('mushroom', 'seta', 'саңырауқұлақ', 'Pilz', 'гриб'),
};

/** One phrase per level. The noun always appears in its dictionary form, and no word repeats. */
export const PHRASES: Readonly<Record<string, readonly [Text, Text, Text]>> = {
  bread: [
    row('we need fresh bread', 'necesitamos pan fresco', 'бізге жаңа нан керек', 'wir brauchen frisches Brot', 'Нам нужен свежий хлеб'),
    row('I buy bread every day', 'compro pan todos los días', 'мен күнде нан сатып аламын', 'ich kaufe jeden Tag Brot', 'Я покупаю хлеб каждый день'),
    row('my grandmother bakes bread without salt', 'mi abuela hornea pan sin sal', 'әжем тұзсыз нан пісіреді', 'meine Oma backt Brot ohne Salz', 'Моя бабушка печёт хлеб без соли'),
  ],
  fish: [
    row('this fish is blue', 'este pez es azul', 'бұл балық көк', 'dieser Fisch ist blau', 'Эта рыба синяя'),
    row('a big fish lives here', 'aquí vive un pez grande', 'мұнда үлкен балық тұрады', 'hier lebt ein großer Fisch', 'Здесь живёт большая рыба'),
    row('no fish can live without water', 'ningún pez vive sin agua', 'ешбір балық сусыз өмір сүре алмайды', 'kein Fisch kann ohne Wasser leben', 'Ни одна рыба не может жить без воды'),
  ],
  cheese: [
    row('I like this cheese', 'me gusta este queso', 'маған бұл ірімшік ұнайды', 'ich mag diesen Käse', 'Мне нравится этот сыр'),
    row('the mouse found some cheese', 'el ratón encontró queso', 'тышқан ірімшік тауып алды', 'die Maus hat Käse gefunden', 'Мышь нашла сыр'),
    row('this cheese has become too hard', 'este queso se ha puesto duro', 'бұл ірімшік тым қатты болып кетті', 'dieser Käse ist zu hart geworden', 'Этот сыр стал слишком твёрдым'),
  ],
  apple: [
    row('he eats an apple', 'él come una manzana', 'ол алма жейді', 'er isst einen Apfel', 'Он ест яблоко'),
    row('this red apple is sweet', 'esta manzana roja es dulce', 'мына қызыл алма тәтті', 'dieser rote Apfel ist süß', 'Это красное яблоко сладкое'),
    row('an apple fell on my head', 'una manzana cayó sobre mi cabeza', 'менің басыма алма түсіп кетті', 'ein Apfel fiel auf meinen Kopf', 'Яблоко упало мне на голову'),
  ],
  banana: [
    row('this banana is yellow', 'este plátano es amarillo', 'бұл банан сары', 'diese Banane ist gelb', 'Этот банан жёлтый'),
    row('the monkey ate one banana', 'el mono comió un plátano', 'маймыл бір банан жеді', 'der Affe aß eine Banane', 'Обезьяна съела один банан'),
    row('take a banana for the road', 'toma un plátano para el camino', 'жолға бір банан ала кет', 'nimm eine Banane für den Weg', 'Возьми банан в дорогу'),
  ],
  carrot: [
    row('this carrot is sweet', 'esta zanahoria es dulce', 'бұл сәбіз тәтті', 'diese Karotte ist süß', 'Эта морковь сладкая'),
    row('the rabbit eats a carrot', 'el conejo come una zanahoria', 'қоян сәбіз жеп отыр', 'das Kaninchen frisst eine Karotte', 'Кролик ест морковь'),
    row('add a carrot to the soup', 'añade una zanahoria a la sopa', 'сорпаға бір сәбіз қосып жібер', 'gib eine Karotte in die Suppe', 'Добавь морковь в суп'),
  ],
  book: [
    row('this book is mine', 'este libro es mío', 'бұл кітап менікі', 'dieses Buch ist meins', 'Эта книга моя'),
    row('I read a book today', 'hoy leo un libro', 'мен бүгін кітап оқимын', 'ich lese heute ein Buch', 'Сегодня я читаю книгу'),
    row('this book changed my whole life', 'este libro cambió toda mi vida', 'бұл кітап менің өмірімді өзгертті', 'dieses Buch veränderte mein ganzes Leben', 'Эта книга изменила всю мою жизнь'),
  ],
  key: [
    row('here is a key', 'aquí hay una llave', 'мұнда кілт бар', 'hier ist ein Schlüssel', 'Здесь есть ключ'),
    row('this key opens the door', 'esta llave abre la puerta', 'бұл кілт есікті ашады', 'dieser Schlüssel öffnet die Tür', 'Этот ключ открывает дверь'),
    row('someone left a key at home', 'alguien dejó una llave en casa', 'біреу үйде кілт қалдырып кетті', 'jemand ließ einen Schlüssel zu Hause', 'Кто-то оставил ключ дома'),
  ],
  mushroom: [
    row('this mushroom is red', 'esta seta es roja', 'бұл саңырауқұлақ қызыл', 'dieser Pilz ist rot', 'Этот гриб красный'),
    row('we found a big mushroom', 'encontramos una seta grande', 'біз үлкен саңырауқұлақ таптық', 'wir fanden einen großen Pilz', 'Мы нашли большой гриб'),
    row('do not touch a strange mushroom', 'no toques una seta desconocida', 'бейтаныс саңырауқұлақ көрсең оған тиіспе', 'fass keinen fremden Pilz an', 'Не трогай незнакомый гриб'),
  ],
};
