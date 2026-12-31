import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

// Regression: factory CSP is script-src 'self' with no 'unsafe-inline'.
// Any inline <script> body or inline event handler is silently blocked live,
// even though it runs in local file:// / no-CSP test harnesses.
test('no inline scripts or handlers (CSP script-src self)', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const m of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
    assert.match(m[1], /\bsrc=/, 'script tag must load an external file');
    assert.equal(m[2].trim(), '', 'inline script body would be blocked by CSP');
  }
  assert.doesNotMatch(html, /\son(?:click|input|change|submit|load)=/i);
  assert.ok(existsSync(new URL('../theme.js', import.meta.url)), 'theme.js exists');
  assert.ok(existsSync(new URL('../app.js', import.meta.url)), 'app.js exists');
});
