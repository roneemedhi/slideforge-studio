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
      el.addEventListener('input', () => { slides[i][key] = el.textContent; saveDeck(); });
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
    deck.appendChild(card);
  });
  $('countOut').textContent = slides.length + ' slides';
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
