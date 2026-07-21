import { readFileSync, writeFileSync } from 'fs';
let content = readFileSync('server/db_helpers.ts', 'utf8');

content = content.replace(/\/\/ \(Removed isTimesOverlap in favor of isTimesOverlap\)/g, `export function isTimesOverlap(from1: string, to1: string, from2: string, to2: string): boolean {
  return from1 < to2 && to1 > from2;
}`);

writeFileSync('server/db_helpers.ts', content, 'utf8');
