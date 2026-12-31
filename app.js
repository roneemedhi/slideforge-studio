const $ = id => document.querySelector('#' + id);

/* Theme: pre-paint script in <head> already set data-theme; keep toggle state in sync. */
const themeBtn = $('theme');
function syncThemeBtn(){
  const dark = document.documentElement.dataset.theme === 'dark';
  themeBtn.setAttribute('aria-pressed', String(dark));
  themeBtn.setAttribute('aria-label', dark ? 'Dark theme on, switch to light theme' : 'Dark theme off, switch to dark theme');
  themeBtn.textContent = dark ? 'Theme: Dark' : 'Theme: Light';
}
themeBtn.onclick = () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem('theme', next); } catch (e) {}
  syncThemeBtn();
};
syncThemeBtn();

/* Profile */
const pn = $('profileName'), ps = $('profileState');
try { pn.value = localStorage.getItem('profileName') || ''; } catch (e) {}
if (pn.value) ps.textContent = 'Welcome back, ' + pn.value + '. Free local profile active.';
$('saveProfile').onclick = () => {
  try { localStorage.setItem('profileName', pn.value.trim()); } catch (e) {}
  ps.textContent = pn.value.trim() ? 'Welcome, ' + pn.value.trim() + '. Saved only in this browser.' : 'Free access, no account needed.';
};

/* Deck logic (mirrors logic.js, which is covered by tests) */
function makeSlides(topic, audience, tone, count){
  const t = topic.trim() || 'Your idea';
  const frames = [
    ['The opportunity', 'Why ' + t + ' matters now for ' + audience.toLowerCase() + '.'],
    ['The problem', 'The costly friction people feel today, in plain language.'],
    ['The idea', 'A ' + tone.toLowerCase() + ' approach to ' + t + ', shown in one memorable example.'],
    ['How it works', 'Three steps, one owner and one measurable outcome.'],
    ['Proof plan', 'Pilot, baseline, success metric and decision date.'],
    ['Risks and guardrails', 'Privacy, cost, quality checks and human approval.'],
    ['Roadmap', 'Week 1, week 2 and the first public milestone.'],
    ['The ask', 'One clear next step for the room.'],
    ['Questions', 'Invite the sharpest objection and answer it directly.'],
    ['Appendix', 'Sources, assumptions and backup detail.']
  ];
  return frames.slice(0, count).map(([title, body], i) => ({
    n: i + 1, title: i === 0 ? t : title, body,
    notes: 'Say this in 30 seconds, then pause for reaction.'
  }));
}
function toMarkdown(slides){
  return slides.map(s => '## ' + s.n + '. ' + s.title + '\n\n' + s.body + '\n\n> Speaker notes: ' + s.notes).join('\n\n');
}

let slides = [];

/* 3D stack preview: a decorative fan mirroring the accessible grid.
   The stage is aria-hidden; selection is announced via #stackStatus and
   every slide remains readable/editable in the grid below. */
let selected = 0;
let stackMinis = [], previewBtns = [], slideCards = [];

/* Flat fallback for reduced motion (also handled in CSS), data-saver and
   low-power devices: no 3D transform, front slide shown flat. */
(function flatFallback(){
  let flat = false;
  try {
    flat = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      || (navigator.connection && navigator.connection.saveData)
      || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2)
      || (navigator.deviceMemory && navigator.deviceMemory <= 2);
  } catch (e) {}
  if (flat) $('stackStage').classList.add('flat-stack');
})();

function renderStack(){
  const fan = $('stackFan');
  fan.replaceChildren();
  stackMinis = slides.map(s => {
    const mini = document.createElement('div');
    mini.className = 'stack-mini';
    mini.setAttribute('aria-hidden', 'true');
    const small = document.createElement('small');
    small.textContent = 'Slide ' + s.n;
    const h3 = document.createElement('h3');
    h3.textContent = s.title;
    const body = document.createElement('p');
    body.textContent = s.body;
    mini.append(small, h3, body);
    fan.appendChild(mini);
    return { mini, h3, body };
  });
  applySelection();
}

function applySelection(){
  if (!slides.length) return;
  selected = Math.min(Math.max(selected, 0), slides.length - 1);
  stackMinis.forEach(({ mini }, i) => {
    const d = i - selected;
    const capped = Math.max(-4, Math.min(4, d));
    mini.style.setProperty('--d', String(capped));
    mini.style.setProperty('--ad', String(Math.min(Math.abs(d), 6)));
    mini.style.zIndex = String(30 - Math.abs(d));
    mini.classList.toggle('is-front', i === selected);
  });
  slideCards.forEach((card, i) => {
    card.classList.toggle('is-selected', i === selected);
    if (i === selected) card.setAttribute('aria-current', 'true');
    else card.removeAttribute('aria-current');
  });
  previewBtns.forEach((btn, i) => {
    const front = i === selected;
    btn.setAttribute('aria-pressed', String(front));
    btn.textContent = front ? 'Current station' : 'Visit station ' + (i + 1);
  });
  $('stackStatus').textContent =
    'Station ' + (selected + 1) + ' of ' + slides.length + ': ' + slides[selected].title;
  updateWalkthroughPanel();
}

function selectSlide(i){
  if (!slides.length) return;
  selected = ((i % slides.length) + slides.length) % slides.length;
  applySelection();
}

$('stackPrev').onclick = () => selectSlide(selected - 1);
$('stackNext').onclick = () => selectSlide(selected + 1);


/* 3D walkthrough exploration: orbit, zoom and WASD movement between slide
   stations, a hotspot panel, guided tour, progress and reset. The stage
   minis are decorative (aria-hidden); the hotspot panel and the accessible
   grid carry the same text for keyboard and screen-reader users. All of
   this lives in this external file, so CSP script-src 'self' is preserved. */
const reducedMotion = (() => {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
})();
const view = { orbitX: 0, orbitY: 0, zoom: 1 };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
function applyView(){
  const stage = $('stackStage');
  const flat = reducedMotion || stage.classList.contains('flat-stack');
  stage.style.setProperty('--orbit-x', (flat ? 0 : view.orbitX) + 'deg');
  stage.style.setProperty('--orbit-y', (flat ? 0 : view.orbitY) + 'deg');
  stage.style.setProperty('--zoom', String(flat ? 1 : view.zoom));
}
function updateWalkthroughPanel(){
  if (!slides.length) return;
  const s = slides[selected];
  $('hotspotTitle').textContent = 'Station ' + (selected + 1) + ': ' + s.title;
  $('hotspotBody').textContent = s.body;
  $('hotspotNotes').textContent = s.notes ? 'Speaker notes: ' + s.notes : '';
  $('walkProgressText').textContent = 'Station ' + (selected + 1) + ' of ' + slides.length;
  const bar = $('walkProgress');
  bar.setAttribute('aria-valuemax', String(slides.length));
  bar.setAttribute('aria-valuenow', String(selected + 1));
  bar.setAttribute('aria-valuetext', 'Station ' + (selected + 1) + ' of ' + slides.length + ': ' + s.title);
  $('walkProgressBar').style.width = ((selected + 1) / slides.length * 100) + '%';
}
let tourTimer = null;
function stopTour(){
  if (tourTimer) clearInterval(tourTimer);
  tourTimer = null;
  const btn = $('walkTour');
  btn.setAttribute('aria-pressed', 'false');
  btn.textContent = 'Start guided tour';
}
function startTour(){
  if (reducedMotion) {
    $('stackStatus').textContent = 'Guided tour is off with reduced motion. Use Previous and Next station to walk the deck.';
    return;
  }
  if (!slides.length) return;
  if (selected >= slides.length - 1) selectSlide(0);
  const btn = $('walkTour');
  btn.setAttribute('aria-pressed', 'true');
  btn.textContent = 'Stop guided tour';
  tourTimer = setInterval(() => {
    if (selected >= slides.length - 1) { stopTour(); return; }
    selectSlide(selected + 1);
    view.orbitY = clamp(view.orbitY + 4, -38, 38);
    applyView();
  }, 2800);
}
function resetView(){
  stopTour();
  view.orbitX = 0; view.orbitY = 0; view.zoom = 1;
  applyView();
  selectSlide(0);
}
$('walkTour').onclick = () => { tourTimer ? stopTour() : startTour(); };
$('walkReset').onclick = resetView;
$('walkZoomIn').onclick = () => { view.zoom = clamp(view.zoom + 0.15, 0.65, 1.6); applyView(); };
$('walkZoomOut').onclick = () => { view.zoom = clamp(view.zoom - 0.15, 0.65, 1.6); applyView(); };
$('hotspotOpen').onclick = () => {
  const card = slideCards[selected];
  if (!card) return;
  card.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
  const field = card.querySelector('[contenteditable]');
  if (field) field.focus({ preventScroll: true });
};
/* Pointer orbit + pinch zoom on the stage. */
(function stagePointer(){
  const stage = $('stackStage');
  const pointers = new Map();
  let lastX = 0, lastY = 0, pinchDist = 0;
  stage.addEventListener('pointerdown', e => {
    e.preventDefault();
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    lastX = e.clientX; lastY = e.clientY;
    stage.classList.add('is-dragging');
    try { stage.setPointerCapture(e.pointerId); } catch (err) {}
  });
  stage.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId) || reducedMotion) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchDist) view.zoom = clamp(view.zoom * dist / pinchDist, 0.65, 1.6);
      pinchDist = dist;
    } else {
      view.orbitY = clamp(view.orbitY + (e.clientX - lastX) * 0.25, -38, 38);
      view.orbitX = clamp(view.orbitX - (e.clientY - lastY) * 0.15, -18, 18);
    }
    lastX = e.clientX; lastY = e.clientY;
    applyView();
  });
  const end = e => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinchDist = 0;
    if (!pointers.size) stage.classList.remove('is-dragging');
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);
  stage.addEventListener('wheel', e => {
    if (reducedMotion) return;
    e.preventDefault();
    view.zoom = clamp(view.zoom - Math.sign(e.deltaY) * 0.08, 0.65, 1.6);
    applyView();
  }, { passive: false });
})();
/* WASD / arrow-key station movement when the stage is focused. */
$('stackStage').addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  const actions = {
    a: () => selectSlide(selected - 1),
    arrowleft: () => selectSlide(selected - 1),
    d: () => selectSlide(selected + 1),
    arrowright: () => selectSlide(selected + 1),
    w: () => { view.zoom = clamp(view.zoom + 0.1, 0.65, 1.6); applyView(); },
    arrowup: () => { view.zoom = clamp(view.zoom + 0.1, 0.65, 1.6); applyView(); },
    s: () => { view.zoom = clamp(view.zoom - 0.1, 0.65, 1.6); applyView(); },
    arrowdown: () => { view.zoom = clamp(view.zoom - 0.1, 0.65, 1.6); applyView(); },
    q: () => { view.orbitY = clamp(view.orbitY - 6, -38, 38); applyView(); },
    e: () => { view.orbitY = clamp(view.orbitY + 6, -38, 38); applyView(); },
    r: resetView
  };
  if (actions[k]) { e.preventDefault(); actions[k](); }
});
applyView();

function saveDeck(){
  try {
    localStorage.setItem('slideforge', JSON.stringify({
      slides,
      topic: $('topic').value, audience: $('audience').value, tone: $('tone').value
    }));
  } catch (e) {}
}

/* Build slides with DOM nodes and textContent only, so typed markup is shown as text, never parsed. */
function renderDeck(){
  const deck = $('deck');
  deck.replaceChildren();
  previewBtns = []; slideCards = [];
  slides.forEach((s, i) => {
    const card = document.createElement('article');
    card.className = 'card slide';
    const small = document.createElement('small');
    small.textContent = 'Slide ' + s.n;
    card.appendChild(small);
    const fields = [
      ['h3', 'title', 'Slide ' + s.n + ' title, editable'],
      ['p', 'body', 'Slide ' + s.n + ' body, editable']
    ];
    for (const [tag, key, label] of fields) {
      const el = document.createElement(tag);
      el.textContent = s[key];
      el.setAttribute('contenteditable', 'true');
      el.setAttribute('role', 'textbox');
      el.setAttribute('aria-multiline', 'true');
      el.setAttribute('aria-label', label);
      el.dataset.i = i; el.dataset.k = key;
      el.addEventListener('input', () => {
        slides[i][key] = el.textContent; saveDeck();
        if (stackMinis[i]) stackMinis[i][key === 'title' ? 'h3' : 'body'].textContent = el.textContent;
        if (i === selected) updateWalkthroughPanel();
      });
      el.addEventListener('blur', () => { if (i === selected) applySelection(); });
      card.appendChild(el);
    }
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = 'Speaker notes';
    summary.setAttribute('aria-label', 'Slide ' + s.n + ' speaker notes');
    const notes = document.createElement('p');
    notes.textContent = s.notes;
    notes.setAttribute('contenteditable', 'true');
    notes.setAttribute('role', 'textbox');
    notes.setAttribute('aria-multiline', 'true');
    notes.setAttribute('aria-label', 'Slide ' + s.n + ' speaker notes, editable');
    notes.dataset.i = i; notes.dataset.k = 'notes';
    notes.addEventListener('input', () => { slides[i].notes = notes.textContent; saveDeck(); if (i === selected) updateWalkthroughPanel(); });
    details.append(summary, notes);
    card.appendChild(details);
    const preview = document.createElement('button');
    preview.type = 'button';
    preview.className = 'preview-btn';
    preview.setAttribute('aria-pressed', 'false');
    preview.setAttribute('aria-label', 'Go to slide ' + s.n + ' station in the 3D walkthrough');
    preview.textContent = 'Visit station ' + s.n;
    preview.addEventListener('click', () => selectSlide(i));
    card.appendChild(preview);
    previewBtns.push(preview);
    slideCards.push(card);
    /* Selecting or focusing anything in the card lifts it to the front. */
    card.addEventListener('focusin', () => { if (selected !== i) selectSlide(i); });
    card.addEventListener('click', () => { if (selected !== i) selectSlide(i); });
    deck.appendChild(card);
  });
  $('countOut').textContent = slides.length + ' slides';
  renderStack();
}

function generate(preserveEdits){
  const fresh = makeSlides($('topic').value, $('audience').value, $('tone').value, +$('count').value);
  if (preserveEdits) {
    /* Slider resize keeps the user's edits for slides that still exist. */
    fresh.forEach((s, i) => {
      if (slides[i]) { s.title = slides[i].title; s.body = slides[i].body; s.notes = slides[i].notes; }
    });
  }
  slides = fresh;
  if (!preserveEdits) selected = 0;
  renderDeck();
  saveDeck();
}

function restoreDeck(){
  try {
    const raw = localStorage.getItem('slideforge');
    if (!raw) return false;
    const data = JSON.parse(raw);
    const saved = Array.isArray(data) ? data : data.slides;
    if (!Array.isArray(saved) || !saved.length) return false;
    const clean = saved
      .filter(s => s && typeof s.title === 'string' && typeof s.body === 'string')
      .slice(0, 10)
      .map((s, i) => ({ n: i + 1, title: s.title, body: s.body, notes: typeof s.notes === 'string' ? s.notes : '' }));
    if (!clean.length) return false;
    slides = clean;
    if (!Array.isArray(data)) {
      if (typeof data.topic === 'string') $('topic').value = data.topic;
      if (typeof data.audience === 'string') $('audience').value = data.audience;
      if (typeof data.tone === 'string') $('tone').value = data.tone;
    }
    $('count').value = String(Math.min(10, Math.max(4, clean.length)));
    renderDeck();
    return true;
  } catch (e) { return false; }
}

$('generate').onclick = () => generate(false);
$('count').addEventListener('input', () => generate(true));
$('exportMd').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([toMarkdown(slides)], { type: 'text/markdown' }));
  a.download = 'slideforge.md';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$('printDeck').onclick = () => window.print();

if (!restoreDeck()) generate(false);
