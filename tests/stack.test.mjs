import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');

test('3D stack: decorative stage, accessible grid remains source of truth', () => {
  assert.match(html, /id="stackStage" class="stack-stage" tabindex="0" role="group"/);
  assert.match(html, /id="stackFan" class="stack-fan" aria-hidden="true"/);
  assert.match(html, /id="stackStatus" role="status" aria-live="polite"/);
  assert.match(html, /id="stackPrev"/);
  assert.match(html, /id="stackNext"/);
  assert.match(html, /id="deck" class="grid"/);
  assert.match(app, /preview-btn/);
  assert.match(app, /aria-pressed/);
  assert.match(app, /focusin/);
  assert.match(app, /speaker notes, editable/); // notes stay in DOM
});

test('3D stack: reduced-motion and low-power flat fallbacks, no CDN', () => {
  assert.match(html, /@media \(prefers-reduced-motion:reduce\)/);
  assert.match(html, /\.stack-mini\{transform:none !important/);
  assert.match(html, /@supports not \(transform-style:preserve-3d\)/);
  assert.match(app, /saveData/);
  assert.match(app, /flat-stack/);
  assert.doesNotMatch(html + app, /https:\/\/(cdn|unpkg|jsdelivr)/);
  assert.doesNotMatch(app, /\.innerHTML\s*=/);
});
