/** Languages that can be learned. Russian is used for translations only. */
export type Lang = 'en' | 'es';
export type Level = 0 | 1 | 2;
type Text = Readonly<Record<Lang | 'ru', string>>;
/** `clue` explains the word in English, for players whose interface is in the language they learn. */
type Entry = { readonly name: Text; readonly phrase: Text; readonly clue: string };
type Lesson = { readonly theme: Readonly<Record<'en' | 'ru', string>>; readonly words: readonly [string, string, string] };

export const LANGS: readonly { readonly id: Lang; readonly name: string; readonly speech: string }[] = [
  { id: 'en', name: 'English', speech: 'en-US' },
  { id: 'es', name: 'Español', speech: 'es-ES' },
];
export const LEVELS: readonly Level[] = [0, 1, 2];
export const LESSONS_PER_LEVEL = 3;

/** Every level has its own words: things you can see, then everyday life, then abstract ideas. */
export const LESSONS: readonly [readonly Lesson[], readonly Lesson[], readonly Lesson[]] = [
  [
    { theme: { en: 'Food', ru: 'Еда' }, words: ['bread', 'fish', 'cheese'] },
    { theme: { en: 'Fruit and vegetables', ru: 'Фрукты и овощи' }, words: ['apple', 'banana', 'carrot'] },
    { theme: { en: 'Things around you', ru: 'Вещи вокруг' }, words: ['book', 'key', 'mushroom'] },
  ],
  [
    { theme: { en: 'On the road', ru: 'В дороге' }, words: ['ticket', 'train', 'bridge'] },
    { theme: { en: 'How people feel', ru: 'Чувства' }, words: ['tired', 'happy', 'busy'] },
    { theme: { en: 'Everyday actions', ru: 'Дела на каждый день' }, words: ['cook', 'help', 'buy'] },
  ],
  [
    { theme: { en: 'Thinking and learning', ru: 'Мысли и учёба' }, words: ['although', 'improve', 'decision'] },
    { theme: { en: 'Work and goals', ru: 'Работа и цели' }, words: ['achieve', 'experience', 'deadline'] },
    { theme: { en: 'Values', ru: 'Ценности' }, words: ['avoid', 'truth', 'freedom'] },
  ],
];
export const wordsOf = (level: Level): readonly string[] => LESSONS[level].flatMap((l) => l.words);
/** Only beginner words are things that can be drawn. */
export const hasArt = (word: string): boolean => wordsOf(0).includes(word);

const entry = (name: readonly [string, string, string], phrase: readonly [string, string, string], clue = ''): Entry => ({
  name: { en: name[0], es: name[1], ru: name[2] },
  phrase: { en: phrase[0], es: phrase[1], ru: phrase[2] },
  clue,
});

/** The word always appears in its dictionary form, and no word repeats inside a phrase. */
export const WORDS: Readonly<Record<string, Entry>> = {
  bread: entry(['bread', 'pan', 'хлеб'], ['we need fresh bread', 'necesitamos pan fresco', 'Нам нужен свежий хлеб']),
  fish: entry(['fish', 'pez', 'рыба'], ['this fish is blue', 'este pez es azul', 'Эта рыба синяя']),
  cheese: entry(['cheese', 'queso', 'сыр'], ['I like this cheese', 'me gusta este queso', 'Мне нравится этот сыр']),
  apple: entry(['apple', 'manzana', 'яблоко'], ['he eats an apple', 'él come una manzana', 'Он ест яблоко']),
  banana: entry(['banana', 'plátano', 'банан'], ['this banana is yellow', 'este plátano es amarillo', 'Этот банан жёлтый']),
  carrot: entry(['carrot', 'zanahoria', 'морковь'], ['this carrot is sweet', 'esta zanahoria es dulce', 'Эта морковь сладкая']),
  book: entry(['book', 'libro', 'книга'], ['this book is mine', 'este libro es mío', 'Эта книга моя']),
  key: entry(['key', 'llave', 'ключ'], ['here is a key', 'aquí hay una llave', 'Здесь есть ключ']),
  mushroom: entry(['mushroom', 'seta', 'гриб'], ['this mushroom is red', 'esta seta es roja', 'Этот гриб красный']),

  ticket: entry(['ticket', 'billete', 'билет'], ['I already have my ticket', 'ya tengo mi billete', 'У меня уже есть билет'], 'you need it to travel'),
  train: entry(['train', 'tren', 'поезд'], ['the train leaves at nine', 'el tren sale a las nueve', 'Поезд отправляется в девять'], 'it runs on rails'),
  bridge: entry(['bridge', 'puente', 'мост'], ['we crossed the old bridge', 'cruzamos el puente viejo', 'Мы перешли старый мост'], 'a road over a river'),
  tired: entry(['tired', 'cansado', 'уставший'], ['I am very tired today', 'hoy estoy muy cansado', 'Сегодня я очень устал'], 'needing some rest'),
  happy: entry(['happy', 'feliz', 'счастливый'], ['my sister looks happy today', 'mi hermana parece feliz hoy', 'Моя сестра сегодня выглядит счастливой'], 'full of joy'),
  busy: entry(['busy', 'ocupado', 'занятой'], ['my boss is always busy', 'mi jefe siempre está ocupado', 'Мой начальник всегда занят'], 'having a lot to do'),
  cook: entry(['cook', 'cocinar', 'готовить еду'], ['my father likes to cook', 'a mi padre le gusta cocinar', 'Мой отец любит готовить'], 'to make a meal'),
  help: entry(['help', 'ayudar', 'помогать'], ['can you help me please', 'me puedes ayudar por favor', 'Можешь мне помочь, пожалуйста'], 'to make it easier for someone'),
  buy: entry(['buy', 'comprar', 'покупать'], ['we have to buy milk', 'tenemos que comprar leche', 'Нам нужно купить молоко'], 'to get it for money'),

  although: entry(['although', 'aunque', 'хотя'], ['we went out although it rained', 'salimos a caminar aunque estaba lloviendo', 'Мы вышли погулять, хотя шёл дождь'], 'in spite of the fact that'),
  improve: entry(['improve', 'mejorar', 'улучшать'], ['reading helps you improve your vocabulary', 'leer ayuda a mejorar tu vocabulario', 'Чтение помогает улучшить словарный запас'], 'to make something better'),
  decision: entry(['decision', 'decisión', 'решение'], ['she still regrets making that decision', 'ella lamenta haber tomado esa decisión', 'Она жалеет, что приняла это решение'], 'a choice you have made'),
  achieve: entry(['achieve', 'lograr', 'достигать'], ['nobody can achieve everything completely alone', 'nadie puede lograr todo completamente solo', 'Никто не может достичь всего в одиночку'], 'to reach a goal'),
  experience: entry(['experience', 'experiencia', 'опыт'], ['this job requires some previous experience', 'este trabajo requiere algo de experiencia', 'Для этой работы нужен некоторый опыт'], 'what you learn by doing'),
  deadline: entry(['deadline', 'plazo', 'срок сдачи'], ['our team almost missed the deadline', 'nuestro equipo casi supera el plazo', 'Наша команда чуть не сорвала срок сдачи'], 'the latest time to finish'),
  avoid: entry(['avoid', 'evitar', 'избегать'], ['try to avoid the same mistakes', 'intenta siempre evitar los mismos errores', 'Старайся избегать тех же ошибок'], 'to stay away from'),
  truth: entry(['truth', 'verdad', 'правда'], ['he finally told everyone the truth', 'por fin les dijo la verdad', 'Он наконец сказал всем правду'], 'what really happened'),
  freedom: entry(['freedom', 'libertad', 'свобода'], ['freedom always comes with great responsibility', 'la libertad siempre exige gran responsabilidad', 'Свобода всегда требует большой ответственности'], 'the right to choose'),
};
