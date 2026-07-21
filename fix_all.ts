import { readFileSync, writeFileSync } from 'fs';

// 1. Fix server.ts (import of timeOverlap vs isTimesOverlap)
let serverContent = readFileSync('server.ts', 'utf8');
serverContent = serverContent.replace(/timeOverlap/g, 'isTimesOverlap');
writeFileSync('server.ts', serverContent, 'utf8');

// 2. Fix src/components/Dashboard.tsx
let dashboardContent = readFileSync('src/components/Dashboard.tsx', 'utf8');
dashboardContent = dashboardContent.replace(/onAutoAssign:\s*\(id:\s*string\)\s*=>\s*Promise<void>;/g, '');
dashboardContent = dashboardContent.replace(/onAutoAssign,?/g, '');
dashboardContent = dashboardContent.replace(/<button[^>]*onClick=\{[^}]*onAutoAssign[^}]*\}[^>]*>[\s\S]*?<\/button>/g, '');
writeFileSync('src/components/Dashboard.tsx', dashboardContent, 'utf8');

// 3. Fix src/components/ParkingMap.tsx
let mapContent = readFileSync('src/components/ParkingMap.tsx', 'utf8');
mapContent = mapContent.replace(/onAutoAssign:\s*\(id:\s*string\)\s*=>\s*Promise<void>;/g, '');
mapContent = mapContent.replace(/onAutoAssign,?/g, '');
mapContent = mapContent.replace(/<button[^>]*onClick=\{[^}]*onAutoAssign[^}]*\}[^>]*>[\s\S]*?<\/button>/g, '');
writeFileSync('src/components/ParkingMap.tsx', mapContent, 'utf8');

// 4. Fix src/App.tsx (remove the trailing onAutoAssign props left over)
let appContent = readFileSync('src/App.tsx', 'utf8');
appContent = appContent.replace(/\s*onAutoAssign=\{handleAutoAllocate\}/g, '');
appContent = appContent.replace(/\s*onAutoAssign=\{\s*\}/g, '');
writeFileSync('src/App.tsx', appContent, 'utf8');

