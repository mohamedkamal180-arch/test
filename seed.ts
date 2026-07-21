import { db_instance as db } from './server/db';
import { findBestAvailableSpots } from './server/db_helpers';

async function run() {
  console.log('Seeding test bookings...');
  const date = new Date().toISOString().split('T')[0]; // Today
  
  const requests = [
    {
      id: 'PR-TEST-1',
      createdAt: Date.now() - 10000,
      status: 'submitted',
      ownerUsername: 'host',
      host: {
        name: 'موظف 1', dept: 'التفتيش', section: 'قسم', mobile: '55667788', email: 'a@mol.gov.qa'
      },
      visitors: ['زائر 1'],
      entity: 'جهة 1',
      purpose: 'اجتماع',
      location: 'الدور 1',
      category: 'vip',
      custom: {},
      date: date,
      from: '08:00',
      to: '10:00',
      plates: ['111111'],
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
    },
    {
      id: 'PR-TEST-2',
      createdAt: Date.now() - 5000,
      status: 'endorsed',
      ownerUsername: 'host',
      host: {
        name: 'موظف 2', dept: 'التفتيش', section: 'قسم', mobile: '55667788', email: 'a@mol.gov.qa'
      },
      visitors: ['زائر 2'],
      entity: 'جهة 2',
      purpose: 'اجتماع',
      location: 'الدور 1',
      category: 'senior',
      custom: {},
      date: date,
      from: '09:00',
      to: '11:00',
      plates: ['222222'],
      reasons: { vip: true },
      pledge: true,
      spots: [],
      spot: null,
      endorser: 'المدير العام',
      endorsedAt: Date.now() - 4000,
      reserver: null,
      reservedAt: null,
      rejectNote: null,
      arrivedAt: null,
      releasedAt: null,
      log: []
    },
    {
      id: 'PR-TEST-3',
      createdAt: Date.now() - 2000,
      status: 'reserved',
      ownerUsername: 'host',
      host: {
        name: 'موظف 3', dept: 'التفتيش', section: 'قسم', mobile: '55667788', email: 'a@mol.gov.qa'
      },
      visitors: ['زائر 3'],
      entity: 'جهة 3',
      purpose: 'اجتماع',
      location: 'الدور 1',
      category: 'vip',
      custom: {},
      date: date,
      from: '10:30',
      to: '12:30',
      plates: ['333333'],
      reasons: { vip: true },
      pledge: true,
      spots: ['V01'],
      spot: 'V01',
      endorser: 'المدير العام',
      endorsedAt: Date.now() - 1500,
      reserver: 'النظام',
      reservedAt: Date.now() - 1000,
      rejectNote: null,
      arrivedAt: null,
      releasedAt: null,
      log: []
    }
  ];

  for (const r of requests) {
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
