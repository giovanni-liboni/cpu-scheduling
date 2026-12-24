const $ = (id) => document.getElementById(id);

const stops = [
  ['.input', 'Each row is a process. Arrival is when it becomes ready to run, and burst is how much CPU time it needs. Change any value and the schedules update as you type.'],
  ['.quantum', 'Only round robin uses the quantum: the longest a process can run before the next one in the queue gets its turn.'],
  ['#chart', 'Read each schedule from left to right. One square is one unit of time, and an empty square means the CPU is idle.'],
  ['#tables', 'Compare the algorithms here. Waiting time is how long a process was ready but not running. Turnaround is the time from arrival to finish. Lower is better for both.'],
  ['.practice', 'Now try it yourself. Choose an algorithm and start practice. The answers are hidden, and you pick which process runs next.'],
];

let shown; // stops visible right now: the tables are hidden during practice
let current;

function show(index) {
  document.querySelector('.spotlight')?.classList.remove('spotlight');
  current = index;
  const [selector, text] = shown[index];
  const target = document.querySelector(selector);
  target.classList.add('spotlight');
  target.scrollIntoView({ block: 'start' });
  $('tour-count').textContent = `Step ${index + 1} of ${shown.length}`;
  $('tour-text').textContent = text;
  $('tour-back').hidden = index === 0;
  $('tour-next').textContent = index === shown.length - 1 ? 'Done' : 'Next';
}

$('tour-start').onclick = () => {
  shown = stops.filter(([selector]) => document.querySelector(selector).checkVisibility());
  $('tour').showModal();
  show(0);
};
$('tour-next').onclick = () => {
  if (current < shown.length - 1) return show(current + 1);
  $('tour').close();
  $('algorithm').focus();
};
$('tour-back').onclick = () => {
  show(current - 1);
  $('tour-next').focus();
};
$('tour-close').onclick = () => $('tour').close();
$('tour').onclose = () => document.querySelector('.spotlight').classList.remove('spotlight');
