# Owner-authored 3D venues (schema 1)

Influenca is the game and garment/character editor. There is no separate interior designer game. Players discover, visit, pose and photograph a venue; they cannot publish or edit one. Existing guest-authored café records remain readable and visitable; no destructive data change.

The canonical payload is `public/creator-venues.json`. A creator asset has a stable `venue-...` ID, positive revision, schema 1, preset theme and kind, background color, bounded scene objects and up to six point lights. `public/venue-assets.js` validates the complete manifest. `src/creator-interiors.js` builds real 3D geometry from the scene (primitive shapes, furniture components, or bounded indexed geometry). It never evaluates code, accepts outside URLs, uses arbitrary text, or accepts player photo/texture uploads.

Published posts retain `style.venueAsset: {schema,id,revision}`, not a live pointer to the latest asset. New published versions increment the revision and leave previous entries intact. Unsupported versions are unavailable until the game or asset is updated; no automatic migration.

## Creator workflow

Use an authenticated PGS owner MCP session. Its normal `read_file` and `write_files` tools require the actual registered game's owner for writes. Read the current manifest, append a valid new revision, validate the candidate and publish through the usual exact-commit game release. Do not change an existing revision. The manifest is not a public writable game API. A dedicated venue publishing tool can prevent conflicts and perform validation without granting game code access to future non-owner designers. The current ordinary guest game API returns 403 for venue creation. Do not assume that a source change is live or MCP auth is connected: verify the receipt and published game release.

To add a richer venue, use up to 240 objects, preset shapes and finishes, numeric positions/rotation/size, optional bounded indexed mesh geometry with explicit triangle indices, and the allowed creator theme/kind combinations. See the Victorian lobby sample and schema unit tests. For a new schema, republish a valid new asset instead of introducing a legacy migration.

### Private live MCP design (no game redeployment for edits)

The in-game MCP Studio at `/creative.html` displays a signed-in creator's
private draft and refreshes it automatically. Ask ChatGPT via the PGS hosted
MCP `design_read` (schema, list, get), then `design_write` (validate/save).
A save uses expected_revision=0 for a new id or the current revision for
an update; send a complete validated scene with revision incremented.
The game owns draft storage and enforces subject isolation, payload limits,
and optimistic revision checks. The platform calls a named Cloudflare service
entrypoint with a verified subject; that entrypoint is not public HTTP.
The only browser API is read-only and independently verifies PGS sign-in.
No private draft can be used in public posts or published by these tools.
Publishing approved runtime assets is a separate next step.

## Built-in photo locations

The Art Deco Boutique, Japanese Café, and Parisian rooftop garden are original
Influenca scenes authored in the schema. They use procedural geometry and
materials. No external meshes, textures, fonts, or recordings are bundled with
these scenes. The individual recipes contain 32, 36, and 48 scene objects and two
point lights each. The main posing area is kept clear, with furniture at the
sides and the backdrop behind the subject. Discovery and Studio render the same
immutable scene revision into 216×152 thumbnails, one queued render per frame.
