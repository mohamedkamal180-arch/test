export function hm2min(hhmm: string): number {
  if (!hhmm) return 0;
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function min2hm(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function smartWindow(arrival: string, meeting: string, durationMin: number) {
  const arrM = hm2min(arrival);
  const meetM = hm2min(meeting);
  const fromM = arrM - 15;
  const toM = meetM + durationMin;
  return {
    from: min2hm(fromM),
    to: min2hm(toM)
  };
}

export function timeOverlap(aFrom: string, aTo: string, bFrom: string, bTo: string): boolean {
  return hm2min(aFrom) < hm2min(bTo) && hm2min(bFrom) < hm2min(aTo);
}
