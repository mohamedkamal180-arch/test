import { readFileSync, writeFileSync } from 'fs';
let content = readFileSync('server.ts', 'utf8');

// Remove startNoShowCron()
content = content.replace(/\/\/ --- No Show Background Monitoring Task[\s\S]*?startNoShowCron\(\);/g, '');

// Remove processWaitingList() calls
content = content.replace(/\s*\/\/ Completely freed, run waiting list promotions!\s*await processWaitingList\(\);/g, '');
content = content.replace(/\s*\/\/ Free any allocated spots if deleted while active\s*if \(\['reserved', 'in_progress'\]\.includes\(request\.status\)\) \{\s*await processWaitingList\(\);\s*\}/g, '');

writeFileSync('server.ts', content, 'utf8');
