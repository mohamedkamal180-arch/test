import { db as pgDb } from '../src/db/index';
import { users, roles, systemSettings, reservations, visitors, vehicles, parkingSpaces, parkingAssignments, approvalWorkflow, checkInOut, notifications, auditLogs } from '../src/db/schema';
import { eq, inArray, desc } from 'drizzle-orm';
import { User, VisitorRequest, Settings, AuditLog, Notification } from '../src/types';

// Initial defaults
const DEFAULT_SETTINGS: Settings = {
  lang: 'ar',
  orgName: 'وزارة العمل',
  orgNameEn: 'Ministry of Labour',
  orgSub: 'قطاع شؤون العمل',
  approvalTerm: 'الاعتماد الأمني',
  approvalActor: 'رئيس القسم',
  reservationTerm: 'تخصيص المواقف',
  reservationActor: 'ضابط الأمن',
  roleAdminName: 'إدارة الخدمات',
  roleSecurityName: 'أمن المبنى',
  adminPerson: 'م. عبدالعزيز الدوسري',
  securityPerson: 'الضابط محمد العلي',
  notifyEmail: true,
  notifySMS: false,
  logo: 'https://images.unsplash.com/photo-1541888078-01124696acb8?q=80&w=300&h=300&auto=format&fit=crop',
  reqFields: { purpose: true, entity: true, location: true },
  parkLocEnabled: true,
  parkLocReq: true,
  parkLocLbl: 'موقع الموقف',
  parkLocDef: 'القبو الأول - VIP',
  parkLocOpts: 'القبو الأول - VIP,القبو الثاني - موظفين,المواقف الخارجية',
  customFields: [],
  oosSpots: [],
  recurring: [],
  autoRelease: true,
  noShowGrace: 30,
  spotZones: { 'V01': 'vip', 'V02': 'vip', 'V03': 'senior', 'V04': 'senior' },
  autoSendPermit: true,
  encrypt: false,
  permitShow: { gate: true, spot: true, from: true, to: true, plate: true, name: true, entity: true, id: true, qr: true },
  spotGroups: [
    { prefix: 'V', from: 1, to: 14 },
    { prefix: 'M', from: 1, to: 5 }
  ]
};

const INITIAL_REQUESTS: VisitorRequest[] = [
  {
    id: 'PR-2026-0001',
    createdAt: Date.now() - 3 * 3600000,
    status: 'submitted',
    ownerUsername: 'host',
    host: {
      name: 'علي حمد النابت',
      dept: 'إدارة التفتيش',
      section: 'قسم التفتيش العمالي',
      mobile: '55667788',
      email: 'AHHNABIT@mol.gov.qa'
    },
    visitors: ['د. حسن علي قاسم', 'السيد سالم العبدالله'],
    entity: 'الهلال الأحمر القطري',
    purpose: 'حضور اجتماع بالدور 29',
    location: 'الدور 29',
    category: 'vip',
    custom: {},
    date: '2026-07-20',
    from: '10:00',
    to: '11:00',
    plates: ['164043', '797864'],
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
    log: [
      { w: 'تم تقديم الطلب من الموظف المستضيف (علي حمد النابت) إلى قسم الخدمات الإدارية', t: Date.now() - 3 * 3600000, type: 'done' }
    ]
  }
];


class Database {
  
  constructor() {}

  async getUsers(): Promise<User[]> {
    const res = await pgDb.select().from(users);
    return res.map(u => ({
      username: u.username,
      pass: u.pass || '',
      role: (u.roleId === 1 ? 'admin' : (u.roleId === 2 ? 'host' : 'security')),
      name: u.name,
      name_en: u.nameEn || undefined,
      profile: {
        name: u.name,
        dept: u.dept || '',
        section: u.section || '',
        mobile: u.mobile || '',
        email: u.email || ''
      },
      perms: (u.perms as Record<string, boolean>) || {}
    }));
  }

  async findUserByUsername(username: string): Promise<User | undefined> {
    const res = await pgDb.select().from(users).where(eq(users.username, username));
    if (res.length === 0) return undefined;
    const u = res[0];
    return {
      username: u.username,
      pass: u.pass || '',
      role: (u.roleId === 1 ? 'admin' : (u.roleId === 2 ? 'host' : 'security')),
      name: u.name,
      name_en: u.nameEn || undefined,
      profile: {
        name: u.name,
        dept: u.dept || '',
        section: u.section || '',
        mobile: u.mobile || '',
        email: u.email || ''
      },
      perms: (u.perms as Record<string, boolean>) || {}
    };
  }

  async addUser(user: User): Promise<void> {
    const roleId = user.role === 'admin' ? 1 : (user.role === 'host' ? 2 : 3);
    await pgDb.insert(users).values({
      username: user.username,
      pass: user.pass,
      roleId,
      name: user.name,
      nameEn: user.name_en,
      dept: user.profile?.dept,
      section: user.profile?.section,
      mobile: user.profile?.mobile,
      email: user.profile?.email,
      perms: user.perms
    });
  }

  async updateUser(username: string, updated: Partial<User>): Promise<void> {
    const roleId = updated.role ? (updated.role === 'admin' ? 1 : (updated.role === 'host' ? 2 : 3)) : undefined;
    await pgDb.update(users).set({
      pass: updated.pass,
      roleId,
      name: updated.name,
      nameEn: updated.name_en,
      dept: updated.profile?.dept,
      section: updated.profile?.section,
      mobile: updated.profile?.mobile,
      email: updated.profile?.email,
      perms: updated.perms,
      updatedAt: new Date()
    }).where(eq(users.username, username));
  }

  async deleteUser(username: string): Promise<void> {
    await pgDb.delete(users).where(eq(users.username, username));
  }

  async getRequests(): Promise<VisitorRequest[]> {
    const reqs = await pgDb.select().from(reservations);
    const vis = await pgDb.select().from(visitors);
    const veh = await pgDb.select().from(vehicles);
    const wkfl = await pgDb.select().from(approvalWorkflow);
    const gates = await pgDb.select().from(checkInOut);
    const assigns = await pgDb.select().from(parkingAssignments);
    
    return reqs.map(r => {
      const myVis = vis.filter(v => v.reservationId === r.id).map(v => v.name);
      const myVeh = veh.filter(v => v.reservationId === r.id).map(v => v.plate);
      const myWkfl = wkfl.filter(w => w.reservationId === r.id).map(w => ({
        w: w.comment || '',
        t: Number(w.timestamp),
        type: (w.type || 'done') as any,
        who: w.actorName || ''
      }));
      const myGates = Array.from({ length: myVeh.length }, (_, i) => {
        const g = gates.find(g => g.reservationId === r.id && g.vehicleIdx === i);
        return g ? { in: Number(g.gateIn) || null, out: Number(g.gateOut) || null, noShow: g.noShow || false } : { in: null, out: null };
      });
      const myAssigns = assigns.filter(a => a.reservationId === r.id).map(a => a.spaceName);
      
      return {
        id: r.id,
        createdAt: Number(r.createdAt),
        status: r.status as any,
        ownerUsername: r.ownerUsername || '',
        host: {
          name: r.hostName || '',
          dept: r.hostDept || '',
          section: r.hostSection || '',
          mobile: r.hostMobile || '',
          email: r.hostEmail || ''
        },
        visitors: myVis,
        entity: r.entity || '',
        location: r.location || '',
        category: r.category as any,
        custom: r.custom || {},
        purpose: r.purpose || '',
        date: r.date || '',
        from: r.fromTime || '',
        to: r.toTime || '',
        plates: myVeh,
        reasons: (r.reasons as Record<string, boolean>) || {},
        pledge: r.pledge || false,
        spots: myAssigns,
        spot: myAssigns.length > 0 ? myAssigns[0] : null,
        endorser: r.endorser,
        endorsedAt: Number(r.endorsedAt) || null,
        reserver: r.reserver,
        reservedAt: Number(r.reservedAt) || null,
        rejectNote: r.rejectNote,
        arrivedAt: Number(r.arrivedAt) || null,
        releasedAt: Number(r.releasedAt) || null,
        archived: r.archived || false,
        qrPermits: Array.isArray(r.qrPermits) ? r.qrPermits : [],
        log: myWkfl,
        gate: myGates
      };
    });
  }

  async getRequestById(id: string): Promise<VisitorRequest | undefined> {
    const reqs = await this.getRequests();
    return reqs.find(r => r.id === id);
  }

  async addRequest(req: VisitorRequest): Promise<void> {
    await pgDb.insert(reservations).values({
      id: req.id,
      createdAt: req.createdAt,
      status: req.status,
      ownerUsername: req.ownerUsername,
      hostName: req.host.name,
      hostDept: req.host.dept,
      hostSection: req.host.section,
      hostMobile: req.host.mobile,
      hostEmail: req.host.email,
      entity: req.entity,
      location: req.location,
      category: req.category,
      purpose: req.purpose,
      date: req.date,
      fromTime: req.from,
      toTime: req.to,
      custom: req.custom,
      reasons: req.reasons,
      pledge: req.pledge,
      endorser: req.endorser,
      endorsedAt: req.endorsedAt,
      reserver: req.reserver,
      reservedAt: req.reservedAt,
      rejectNote: req.rejectNote,
      arrivedAt: req.arrivedAt,
      releasedAt: req.releasedAt,
      archived: req.archived || false,
      qrPermits: req.qrPermits
    });
    
    if (req.visitors && req.visitors.length > 0) {
      await pgDb.insert(visitors).values(req.visitors.map(v => ({ reservationId: req.id, name: v })));
    }
    if (req.plates && req.plates.length > 0) {
      await pgDb.insert(vehicles).values(req.plates.map(p => ({ reservationId: req.id, plate: p })));
    }
    if (req.spots && req.spots.length > 0) {
      await pgDb.insert(parkingAssignments).values(req.spots.map(s => ({ reservationId: req.id, spaceName: s, assignedAt: Date.now() })));
    }
    if (req.log && req.log.length > 0) {
      await pgDb.insert(approvalWorkflow).values(req.log.map(l => ({ reservationId: req.id, comment: l.w, timestamp: l.t, type: l.type, actorName: l.who })));
    }
    if (req.gate) {
      await pgDb.insert(checkInOut).values(req.gate.map((g, i) => ({ reservationId: req.id, vehicleIdx: i, gateIn: g.in, gateOut: g.out, noShow: g.noShow })));
    }
  }

  async updateRequest(id: string, updated: Partial<VisitorRequest>): Promise<void> {
    const existing = await this.getRequestById(id);
    if (!existing) return;
    const full = { ...existing, ...updated };
    
    // Simplest way is delete cascades and re-insert children, but for safety we'll just delete them manually.
    await pgDb.delete(visitors).where(eq(visitors.reservationId, id));
    await pgDb.delete(vehicles).where(eq(vehicles.reservationId, id));
    await pgDb.delete(approvalWorkflow).where(eq(approvalWorkflow.reservationId, id));
    await pgDb.delete(checkInOut).where(eq(checkInOut.reservationId, id));
    await pgDb.delete(parkingAssignments).where(eq(parkingAssignments.reservationId, id));
    
    await pgDb.update(reservations).set({
      status: full.status,
      ownerUsername: full.ownerUsername,
      hostName: full.host.name,
      hostDept: full.host.dept,
      hostSection: full.host.section,
      hostMobile: full.host.mobile,
      hostEmail: full.host.email,
      entity: full.entity,
      location: full.location,
      category: full.category,
      purpose: full.purpose,
      date: full.date,
      fromTime: full.from,
      toTime: full.to,
      custom: full.custom,
      reasons: full.reasons,
      pledge: full.pledge,
      endorser: full.endorser,
      endorsedAt: full.endorsedAt,
      reserver: full.reserver,
      reservedAt: full.reservedAt,
      rejectNote: full.rejectNote,
      arrivedAt: full.arrivedAt,
      releasedAt: full.releasedAt,
      archived: full.archived,
      qrPermits: full.qrPermits,
      updatedAt: new Date()
    }).where(eq(reservations.id, id));
    
    if (full.visitors.length > 0) {
      await pgDb.insert(visitors).values(full.visitors.map(v => ({ reservationId: id, name: v })));
    }
    if (full.plates.length > 0) {
      await pgDb.insert(vehicles).values(full.plates.map(p => ({ reservationId: id, plate: p })));
    }
    if (full.spots.length > 0) {
      await pgDb.insert(parkingAssignments).values(full.spots.map(s => ({ reservationId: id, spaceName: s, assignedAt: Date.now() })));
    }
    if (full.log.length > 0) {
      await pgDb.insert(approvalWorkflow).values(full.log.map(l => ({ reservationId: id, comment: l.w, timestamp: l.t, type: l.type, actorName: l.who })));
    }
    if (full.gate) {
      await pgDb.insert(checkInOut).values(full.gate.map((g, i) => ({ reservationId: id, vehicleIdx: i, gateIn: g.in, gateOut: g.out, noShow: g.noShow })));
    }
  }

  async deleteRequest(id: string): Promise<void> {
    await pgDb.delete(reservations).where(eq(reservations.id, id));
  }

  async getSettings(): Promise<Settings> {
    const res = await pgDb.select().from(systemSettings).limit(1);
    if (res.length > 0) {
      return { ...DEFAULT_SETTINGS, ...(res[0].config as any) };
    }
    return DEFAULT_SETTINGS;
  }

  async updateSettings(updated: Partial<Settings>): Promise<void> {
    const curr = await this.getSettings();
    const next = { ...curr, ...updated };
    const res = await pgDb.select().from(systemSettings).limit(1);
    if (res.length > 0) {
      await pgDb.update(systemSettings).set({ config: next, updatedAt: new Date() }).where(eq(systemSettings.id, res[0].id));
    } else {
      await pgDb.insert(systemSettings).values({ config: next });
    }
  }

  async getAuditLogs(): Promise<AuditLog[]> {
    const res = await pgDb.select().from(auditLogs).orderBy(desc(auditLogs.at)).limit(500);
    return res.map(l => ({
      id: l.id,
      at: Number(l.at),
      who: l.who || '',
      whoRole: l.whoRole || '',
      action: l.action || '',
      reqId: l.reqId || '',
      detail: l.detail || ''
    }));
  }

  async addAuditLog(log: AuditLog): Promise<void> {
    await pgDb.insert(auditLogs).values({
      id: log.id,
      at: log.at,
      who: log.who,
      whoRole: log.whoRole,
      action: log.action,
      reqId: log.reqId,
      detail: log.detail
    });
  }

  async getNotifications(): Promise<Notification[]> {
    const res = await pgDb.select().from(notifications).orderBy(desc(notifications.at)).limit(200);
    return res.map(n => ({
      id: n.id,
      reqId: n.reqId || '',
      at: Number(n.at),
      read: n.read || false,
      kind: n.kind || '',
      title: n.title || '',
      body: n.body || '',
      to: {
        name: n.toName || '',
        email: n.toEmail || '',
        phone: n.toPhone || ''
      },
      channels: Array.isArray(n.channels) ? n.channels : []
    }));
  }

  async addNotification(notification: Notification): Promise<void> {
    await pgDb.insert(notifications).values({
      id: notification.id,
      reqId: notification.reqId,
      at: notification.at,
      read: notification.read,
      kind: notification.kind,
      title: notification.title,
      body: notification.body,
      toName: notification.to.name,
      toEmail: notification.to.email,
      toPhone: notification.to.phone,
      channels: notification.channels
    });
  }

  async markAllNotificationsRead(visIds: string[]): Promise<void> {
    for (const id of visIds) {
      await pgDb.update(notifications).set({ read: true }).where(eq(notifications.id, id));
    }
  }

  async resetAll(): Promise<void> {
    await pgDb.delete(reservations);
    await pgDb.delete(systemSettings);
    await pgDb.delete(auditLogs);
    await pgDb.delete(notifications);
  }

  async getBackupData(): Promise<any> {
    return {
      users: await this.getUsers(),
      requests: await this.getRequests(),
      settings: await this.getSettings(),
      auditLogs: await this.getAuditLogs(),
      notifications: await this.getNotifications()
    };
  }

  async restoreBackup(backup: any): Promise<void> {
    await this.resetAll();
    await pgDb.delete(users);
    
    // Users
    if (Array.isArray(backup.users)) {
      for (const u of backup.users) {
        await this.addUser(u);
      }
    }
    // Requests
    if (Array.isArray(backup.requests)) {
      for (const r of backup.requests) {
        await this.addRequest(r);
      }
    }
    if (backup.settings) {
      await this.updateSettings(backup.settings);
    }
    if (Array.isArray(backup.auditLogs)) {
      for (const l of backup.auditLogs) {
        await this.addAuditLog(l);
      }
    }
    if (Array.isArray(backup.notifications)) {
      for (const n of backup.notifications) {
        await this.addNotification(n);
      }
    }
  }
}

export const db_instance = new Database();

// Default Seeding mechanism
async function seedDefaults() {
  try {
    const _users = await db_instance.getUsers();
    if (_users.length === 0) {
      console.log('Seeding default users and roles...');
      await pgDb.insert(roles).values([
        { id: 1, code: 'admin', nameEn: 'Admin' },
        { id: 2, code: 'host', nameEn: 'Host' },
        { id: 3, code: 'security', nameEn: 'Security' }
      ]).onConflictDoNothing();

      const DEFAULT_USERS: User[] = [
        {
          username: 'admin',
          pass: 'admin123',
          role: 'admin',
          name: 'المدير العام',
          name_en: 'General Admin',
          profile: { name: 'المدير العام', dept: 'الإدارة', section: 'النظم', mobile: '99999999', email: 'admin@mol.gov.qa' }
        },
        {
          username: 'host',
          pass: 'host123',
          role: 'host',
          name: 'موظف مستضيف',
          name_en: 'Host Employee',
          profile: { name: 'موظف مستضيف', dept: 'الموارد البشرية', section: 'التوظيف', mobile: '33333333', email: 'host@mol.gov.qa' }
        },
        {
          username: 'security',
          pass: 'sec123',
          role: 'security',
          name: 'ضابط أمن',
          name_en: 'Security Officer',
          profile: { name: 'ضابط أمن', dept: 'الأمن', section: 'البوابات', mobile: '55555555', email: 'sec@mol.gov.qa' }
        }
      ];

      for (const u of DEFAULT_USERS) {
        await db_instance.addUser(u);
      }

      await db_instance.addRequest(INITIAL_REQUESTS[0]);
    }
  } catch(e) {
    console.error('Seed error', e);
  }
}

seedDefaults();

