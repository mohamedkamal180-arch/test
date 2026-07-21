import { readFileSync, writeFileSync } from 'fs';
let content = readFileSync('src/App.tsx', 'utf8');

const newAutoAllocate = `
  const handleAutoAllocate = async (id: string) => {
    try {
      const actorName = user?.name || user?.username || 'Admin';
      const actorRole = user?.role || 'admin';
      const res = await fetch(\`/api/requests/\${id}/auto-allocate\`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': \`Bearer \${localStorage.getItem('gov_parking_token')}\`
        }
      });
      if (!res.ok) {
        const err = await res.json();
        alert(isAr ? (err.error || 'خطأ في التخصيص') : (err.error || 'Allocation error'));
        return;
      }
      alert(isAr ? 'تم التخصيص الذكي بنجاح' : 'Smart allocation successful');
      refreshData();
    } catch (e: any) {
      alert(isAr ? 'حدث خطأ في النظام' : 'System error');
    }
  };
`;

content = content.replace(/const handleAutoAllocate = async \(id: string\) => \{[\s\S]*?refreshData\(\);\s*\}\s*catch[\s\S]*?\}\s*\};\s*const/g, newAutoAllocate + '\n  const');

writeFileSync('src/App.tsx', content, 'utf8');
