import { readFileSync, writeFileSync } from 'fs';
let content = readFileSync('server/db_helpers.ts', 'utf8');

const newFunctions = `
export async function spotsTakenOn(date: string, from: string, to: string, exceptId?: string): Promise<Set<string>> {
  const reqs = await db.getRequests();
  const occupiedSpots = new Set<string>();
  reqs.forEach(r => {
    if (r.id !== exceptId && ['reserved', 'in_progress'].includes(r.status) && r.date === date) {
      if (timeOverlap(r.from, r.to, from, to)) {
        if (Array.isArray(r.spots)) {
          r.spots.forEach(s => occupiedSpots.add(s));
        } else if (r.spot) {
          occupiedSpots.add(r.spot);
        }
      }
    }
  });
  return occupiedSpots;
}

export async function freeSpotsOn(date: string, from: string, to: string, exceptId?: string): Promise<string[]> {
  const settings = await db.getSettings();
  const allSpots: string[] = [];
  const spotGroups = settings.spotGroups || [{ prefix: 'V', from: 1, to: 14 }];
  spotGroups.forEach(g => {
    for (let i = g.from; i <= g.to; i++) {
      allSpots.push(\`\${g.prefix}\${String(i).padStart(2, '0')}\`);
    }
  });
  const oos = settings.oosSpots || [];
  const activeSpots = allSpots.filter(s => !oos.includes(s));
  
  const occupied = await spotsTakenOn(date, from, to, exceptId);
  return activeSpots.filter(s => !occupied.has(s));
}

export async function sweepNoShows() {
  const settings = await db.getSettings();
  const graceMinutes = settings.noShowGrace || 30;
  const nowQatar = getQatarTime();
  const todayStr = nowQatar.toISOString().split('T')[0];
  const currentMins = nowQatar.getHours() * 60 + nowQatar.getMinutes();
  
  const reqs = await db.getRequests();
  let changed = false;
  
  for (const r of reqs) {
    if (r.status === 'reserved' && r.date === todayStr) {
      const deadlineMins = hm2min(r.to) + graceMinutes;
      if (currentMins > deadlineMins) {
        const gate = Array.isArray(r.gate) ? [...r.gate] : [];
        let allLeft = true;
        let modified = false;
        
        for (let i = 0; i < r.plates.length; i++) {
          if (!gate[i]) gate[i] = { in: null, out: null };
          if (!gate[i].in && !gate[i].out) {
            gate[i].out = Date.now();
            (gate[i] as any).noShow = true;
            modified = true;
          }
          if (!gate[i].out) allLeft = false;
        }
        
        if (modified) {
          const logEntries = r.log ? [...r.log] : [];
          logEntries.push({
            w: \`إلغاء تلقائي وتحرير للموقف لعدم الحضور - تجاوز (\${graceMinutes} دقيقة)\`,
            t: Date.now(),
            type: 'bad'
          });
          
          await db.updateRequest(r.id, {
            status: allLeft ? 'completed' : r.status,
            gate,
            log: logEntries
          });
          changed = true;
          
          await db.addAuditLog({
            id: 'A' + Date.now().toString(36) + Math.random().toString(36).slice(2, 4),
            at: Date.now(),
            who: 'النظام التلقائي',
            whoRole: 'admin',
            action: 'released',
            reqId: r.id,
            detail: \`تحرير تلقائي لعدم الحضور لطلب \${r.id}\`
          });
        }
      }
    }
  }
}
`;

content = content.replace(
  '// Automatic Spot Allocation Algorithm',
  newFunctions + '\n// Automatic Spot Allocation Algorithm'
);

content = content.replace(/findBestAvailableSpots/g, 'smartPickSpots');

// replace inside smartPickSpots to use freeSpotsOn
content = content.replace(
  /\/\/ 1\. Generate all physical spots[\s\S]*?\/\/ Available spots list\n\s*const availableSpots.*?\n/m,
  `const availableSpots = await freeSpotsOn(req.date, req.from, req.to, req.id);\n`
);

writeFileSync('server/db_helpers.ts', content, 'utf8');
