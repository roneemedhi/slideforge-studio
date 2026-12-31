import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');

test('walkthrough: orbit, zoom and WASD station controls exist', () => {
  for (const id of ['walkTour', 'walkReset', 'walkZoomIn', 'walkZoomOut', 'hotspotOpen']) {
    assert.match(html, new RegExp('id="' + id + '"'));
  }
  assert.match(app, /pointerdown/);
  assert.match(app, /'wheel'/);
  assert.match(app, /pinchDist/);
  for (const key of ['a:', 'd:', 'w:', 's:', 'q:', 'e:', 'r:']) {
    assert.ok(app.includes(key), 'keydown action ' + key);
  }
  assert.match(html, /--orbit-y/);
  assert.match(html, /--zoom/);
});

test('walkthrough: hotspot panel, guided tour, progress and reset', () => {
  assert.match(html, /class="hotspot-panel"/);
  assert.match(html, /id="hotspotTitle"/);
  assert.match(html, /role="progressbar"/);
  assert.match(app, /updateWalkthroughPanel/);
  assert.match(app, /aria-valuenow/);
  assert.match(app, /startTour/);
  assert.match(app, /stopTour/);
  assert.match(app, /resetView/);
  assert.match(html, /id="deck" class="grid"/); // accessible grid preserved
});

test('walkthrough: reduced-motion fallback and CSP external JS only', () => {
  assert.match(html, /@media \(prefers-reduced-motion:reduce\)/);
  assert.match(html, /\.stack-fan\{transform:none !important/);
  assert.match(app, /prefers-reduced-motion: reduce/);
  assert.match(app, /Guided tour is off with reduced motion/);
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)/);
  assert.doesNotMatch(app, /\.innerHTML\s*=/);
  assert.doesNotMatch(html + app, /https:\/\/(cdn|unpkg|jsdelivr)/);
});
