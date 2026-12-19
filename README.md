# Oki Hook: say it, hook it

A language lesson you answer with a hook. Say the right word and your cat throws a hook across the river and grabs it.

![Fill in the missing word, build a phrase, lesson result](docs/screens.png)

## Why it brings people in

- **Easy to show:** someone shouts "BREAD!" and a cat hooks a loaf of bread across a river.
- **A challenge link:** finish a lesson, send your score, and your friend plays the same lesson to beat it. No sign-up.
- **A real lesson:** ten short tasks teach three words, from meeting a word to using it in a phrase.

## Languages and levels

Learn English or Spanish. Each level has its own nine words in three themed lessons. Beginner: things you can see, with pictures. Intermediate: travel, feelings and everyday actions, with longer phrases and an extra word. Advanced: abstract words, long phrases, some by ear, and a faster rival. After the third lesson you move up a level, and the game remembers your place.

## How a lesson works

| Task | What you do |
| --- | --- |
| New word | See the picture and the word, then hook it |
| Listen | Hear a word, hook the right picture |
| Translate | Hook the translation |
| Fill the gap | Hook the missing word in a sentence |
| Build a phrase | Hook the words in order, sometimes by ear |

Right answers give 10 to 20 XP depending on the level, plus a speed bonus. You have five hearts. A wrong answer costs one and the task comes back later; three right answers in a row bring one back. The Professor, a raccoon teacher, throws hooks and bombs at you, and each hit costs a heart, so your voice attacks while your finger dodges. A right answer stops his attack. A spoken answer finds its own target, and on phones you can also tap an answer: the hook aims itself.

## What works and what is mocked

- **Works:** voice control, tap control, two languages, three levels with nine lessons and 27 words, all task types, scoring, challenge links, English and Russian interface (`?lang=en`, `?lang=ru`).
- **Mocked:** the "Keep learning in Oki" button. There are no accounts and progress is not saved.
- **Limits:** the game checks which word you said, not how good your accent is. Voice uses the browser's Web Speech API, which may send audio to the browser's provider. Where it is missing, you play by tapping.

## Run it

```sh
npm install
npm run dev
npm test
```

TypeScript, Vite and canvas, with no game engine. `src/world.ts` holds the game rules as pure functions, `src/lesson.ts` the lesson content, `src/render.ts` the drawing and `src/voice.ts` speech recognition. The art is AI-generated.
