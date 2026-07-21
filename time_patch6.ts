import { readFileSync, writeFileSync } from 'fs';
let content = readFileSync('server.ts', 'utf8');

const newNoShow = `
  // --- No Show Background Monitoring Task (Qatar local calendar checks) ---
  function startNoShowCron() {
    setInterval(async () => {
      try {
        const { sweepNoShows } = require('./server/db_helpers');
        await sweepNoShows();
      } catch (e) {
        console.error('Error in sweepNoShows:', e);
      }
    }, 60000); // Check every minute as requested ("يعمل كل دقيقة")
  }
`;

content = content.replace(/\/\/ --- No Show Background Monitoring Task[\s\S]*?startNoShowCron\(\);/g, newNoShow + '\n  startNoShowCron();');

writeFileSync('server.ts', content, 'utf8');
