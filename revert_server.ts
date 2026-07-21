import { readFileSync, writeFileSync } from 'fs';
let content = readFileSync('server.ts', 'utf8');

// Remove auto-allocate route
content = content.replace(/\/\/ Auto-allocate[\s\S]*?app\.post\('\/api\/requests\/:id\/decide'/g, "app.post('/api/requests/:id/decide'");

writeFileSync('server.ts', content, 'utf8');
