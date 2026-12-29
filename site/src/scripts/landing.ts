interface State { sql: [string, string]; params: string[]; rows: number[] }

const $ = <T extends Element>(selector: string, root: ParentNode = document) => root.querySelector<T>(selector)!;
const $$ = <T extends Element>(selector: string, root: ParentNode = document) => [...root.querySelectorAll<T>(selector)];

function value(text: string) {
  const node = document.createElement('b');
  node.className = 'v';
  node.textContent = text;
  return node;
}

// The hero query: every state was recorded from the demo package.
const states: State[] = JSON.parse($('#states').textContent!);
const bench = $<HTMLElement>('.bench');
const switches = $$<HTMLButtonElement>('[data-bit]', bench);
const people = $$<HTMLElement>('.rows li', bench);
const chosen = (name: string) => Number($<HTMLInputElement>(`input[name="${name}"]:checked`, bench).value);

function draw() {
  const mask = switches.reduce((m, b) => (b.getAttribute('aria-pressed') === 'true' ? m | Number(b.dataset.bit) : m), 0);
  const { sql, params, rows } = states[chosen('city') * 16 + mask]!;
  $('.sql code', bench).replaceChildren(...sql[chosen('dialect')]!.split(/(\?|\$\d+)/).map((part, i) => (i % 2 ? value(part) : part)));
  $('.tray', bench).replaceChildren(...(params.length ? params.map(value) : ['none']));
  $('.count', bench).textContent = rows.length ? `${rows.length} of ${people.length} people match` : 'No match. The text was only a value.';
  let rest = rows.length;
  for (const person of people) {
    const at = rows.indexOf(Number(person.dataset.id));
    person.classList.toggle('out', at < 0);
    person.style.setProperty('--at', String(at < 0 ? rest++ : at));
  }
}
function move() {
  bench.classList.add('moved');
  draw();
}
for (const button of switches) {
  button.disabled = false;
  button.addEventListener('click', () => {
    button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'));
    move();
  });
}
for (const input of $$<HTMLInputElement>('input', bench)) {
  input.disabled = false;
  input.addEventListener('change', move);
}
draw(); // the browser may restore a choice after a reload

// The trace: play the calls again in their real order.
const replay = $<HTMLButtonElement>('#replay');
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const tracks = $<HTMLElement>('.tracks');
  replay.hidden = false;
  replay.addEventListener('click', () => {
    tracks.classList.remove('play');
    void tracks.offsetWidth; // restart the animation
    tracks.classList.add('play');
  });
}

// The C# names.
const find = $<HTMLInputElement>('#find');
const names = $$<HTMLElement>('.names li');
$<HTMLElement>('#find-box').hidden = false;
find.addEventListener('input', () => {
  const query = find.value.trim().toLowerCase().replaceAll('_', '');
  let found = 0;
  for (const name of names) {
    const hit = name.textContent!.toLowerCase().replaceAll('_', '').includes(query);
    name.classList.toggle('miss', !hit);
    if (hit) found++;
  }
  $('.none').textContent = query === '' ? '' : found ? `${found} found` : 'Not found in the table. The reference lists what was left out.';
});

// Theme: the same key as the docs use.
const theme = $<HTMLButtonElement>('#theme');
const root = document.documentElement;
const nameTheme = () => (theme.textContent = root.dataset.theme === 'dark' ? 'Light' : 'Dark');
theme.hidden = false;
nameTheme();
theme.addEventListener('click', () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('starlight-theme', root.dataset.theme); } catch { /* private mode: not remembered */ }
  nameTheme();
});

const copy = $<HTMLButtonElement>('#copy');
if (navigator.clipboard) {
  copy.hidden = false;
  copy.addEventListener('click', async () => {
    const done = await navigator.clipboard.writeText($('#install').textContent!).then(() => true, () => false);
    copy.textContent = done ? 'Copied' : 'Copy failed: select the text';
    setTimeout(() => (copy.textContent = 'Copy commands'), 2000);
  });
}
