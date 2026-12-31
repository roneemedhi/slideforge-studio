import test from'node:test';import assert from'node:assert';import{makeSlides,toMarkdown}from'../logic.js';test('slides',()=>{assert.equal(makeSlides('AI','Founders','Bold',6).length,6);assert.match(toMarkdown(makeSlides('AI','Founders','Bold',4)),/Speaker notes/)})
import fs from'node:fs';
test('release fixes: inline logic, initial state, no stretched theme pill',()=>{
 const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
 assert.match(html,/#theme\{align-self:flex-start/);
 assert.doesNotMatch(html,/from'\.\/logic\.js'/);
 assert.match(html,/© Ronee Medhi/);
});

test('batch1 audit: external scripts parse, safe render, theme, print, labels',()=>{
 const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8')+fs.readFileSync(new URL('../app.js',import.meta.url),'utf8')+fs.readFileSync(new URL('../theme.js',import.meta.url),'utf8');
 const scripts=[fs.readFileSync(new URL('../app.js',import.meta.url),'utf8'),fs.readFileSync(new URL('../theme.js',import.meta.url),'utf8')];
 assert.equal(scripts.length,2);
 for(const s of scripts) new Function(s); // syntax check: regression for literal-newline join() SyntaxError that killed all app JS
 assert.doesNotMatch(html,/\.innerHTML\s*=/);
 assert.match(html,/prefers-color-scheme: dark/);
 assert.match(html,/data-theme="dark"/);
 assert.match(html,/aria-pressed/);
 assert.match(html,/@media print/);
 assert.match(html,/speaker notes, editable/);
 assert.match(html,/restoreDeck/);
 assert.match(html,/generate\(true\)/);
 assert.match(html,/:focus-visible/);
});
