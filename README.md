# LearningFunGame

Princess Learning Fun — games to make learning fun! 👑✨

A girl-themed (pinks, purples, princesses, unicorns, rainbows, cute cats)
learning app for young kids, designed for iPhone and iPad with big, icon-based
buttons that don't require reading.

## Game modes

Pick a game from the welcome screen:

- **🦄 Words** — reading flashcards: read a single word, tap the card to flip
  it for a picture + sound hint
- **👸 Sentences** — read a whole short sentence at once, with a picture-clue
  hint button that shows what the sentence means
- **🌈 Counting** — start at a random number between 1 and 99 and count up by
  tapping the number that comes next
- **😺 Math** — basic addition and subtraction (all numbers below 30) with
  emoji counters to help count
- **🧩 Crossword** — kid-sized crossword puzzles (about 5 Across and 5 Down
  clues each) with picture clues and simple kindergarten / first-grade words.
  Tap a square to type with the device's keyboard, tap it again to switch
  between Across and Down, and use 💡 for a letter hint. Every solved answer
  bursts into stars, and every finished puzzle ends with a rainbow, unicorn, or
  princess celebration. Puzzles live in `src/data/crosswords.js`.
- **♞ Chess** — a full game of chess against a beginner-level kitty. Press a
  piece to see lines to every square it can move to, then drag it there (or tap
  the square). Only legal moves are allowed. The 💡 button lights up when there
  is a good capture, check, or checkmate, but only after a short pause to think,
  and never two turns in a row. The **Help Me** switch turns the lines and the 💡
  off for playing without help. Winning ends with a big celebration. 🔄 restarts the match and ✖️ closes it. Rules come from [chess.js](https://github.com/jhlywa/chess.js);
  the kitty's skill level and the hints live in `src/utils/chessBrain.js`.

All games award gold stars, with mini celebrations along the way and a big
animated "Treat Time" reward roughly every few minutes of play.

## Offline / home screen

The app is a PWA. Open it once in Safari while online, then tap
**Share → Add to Home Screen**. After that it works with no internet (a
service worker keeps every file on the device). New versions download
automatically the next time it's opened online.

## Development

```bash
npm install
npm run dev      # local dev server
npm run build    # production build to dist/
```
