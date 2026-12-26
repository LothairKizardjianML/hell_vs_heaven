/** Pieces to paint ahead of time, a few at each step, so that nothing has to be painted in a fight. */
let ahead: (() => void)[] = [];

/** Has pieces painted before they are needed. */
export function later(jobs: readonly (() => void)[]): void {
  ahead = [...jobs, ...ahead];
}

/** Paints waiting pieces until `ms` milliseconds have gone by. */
export function drawAhead(ms: number): void {
  const end = performance.now() + ms;
  while (ahead.length > 0 && performance.now() < end) ahead.shift()!();
}
