# Influenca

A child-friendly fashion game for ProGameStore. Each player styles one character in Profile, shoots editorial photos and short animated clips in Studio, and shares them in a following-only game feed. All public text uses curated choices. No arbitrary media upload, chat or algorithmic For You feed. Every wardrobe item and prop is available from the start. Choose nails, phones, jewelry, bags, and luxury cars, then set the pose, framing, and Extra level. Enter the rotating daily editorial brief to earn career points and place on the leaderboard.

## Play locally

With Node.js 24 or later:

```sh
npm start
```

Open http://127.0.0.1:4173. The local server stores characters, outfits, media and social activity in `data/game.sqlite`. Open a private window or another browser profile to play as a second creator against the same feed. Player identity is currently tied to a browser session cookie. The seeded creators are fictional.

The studio renders your real-time 3D in-game character using Three.js with studio lighting, selectable filters and effects. Shared pictures and three-second animated clips consist of server-validated finite recipes (appearance, pose, light, filter and effect), not uploaded binary media. Old uploaded media remains stored but is not exposed to other players. No camera, microphone, free-text comment, name or caption is accepted.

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

Player outfits and scenes use original procedural 3D meshes, materials and lighting. The Profile cherry-editorial outfit combines a textured faux-fur coat, cherry appliqués, heart shades, satin skirt and platform boots; all are also individually selectable. A matching rose car is available in Studio. The rooftop set is built from original 3D city architecture, stone terrace tiles, a fixed sunset sky and floral planters; the car has a shaped body, windows, lights and detailed wheels. Unsupported WebGL devices receive the existing 2D fallback. The original illustrations are preserved as curated inspiration rather than generated player photos.

## Languages

The interface, fixed captions, friendly comments, wardrobe, effects and daily briefs support English, simplified Chinese, Japanese and Korean. The game defaults to the device language (English fallback); choose a language in your own Profile. Translation only changes display labels, never the stored canonical options or input validation. Mobile navigation uses icons with accessible names and the game viewport suppresses accidental zoom where supported.

## Wardrobe and motion

The Profile mirror has curated face, hair, makeup, garment cut, colour, fabric, print and accessory controls. Existing items remain free. New shop pieces can be previewed before spending pretend coins (initial 250 plus daily brief scores); no real payments, text or uploads. Up to six looks are stored locally for the current guest. The Studio supports bounded manual posing through joint handles and sliders, plus four original procedural clip motions. Photo and clip recipes preserve the selected snapshot instead of reading the player's current look when rendered later.

## Player creations

Create a fictional fashion brand, choose an approved name and style, and publish up to twelve clothing designs using the curated wardrobe recipes. Other guests can discover the brand, try on its designs and wear them for free. Posts can tag actually equipped brand items; the server derives the tags from the worn recipe rather than taking text from the client. Build a coffee-shop photo venue using fixed wall, floor, furniture, décor, lighting, counter and layout options. Other players visit the saved venue in Studio. Published photos and clips preserve the venue design and verified item tags even if the owner changes the venue or the player changes outfits. No custom text, personal data, uploads, real businesses, real payments, direct messaging or AI-generated feeds.
