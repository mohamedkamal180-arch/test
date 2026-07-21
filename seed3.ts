import { db_instance as db } from './server/db';

async function run() {
  const date = new Date().toISOString().split('T')[0];
  const reqs = [
    {
      id: 'PR-TEST-4',
      createdAt: Date.now(),
      status: 'submitted',
      ownerUsername: 'host',
      host: {
        name: 'موظف', dept: 'التفتيش', section: 'قسم', mobile: '55667788', email: 'a@mol.gov.qa'
      },
      visitors: ['زائر 4'],
      entity: 'جهة',
      purpose: 'اجتماع',
      location: 'الدور 1',
      category: 'vip',
      custom: {},
      date: date,
      from: '12:30',
      to: '14:30',
      plates: ['444444'],
      reasons: { vip: true },
      pledge: true,
      spots: [],
      spot: null,
      endorser: null,
      endorsedAt: null,
      reserver: null,
      reservedAt: null,
      rejectNote: null,
      arrivedAt: null,
      releasedAt: null,
      log: []
    }
  ];

  for (const r of reqs) {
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
