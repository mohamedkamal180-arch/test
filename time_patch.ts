import { readFileSync, writeFileSync } from 'fs';
let content = readFileSync('server/db_helpers.ts', 'utf8');

content = content.replace(
  '// Generate sequential PR-YYYY-NNNN ID',
  `// Time-based core functions
export function hm2min(hhmm: string): number {
  if (!hhmm) return 0;
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function min2hm(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return \`\${String(h).padStart(2, '0')}:\${String(m).padStart(2, '0')}\`;
}

export function smartWindow(arrival: string, meeting: string, durationMin: number) {
  const fromM = hm2min(arrival) - 15;
  const toM = hm2min(meeting) + durationMin;
  return {
    from: min2hm(fromM),
    to: min2hm(toM)
  };
}

export function timeOverlap(aFrom: string, aTo: string, bFrom: string, bTo: string): boolean {
  return hm2min(aFrom) < hm2min(bTo) && hm2min(bFrom) < hm2min(aTo);
}

// Generate sequential PR-YYYY-NNNN ID`
);

content = content.replace(
  'export function isTimesOverlap(from1: string, to1: string, from2: string, to2: string): boolean {\n  return from1 < to2 && to1 > from2;\n}',
  `// (Removed isTimesOverlap in favor of timeOverlap)`
);
content = content.replace(/isTimesOverlap/g, 'timeOverlap');

writeFileSync('server/db_helpers.ts', content, 'utf8');
