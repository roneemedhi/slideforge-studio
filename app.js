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
    btn.textContent = front ? 'At the front of the stack' : 'Preview slide ' + (i + 1);
  });
  $('stackStatus').textContent =
    'Slide ' + (selected + 1) + ' of ' + slides.length + ' at the front: ' + slides[selected].title;
}

function selectSlide(i){
  if (!slides.length) return;
  selected = ((i % slides.length) + slides.length) % slides.length;
  applySelection();
}

$('stackPrev').onclick = () => selectSlide(selected - 1);
$('stackNext').onclick = () => selectSlide(selected + 1);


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
    notes.addEventListener('input', () => { slides[i].notes = notes.textContent; saveDeck(); });
    details.append(summary, notes);
    card.appendChild(details);
    const preview = document.createElement('button');
    preview.type = 'button';
    preview.className = 'preview-btn';
    preview.setAttribute('aria-pressed', 'false');
    preview.setAttribute('aria-label', 'Lift slide ' + s.n + ' to the front of the stack preview');
    preview.textContent = 'Preview slide ' + s.n;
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
