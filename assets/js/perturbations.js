import { go } from './router.js';
// The format matches Envelope in Journal.kt. No secrets or unlocked content in storage.
const VERSION = 'perturbations-v1';
const IDLE = 30 * 60 * 1000;

export async function decryptThoughts(envelope, password) {
  const parts = envelope.trim().split('.');
  if (parts.length !== 4 || parts.shift() !== VERSION) throw Error('Unsupported format');
  const [salt, iv, bytes] = parts.map(s => Uint8Array.from(atob(s), c => c.charCodeAt(0)));
  if (salt.length !== 16 || iv.length !== 12) throw Error('Invalid envelope');
  const encode = s => new TextEncoder().encode(s);
  const material = await crypto.subtle.importKey('raw', encode(password), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' },
    material, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv, additionalData: encode(VERSION) }, key, bytes);
  const notes = JSON.parse(new TextDecoder().decode(plain));
  return notes.sort((a, b) => Date.parse(b.time) - Date.parse(a.time));
}

function element(tag, text, cls) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (cls) node.className = cls;
  return node;
}

const PREVIEW_LIMIT = 10;
const monthName = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });

export function thoughtStamp(time) {
  // Keep the recorded calendar date regardless of the reader’s time zone.
  const day = Number(time.slice(8, 10));
  const suffix = day >= 11 && day <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][day % 10] || 'th');
  const month = monthName.format(new Date(time.slice(0, 10) + 'T00:00:00Z'));
  return `${day}${suffix} ${month} ${time.slice(0, 4)}`;
}

function timeline(notes) {
  const list = document.createDocumentFragment();
  if (!notes.length) list.append(element('p', 'No thoughts shared yet.'));
  for (const note of notes) {
    const item = element('article', '');
    const meta = element('footer', '');
    const when = element('time', thoughtStamp(note.time));
    when.dateTime = note.time.slice(0, 10);
    meta.append(when);
    if (note.place) meta.append(element('span', note.place));
    item.append(element('p', note.text), meta);
    list.append(item);
  }
  return list;
}

// Only a synchronous See more navigation can carry the unlocked collection.
// A refresh, shared address or history entry opens a locked page.
let transfer;
let lockCurrent;
export function lockThoughts() {
  lockCurrent?.();
}

export function perturbations(archive = false) {
  const section = element('section', '', 'perturbations');
  section.setAttribute('aria-label', 'Perturbations');
  section.setAttribute('data-nosnippet', '');
  const head = element('div', '', 'perturbations__head');
  const toggle = element('button', 'Unlock');
  toggle.type = 'button';
  toggle.setAttribute('aria-expanded', 'false');
  const panel = element('div', '');
  const hint = element('p', 'Small departures from equilibrium.', 'perturbations__hint');
  if (archive) {
    const back = element('button', '← Back to home');
    back.type = 'button';
    back.addEventListener('click', () => go({ view: 'home' }));
    head.append(back);
  }
  head.append(hint, toggle);
  section.append(head, panel);
  let generation = 0;
  let timer, expires = 0, active;
  function lock() {
    lockCurrent = undefined;
    generation++;
    active?.abort();
    clearTimeout(timer);
    expires = 0;
    panel.replaceChildren();
    toggle.textContent = 'Unlock';
    toggle.setAttribute('aria-expanded', 'false');
    hint.style.visibility = '';
  }
  function touch() {
    if (expires && Date.now() >= expires) return lock();
    expires = Date.now() + IDLE;
    clearTimeout(timer);
    timer = setTimeout(lock, IDLE);
  }
  function watch() {
    lockCurrent = lock;
    active = new AbortController();
    const options = {signal: active.signal, passive: true};
    for (const event of ['keydown', 'pointerdown', 'scroll']) window.addEventListener(event, touch, options);
    document.addEventListener('visibilitychange', () => {
      if (Date.now() >= expires) lock();
    }, options);
    window.addEventListener('pagehide', lock, options);
    touch();
  }
  toggle.addEventListener('click', () => {
    if (panel.childElementCount) { lock(); toggle.focus(); return; }
    toggle.textContent = 'Cancel';
    toggle.setAttribute('aria-expanded', 'true');
    const form = element('form', '');
    const input = document.createElement('input');
    input.type = 'password';
    input.required = true;
    input.autocomplete = 'off';
    input.placeholder = 'Passphrase';
    input.setAttribute('aria-label', 'Passphrase');
    const submit = element('button', 'Enter');
    const status = element('p', '', 'perturbations__hint');
    status.setAttribute('role', 'status');
    form.append(input, submit);
    panel.append(form, status);
    input.focus();
    watch();
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (submit.disabled) return;
      const current = generation;
      submit.disabled = true;
      status.textContent = 'Unlocking…';
      const password = input.value;
      input.value = '';
      let problem = 'Unable to load. Check your connection and try again.';
      try {
        const response = await fetch('/content/perturbations.enc',
          {cache:'no-store', credentials:'omit', signal:active.signal});
        if (response.status === 404) { status.textContent = 'No collection available yet.'; return; }
        if (!response.ok) throw Error();
        problem = 'Could not unlock. Check the passphrase and try again.';
        const notes = await decryptThoughts(await response.text(), password);
        if (generation !== current || !section.isConnected) return;
        show(notes);
      } catch {
        if (generation === current) { status.textContent = problem; input.focus(); }
      } finally { submit.disabled = false; }
    });
  });
  function show(notes) {
    panel.replaceChildren(timeline(archive ? notes : notes.slice(0, PREVIEW_LIMIT)));
    if (!archive && notes.length > PREVIEW_LIMIT) {
      const more = element('button', 'See more');
      more.type = 'button';
      more.addEventListener('click', () => {
        if (Date.now() >= expires) return lock();
        transfer = notes;
        try { go({ view: 'perturbations' }); }
        finally { transfer = undefined; }
      });
      panel.append(more);
    }
    // Keep the toggle in place when the hint wraps on a narrow screen.
    hint.style.visibility = 'hidden';
    toggle.textContent = 'Lock';
    if (section.isConnected) toggle.focus({preventScroll:true});
    toggle.setAttribute('aria-expanded', 'true');
    touch();
  }
  if (archive && transfer) {
    watch();
    show(transfer);
  }
  return section;
}
