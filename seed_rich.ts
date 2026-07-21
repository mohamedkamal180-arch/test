import { db_instance as db } from './server/db';
import { findBestAvailableSpots } from './server/db_helpers';

async function run() {
  console.log('Seeding rich test data...');
  const date = new Date().toISOString().split('T')[0];
  const now = Date.now();

  const baseReq = {
    ownerUsername: 'host',
    host: { name: 'موظف 1', dept: 'التفتيش', section: 'قسم', mobile: '55667788', email: 'a@mol.gov.qa' },
    entity: 'وزارة',
    purpose: 'اجتماع',
    location: 'الدور 1',
    custom: {},
    date: date,
    reasons: { vip: true },
    pledge: true,
    endorser: 'المدير العام',
    endorsedAt: now - 10000,
    reserver: 'النظام',
    reservedAt: now - 5000,
    rejectNote: null,
    arrivedAt: null,
    releasedAt: null,
    log: []
  };

  const requests = [
    {
      ...baseReq, id: 'PR-2026-0010', createdAt: now - 11000, status: 'waiting',
      visitors: ['زائر منتظر 1'], plates: ['909090'], category: 'vip',
      from: '14:00', to: '15:00', spots: [], spot: null,
      gate: [{ in: null, out: null, noShow: false }]
    },
    {
      ...baseReq, id: 'PR-2026-0011', createdAt: now - 10000, status: 'waiting',
      visitors: ['زائر منتظر 2'], plates: ['808080'], category: 'visitor',
      from: '13:30', to: '15:30', spots: [], spot: null,
      gate: [{ in: null, out: null, noShow: false }]
    }
  ];

  for (const r of requests) {
    try {
        await db.deleteRequest(r.id);
    } catch(e) {}
    try {
        await db.addRequest(r as any);
        console.log('Added', r.id);
    } catch (e) {
        console.error('Failed to add', r.id, e.message);
    }
  }

  process.exit(0);
}

run();
