import { readFileSync, writeFileSync } from 'fs';
let content = readFileSync('server/db_helpers.ts', 'utf8');

// Remove the injected newFunctions
content = content.replace(/export async function spotsTakenOn[\s\S]*?\/\/ Automatic Spot Allocation Algorithm/m, '// Automatic Spot Allocation Algorithm');

// Remove time-based core functions
content = content.replace(/\/\/ Time-based core functions[\s\S]*?\/\/ Generate sequential PR-YYYY-NNNN ID/m, '// Generate sequential PR-YYYY-NNNN ID');

// Rename smartPickSpots back to findBestAvailableSpots
content = content.replace(/smartPickSpots/g, 'findBestAvailableSpots');

// Re-inject the original findBestAvailableSpots logic
content = content.replace(
  /const availableSpots = await freeSpotsOn\(req\.date, req\.from, req\.to, req\.id\);\n/m,
  `// 1. Generate all physical spots
  const allSpots: string[] = [];
  const spotGroups = settings.spotGroups || [{ prefix: 'V', from: 1, to: 14 }];
  spotGroups.forEach(g => {
    for (let i = g.from; i <= g.to; i++) {
      allSpots.push(\`\${g.prefix}\${String(i).padStart(2, '0')}\`);
    }
  });

  // 2. Exclude Out-Of-Service
  const oos = settings.oosSpots || [];
  const activeSpots = allSpots.filter(s => !oos.includes(s));

  // 3. Exclude spots that overlap in time and date
  const occupiedSpots = new Set<string>();
  reqs.forEach(r => {
    if (r.id !== req.id && ['reserved', 'in_progress'].includes(r.status) && r.date === req.date) {
      if (isTimesOverlap(req.from, req.to, r.from, r.to)) {
        if (Array.isArray(r.spots)) {
          r.spots.forEach(s => occupiedSpots.add(s));
        } else if (r.spot) {
          occupiedSpots.add(r.spot);
        }
      }
    }
  });

  // Available spots list
  const availableSpots = activeSpots.filter(s => !occupiedSpots.has(s));
`
);

// Bring back isTimesOverlap
content = content.replace(
  '// (Removed isTimesOverlap in favor of timeOverlap)',
  `export function isTimesOverlap(from1: string, to1: string, from2: string, to2: string): boolean {
  return from1 < to2 && to1 > from2;
}`
);

// Fix any timeOverlap references in the rest of the file
content = content.replace(/timeOverlap/g, 'isTimesOverlap');

writeFileSync('server/db_helpers.ts', content, 'utf8');
