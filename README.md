# Fighter Kite

One button in a thunderstorm. Your kite flies on a single line: **hold** and the tight line shoots it wherever its nose points, **let go** and it spins. Cut the rivals by crossing their lines.

Play it: https://johannesrabauer.github.io/fighter-kite/

*Deutsche Fassung weiter unten.*

## How it works

- **Clouds charge you**, but only while the line is tight. The number at your kite is your charge.
- **When two lines cross, the higher number wins.** Winning costs as much as the loser held. A round badge is weaker than you, a square is even, a red star beats you.
- **Lightning jumps on** to weaker lines nearby. The more charge is left, the further it jumps, and every jump counts more.
- **Full is dangerous.** A ring counts down; let go before it runs out or the storm strikes your own line. Let go in the green end of the ring and it becomes a thunderclap that cuts everything weak around you.
- **Catch falling kites:** five make a spare one.

Eight fronts, each with a new rival or new weather, two of them with a boss. Then the storm goes on with a new rule in every front. After each front you tie one of three parts to your kite. Goals in the logbook open three more kites and five more parts. The daily storm is the same for everybody.

## Controls

| | One player | Two players |
| --- | --- | --- |
| Touch or mouse | anywhere | left half / right half |
| Keyboard | any key | A (left side) / L, Enter or arrows (right side) |

Esc pauses, M mutes (one player). Parts can also be picked with 1, 2, 3.

Two players share one device: **Duel** (first to three; every kite the other one loses is a point) or **Together** (one storm, shared kites).

## Run and test

No build step, no dependencies. Any static server on `public/` works, or:

```
npm start      # http://localhost:4176/fighter-kite/
npm test       # rules, languages, balance
npm run bots   # how bots of different skill fare
```

- `public/js/rules.js` is the whole game without a screen: seeded, 120 steps a second. `rivals.js` holds the minds of the rivals, `content.js` the numbers.
- `tests/bots.mjs` has the bots. With `npm start` running, `await import('/dev/tools/harness.js')` in the browser console lets you jump to a front with `go(5)` and watch a bot with `run(20)`.
- A push to `main` runs the tests and publishes `public/` to GitHub Pages.

---

## Kampfdrachen (Deutsch)

Ein Knopf im Gewitter. Dein Drachen hängt an einer einzigen Schnur: **Halten** strafft sie, und er schießt dorthin, wo seine Nase zeigt. **Loslassen**, und er dreht sich. Kappe die Gegner, indem du ihre Schnüre kreuzt.

- **Wolken laden dich auf**, aber nur mit straffer Schnur. Die Zahl am Drachen ist deine Ladung.
- **Kreuzen sich zwei Schnüre, gewinnt die höhere Zahl.** Der Sieg kostet so viel, wie der Verlierer hatte. Rund ist schwächer als du, eckig ist gleich stark, ein roter Stern schlägt dich.
- **Blitze springen** auf schwächere Schnüre in der Nähe über. Je mehr Ladung übrig ist, desto weiter.
- **Voll ist gefährlich.** Ein Ring läuft ab: Lass vorher los, sonst schlägt es bei dir ein. Lässt du im grünen Ende des Rings los, wird daraus ein Donnerschlag.
- **Fang fallende Drachen:** Fünf ergeben einen Ersatzdrachen.

Steuerung: allein mit Finger, Maus oder beliebiger Taste. Zu zweit linke und rechte Bildschirmhälfte oder die Tasten A und L. Esc macht Pause, M schaltet allein den Ton aus.

Starten mit `npm start`, testen mit `npm test`.
