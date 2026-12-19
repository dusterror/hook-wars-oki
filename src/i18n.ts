import { WORDS, type Lang } from './content';

const EN = {
  tagline: 'A language lesson you answer with a hook. Say the word and your cat grabs it. Dodge the Professor, or lose a heart!',
  voice: 'Start with my voice', tap: 'Start without a mic', lesson: 'Lesson',
  iLearn: 'I want to learn', level0: 'Beginner', level1: 'Intermediate', level2: 'Advanced', menu: 'Language and level', nextLevel: 'Next level', match: 'Hook the matching word',
  about0: 'Things you can see, short phrases', about1: 'Travel, feelings and actions, longer phrases', about2: 'Abstract words, long phrases, some by ear',
  fine: 'Slide your finger, or press A and D, to dodge the Professor. Your browser may send speech to its provider to recognise it.',
  learn: 'New word', listen: 'Listen and hook what you hear', translate: 'Hook the translation', dictate: 'Listen and hook the phrase in order', fill: 'Hook the missing word', build: 'Hook the words in order',
  right: 'Correct!', wrong: 'Not quite', answer: 'Answer:', next: 'Next word:', fast: 'fast!',
  dodge: 'DODGE!', missed: 'Missed! Aim closer', bomb: 'BOOM! −1 ♥', ouch: 'HOOKED! −1 ♥', heal: '+1 ♥', rival: 'STUNNED!',
  allow: 'Allow the microphone', listening: 'Say the answer out loud', blocked: 'No mic access. Tap the answer', unsupported: 'No voice in this browser. Tap the answer', tapMode: 'Tap the answer', offline: 'No connection for voice. Tap the answer', wait: 'Listen first…', micTitle: 'Turn on the microphone', micRetry: 'Check again', micSkip: 'Play without voice',
  micIos: 'Tap the button beside the site address, open Website Settings and allow the Microphone. Also check that Dictation is on in Settings → General → Keyboard.', micAndroid: 'Tap the icon to the left of the site address, open Permissions and allow the Microphone.', micDesktop: 'Click the icon to the left of the site address and allow the Microphone.',
  micMissing: 'No microphone found. Connect one and check again.', micBrowser: 'This browser cannot recognise speech. Open the link in Chrome or Safari, not inside Telegram or Instagram.', heard: 'Heard:', nolang: 'No voice input for this language. Tap',
  over: 'Out of hearts', done: 'Lesson complete!', beat: 'You beat', leads: 'is still ahead:', accuracy: 'accuracy', time: 'time',
  learned: 'Words from this lesson', name: 'Your name', share: 'Challenge a friend', copied: 'Link copied!', again: 'Try again', nextLesson: 'Next lesson', oki: 'Keep learning in Oki', okiMock: 'Demo: will open these words in Oki', target: 'To beat:', scored: 'scored', dare: 'Can you beat that?',
  message: 'My score in the hook lesson:', failed: 'The game could not load. Please refresh the page.', repeat: 'Play the sound again',
};
export type Strings = typeof EN;
const RU: Strings = {
  tagline: 'Урок языка, где отвечаешь крюком. Скажи слово, и кот его притянет. Уворачивайся от Профессора, иначе теряешь сердце!',
  voice: 'Начать с голосом', tap: 'Начать без микрофона', lesson: 'Урок',
  iLearn: 'Я учу', level0: 'Начинающий', level1: 'Средний', level2: 'Продвинутый', menu: 'Язык и уровень', nextLevel: 'Следующий уровень', match: 'Поймай подходящее слово',
  about0: 'Простые слова с картинками, короткие фразы', about1: 'Дорога, чувства и действия, фразы длиннее', about2: 'Сложные слова, длинные фразы, диктант',
  fine: 'Веди пальцем или жми A и D, чтобы увернуться от Профессора. Браузер может отправлять речь своему провайдеру для распознавания.',
  learn: 'Новое слово', listen: 'Послушай и поймай', translate: 'Поймай перевод', fill: 'Поймай пропущенное слово', build: 'Собери фразу по порядку', dictate: 'Послушай и собери фразу',
  right: 'Правильно!', wrong: 'Неверно', answer: 'Ответ:', next: 'Следующее слово:', fast: 'быстро!',
  dodge: 'УВОРАЧИВАЙСЯ!', missed: 'Мимо! Целься ближе', bomb: 'БАБАХ! −1 ♥', ouch: 'ПОЙМАЛИ! −1 ♥', heal: '+1 ♥', rival: 'ОГЛУШЁН!',
  allow: 'Разреши микрофон', listening: 'Скажи ответ вслух', blocked: 'Нет микрофона. Жми на ответ', unsupported: 'Тут нет голоса. Жми на ответ', tapMode: 'Жми на правильный ответ', offline: 'Нет связи для голоса. Жми на ответ', wait: 'Сначала послушай…', micTitle: 'Включи микрофон', micRetry: 'Проверить снова', micSkip: 'Играть без голоса',
  micIos: 'Нажми на кнопку рядом с адресом сайта, открой «Настройки веб-сайта» и разреши микрофон. Ещё проверь, что включена диктовка: Настройки → Основные → Клавиатура.', micAndroid: 'Нажми на значок слева от адреса сайта, открой «Разрешения» и разреши микрофон.', micDesktop: 'Нажми на значок слева от адреса сайта и разреши микрофон.',
  micMissing: 'Микрофон не найден. Подключи его и проверь снова.', micBrowser: 'Этот браузер не умеет распознавать речь. Открой ссылку в Chrome или Safari, а не внутри Telegram или Instagram.', heard: 'Слышу:', nolang: 'Голос для языка недоступен. Жми',
  over: 'Сердца кончились', done: 'Урок пройден!', beat: 'Рекорд побит:', leads: 'пока впереди:', accuracy: 'точность', time: 'время',
  learned: 'Слова этого урока', name: 'Твоё имя', share: 'Бросить вызов другу', copied: 'Ссылка скопирована!', again: 'Ещё раз', nextLesson: 'Следующий урок', oki: 'Учить дальше в Oki', okiMock: 'Демо: откроет эти слова в Oki', target: 'Побей:', scored: '— рекорд', dare: 'Сможешь больше?',
  message: 'Мой результат в уроке с крюком:', failed: 'Игра не загрузилась. Обнови страницу.', repeat: 'Прослушать ещё раз',
};
const asked = new URLSearchParams(location.search).get('lang') ?? navigator.language;
export const ui = asked.toLowerCase().startsWith('ru') ? 'ru' : 'en';
export const t: Strings = ui === 'ru' ? RU : EN;
/** Meaning in the interface language; empty when that is the language being learned. */
export const meaning = (word: string, learning: Lang): string => (ui === learning ? '' : (WORDS[word]?.name[ui] ?? ''));
export const phraseMeaning = (word: string, learning: Lang): string => (ui === learning ? '' : WORDS[word]!.phrase[ui]);
/** What the word means: a translation, or a short English explanation when there is nothing to translate into. */
export const explain = (word: string, learning: Lang): string => meaning(word, learning) || WORDS[word]!.clue;
