/**
 * Time-window aware visit ordering (small VRPTW, single vehicle).
 * Node 0 is the start location; nodes 1..n are visits.
 * Each visit has a window [earliest, latest] for the start of service (seconds since epoch)
 * and a service duration. Arriving early means waiting; arriving after `latest` is lateness.
 * Cost = travel time + heavy lateness penalty + small waiting penalty, so the
 * result balances distance against appointment times instead of sorting by distance.
 */
export type Visit = { earliest: number; latest: number; target: number; service: number };

export type Evaluation = {
  order: number[]; // visit indices (1-based nodes)
  cost: number;
  travel: number;
  distance: number;
  lateness: number;
  legs: { from: number; to: number; duration: number; distance: number; arrival: number; serviceStart: number; late: number; wait: number }[];
  endTime: number;
};

const LATE_WEIGHT = 10;
const WAIT_WEIGHT = 0.2;

export function evaluate(order: number[], visits: Visit[], dur: number[][], dist: number[][], startTime: number): Evaluation {
  let t = startTime;
  let prev = 0;
  let travel = 0;
  let distance = 0;
  let lateness = 0;
  let wait = 0;
  const legs: Evaluation['legs'] = [];
  for (const node of order) {
    const v = visits[node - 1];
    const d = dur[prev][node];
    const arrival = t + d;
    const serviceStart = Math.max(arrival, v.earliest);
    const late = Math.max(0, serviceStart - v.latest);
    const w = Math.max(0, v.earliest - arrival);
    legs.push({ from: prev, to: node, duration: d, distance: dist[prev][node], arrival, serviceStart, late, wait: w });
    travel += d;
    distance += dist[prev][node];
    lateness += late;
    wait += w;
    t = serviceStart + v.service;
    prev = node;
  }
  return { order, cost: travel + LATE_WEIGHT * lateness + WAIT_WEIGHT * wait, travel, distance, lateness, legs, endTime: t };
}

function* permutations(arr: number[]): Generator<number[]> {
  if (arr.length <= 1) {
    yield arr;
    return;
  }
  for (let i = 0; i < arr.length; i++) {
    const rest = [...arr.slice(0, i), ...arr.slice(i + 1)];
    for (const p of permutations(rest)) yield [arr[i], ...p];
  }
}

export function optimize(visits: Visit[], dur: number[][], dist: number[][], startTime: number): Evaluation {
  const nodes = visits.map((_, i) => i + 1);
  const ev = (o: number[]) => evaluate(o, visits, dur, dist, startTime);
  if (nodes.length === 0) return ev([]);

  // Exact search for a typical day (≤ 8 visits = 40,320 orders).
  if (nodes.length <= 8) {
    let best = ev(nodes);
    for (const p of permutations(nodes)) {
      const e = ev(p);
      if (e.cost < best.cost) best = e;
    }
    return best;
  }

  // Larger days: best of (time-ordered, greedy) seeds, then 2-opt + relocate improvement.
  const byTime = [...nodes].sort((a, b) => visits[a - 1].target - visits[b - 1].target);
  const greedy: number[] = [];
  const left = new Set(nodes);
  let t = startTime;
  let cur = 0;
  while (left.size) {
    let bestN = -1;
    let bestScore = Infinity;
    for (const n of left) {
      const v = visits[n - 1];
      const arr = t + dur[cur][n];
      const score = dur[cur][n] + LATE_WEIGHT * Math.max(0, arr - v.latest) + WAIT_WEIGHT * Math.max(0, v.earliest - arr) + 0.5 * Math.max(0, v.latest - arr);
      if (score < bestScore) [bestScore, bestN] = [score, n];
    }
    const v = visits[bestN - 1];
    t = Math.max(t + dur[cur][bestN], v.earliest) + v.service;
    cur = bestN;
    greedy.push(bestN);
    left.delete(bestN);
  }
  let best = [ev(byTime), ev(greedy)].sort((a, b) => a.cost - b.cost)[0];
  let improved = true;
  while (improved) {
    improved = false;
    const o = best.order;
    for (let i = 0; i < o.length - 1 && !improved; i++) {
      for (let j = i + 1; j < o.length && !improved; j++) {
        const twoOpt = [...o.slice(0, i), ...o.slice(i, j + 1).reverse(), ...o.slice(j + 1)];
        const moved = [...o];
        const [x] = moved.splice(i, 1);
        moved.splice(j, 0, x);
        for (const cand of [twoOpt, moved]) {
          const e = ev(cand);
          if (e.cost + 1e-6 < best.cost) {
            best = e;
            improved = true;
            break;
          }
        }
      }
    }
  }
  return best;
}
