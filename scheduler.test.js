import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fcfs, sjf, srtf, hrrn, rr, metrics } from './scheduler.js';

const make = (...rows) => rows.map(([name, arrival, burst]) => ({ name, arrival, burst }));
const show = (segments) => segments.map((s) => `${s.process.name}${s.start}-${s.end}`).join(' ');

// Classic textbook set (Stallings), listed out of arrival order on purpose.
const set = make(['C', 4, 4], ['A', 0, 3], ['B', 2, 6], ['D', 6, 5], ['E', 8, 2]);

test('textbook schedules', () => {
  assert.equal(show(fcfs(set)), 'A0-3 B3-9 C9-13 D13-18 E18-20');
  assert.equal(show(sjf(set)), 'A0-3 B3-9 E9-11 C11-15 D15-20');
  assert.equal(show(srtf(set)), 'A0-3 B3-4 C4-8 E8-10 B10-15 D15-20');
  assert.equal(show(hrrn(set)), 'A0-3 B3-9 C9-13 E13-15 D15-20');
  assert.equal(show(rr(set, 4)), 'A0-3 B3-7 C7-11 D11-15 B15-17 E17-19 D19-20');
});

test('round robin queues an arrival before the process preempted at the same instant', () => {
  assert.equal(show(rr(make(['A', 0, 4], ['B', 2, 2]), 2)), 'A0-2 B2-4 A4-6');
});

test('round robin does not waste the rest of a quantum', () => {
  assert.equal(show(rr(make(['A', 0, 1], ['B', 0, 1]), 4)), 'A0-1 B1-2');
});

test('HRRN keeps the fractional part of the ratio', () => {
  // At t=10 the ratios are B 1.9 and C 1.8: integer division would call them equal.
  assert.equal(show(hrrn(make(['A', 0, 10], ['C', 2, 10], ['B', 1, 10]))), 'A0-10 B10-20 C20-30');
  assert.equal(show(hrrn(make(['A', 0, 10], ['C', 1, 20], ['B', 2, 10]))), 'A0-10 B10-20 C20-40');
});

test('idle CPU time leaves a gap and all algorithms agree on a lone process', () => {
  const gap = make(['A', 1, 2], ['B', 5, 1]);
  for (const algorithm of [fcfs, sjf, srtf, hrrn, (p) => rr(p, 1)]) {
    assert.equal(show(algorithm(gap)), 'A1-3 B5-6');
    assert.deepEqual(algorithm([]), []);
  }
});

test('decisions list who was ready', () => {
  const steps = [];
  srtf(set, (d) => steps.push(d));
  assert.deepEqual(steps.map((d) => d.time), [0, 2, 3, 4, 6, 8, 10, 15]);
  assert.equal(steps[3].chosen.name, 'C');
  assert.deepEqual(steps[3].ready.map((r) => [r.process.name, r.left]), [['B', 5], ['C', 4]]);

  const queues = [];
  rr(set, 4, (d) => queues.push(d.ready.map((r) => r.process.name).join('')));
  assert.deepEqual(queues, ['A', 'B', 'CDB', 'DBE', 'BED', 'ED', 'D']);
});

test('metrics', () => {
  const [c] = metrics(set, fcfs(set));
  assert.deepEqual([c.completion, c.turnaround, c.waiting], [13, 9, 5]);
});
