# Influenca

A social fashion game for ProGameStore. Each player styles one character, shoots photos and short silent clips, and posts them to a shared creator feed. Every wardrobe item and prop is available from the start. Choose nails, phones, jewelry, bags, and luxury cars, then set the pose, framing, and Extra level. Enter the rotating daily editorial brief to earn career points and place on the leaderboard.

## Play locally

With Node.js 24 or later:

```sh
npm start
```

Open http://127.0.0.1:4173. The local server stores characters, outfits, media and social activity in `data/game.sqlite`. Open a private window or another browser profile to play as a second creator against the same feed. Player identity is currently tied to a browser session cookie. The seeded creators are fictional.

The studio captures your in-game character. It does not access a camera or microphone. Clip capture uses the browser's MediaRecorder and runs for about three seconds.

## Build and verify

```sh
npm run build
npm test
npm ci
npm run build:worker
npm run dev:worker
```

The Worker runs the same game logic with a SQLite Durable Object and serves the web assets. The cloud build is a dry run. The game uses guest identities and a shared world. The GitHub Actions release deploys the Worker as `proinfluenca` and checks the build SHA served by the PGS domain.

## Artwork

The original seed art in `public/art/` was generated with the built-in image generator.

The prompt called for three independently cropped fashion editorials in a stylized vinyl doll look, with big eyes, chunky accessories, pearlescent materials and a pastel pink and lilac palette.

- `cherry.jpg` shows a cherry-coated creator with heart shades beside a candy-colored grand tourer on a Paris rooftop.
- `gallery.jpg` shows a creator in oversized cobalt tailoring carrying a silver bag through a sculptural gallery.
- `studio.jpg` shows a creator in plum couture with glossy nails and gold jewelry in a lilac dressing room.

Player outfits and scenes are drawn in the browser and captured directly from the game canvas.
