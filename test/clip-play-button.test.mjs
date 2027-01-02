import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('clip posts render an accessible icon-only play control with a touch-sized target', () => {
  const app = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../public/style.css', import.meta.url), 'utf8');
  const button = app.match(/<button class="recipe-play secondary"[^>]*>(.*?)<\/button>/)?.[0];
  assert.ok(button);
  assert.match(button, /data-action="play-recipe"/);
  assert.match(button, /aria-label="\$\{esc\(t\('Play clip'\)\)\}"/);
  assert.match(button, />\$\{icon\('play'\)\}<\/button>/);
  const style = css.match(/\.recipe-play\s*\{([^}]*)\}/)?.[1];
  assert.match(style, /min-width:\s*44px/);
  assert.match(style, /min-height:\s*44px/);
});
