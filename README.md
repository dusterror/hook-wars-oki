# Oki Hook: say it, hook it

A language lesson you answer with a hook. Say the right word and your cat throws a hook across the river and grabs it.

![Fill in the missing word, build a phrase, lesson result](docs/screens.png)

## Why it brings people in

- **Easy to show:** someone shouts "BREAD!" and a cat hooks a loaf of bread across a river.
- **A challenge link:** finish a lesson, send your score, and your friend plays the same lesson to beat it. No sign-up.
- **A real lesson:** ten short tasks teach three words, from meeting a word to using it in a phrase.

## Languages and levels

Learn English, Spanish, Kazakh or German. Beginners meet each word first. Intermediate skips the introductions and uses longer phrases with an extra word. Advanced adds phrases by ear and a faster rival.

## How a lesson works

| Task | What you do |
| --- | --- |
| New word | See the picture and the word, then hook it |
| Listen | Hear a word, hook the right picture |
| Translate | Hook the translation |
| Fill the gap | Hook the missing word in a sentence |
| Build a phrase | Hook the words in order, sometimes by ear |

Right answers give 10 to 20 XP depending on the level, plus a speed bonus. A wrong answer costs one of three hearts and the task comes back later. The Professor, a raccoon teacher, throws hooks at you, so slide your finger to dodge. Bombs drift on the river: hooking one costs a heart. A spoken answer finds its own target, and on phones without voice you tap big answer buttons.

## What works and what is mocked

- **Works:** voice control, tap control, four languages, three levels, three lessons with nine words, all task types, scoring, challenge links, English and Russian interface (`?lang=en`, `?lang=ru`).
- **Mocked:** the "Keep learning in Oki" button. There are no accounts and progress is not saved.
- **Limits:** the game checks which word you said, not how good your accent is. Voice uses the browser's Web Speech API, which may send audio to the browser's provider. Where it is missing, you play by tapping. Kazakh speech depends on the device: without a Kazakh voice, listening tasks become translation tasks.

## Run it

```sh
npm install
npm run dev
npm test
```

TypeScript, Vite and canvas, with no game engine. `src/world.ts` holds the game rules as pure functions, `src/lesson.ts` the lesson content, `src/render.ts` the drawing and `src/voice.ts` speech recognition. The art is AI-generated.
