import { readFileSync, writeFileSync } from 'fs';
let content = readFileSync('src/App.tsx', 'utf8');

content = content.replace(/      \}\)\(\)\}\n      <\/div>\n      \{\/\* Persistent warning banner in open mode \*\/\}/, "      })()}\n      {/* Persistent warning banner in open mode */}");

writeFileSync('src/App.tsx', content, 'utf8');
