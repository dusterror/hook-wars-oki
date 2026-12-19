# Oki Hook: say it, hook it

A language lesson you answer with a hook. Say the right word, and your cat throws a hook across the river and grabs it.

**Play:** https://hook-wars-oki111111.vercel.app/ (Chrome or Safari, on a phone or a computer)

![Start screen, a new word, a missing word, dodging a bomb, lesson result](docs/screens.png)

## Why it brings people in

- **Easy to show:** someone shouts "BREAD!" and a cat hooks a loaf of bread across a river.
- **A challenge link:** finish a lesson, send your score, and your friend plays the same lesson to beat it. No sign-up.
- **A real lesson:** ten short tasks teach three words, from meeting a word to using it in a phrase.
- **A way into Oki:** the result screen leads to [okilang.app](https://okilang.app).

## How to play

Your voice attacks and your finger defends.

- **Say the answer**, and the hook finds it. Without a microphone, tap the answer.
- **Slide your finger**, or press A and D, to dodge the hooks and bombs of the Professor, a raccoon teacher.
- **Five hearts:** a wrong answer or a hit costs one. Three right answers in a row bring one back.
- **A right answer stops the Professor's attack.**

## Levels

English or Spanish, 27 words. Each level has its own words in three themed lessons.

| Level | Themes | What gets harder |
| --- | --- | --- |
| Beginner | Food; fruit and vegetables; things around you | Pictures and short phrases |
| Intermediate | On the road; how people feel; everyday actions | No pictures, longer phrases, an extra word |
| Advanced | Thinking and learning; work and goals; values | Abstract words, long phrases, dictation, a faster Professor |

Every lesson introduces its words, then asks for them in translations, gaps, phrases and by ear. After the third lesson you move up a level.

## What works and what does not

- **Works:** everything above, plus an English and a Russian interface (`?lang=en`, `?lang=ru`). Your place is saved in the browser.
- **Mocked:** there is no connection to Oki accounts. The Oki button opens the site, but words and XP are not carried over.
- **Limits:** the game checks which word you said, not your accent. Speech recognition is the browser's Web Speech API, which may send audio to the browser's provider.

## Run it

```sh
npm install
npm run dev    # play locally
npm test       # rules, lessons and voice handling
npm run build
```

TypeScript, Vite and canvas, with no game engine.

| File | What it holds |
| --- | --- |
| `src/world.ts` | Game rules as pure functions |
| `src/content.ts`, `src/lesson.ts` | Words, phrases and lesson plans |
| `src/voice.ts`, `src/hearing.ts`, `src/mic.ts` | Speech recognition, the queue of heard words, microphone access |
| `src/render.ts`, `src/audio.ts` | Drawing and sound |
| `src/main.ts` | Screens and input |
| `tools/` | A bot that plays whole lessons in Chrome, and scripts that draw the art |

Most pictures are AI-generated; the Professor and the bomb are drawn as SVG.
