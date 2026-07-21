import { readFileSync, writeFileSync } from 'fs';
let content = readFileSync('src/App.tsx', 'utf8');

// Remove handleAutoAllocate logic
content = content.replace(/  const handleAutoAllocate = async \(id: string\) => \{[\s\S]*?refreshData\(\);\s*\}\s*catch[\s\S]*?\}\s*\};\s*/g, '');

// Remove onAutoAssign from components
content = content.replace(/onAutoAssign=\{handleAutoAllocate\}/g, '');

writeFileSync('src/App.tsx', content, 'utf8');
