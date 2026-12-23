[![1v1.gg — You vs the world. Silent Fox and Night Owl face off across the globe.](docs/duel-card.jpg)](https://play.1v1gg.workers.dev/)

**[Play 1v1.gg](https://play.1v1gg.workers.dev/)** · [Watch the 18-second demo](docs/demo.mp4) · [Run the examples](#try-it-offline) · [Architecture](#how-a-duel-works)

I built **1v1.gg** so I could send a friend a link and start playing right away. Win a round on reflexes and you might lose the next one trying to draw a perfect circle.

The live game matches you with another player or lets you invite a friend. The first to win three rounds takes the duel. Each round draws from a pool of 34 mini-games.

This repository contains three playable examples adapted from the game. They generate challenges from a shared seed and keep all results in your browser. The multiplayer service runs separately.

## Try it offline

Download the repository, unzip it and open [index.html](index.html) in a browser. No installation or account required.

| Game | Challenge | Time limit |
| --- | --- | ---: |
| Aim Duel | Hit 15 targets. Each new target appears away from the previous one. | 20 s |
| Number Rush | Find 1 through 20 in order on a shuffled board. | 25 s |
| Reaction Time | Tap when the screen turns amber. An early tap ends the round. | 8 s |

Try **Number Rush** twice. Hit **Play again** and the board stays the same. Hit **Shuffle** and the numbers move. In a live duel, this lets two players get an identical board without sending every tile over the network.

The [screen recording](docs/demo.mp4) uses scripted inputs to show all three games. The times in the video are illustrative.

## How a duel works

```mermaid
flowchart LR
  A[Player A] <-->|HTTPS| W[Cloudflare Worker]
  B[Player B] <-->|HTTPS| W
  W <-->|Match state and results| D[(Cloudflare D1)]
  W -->|Round events| R[Durable Object]
  R -->|WebSocket| A
  R -->|WebSocket| B
```

**One seed, two boards.** Both browsers get the same seed and start time. Each browser generates its challenge independently. In Aim Duel, players can hit targets at different speeds and still see the same sequence of positions.

**When a player leaves.** The server records the result and sends an event over a WebSocket. The other browser then fetches the latest match state. If the socket drops, HTTP polling takes over. A player pressing Leave and a sudden loss of connectivity are different events. A silent disconnect can still require a timeout.

## What changed after measuring

| Problem | Change | Before | After |
| --- | --- | ---: | ---: |
| An opponent left during the round intro and the other player kept waiting | Notify the browser through a WebSocket | 4.1 s | 0.23 s |
| Checking the queue repeatedly used extra database queries | Space out queue checks and avoid redundant work | 266 SQL queries | 137 SQL queries |

The first result is a **94% shorter wait** in a local two-browser test of an explicit exit. The second is **48% fewer queries** for one player waiting for 60 seconds with 100 ms of simulated latency. Both measurements come from local tests of the multiplayer service. They do not measure production traffic or capacity.

## Read the code

- [Round rules](src/rounds.js) generate each challenge and handle input, deadlines and false starts.
- [Browser controls](src/demo.js) handle rendering, pointer input and the clock. Reaction time starts on the frame that shows the cue.
- [Tests](test/rounds.test.js) check repeatable rounds, independent progress, deadlines and 1,000 seeds each for targeting and number placement.

Run the suite with Node.js 20 or newer. It uses only built-in modules.

```sh
node --test
```

## Delivery

The live game's GitHub Actions pipeline runs 71 tests and checks migrations against a disposable D1 database before it migrates, deploys and verifies the Worker.

The [example workflow](docs/pages.example.yml) runs the smaller test suite in this repository and packages just the static demo for GitHub Pages. It is an example, disabled by default. To use it in your own repository, enable GitHub Actions as the Pages source, copy the file to `.github/workflows/pages.yml` and run the workflow manually on `main`.

---

Built by [Rayan Zouch](https://github.com/rayanzouch) · [Portfolio](https://portfolio-rayan-zouch.pages.dev/#projects) · [DM Sans license](assets/OFL.txt)
