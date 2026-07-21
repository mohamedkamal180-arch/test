import { readFileSync, writeFileSync } from 'fs';
let content = readFileSync('server.ts', 'utf8');

content = content.replace(/findBestAvailableSpots/g, 'smartPickSpots');
content = content.replace(/isTimesOverlap/g, 'timeOverlap');

writeFileSync('server.ts', content, 'utf8');
