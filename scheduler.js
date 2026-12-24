// CPU scheduling algorithms. A process is { name, arrival, burst } with integer arrival >= 0 and burst >= 1.
// Each algorithm returns [{ process, start, end }]; gaps between segments are idle CPU time.
// The optional onDecision callback gets { time, end, chosen, ready: [{ process, left }] } each time the CPU
// picks a process; for round robin, ready is the queue in order.
// Ties go to the earlier arrival, then to the process listed first.

const byArrival = (a, b) => a.arrival - b.arrival; // sort() is stable, so list order breaks ties

export function run(segments, process, start, end) {
  const last = segments.at(-1);
  if (last?.process === process && last.end === start) last.end = end;
  else segments.push({ process, start, end });
}

// better(a, b, time) is true when a must run before b.
function nonPreemptive(processes, better, onDecision) {
  const waiting = [...processes].sort(byArrival);
  const segments = [];
  let time = 0;
  while (waiting.length) {
    time = Math.max(time, waiting[0].arrival);
    const ready = waiting.filter((p) => p.arrival <= time);
    const next = ready.reduce((best, p) => (better(p, best, time) ? p : best));
    const end = time + next.burst;
    onDecision?.({ time, end, chosen: next, ready: ready.map((p) => ({ process: p, left: p.burst })) });
    waiting.splice(waiting.indexOf(next), 1);
    run(segments, next, time, end);
    time = end;
  }
  return segments;
}

export const fcfs = (processes, onDecision) => nonPreemptive(processes, () => false, onDecision);

export const sjf = (processes, onDecision) =>
  nonPreemptive(processes, (a, b) => a.burst < b.burst, onDecision);

// Response ratio is (wait + burst) / burst, compared as wait / burst and cross-multiplied to stay exact.
export const hrrn = (processes, onDecision) =>
  nonPreemptive(processes, (a, b, t) => (t - a.arrival) * b.burst > (t - b.arrival) * a.burst, onDecision);

export function srtf(processes, onDecision) {
  const left = new Map([...processes].sort(byArrival).map((p) => [p, p.burst]));
  const segments = [];
  let time = 0;
  while (left.size) {
    time = Math.max(time, Math.min(...[...left.keys()].map((p) => p.arrival)));
    const ready = [...left.keys()].filter((p) => p.arrival <= time);
    const next = ready.reduce((best, p) => (left.get(p) < left.get(best) ? p : best));
    const arrivals = [...left.keys()].map((p) => p.arrival).filter((arrival) => arrival > time);
    const end = Math.min(time + left.get(next), ...arrivals);
    onDecision?.({ time, end, chosen: next, ready: ready.map((p) => ({ process: p, left: left.get(p) })) });
    run(segments, next, time, end);
    left.set(next, left.get(next) - (end - time));
    if (!left.get(next)) left.delete(next);
    time = end;
  }
  return segments;
}

// A process arriving exactly when a quantum ends is queued before the preempted process.
export function rr(processes, quantum, onDecision) {
  const pending = [...processes].sort(byArrival);
  const left = new Map(pending.map((p) => [p, p.burst]));
  const queue = [];
  const segments = [];
  let time = 0;
  while (pending.length || queue.length) {
    if (!queue.length) time = Math.max(time, pending[0].arrival);
    while (pending[0]?.arrival <= time) queue.push(pending.shift());
    const ready = queue.map((p) => ({ process: p, left: left.get(p) }));
    const next = queue.shift();
    const end = time + Math.min(quantum, left.get(next));
    onDecision?.({ time, end, chosen: next, ready });
    run(segments, next, time, end);
    left.set(next, left.get(next) - (end - time));
    time = end;
    while (pending[0]?.arrival <= time) queue.push(pending.shift());
    if (left.get(next)) queue.push(next);
  }
  return segments;
}

export function metrics(processes, segments) {
  return processes.map((process) => {
    const completion = segments.findLast((s) => s.process === process).end;
    const turnaround = completion - process.arrival;
    return { process, completion, turnaround, waiting: turnaround - process.burst };
  });
}
