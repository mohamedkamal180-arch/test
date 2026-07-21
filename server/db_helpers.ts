import { db_instance as db } from './db';
import { VisitorRequest, RequestStatus } from '../src/types';
import { signPermitQR } from './security';

// Convert Qatar Time Helper (UTC+3)
export function getQatarTime(): Date {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  return new Date(utc + 3 * 3600000);
}

// Normalize Plate Number: remove spaces/symbols, convert Hindi digits to Latin, uppercase
export function normalizePlate(plate: string): string {
  if (!plate) return '';
  const hindiDigits = [/٠/g, /١/g, /٢/g, /٣/g, /٤/g, /٥/g, /٦/g, /٧/g, /٨/g, /٩/g];
  let normalized = plate;
  for (let i = 0; i < 10; i++) {
    normalized = normalized.replace(hindiDigits[i], String(i));
  }
  return normalized.replace(/[\s\-_.]/g, '').toUpperCase().trim();
}

// Generate sequential PR-YYYY-NNNN ID
export async function generatePRId(): Promise<string> {
  const qatarDate = getQatarTime();
  const year = qatarDate.getFullYear();
  const prefix = `PR-${year}-`;

  const reqs = await db.getRequests();
  let maxNum = 0;

  reqs.forEach(r => {
    if (r.id.startsWith(prefix)) {
      const parts = r.id.split('-');
      if (parts.length === 3) {
        const num = parseInt(parts[2], 10);
        if (!isNaN(num) && num > maxNum) {
          maxNum = num;
        }
      }
    }
  });

  const nextNum = maxNum + 1;
  return `${prefix}${String(nextNum).padStart(4, '0')}`;
}

// Helper to check if two time ranges overlap
export function isTimesOverlap(from1: string, to1: string, from2: string, to2: string): boolean {
  return from1 < to2 && to1 > from2;
}

// Rank Category Priorities (Lower number = higher priority)
export function getCategoryPriority(cat: string): number {
  switch (cat?.toLowerCase()) {
    case 'vip': return 1;
    case 'senior': return 2;
    case 'disabled': return 3;
    case 'gov': return 4;
    case 'employee': return 5;
    case 'contractor': return 6;
    case 'regular':
    default: return 7;
  }
}

// Automatic Spot Allocation Algorithm
export async function findBestAvailableSpots(req: VisitorRequest, numRequired: number): Promise<string[] | null> {
  const settings = await db.getSettings();
  const reqs = await db.getRequests();

  // 1. Generate all physical spots
  const allSpots: string[] = [];
  const spotGroups = settings.spotGroups || [{ prefix: 'V', from: 1, to: 14 }];
  spotGroups.forEach(g => {
    for (let i = g.from; i <= g.to; i++) {
      const spotNum = String(i).padStart(2, '0');
      allSpots.push(`${g.prefix}${spotNum}`);
    }
  });

  // 2. Filter out Out Of Service (OOS) spots
  const oos = settings.oosSpots || [];
  const activeSpots = allSpots.filter(s => !oos.includes(s));

  // 3. Find spots occupied/reserved on the requested date and overlapping time window
  const occupiedSpots = new Set<string>();
  reqs.forEach(r => {
    if (r.id !== req.id && ['reserved', 'in_progress'].includes(r.status) && r.date === req.date) {
      if (isTimesOverlap(r.from, r.to, req.from, req.to)) {
        if (Array.isArray(r.spots)) {
          r.spots.forEach((s, idx) => {
            const g = r.gate?.[idx];
            // If the vehicle has already checked out, the spot is freed up early!
            if (!g || !g.out) {
              occupiedSpots.add(s);
            }
          });
        } else if (r.spot) {
          const g = r.gate?.[0];
          if (!g || !g.out) {
            occupiedSpots.add(r.spot);
          }
        }
      }
    }
  });

  // Available spots list
  const availableSpots = activeSpots.filter(s => !occupiedSpots.has(s));
  if (availableSpots.length < numRequired) {
    return null; // Not enough spots available
  }

  // 4. Calculate historical wear/tear usage for each active spot
  const spotUsageCount: Record<string, number> = {};
  activeSpots.forEach(s => { spotUsageCount[s] = 0; });
  reqs.forEach(r => {
    if (r.spots) {
      r.spots.forEach(s => {
        if (spotUsageCount[s] !== undefined) {
          spotUsageCount[s]++;
        }
      });
    }
  });

  // 5. Determine zone preference matching
  // settings.spotZones maps spots/prefixes to categories, e.g. { "V01": "vip", "V02": "vip" }
  const spotZones = settings.spotZones || {};

  // Helper to score a spot (lower score is better/higher priority)
  function scoreSpot(spot: string): number {
    // Priority 1: Preferred Zone match
    const preferredCategory = spotZones[spot] || '';
    const zoneMatchScore = preferredCategory.toLowerCase() === req.category.toLowerCase() ? 0 : 1;

    // Priority 2: Historical wear count
    const usageCount = spotUsageCount[spot] || 0;

    // Priority 3: Distance to entrance (numerical value inside spot string)
    const match = spot.match(/\d+/);
    const distanceScore = match ? parseInt(match[0], 10) : 999;

    // We combine them into a composite sorting metric or handle them in the comparator
    return zoneMatchScore;
  }

  // Sort available spots
  availableSpots.sort((a, b) => {
    const scoreA = scoreSpot(a);
    const scoreB = scoreSpot(b);

    if (scoreA !== scoreB) {
      return scoreA - scoreB; // Preferred zone first
    }

    const usageA = spotUsageCount[a] || 0;
    const usageB = spotUsageCount[b] || 0;
    if (usageA !== usageB) {
      return usageA - usageB; // Least historically used first
    }

    // Alphabetic/Numerical sort (closest physical spot)
    const numA = parseInt(a.replace(/^\D+/g, ''), 10) || 0;
    const numB = parseInt(b.replace(/^\D+/g, ''), 10) || 0;
    if (numA !== numB) {
      return numA - numB;
    }
    return a.localeCompare(b);
  });

  // Take the top matching spots
  return availableSpots.slice(0, numRequired);
}

// Run waiting list allocation engine on all waiting requests
export async function processWaitingList() {
  const reqs = await db.getRequests();
  const waitingReqs = reqs.filter(r => r.status === 'waiting');
  if (waitingReqs.length === 0) return;

  // Sort by priority (Category rank first, then FIFO creation time)
  waitingReqs.sort((a, b) => {
    const prioA = getCategoryPriority(a.category);
    const prioB = getCategoryPriority(b.category);
    if (prioA !== prioB) {
      return prioA - prioB;
    }
    return a.createdAt - b.createdAt;
  });

  const now = Date.now();

  for (const req of waitingReqs) {
    const numPlates = req.plates.length;
    const spots = await findBestAvailableSpots(req, numPlates);
    if (spots) {
      // Allocate successfully!
      const logEntries = req.log ? [...req.log] : [];
      logEntries.push({
         w: `ترقية تلقائية من قائمة الانتظار وتخصيص المواقف: ${spots.join('، ')}`,
         t: now,
         type: 'done'
      });

      const gate = Array.isArray(req.gate) ? [...req.gate] : [];
      for (let i = 0; i < numPlates; i++) {
        if (!gate[i]) gate[i] = { in: null, out: null };
      }

      // Generate signed permits for promoted requests
      const [fromH, fromM] = req.from.split(':').map(Number);
      const [toH, toM] = req.to.split(':').map(Number);
      const scheduledDate = new Date(req.date);
      const validFrom = new Date(scheduledDate).setHours(fromH, fromM - 30, 0, 0);
      const validTo = new Date(scheduledDate).setHours(toH, toM + 30, 0, 0);

      const qrPermits = spots.map((spot: string, idx: number) => {
        return signPermitQR({
          id: req.id,
          plate: req.plates[idx] || req.plates[0] || '',
          spot,
          from: validFrom,
          to: validTo,
          v: 1
        });
      });

      await db.updateRequest(req.id, {
        status: 'reserved',
        spots,
        spot: spots[0],
        qrPermits,
        reserver: 'نظام التخصيص التلقائي',
        reservedAt: now,
        gate,
        log: logEntries
      });

      // Log audit
      const log: any = {
        id: 'A' + Date.now().toString(36) + Math.random().toString(36).slice(2, 4),
        at: now,
        who: 'نظام التخصيص التلقائي',
        whoRole: 'admin',
        action: 'reserved',
        reqId: req.id,
        detail: `ترقية تلقائية من قائمة الانتظار وتخصيص المواقف: ${spots.join('، ')}`
      };
      await db.addAuditLog(log);

      // Trigger Notification
      const s = await db.getSettings();
      const channels: string[] = [];
      if (s.notifyEmail && req.host.email) channels.push('email');
      if (s.notifySMS && req.host.mobile) channels.push('sms');
      const ar = s.lang === 'ar';
      const when = `${req.date} ${req.from}–${req.to}`;

      const notification = {
        id: 'N' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
        reqId: req.id,
        at: now,
        read: false,
        kind: 'reserved',
        title: ar ? `تمت الترقية التلقائية وحجز الموقف — ${req.id}` : `Auto Upgrade Reserved — ${req.id}`,
        body: ar
          ? `تمت ترقية طلبك من الانتظار وحجز الموقف ${spots.join('، ')} للزيارة بتاريخ ${when}.`
          : `Your request was auto-upgraded from waiting and spot ${spots.join(', ')} reserved for ${when}.`,
        to: {
          name: req.host.name,
          email: req.host.email,
          phone: req.host.mobile
        },
        channels
      };
      await db.addNotification(notification);
    }
  }
}
