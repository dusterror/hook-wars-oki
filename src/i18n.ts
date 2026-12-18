import { WORDS } from './words';

const EN = {
  tagline: 'A language lesson you answer with a hook. Say the word and your cat grabs it.',
  voice: 'Start with my voice', tap: 'Start without a mic', lesson: 'Lesson',
  rule1: '10 short tasks, 3 new words', rule2: 'A wrong answer costs a heart', rule3: 'Drag the cat to dodge the rival',
  fine: 'Your browser may send speech to its provider to recognise it. Keys: A and D to move.',
  learn: 'New word', listen: 'Listen and hook what you hear', translate: 'Hook the English word', fill: 'Hook the missing word', build: 'Hook the words in order',
  right: 'Correct!', wrong: 'Not quite', answer: 'Answer:', next: 'Next word:', fast: 'fast!',
  dodge: 'DODGE!', missed: 'Missed! Aim closer', granny: 'NOT GRANNY!', ouch: 'HOOKED!', rival: 'RIVAL STUNNED',
  allow: 'Allow the microphone', listening: 'Aim and say the answer', blocked: 'No mic access. Tap the answer', unsupported: 'No voice in this browser. Tap the answer', tapMode: 'Tap the answer', heard: 'Heard:',
  over: 'Out of hearts', done: 'Lesson complete!', beat: 'You beat', leads: 'is still ahead:', accuracy: 'accuracy', time: 'time',
  learned: 'Words from this lesson', name: 'Your name', share: 'Challenge a friend', copied: 'Link copied!', again: 'Try again', nextLesson: 'Next lesson', oki: 'Keep learning in Oki', okiMock: 'Demo: will open these words in Oki', target: 'To beat:', scored: 'scored', dare: 'Can you beat that?',
  message: 'My score in the hook lesson:', failed: 'The game could not load. Please refresh the page.', grannyName: 'granny', repeat: 'Play the sound again',
};
export type Strings = typeof EN;
const RU: Strings = {
  tagline: 'Урок английского, где отвечаешь крюком. Скажи слово, и кот его притянет.',
  voice: 'Начать с голосом', tap: 'Начать без микрофона', lesson: 'Урок',
  rule1: '10 коротких заданий, 3 новых слова', rule2: 'Неверный ответ забирает сердце', rule3: 'Двигай кота и уворачивайся от соперника',
  fine: 'Браузер может отправлять речь своему провайдеру для распознавания. Клавиши A и D двигают кота.',
  learn: 'Новое слово', listen: 'Послушай и поймай', translate: 'Поймай перевод', fill: 'Поймай пропущенное слово', build: 'Собери фразу по порядку',
  right: 'Правильно!', wrong: 'Неверно', answer: 'Ответ:', next: 'Следующее слово:', fast: 'быстро!',
  dodge: 'УВОРАЧИВАЙСЯ!', missed: 'Мимо! Целься ближе', granny: 'ТОЛЬКО НЕ БАБУШКУ!', ouch: 'ПОЙМАЛИ!', rival: 'СОПЕРНИК ОГЛУШЁН',
  allow: 'Разреши микрофон', listening: 'Наведи прицел и скажи ответ', blocked: 'Нет микрофона. Жми на ответ', unsupported: 'Тут нет голоса. Жми на ответ', tapMode: 'Жми на правильный ответ', heard: 'Слышу:',
  over: 'Сердца кончились', done: 'Урок пройден!', beat: 'Рекорд побит:', leads: 'пока впереди:', accuracy: 'точность', time: 'время',
  learned: 'Слова этого урока', name: 'Твоё имя', share: 'Бросить вызов другу', copied: 'Ссылка скопирована!', again: 'Ещё раз', nextLesson: 'Следующий урок', oki: 'Учить дальше в Oki', okiMock: 'Демо: откроет эти слова в Oki', target: 'Побей:', scored: '— рекорд', dare: 'Сможешь больше?',
  message: 'Мой результат в уроке с крюком:', failed: 'Игра не загрузилась. Обнови страницу.', grannyName: 'бабушка', repeat: 'Прослушать ещё раз',
};
const asked = new URLSearchParams(location.search).get('lang') ?? navigator.language;
export const lang = asked.toLowerCase().startsWith('ru') ? 'ru' : 'en';
export const t: Strings = lang === 'ru' ? RU : EN;
/** Russian meaning of a word; empty for the English interface, where the picture carries it. */
export const meaning = (id: string): string => (lang === 'ru' ? (WORDS.find((w) => w.id === id)?.ru ?? '') : '');
