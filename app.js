import { sjf, srtf, fcfs, hrrn, rr, run, metrics } from './scheduler.js';

const MAX_PROCESSES = 8; // one per colour in style.css
const $ = (id) => document.getElementById(id);

const ratio = ({ process: p }, time) => (time - p.arrival + p.burst) / p.burst;

// value is what the algorithm compares; explain puts it into words.
const algorithms = [
  {
    short: 'SJF', long: 'Shortest job first', schedule: sjf,
    rule: 'Runs the shortest waiting process to the end.',
    value: (r) => r.process.burst,
    explain: (r) => `burst ${r.process.burst}`,
  },
  {
    short: 'SRTF', long: 'Shortest remaining time first', schedule: srtf,
    rule: 'Runs the process with the least time left, and chooses again whenever a process arrives.',
    value: (r) => r.left,
    explain: (r) => `${r.left} left`,
  },
  {
    short: 'FCFS', long: 'First come, first served', schedule: fcfs,
    rule: 'Runs processes to the end in order of arrival.',
    value: (r) => r.process.arrival,
    explain: (r) => `arrived at ${r.process.arrival}`,
  },
  {
    short: 'HRRN', long: 'Highest response ratio next', schedule: hrrn,
    rule: 'Runs the process with the highest (waiting + burst) / burst to the end.',
    value: ratio,
    explain: (r, time) => `(${time - r.process.arrival} + ${r.process.burst}) / ${r.process.burst} = ${format(ratio(r, time))}`,
  },
  {
    short: 'RR', long: 'Round robin',
    schedule: (processes, onDecision) => rr(processes, $('quantum').valueAsNumber, onDecision),
    rule: 'Gives each process in the queue one quantum in turn. A process that arrives just as a quantum ends joins the queue ahead of the one being stopped.',
    value: (r, time, place) => place,
    explain: (r, time, place) => `number ${place + 1} in the queue`,
  },
];

let practice; // { algorithm, processes, steps, step, segments, tries, asked, right } while practising

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function addRow(name, arrival, burst) {
  const used = [...$('rows').children].map((row) => Number(row.dataset.slot));
  const slot = Array.from({ length: MAX_PROCESSES }, (_, i) => i + 1).find((i) => !used.includes(i));
  const input = (label, props) => {
    const field = el('input', { required: true, ...props });
    field.setAttribute('aria-label', label);
    return el('td', {}, field);
  };
  const remove = el('button', { type: 'button', className: 'quiet', textContent: 'Remove' });
  const row = el('tr', {},
    input('Name', { value: name ?? `P${slot}`, maxLength: 12 }),
    input('Arrival', { type: 'number', min: 0, max: 99, step: 1, value: arrival }),
    input('Burst', { type: 'number', min: 1, max: 99, step: 1, value: burst }),
    el('td', {}, remove));
  row.dataset.slot = slot;
  remove.onclick = () => {
    row.remove();
    edited();
    $('add').focus();
  };
  $('rows').append(row);
  return row;
}

function readProcesses() {
  return [...$('rows').children].map((row) => {
    const [name, arrival, burst] = row.querySelectorAll('input');
    return { name: name.value, arrival: arrival.valueAsNumber, burst: burst.valueAsNumber, slot: row.dataset.slot };
  });
}

const average = (values) => values.reduce((sum, v) => sum + v, 0) / values.length;
const format = (n) => String(Math.round(n * 100) / 100);

function drawChart(lanes, end) {
  const chart = $('chart');
  // Two spare squares: one before time 0, one after the end.
  const unit = Math.min(24, Math.max(12, Math.floor(chart.clientWidth / (end + 2))));
  const step = unit >= 20 ? 1 : 5;
  chart.style.setProperty('--u', `${unit}px`);
  chart.style.setProperty('--label', `${Math.ceil(44 / unit) * unit}px`);

  const sheet = el('div', { className: 'sheet' });
  sheet.style.width = `${(end + 2) * unit}px`;
  for (const { short, long, segments, note } of lanes) {
    const strip = el('div', { className: 'strip' });
    for (const { process, start, end } of segments) {
      const block = el('span', { className: 'block', title: `${process.name}: ${start} to ${end}` });
      block.style.left = `${start * unit}px`;
      block.style.width = `${(end - start) * unit - 2}px`;
      block.dataset.slot = process.slot;
      const label = el('span', { textContent: process.name });
      block.append(label);
      strip.append(block);
    }
    sheet.append(
      el('div', { className: 'lane-label' },
        el('span', {}, el('strong', { textContent: short }), ` ${long}`),
        el('span', { textContent: note })),
      strip);
  }
  const axis = el('div', { className: 'axis' });
  axis.setAttribute('aria-hidden', 'true');
  for (let t = 0; t <= end; t += step) {
    const tick = el('span', { textContent: t });
    tick.style.left = `${t * unit}px`;
    axis.append(tick);
  }
  sheet.append(axis);
  chart.replaceChildren(sheet);
  // A name that does not fit is left to the legend, tooltip and text view. Measure all, then remove.
  [...chart.querySelectorAll('.block span')]
    .filter((label) => label.offsetWidth + 6 > label.parentNode.clientWidth)
    .forEach((label) => label.remove());
}

function table(caption, processes, results, key) {
  const head = el('tr', {}, el('th', { scope: 'col', textContent: 'Process' }),
    ...results.map((r) => el('th', { scope: 'col', textContent: r.short })));
  const body = processes.map((process, i) => {
    const swatch = el('span', { className: 'swatch' });
    swatch.dataset.slot = process.slot;
    return el('tr', {}, el('th', { scope: 'row' }, swatch, process.name),
      ...results.map((r) => el('td', { textContent: r.times[i][key] })));
  });
  const foot = el('tr', {}, el('th', { scope: 'row', textContent: 'Average' }),
    ...results.map((r) => el('td', { textContent: format(r[key]) })));
  return el('div', { className: 'scroll' }, el('table', {}, el('caption', { textContent: caption }),
    el('thead', {}, head), el('tbody', {}, ...body), el('tfoot', {}, foot)));
}

function asText(segments) {
  let time = 0;
  const parts = [];
  for (const { process, start, end } of segments) {
    if (start > time) parts.push(`idle ${time} to ${start}`);
    parts.push(`${process.name} ${start} to ${end}`);
    time = end;
  }
  return parts.join(', ');
}

const list = (steps, { explain }, time) =>
  steps.map((r, place) => `${r.process.name}: ${explain(r, time, place)}`).join('; ');

function startPractice() {
  const algorithm = algorithms[$('algorithm').selectedIndex];
  const steps = [];
  const processes = readProcesses();
  algorithm.schedule(processes, (step) => steps.push(step));
  practice = { algorithm, processes, steps, step: 0, segments: [], tries: 0, asked: 0, right: 0 };
  $('feedback').textContent = '';
  skipObvious();
  update();
  $('answers').firstChild.focus();
}

function advance() {
  const { chosen, time, end } = practice.steps[practice.step++];
  run(practice.segments, chosen, time, end);
  practice.tries = 0;
}

// With a single ready process there is nothing to decide, so fill it in and say so.
function skipObvious() {
  while (practice.steps[practice.step]?.ready.length === 1) {
    const { chosen, time, end } = practice.steps[practice.step];
    $('feedback').append(` At time ${time} only ${chosen.name} is ready, so it runs to ${end}.`);
    advance();
  }
}

function answer(guess) {
  const { algorithm, steps, step } = practice;
  const { ready, chosen, time, end } = steps[step];
  if (guess !== chosen) {
    practice.tries++;
    const place = ready.findIndex((r) => r.process === guess);
    $('feedback').textContent = `Not ${guess.name} (${algorithm.explain(ready[place], time, place)}). Check the rule and try again.`;
    return;
  }
  practice.asked++;
  if (!practice.tries) practice.right++;
  const values = ready.map((r, place) => algorithm.value(r, time, place));
  const best = values[ready.findIndex((r) => r.process === chosen)];
  const tie = values.filter((v) => v === best).length > 1
    ? ' That was a tie.' : '';
  $('feedback').textContent = `Yes, ${chosen.name} runs from ${time} to ${end}. ${list(ready, algorithm, time)}.${tie}`;
  advance();
  skipObvious();
  update();
  $('answers').firstChild.focus();
}

function drawPractice(processes) {
  const { algorithm, steps, step, segments, asked, right } = practice;
  const done = step === steps.length;
  const now = segments.at(-1)?.end ?? 0;
  const button = (textContent, onclick, className = '') =>
    el('button', { type: 'button', textContent, onclick, className });
  const stop = button(done ? 'See all schedules' : 'Stop practice', () => {
    practice = undefined;
    update();
    $('start').focus();
  }, 'quiet');

  $('rule').textContent = `${algorithm.short}: ${algorithm.rule} Ties go to the earlier arrival, then to the process listed first.`;
  if (done) {
    const times = metrics(processes, segments);
    const waiting = format(average(times.map((t) => t.waiting)));
    const score = asked ? `You got ${right} of ${asked} right first time.` : 'There was nothing to decide: no two processes were ready together.';
    $('prompt').textContent = `Schedule complete. ${score} Average waiting time: ${waiting}.`;
    $('answers').replaceChildren(button('Practise again', startPractice), stop);
  } else {
    const { time, ready } = steps[step];
    const choices = processes.filter((p) => ready.some((r) => r.process === p));
    $('prompt').textContent = `Time ${time}: which process runs next?`;
    $('answers').replaceChildren(...choices.map((p) => button(p.name, () => answer(p))), stop);
  }
  const note = done ? 'Complete' : `Filled in to time ${now}`;
  drawChart([{ ...algorithm, segments, note }], steps.at(-1).end);
}

function update() {
  const processes = readProcesses();
  const full = processes.length >= MAX_PROCESSES;
  $('add').disabled = full;
  $('results').hidden = !processes.length || Boolean(practice);
  $('question').hidden = !practice;

  const invalid = [...$('form').querySelectorAll('input')].filter((input) => !input.checkValidity());
  for (const input of $('form').querySelectorAll('input')) input.setAttribute('aria-invalid', invalid.includes(input));
  const stale = invalid.length > 0 && processes.length > 0;
  $('chart').classList.toggle('stale', stale);
  $('results').classList.toggle('stale', stale);
  $('message').textContent = invalid.length
    ? 'Fix the marked fields to update the schedules. Every process needs a name, a whole arrival from 0 to 99 and a whole burst from 1 to 99. The quantum goes from 1 to 99.'
    : full ? `${MAX_PROCESSES} processes is the maximum.` : '';

  $('start').disabled = invalid.length > 0 || !processes.length;
  if (!processes.length) {
    $('chart').replaceChildren(el('p', { className: 'empty', textContent: 'Add a process to see its schedules.' }));
    return;
  }
  if (invalid.length) return;
  if (practice) {
    drawPractice(practice.processes);
    return;
  }

  const results = algorithms.map(({ short, long, schedule }) => {
    const segments = schedule(processes);
    const times = metrics(processes, segments);
    const waiting = average(times.map((t) => t.waiting));
    const turnaround = average(times.map((t) => t.turnaround));
    const note = `Average waiting ${format(waiting)}, turnaround ${format(turnaround)}`;
    return { short, long, segments, times, waiting, turnaround, note };
  });
  drawChart(results, Math.max(...results.map((r) => r.segments.at(-1).end)));
  $('tables').replaceChildren(
    table('Waiting time = turnaround − burst', processes, results, 'waiting'),
    table('Turnaround time = completion − arrival', processes, results, 'turnaround'));
  $('text').replaceChildren(...results.flatMap((r) => [
    el('dt', { textContent: r.short }), el('dd', { textContent: asText(r.segments) })]));
}

// Changing the exercise ends any practice on the old one.
function edited() {
  practice = undefined;
  update();
}

$('algorithm').append(...algorithms.map((a) => el('option', { textContent: `${a.short}, ${a.long.toLowerCase()}` })));
$('rules').append(...algorithms.flatMap((a) => [el('dt', { textContent: a.short }), el('dd', { textContent: a.rule })]));
$('add').onclick = () => {
  const row = addRow(undefined, 0, 1);
  edited();
  row.querySelector('input').select();
};
$('clear').onclick = () => {
  $('rows').replaceChildren();
  edited();
  $('add').focus();
};
$('theme').onclick = () => {
  const theme = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  document.documentElement.dataset.theme = theme;
  localStorage.setItem('theme', theme);
};
$('form').oninput = edited;
$('start').onclick = startPractice;
$('form').onsubmit = (event) => event.preventDefault();

[['A', 0, 3], ['B', 2, 6], ['C', 4, 4], ['D', 6, 5], ['E', 8, 2]].forEach((p) => addRow(...p));
let width;
new ResizeObserver(([entry]) => {
  if (entry.contentRect.width === width) return;
  width = entry.contentRect.width;
  update();
}).observe($('chart'));
