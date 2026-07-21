import 'dotenv/config';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { db_instance as db } from './server/db';
import { VisitorRequest, User, AuditLog, Notification, Settings, RequestStatus } from './src/types';
import { generateToken, verifyToken, signPermitQR, verifyPermitQR } from './server/security';
import { 
  getQatarTime, 
  normalizePlate, 
  generatePRId, 
  findBestAvailableSpots, 
  processWaitingList, 
  getCategoryPriority,
  isTimesOverlap 
} from './server/db_helpers';

async function startServer() {
  if (process.env.NODE_ENV === 'production' && process.env.AUTH_MODE === 'open') {
    throw new Error('AUTH_MODE=open ممنوع في الإنتاج. الخادم متوقف.');
  }

  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '10mb' }));

  // --- Helpers ---

  // Helper to sanitize user objects
  function sanitizeUser(user: any) {
    if (!user) return user;
    const sanitized = { ...user };
    delete sanitized.pass;
    return sanitized;
  }

  // Helper to add audit logs
  async function addAudit(who: string, role: string, action: string, reqId: string, detail: string) {
    const log: AuditLog = {
      id: 'A' + Date.now().toString(36) + Math.random().toString(36).slice(2, 4),
      at: Date.now(),
      who,
      whoRole: role,
      action,
      reqId,
      detail
    };
    await db.addAuditLog(log);
  }

  // Helper to trigger notifications
  async function addNotification(it: VisitorRequest, kind: 'received' | 'endorsed' | 'reserved' | 'rejected' | 'completed') {
    const s = await db.getSettings();
    const channels: string[] = [];
    if (s.notifyEmail && it.host.email) channels.push('email');
    if (s.notifySMS && it.host.mobile) channels.push('sms');

    const ar = s.lang === 'ar';
    const ref = it.id;
    const spots = it.spots.join('، ') || '—';
    const when = `${it.date} ${it.from}–${it.to}`;

    let title = '';
    let body = '';

    if (kind === 'received') {
      title = ar ? `تم استلام طلبك ${ref}` : `Request ${ref} received`;
      body = ar
        ? `استلمنا طلب حجز موقف للزائر من جهة (${it.entity}) بتاريخ ${when}. الطلب الآن بانتظار الاعتماد.`
        : `We received your visitor parking request for ${it.entity} on ${when}. It is now awaiting approval.`;
    } else if (kind === 'endorsed') {
      title = ar ? `تم اعتماد طلبك ${ref}` : `Request ${ref} approved`;
      body = ar
        ? `تم اعتماد طلبك وتحويله لشركة الأمن لحجز الموقف.`
        : `Your request was approved and forwarded to security to reserve a spot.`;
    } else if (kind === 'reserved') {
      title = ar ? `تم حجز الموقف — ${ref}` : `Parking reserved — ${ref}`;
      body = ar
        ? `تم حجز الموقف ${spots} للزيارة بتاريخ ${when} وإصدار التصريح. يُرجى إبراز التصريح عند البوابة.`
        : `Spot ${spots} reserved for ${when} and the permit issued. Please present the permit at the gate.`;
    } else if (kind === 'rejected') {
      title = ar ? `تم رفض الطلب ${ref}` : `Request ${ref} rejected`;
      body = (ar ? `نأسف، تم رفض طلبك. السبب: ` : `Sorry, your request was rejected. Reason: `) + (it.rejectNote || '—');
    } else if (kind === 'completed') {
      title = ar ? `انتهت الزيارة — ${ref}` : `Visit ended — ${ref}`;
      body = ar
        ? `تم تسجيل خروج الزائر وإخلاء الموقف ${spots}.`
        : `Visitor checked out and spot ${spots} released.`;
    }

    const notification: Notification = {
      id: 'N' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      reqId: it.id,
      at: Date.now(),
      read: false,
      kind,
      title,
      body,
      to: {
        name: it.host.name,
        email: it.host.email,
        phone: it.host.mobile
      },
      channels
    };

    await db.addNotification(notification);
  }

  // --- Middlewares ---
  
  // Authenticate JWT Token
  function authenticateToken(req: any, res: any, next: any) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) {
      return res.status(401).json({ error: 'لم يتم توفير رمز مصادقة صالح' });
    }

    const decoded = verifyToken(token);
    if (!decoded) {
      return res.status(401).json({ error: 'رمز الجلسة منتهي أو غير صالح' });
    }

    req.user = decoded;
    next();
  }


  // Require specific roles
  function requireRole(roles: string[]) {
    return (req: any, res: any, next: any) => {
      if (!req.user || !roles.includes(req.user.role)) {
        return res.status(403).json({ error: 'غير مصرح لك بإجراء هذه العملية' });
      }
      next();
    };
  }

  // Server-Side Pagination helper
  function paginate(items: any[], pageInput: any, limitInput: any) {
    const page = parseInt(pageInput, 10) || 1;
    const limit = parseInt(limitInput, 10) || 500; // default very high for backward compatibility
    
    const total = items.length;
    const totalPages = Math.ceil(total / limit);
    const start = (page - 1) * limit;
    const data = items.slice(start, start + limit);

    return {
      data,
      total,
      page,
      limit,
      totalPages
    };
  }

  // Strict transition state map according to Section 2 Matrix
  const VALID_TRANSITIONS: Record<RequestStatus, RequestStatus[]> = {
    submitted: ['endorsed', 'needs_changes', 'rejected', 'cancelled'],
    needs_changes: ['submitted', 'cancelled'],
    endorsed: ['reserved', 'waiting', 'rejected', 'cancelled'],
    waiting: ['reserved', 'rejected', 'cancelled'],
    reserved: ['in_progress', 'cancelled', 'rejected', 'completed'],
    in_progress: ['completed'],
    completed: [],
    rejected: [],
    cancelled: []
  };

  // Check overlap of same plate/visitor on the requested date and window
  async function hasConflict(id: string | null, date: string, from: string, to: string, plates: string[], visitors: string[]): Promise<{ error: string } | null> {
    const reqs = await db.getRequests();
    
    for (const r of reqs) {
      if (r.id !== id && !['rejected', 'cancelled', 'completed'].includes(r.status) && r.date === date) {
        if (isTimesOverlap(r.from, r.to, from, to)) {
          // Check plates conflict
          const conflictPlate = r.plates.find(p => p && p !== '—' && p.trim() !== '' && plates.includes(normalizePlate(p)));
          if (conflictPlate) {
            return { error: `المركبة ذات اللوحة (${conflictPlate}) لديها حجز نشط آخر متعارض في نفس التاريخ والوقت (${r.from} - ${r.to})` };
          }
          // Check visitors conflict
          const conflictVisitor = r.visitors.find(v => v && v !== '—' && v.trim() !== '' && visitors.includes(v.trim()));
          if (conflictVisitor) {
            return { error: `الزائر (${conflictVisitor}) لديه حجز نشط آخر متعارض في نفس التاريخ والوقت (${r.from} - ${r.to})` };
          }
        }
      }
    }
    return null;
  }

  // --- API Routes ---

  // Auth: Get Mode
  app.get('/api/auth/mode', async (req, res) => {
    const mode = process.env.AUTH_MODE === 'open' ? 'open' : 'password';
    res.json({ mode });
  });

  // Auth: Get Current User
  app.get('/api/auth/me', authenticateToken, async (req: any, res) => {
    const user = await db.findUserByUsername(req.user.username);
    if (!user) {
      return res.status(404).json({ error: 'المستخدم غير موجود' });
    }
    res.json({ user: sanitizeUser(user) });
  });

  // Auth: Dev Login
  app.post('/api/auth/dev-login', async (req, res) => {
    if (process.env.AUTH_MODE !== 'open') {
      return res.status(403).json({ error: 'الدخول السريع غير مفعل في هذا الوضع' });
    }

    const { role } = req.body;
    if (!role || !['host', 'admin', 'security'].includes(role)) {
      return res.status(400).json({ error: 'الدور المطلوب غير صحيح' });
    }

    // Find first user with this role, or create one if none exists
    let user = (await db.getUsers()).find(u => u.role === role);
    if (!user) {
      const username = `dev_${role}`;
      user = {
        username,
        pass: '1234',
        role,
        name: role === 'admin' ? 'مسؤول التطوير (Admin)' : role === 'security' ? 'أمن التطوير (Security)' : 'مستضيف التطوير (Host)',
        name_en: role === 'admin' ? 'Development Admin' : role === 'security' ? 'Development Security' : 'Development Host',
        profile: {
          name: role === 'admin' ? 'مسؤول التطوير (Admin)' : role === 'security' ? 'أمن التطوير (Security)' : 'مستضيف التطوير (Host)',
          dept: role === 'admin' ? 'إدارة النظم والمعلومات' : role === 'security' ? 'إدارة الأمن والسلامة' : 'إدارة السلامة والصحة المهنية',
          section: 'مطور',
          email: `${role}@mol.gov.qa`,
          mobile: '55000000'
        }
      };
      await db.addUser(user);
    }

    const token = generateToken({
      username: user.username,
      role: user.role,
      name: user.name,
      profile: user.profile
    });

    await addAudit(user.name, user.role, 'login', '', `دخول سريع في وضع التطوير — الدور: ${role}`);
    res.json({ user: sanitizeUser(user), token });
  });

  // Auth: Login
  app.post('/api/auth/login', async (req, res) => {
    const { username, pass } = req.body;
    if (!username || !pass) {
      return res.status(400).json({ error: 'اسم المستخدم وكلمة المرور مطلوبان' });
    }
    const user = await db.findUserByUsername(username);
    if (!user || user.pass !== pass) {
      return res.status(401).json({ error: 'بيانات الدخول غير صحيحة' });
    }

    const token = generateToken({
      username: user.username,
      role: user.role,
      name: user.name,
      profile: user.profile
    });

    await addAudit(user.name, user.role, 'login', '', 'دخول النظام عبر رمز آمن');
    res.json({ user: sanitizeUser(user), token });
  });

  // Auth: Register
  app.post('/api/auth/register', async (req, res) => {
    const { username, pass, name, profile } = req.body;
    if (!username || !pass || !name) {
      return res.status(400).json({ error: 'اسم المستخدم والاسم الكامل وكلمة المرور مطلوبة' });
    }
    if (await db.findUserByUsername(username)) {
      return res.status(400).json({ error: 'اسم المستخدم مسجل مسبقاً' });
    }

    const newUser: User = {
      username: username.toLowerCase().trim(),
      pass,
      role: 'host',
      name,
      profile: profile || { name, dept: 'غير محدد', section: 'غير محدد', mobile: '—', email: '—' }
    };

    await db.addUser(newUser);
    const token = generateToken({
      username: newUser.username,
      role: newUser.role,
      name: newUser.name,
      profile: newUser.profile
    });

    await addAudit(name, 'host', 'register', '', 'إنشاء حساب مستضيف جديد');
    res.json({ user: sanitizeUser(newUser), token });
  });

  // Auth: Update Profile (Authenticated)
  app.put('/api/auth/profile', authenticateToken, async (req: any, res) => {
    const { username, name, profile } = req.body;
    
    // Safety check: ensure users only edit themselves unless admin
    if (req.user.role !== 'admin' && req.user.username !== username) {
      return res.status(403).json({ error: 'غير مصرح لك بتعديل ملف مستخدم آخر' });
    }

    const user = await db.findUserByUsername(username);
    if (!user) {
      return res.status(404).json({ error: 'المستخدم غير موجود' });
    }

    const updated: Partial<User> = { name };
    if (user.role === 'host') {
      updated.profile = { ...user.profile, ...profile, name };
    }

    await db.updateUser(username, updated);
    await addAudit(req.user.name, req.user.role, 'settings', '', `تعديل الملف الشخصي لـ ${username}`);
    res.json({ user: { ...user, ...updated } });
  });

  // Auth: Update Password (Authenticated)
  app.put('/api/auth/password', authenticateToken, async (req: any, res) => {
    const { username, curPass, newPass } = req.body;
    
    if (req.user.role !== 'admin' && req.user.username !== username) {
      return res.status(403).json({ error: 'غير مصرح لك بتغيير كلمة مرور لمستخدم آخر' });
    }

    const user = await db.findUserByUsername(username);
    if (!user) {
      return res.status(404).json({ error: 'المستخدم غير موجود' });
    }
    if (user.pass !== curPass) {
      return res.status(400).json({ error: 'كلمة المرور الحالية غير صحيحة' });
    }

    await db.updateUser(username, { pass: newPass });
    await addAudit(req.user.name, req.user.role, 'settings', '', 'تغيير كلمة المرور');
    res.json({ success: true });
  });

  // Settings: Get (Authenticated)
  app.get('/api/settings', authenticateToken, async (req, res) => {
    res.json(await db.getSettings());
  });

  // Settings: Update (Admin only)
  app.put('/api/settings', authenticateToken, requireRole(['admin']), async (req: any, res) => {
    const { updatedSettings } = req.body;
    await db.updateSettings(updatedSettings);
    await addAudit(req.user.name, req.user.role, 'settings', '', 'تحديث إعدادات النظام الإدارية');
    res.json(await db.getSettings());
  });

  // Accounts Management (Admin only)
  app.get('/api/accounts', authenticateToken, requireRole(['admin']), async (req, res) => {
    res.json(await db.getUsers());
  });

  app.post('/api/accounts', authenticateToken, requireRole(['admin']), async (req: any, res) => {
    const { user } = req.body;
    if (!user || !user.username) {
      return res.status(400).json({ error: 'بيانات الحساب ناقصة' });
    }
    if (await db.findUserByUsername(user.username)) {
      return res.status(400).json({ error: 'اسم المستخدم مسجل مسبقاً' });
    }
    await db.addUser(user);
    await addAudit(req.user.name, req.user.role, 'settings', '', `إضافة حساب جديد: @${user.username} بصلاحية ${user.role}`);
    res.json(await db.getUsers());
  });

  app.put('/api/accounts/:username', authenticateToken, requireRole(['admin']), async (req: any, res) => {
    const { username } = req.params;
    const { updatedUser } = req.body;
    const user = await db.findUserByUsername(username);
    if (!user) {
      return res.status(404).json({ error: 'الحساب غير موجود' });
    }
    await db.updateUser(username, updatedUser);
    await addAudit(req.user.name, req.user.role, 'settings', '', `تعديل صلاحيات حساب: @${username}`);
    res.json(await db.getUsers());
  });

  app.delete('/api/accounts/:username', authenticateToken, requireRole(['admin']), async (req: any, res) => {
    const { username } = req.params;
    const user = await db.findUserByUsername(username);
    if (!user) {
      return res.status(404).json({ error: 'الحساب غير موجود' });
    }
    await db.deleteUser(username);
    await addAudit(req.user.name, req.user.role, 'settings', '', `حذف حساب: @${username}`);
    res.json(await db.getUsers());
  });

  // Requests: Get All (Authenticated - Paginated)
  app.get('/api/requests', authenticateToken, async (req: any, res) => {
    const { role, username, page, limit } = req.query;
    const requests = await db.getRequests();

    let filtered = requests;

    // Claims isolation: host can ONLY see their own requests!
    if (req.user.role === 'host') {
      filtered = requests.filter(r => r.ownerUsername === req.user.username);
    } else if (req.user.role === 'security') {
      // Security views: endorsed, waiting, reserved, completed, in_progress
      filtered = requests.filter(r => ['endorsed', 'waiting', 'reserved', 'completed', 'in_progress'].includes(r.status));
    } else {
      // Admin sees everything. If filter is requested:
      if (role === 'host' && username) {
        filtered = requests.filter(r => r.ownerUsername === username);
      }
    }

    // Sort requests by newest creation date
    filtered.sort((a, b) => b.createdAt - a.createdAt);

    // Support pagination
    res.json(paginate(filtered, page, limit));
  });

  // Requests: Create (Host / Admin)
  app.post('/api/requests', authenticateToken, requireRole(['host', 'admin']), async (req: any, res) => {
    const requestData = req.body;

    if (!requestData || !requestData.date || !requestData.from || !requestData.to) {
      return res.status(400).json({ error: 'الرجاء ملء تاريخ الحجز والوقت بدقة' });
    }
    if (!Array.isArray(requestData.visitors) || requestData.visitors.filter(v => v.trim()).length === 0) {
      return res.status(400).json({ error: 'الرجاء إدخال اسم زائر واحد على الأقل' });
    }
    if (!Array.isArray(requestData.plates) || requestData.plates.filter(p => p.trim()).length === 0) {
      return res.status(400).json({ error: 'الرجاء إدخال رقم لوحة مركبة واحدة على الأقل' });
    }

    const { date, from, to, visitors, plates } = requestData;

    // Verify date is not in the past relative to Qatar Server Time
    const todayStr = getQatarTime().toISOString().split('T')[0];
    if (date < todayStr) {
      return res.status(400).json({ error: 'تاريخ الزيارة لا يمكن أن يكون في الماضي' });
    }
    if (from >= to) {
      return res.status(400).json({ error: 'وقت المغادرة يجب أن يكون لاحقاً لوقت الوصول' });
    }

    // Plate normalization and duplicates safety checking
    const normalizedPlates = plates.map(p => normalizePlate(p));
    const uniquePlates = new Set(normalizedPlates);
    if (uniquePlates.size !== normalizedPlates.length) {
      return res.status(400).json({ error: 'الطلب يحتوي على أرقام لوحات مكررة' });
    }

    // Overlapping duplicates reservation check
    const trimmedVisitors = visitors.map(v => v.trim());
    const overlapResult = await hasConflict(null, date, from, to, normalizedPlates, trimmedVisitors);
    if (overlapResult) {
      return res.status(400).json({ error: overlapResult.error });
    }

    // Enforce limits from settings (duration and visitor counts)
    const settings = await db.getSettings();
    const maxCapacity = settings.reqFields?.maxCapacity || 10;
    if (trimmedVisitors.length > maxCapacity) {
      return res.status(400).json({ error: `تجاوزت الحد الأقصى المسموح به للزوار في طلب واحد وهو (${maxCapacity}) زوار` });
    }

    const newId = await generatePRId();
    const now = Date.now();

    // Host profile autofilled from signed JWT token to prevent spoofing
    const hostProfile = req.user.profile || {
      name: req.user.name,
      dept: 'غير محدد',
      section: 'غير محدد',
      mobile: '—',
      email: '—'
    };

    const request: VisitorRequest = {
      ...requestData,
      id: newId,
      createdAt: now,
      status: 'submitted',
      ownerUsername: req.user.username,
      host: hostProfile,
      plates: normalizedPlates,
      visitors: trimmedVisitors,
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
        { w: `تم تقديم الطلب من الموظف المستضيف (${hostProfile.name}) إلى قسم الخدمات الإدارية`, t: now, type: 'done' }
      ]
    };

    await db.addRequest(request);
    await addAudit(req.user.name, req.user.role, 'submitted', newId, 'تقديم طلب حجز موقف');
    await addNotification(request, 'received');
    res.json(request);
  });

  // Requests: Edit/Update (Host / Admin)
  app.put('/api/requests/:id', authenticateToken, requireRole(['host', 'admin']), async (req: any, res) => {
    const { id } = req.params;
    const { updatedData } = req.body;
    
    const request = await db.getRequestById(id);
    if (!request) {
      return res.status(404).json({ error: 'الطلب غير موجود' });
    }

    // Claims isolation: hosts can only edit their own requests
    if (req.user.role === 'host' && request.ownerUsername !== req.user.username) {
      return res.status(403).json({ error: 'غير مصرح لك بتعديل هذا الطلب' });
    }

    // Business limit: edit allowed only in 'submitted' or 'needs_changes' status
    if (req.user.role === 'host' && !['submitted', 'needs_changes'].includes(request.status)) {
      return res.status(400).json({ error: 'لا يمكن تعديل الطلب بعد اعتماده أو حسم حالته' });
    }

    if (updatedData) {
      const date = updatedData.date || request.date;
      const from = updatedData.from || request.from;
      const to = updatedData.to || request.to;
      const visitors = updatedData.visitors || request.visitors;
      const plates = updatedData.plates || request.plates;

      // Normalize plates
      const normalizedPlates = plates.map((p: string) => normalizePlate(p));
      const uniquePlates = new Set(normalizedPlates);
      if (uniquePlates.size !== normalizedPlates.length) {
        return res.status(400).json({ error: 'الطلب يحتوي على أرقام لوحات مكررة' });
      }

      const trimmedVisitors = visitors.map((v: string) => v.trim());

      // Overlap checks
      const overlapResult = await hasConflict(id, date, from, to, normalizedPlates, trimmedVisitors);
      if (overlapResult) {
        return res.status(400).json({ error: overlapResult.error });
      }

      updatedData.plates = normalizedPlates;
      updatedData.visitors = trimmedVisitors;
    }

    const logEntry = {
      w: `تم تعديل بيانات الطلب بواسطة ${req.user.name}`,
      t: Date.now(),
      type: 'info' as const
    };

    const newLog = [...(request.log || []), logEntry];
    
    // If request was in 'needs_changes' and host edits, shift back to 'submitted'
    const statusUpdate: Partial<VisitorRequest> = { ...updatedData, log: newLog };
    if (request.status === 'needs_changes' && req.user.role === 'host') {
      statusUpdate.status = 'submitted';
      statusUpdate.log!.push({
        w: `أعاد المستضيف تقديم الطلب للمراجعة بعد التعديل`,
        t: Date.now(),
        type: 'done'
      });
    }

    await db.updateRequest(id, statusUpdate);
    await addAudit(req.user.name, req.user.role, 'submitted', id, 'تعديل بيانات طلب الحجز');

    res.json(await db.getRequestById(id));
  });

  // Requests: Decide Status (Endorse, Reserve, Reject, Wait, Checkin, Release)
  app.post('/api/requests/:id/decide', authenticateToken, requireRole(['admin', 'security']), async (req: any, res) => {
    const { id } = req.params;
    const { action, note, spots } = req.body;
    
    const request = await db.getRequestById(id);
    if (!request) {
      return res.status(404).json({ error: 'الطلب غير موجود' });
    }

    const now = Date.now();
    const updates: Partial<VisitorRequest> = {};
    const logEntries = request.log ? [...request.log] : [];

    // Map actions to target states and validate role permissions
    let targetStatus: RequestStatus | null = null;
    if (action === 'endorse') {
      if (req.user.role !== 'admin') return res.status(403).json({ error: 'صلاحية الاعتماد محصورة بمسؤولي النظام الإداري فقط' });
      targetStatus = 'endorsed';
    } else if (action === 'reserve' || action === 'allocate' || action === 'auto_allocate') {
      targetStatus = 'reserved'; // auto_allocate might change it to waiting later, but for transition validation assume reserved
    } else if (action === 'wait') {
      targetStatus = 'waiting';
    } else if (action === 'reject') {
      if (req.user.role !== 'admin') return res.status(403).json({ error: 'صلاحية رفض الطلبات محصورة بمسؤولي الإدارة فقط' });
      targetStatus = 'rejected';
    } else if (action === 'needs_changes') {
      if (req.user.role !== 'admin') return res.status(403).json({ error: 'صلاحية طلب تعديل البيانات محصورة بالإدارة فقط' });
      targetStatus = 'needs_changes';
    } else if (action === 'cancel') {
      targetStatus = 'cancelled';
    } else if (action === 'checkin' || action === 'gate_in') {
      targetStatus = 'in_progress';
    } else if (action === 'release' || action === 'gate_out') {
      targetStatus = 'completed';
    }

    // Enforce state transition matrix rules
    if (targetStatus) {
      const allowedNext = VALID_TRANSITIONS[request.status] || [];
      if (!allowedNext.includes(targetStatus)) {
        return res.status(400).json({ error: `انتقال غير مسموح به للحالة من (${request.status}) إلى (${targetStatus})` });
      }
    }

    // Execute state updates
    if (action === 'endorse') {
      updates.status = 'endorsed';
      updates.endorser = req.user.name;
      updates.endorsedAt = now;
      updates.rejectNote = null;
      logEntries.push({
        w: `تم اعتماد الطلب من الموظف (${req.user.name})${note ? ' — ملاحظة: ' + note : ''}`,
        t: now,
        type: 'done'
      });
      await db.updateRequest(id, { ...updates, log: logEntries });
      await addAudit(req.user.name, req.user.role, 'endorsed', id, 'اعتماد طلب حجز الموقف');
      await addNotification(await db.getRequestById(id)!, 'endorsed');

    } else if (action === 'needs_changes') {
      updates.status = 'needs_changes';
      updates.rejectNote = note;
      logEntries.push({
        w: `طلب تعديل بيانات من الإدارة (${req.user.name}): ${note}`,
        t: now,
        type: 'bad'
      });
      await db.updateRequest(id, { ...updates, log: logEntries });
      await addAudit(req.user.name, req.user.role, 'endorsed', id, 'طلب تعديل بيانات الحجز');
      
      // Notify host to make changes
      const s = await db.getSettings();
      const channels: string[] = [];
      if (s.notifyEmail && request.host.email) channels.push('email');
      const notification: Notification = {
        id: 'N' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
        reqId: request.id,
        at: now,
        read: false,
        kind: 'rejected',
        title: s.lang === 'ar' ? `مراجعة مطلوبة للطلب ${request.id}` : `Changes required for ${request.id}`,
        body: (s.lang === 'ar' ? `الرجاء تعديل طلبك وإعادة تقديمه. السبب: ` : `Please update your request. Reason: `) + (note || '—'),
        to: { name: request.host.name, email: request.host.email, phone: request.host.mobile },
        channels
      };
      await db.addNotification(notification);

    } else if (action === 'reserve' || action === 'allocate' || action === 'auto_allocate') {
      let selectedSpots = spots || [];
      
      if (action === 'auto_allocate') {
        const numRequired = request.plates.length || 1;
        const bestSpots = await findBestAvailableSpots(request, numRequired);
        if (bestSpots && bestSpots.length >= numRequired) {
          selectedSpots = bestSpots;
        } else {
          // Put in waiting list
          updates.status = 'waiting';
          updates.rejectNote = null;
          logEntries.push({
            w: `لا توجد مواقف شاغرة لهذه الفترة، تمت الإضافة لقائمة الانتظار تلقائياً`,
            t: now,
            type: 'info'
          });
          await db.updateRequest(id, { ...updates, log: logEntries });
          await addAudit(req.user.name, req.user.role, 'waiting', id, 'إضافة الطلب لقائمة الانتظار');
          return res.json(await db.getRequestById(id));
        }
      }

      if (selectedSpots.length === 0) {
        return res.status(400).json({ error: 'يجب تحديد الموقف المخصص للسيارة' });
      }

      // Check double booking overlaps in active reservations
      const existingReqs = await db.getRequests();
      for (const reqItem of existingReqs) {
        if (reqItem.id !== id && ['reserved', 'in_progress'].includes(reqItem.status) && reqItem.date === request.date) {
          if (isTimesOverlap(reqItem.from, reqItem.to, request.from, request.to)) {
            const overlapSpot = reqItem.spots.find(s => selectedSpots.includes(s));
            if (overlapSpot) {
              return res.status(400).json({
                error: `الموقف ${overlapSpot} محجوز بالفعل اليوم من ${reqItem.from} إلى ${reqItem.to} لطلب آخر (${reqItem.id})`
              });
            }
          }
        }
      }

      updates.status = 'reserved';
      updates.spots = selectedSpots;
      updates.spot = selectedSpots[0] || null;
      updates.reserver = req.user.name;
      updates.reservedAt = now;
      updates.rejectNote = null;

      // Cryptographically sign permit QR Codes for each assigned spot
      // Valid window of permit covers scheduled hours plus a standard 30 min buffer
      const [fromH, fromM] = request.from.split(':').map(Number);
      const [toH, toM] = request.to.split(':').map(Number);
      
      const scheduledDate = new Date(request.date);
      const validFrom = new Date(scheduledDate).setHours(fromH, fromM - 30, 0, 0);
      const validTo = new Date(scheduledDate).setHours(toH, toM + 30, 0, 0);

      const qrPermits = selectedSpots.map((spot: string, idx: number) => {
        return signPermitQR({
          id: request.id,
          plate: request.plates[idx] || request.plates[0] || '',
          spot,
          from: validFrom,
          to: validTo,
          v: 1
        });
      });
      updates.qrPermits = qrPermits;

      // Setup gate state array
      const gate = Array.isArray(request.gate) ? [...request.gate] : [];
      for (let i = 0; i < request.plates.length; i++) {
        if (!gate[i]) gate[i] = { in: null, out: null };
      }
      updates.gate = gate;

      logEntries.push({
        w: `حجز وتخصيص الموقف ${selectedSpots.join('، ')} بواسطة ${req.user.name}`,
        t: now,
        type: 'done'
      });

      await db.updateRequest(id, { ...updates, log: logEntries });
      await addAudit(req.user.name, req.user.role, 'reserved', id, 'تخصيص الموقف وحفظ الحجز');
      await addNotification(await db.getRequestById(id)!, 'reserved');

      // Add to recurring users metrics
      const s = await db.getSettings();
      const recs = s.recurring ? [...s.recurring] : [];
      request.plates.forEach((plate, i) => {
        const foundIdx = recs.findIndex(r => r.plate === plate);
        if (foundIdx !== -1) {
          recs[foundIdx] = { ...recs[foundIdx], count: recs[foundIdx].count + 1, lastAt: now };
        } else {
          recs.push({ plate, name: request.visitors[i] || '', mobile: request.host.mobile, entity: request.entity, count: 1, lastAt: now });
        }
      });
      await db.updateSettings({ recurring: recs });

    } else if (action === 'wait') {
      updates.status = 'waiting';
      logEntries.push({
        w: `إدراج في قائمة الانتظار لعدم توفر مواقف حالياً - بواسطة ${req.user.name}`,
        t: now,
        type: 'info'
      });
      await db.updateRequest(id, { ...updates, log: logEntries });
      await addAudit(req.user.name, req.user.role, 'waiting', id, 'إدراج في قائمة الانتظار');

    } else if (action === 'reject') {
      updates.status = 'rejected';
      updates.rejectNote = note;
      updates.spots = [];
      updates.spot = null;
      logEntries.push({
        w: `رفض الطلب بواسطة الإدارة (${req.user.name}) - السبب: ${note}`,
        t: now,
        type: 'bad'
      });
      await db.updateRequest(id, { ...updates, log: logEntries });
      await addAudit(req.user.name, req.user.role, 'rejected', id, 'رفض طلب حجز الموقف');
      await addNotification(await db.getRequestById(id)!, 'rejected');

      // Since a spot is not used or rejected, trigger waiting list filling
      await processWaitingList();

    } else if (action === 'cancel') {
      updates.status = 'cancelled';
      updates.spots = [];
      updates.spot = null;
      logEntries.push({
        w: `تم إلغاء الطلب بواسطة ${req.user.name}`,
        t: now,
        type: 'bad'
      });
      await db.updateRequest(id, { ...updates, log: logEntries });
      await addAudit(req.user.name, req.user.role, 'released', id, 'إلغاء الطلب وتحرير الموقف');

      // Trigger waiting list allocation
      await processWaitingList();

    } else if (action === 'checkin') {
      updates.arrivedAt = now;
      updates.status = 'in_progress';
      const gate = Array.isArray(request.gate) ? [...request.gate] : [];
      for (let i = 0; i < request.plates.length; i++) {
        if (!gate[i]) gate[i] = { in: null, out: null };
      }
      gate[0].in = now;
      updates.gate = gate;

      logEntries.push({
        w: `تسجيل دخول الزائر عبر البوابة - الموقف ${request.spots.join('، ')}`,
        t: now,
        type: 'done'
      });
      await db.updateRequest(id, { ...updates, log: logEntries });
      await addAudit(req.user.name, req.user.role, 'checkin', id, 'تسجيل دخول الزائر');

    } else if (action === 'gate_in') {
      const { index } = req.body;
      const idx = index !== undefined ? index : 0;
      
      updates.status = 'in_progress';
      if (!request.arrivedAt) updates.arrivedAt = now;

      const gate = Array.isArray(request.gate) ? [...request.gate] : [];
      for (let i = 0; i < request.plates.length; i++) {
        if (!gate[i]) gate[i] = { in: null, out: null };
      }
      gate[idx].in = now;
      updates.gate = gate;

      logEntries.push({
        w: `دخول المركبة (${request.plates[idx]}) إلى الموقف (${request.spots[idx] || request.spot})`,
        t: now,
        type: 'done'
      });
      await db.updateRequest(id, { ...updates, log: logEntries });
      await addAudit(req.user.name, req.user.role, 'checkin', id, `تسجيل دخول مركبة: ${request.plates[idx]}`);

    } else if (action === 'release' || action === 'gate_out') {
      const { index } = req.body;
      const idx = index !== undefined ? index : 0;

      const gate = Array.isArray(request.gate) ? [...request.gate] : [];
      for (let i = 0; i < request.plates.length; i++) {
        if (!gate[i]) gate[i] = { in: null, out: null };
      }
      gate[idx].out = now;
      updates.gate = gate;

      logEntries.push({
        w: `مغادرة المركبة (${request.plates[idx]}) وإخلاء الموقف (${request.spots[idx] || request.spot})`,
        t: now,
        type: 'done'
      });

      // Complete request if all vehicles checked out
      const allOut = gate.every(g => g && g.out);
      if (allOut) {
        updates.status = 'completed';
        updates.releasedAt = now;
        logEntries.push({
          w: `مغادرة كافة زوار الطلب بنجاح وإخلاء المواقف كاملة`,
          t: now,
          type: 'done'
        });
      }

      await db.updateRequest(id, { ...updates, log: logEntries });
      await addAudit(req.user.name, req.user.role, 'released', id, `مغادرة مركبة زائر: ${request.plates[idx]}`);

      if (allOut) {
        await addNotification(await db.getRequestById(id)!, 'completed');
        // Spots are completely freed, run waiting list allocations!
        await processWaitingList();
      }
    }

    res.json(await db.getRequestById(id));
  });

  // Requests: Scan QR Code (Gate scan check-in/check-out)
  app.post('/api/requests/scan-qr', authenticateToken, requireRole(['security', 'admin']), async (req: any, res) => {
    const { qrPayload } = req.body;
    if (!qrPayload) {
      return res.status(400).json({ error: 'الرجاء توفير بيانات تصريح رمز QR' });
    }

    let parsedPayload: { id: string; plate: string; spot: string; from?: number; to?: number };

    // 1. Check if token uses the cryptographically signed HMAC format
    if (qrPayload.startsWith('v2.')) {
      try {
        parsedPayload = verifyPermitQR(qrPayload);
        
        // Verify permit timestamps validity window
        const nowMs = Date.now();
        if (parsedPayload.from && nowMs < parsedPayload.from) {
          return res.status(400).json({ error: 'التصريح غير فعال بعد (قبل موعد الزيارة المحدد)' });
        }
        if (parsedPayload.to && nowMs > parsedPayload.to) {
          return res.status(400).json({ error: 'التصريح منتهي الصلاحية (انتهت فترة الزيارة المحددة)' });
        }
      } catch (err: any) {
        return res.status(400).json({ error: err.message || 'فشل التحقق من توقيع تصريح رمز QR' });
      }
    } else {
      // 2. Fallback to backward-compatible pipe-separated format (PR-2026-0001|PLATE|SPOT|DATE)
      const parts = qrPayload.split('|');
      if (parts.length < 3) {
        return res.status(400).json({ error: 'صيغة رمز QR غير صالحة' });
      }
      parsedPayload = {
        id: parts[0],
        plate: parts[1],
        spot: parts[2]
      };
    }

    const { id, plate, spot } = parsedPayload;
    const request = await db.getRequestById(id);
    if (!request) {
      return res.status(404).json({ error: 'التصريح غير متطابق مع أي طلب حجز نشط' });
    }

    // Verify status is reserved or in_progress
    if (!['reserved', 'in_progress'].includes(request.status)) {
      return res.status(400).json({ error: `التصريح غير فعال حالياً، حالة الحجز هي: ${request.status}` });
    }

    // Match vehicle registration plate
    const normalizedPlate = normalizePlate(plate);
    const vehicleIndex = request.plates.findIndex(p => normalizePlate(p) === normalizedPlate);
    if (vehicleIndex === -1) {
      return res.status(400).json({ error: `رقم لوحة المركبة (${plate}) غير مسجل في هذا التصريح` });
    }

    const gate = Array.isArray(request.gate) ? [...request.gate] : [];
    const now = Date.now();

    // Initialize gate slots
    for (let i = 0; i < request.plates.length; i++) {
      if (!gate[i]) gate[i] = { in: null, out: null };
    }

    const currentGate = gate[vehicleIndex];
    let actionType: 'checkin' | 'release' = 'checkin';

    if (currentGate.in && !currentGate.out) {
      // Already checked in, register exit checkout!
      currentGate.out = now;
      actionType = 'release';
    } else if (!currentGate.in) {
      // Register entry checkin!
      currentGate.in = now;
      actionType = 'checkin';
    } else {
      return res.status(400).json({ error: 'تم تسجيل دخول وخروج هذه المركبة مسبقاً' });
    }

    const updates: Partial<VisitorRequest> = { gate };
    const logEntries = request.log ? [...request.log] : [];

    if (actionType === 'checkin') {
      updates.status = 'in_progress';
      if (!request.arrivedAt) updates.arrivedAt = now;
      
      logEntries.push({
        w: `دخول المركبة (${plate}) عبر مسح التصريح الرقمي للموقف (${spot}) - الأمن (${req.user.name})`,
        t: now,
        type: 'done'
      });
      await addAudit(req.user.name, req.user.role, 'checkin', id, `دخول بمسح QR للمركبة ${plate}`);
    } else {
      logEntries.push({
        w: `مغادرة المركبة (${plate}) وإخلاء الموقف (${spot}) - الأمن (${req.user.name})`,
        t: now,
        type: 'done'
      });
      await addAudit(req.user.name, req.user.role, 'released', id, `خروج بمسح QR للمركبة ${plate}`);

      // Complete request if all vehicles checked out
      const allOut = gate.every(g => g && g.out);
      if (allOut) {
        updates.status = 'completed';
        updates.releasedAt = now;
        logEntries.push({
          w: `مغادرة كافة زوار الطلب بنجاح وإخلاء المواقف كاملة`,
          t: now,
          type: 'done'
        });
      }
    }

    updates.log = logEntries;
    await db.updateRequest(id, updates);

    if (actionType === 'release' && updates.status === 'completed') {
      await addNotification(await db.getRequestById(id)!, 'completed');
      // Completely freed, run waiting list promotions!
      await processWaitingList();
    }

    res.json({
      success: true,
      action: actionType,
      request: await db.getRequestById(id)
    });
  });

  // Requests: Archive (Admin only)
  app.post('/api/requests/:id/archive', authenticateToken, requireRole(['admin']), async (req: any, res) => {
    const { id } = req.params;
    const { archived } = req.body;
    
    const request = await db.getRequestById(id);
    if (!request) {
      return res.status(404).json({ error: 'الطلب غير موجود' });
    }
    await db.updateRequest(id, { archived: !!archived });
    await addAudit(req.user.name, req.user.role, archived ? 'archive' : 'unarchive', id, archived ? 'أرشفة طلب الحجز' : 'إلغاء أرشفة طلب الحجز');
    res.json({ success: true, archived });
  });

  // Requests: Delete (Host / Admin)
  app.delete('/api/requests/:id', authenticateToken, requireRole(['host', 'admin']), async (req: any, res) => {
    const { id } = req.params;
    
    const request = await db.getRequestById(id);
    if (!request) {
      return res.status(404).json({ error: 'الطلب غير موجود' });
    }

    // Claims isolation: hosts can only delete their own requests
    if (req.user.role === 'host' && request.ownerUsername !== req.user.username) {
      return res.status(403).json({ error: 'غير مصرح لك بحذف هذا الطلب' });
    }

    // Hosts can cancel or delete requests only if they are submitted, needs_changes, or waiting
    if (req.user.role === 'host' && !['submitted', 'needs_changes', 'waiting'].includes(request.status)) {
      return res.status(400).json({ error: 'لا يمكن حذف أو إلغاء الطلب بعد تخصيصه أو بدئه' });
    }

    await db.deleteRequest(id);
    await addAudit(req.user.name, req.user.role, 'deleted', id, 'حذف طلب حجز الموقف بالكامل');
    
    // Free any allocated spots if deleted while active
    if (['reserved', 'in_progress'].includes(request.status)) {
      await processWaitingList();
    }

    res.json({ success: true });
  });

  // Requests: Add Internal Note (Admin / Security)
  app.post('/api/requests/:id/notes', authenticateToken, requireRole(['admin', 'security']), async (req: any, res) => {
    const { id } = req.params;
    const { text } = req.body;

    const request = await db.getRequestById(id);
    if (!request) {
      return res.status(404).json({ error: 'الطلب غير موجود' });
    }

    const logEntry = {
      w: `ملاحظة داخلية من الأمن/الإدارة`,
      who: req.user.name,
      text,
      t: Date.now(),
      type: 'note' as const
    };

    const newLog = [...(request.log || []), logEntry];
    await db.updateRequest(id, { log: newLog });
    await addAudit(req.user.name, req.user.role, 'settings', id, 'إضافة ملاحظة داخلية للطلب');
    res.json(await db.getRequestById(id));
  });

  // System Audit Logs (Admin only - Paginated)
  app.get('/api/system/audit', authenticateToken, requireRole(['admin']), async (req, res) => {
    const { page, limit } = req.query;
    const logs = await db.getAuditLogs();
    res.json(paginate(logs, page, limit));
  });

  // System Notifications (Authenticated - Paginated)
  app.get('/api/system/notifications', authenticateToken, async (req: any, res) => {
    const { page, limit } = req.query;
    const notifications = await db.getNotifications();
    
    // Host can only see their own notifications
    let filtered = notifications;
    if (req.user.role === 'host') {
      filtered = notifications.filter(n => n.to && n.to.email === req.user.profile?.email);
    }

    res.json(paginate(filtered, page, limit));
  });

  app.post('/api/system/notifications/read', authenticateToken, async (req, res) => {
    const { ids } = req.body;
    if (ids && Array.isArray(ids)) {
      await db.markAllNotificationsRead(ids);
    }
    res.json({ success: true });
  });

  // System Reset (Admin only)
  app.post('/api/system/reset', authenticateToken, requireRole(['admin']), async (req: any, res) => {
    await db.resetAll();
    await addAudit(req.user.name, req.user.role, 'settings', '', 'إعادة ضبط النظام كاملاً للقيم الافتراضية');
    res.json({ success: true });
  });

  // System Backup Export (Admin only)
  app.get('/api/system/backup-export', authenticateToken, requireRole(['admin']), async (req: any, res) => {
    await addAudit(req.user.name, req.user.role, 'settings', '', 'تصدير نسخة احتياطية من قاعدة البيانات كاملة');
    res.json(await db.getBackupData());
  });

  // System Backup Import (Admin only)
  app.post('/api/system/backup-import', authenticateToken, requireRole(['admin']), async (req: any, res) => {
    const { backupData } = req.body;
    if (!backupData || typeof backupData !== 'object') {
      return res.status(400).json({ error: 'بيانات النسخة الاحتياطية غير صالحة' });
    }
    
    // Simple structural validation
    if (!backupData.users || !backupData.requests || !backupData.settings) {
      return res.status(400).json({ error: 'صيغة النسخة الاحتياطية غير متطابقة مع متطلبات النظام' });
    }

    await db.restoreBackup(backupData);
    await addAudit(req.user.name, req.user.role, 'settings', '', 'استيراد نسخة احتياطية واستعادة قاعدة البيانات بالكامل');
    res.json({ success: true });
  });

  // --- No Show Background Monitoring Task (Qatar local calendar checks) ---
  function startNoShowCron() {
    setInterval(async () => {
      try {
        const nowQatar = getQatarTime();
        const todayStr = nowQatar.toISOString().split('T')[0]; // YYYY-MM-DD
        const currentMins = nowQatar.getHours() * 60 + nowQatar.getMinutes();

        const reqs = await db.getRequests();
        const settings = await db.getSettings();
        const graceMinutes = settings.noShowGrace || 30;

        let changed = false;

        reqs.forEach(async r => {
          if (r.status === 'reserved' && !r.arrivedAt) {
            const isPastDate = r.date < todayStr;
            const isToday = r.date === todayStr;

            let isTimeout = false;
            if (isPastDate) {
              isTimeout = true;
            } else if (isToday) {
              const [toH, toM] = r.to.split(':').map(Number);
              const departureMins = toH * 60 + toM;
              
              if (currentMins > departureMins + graceMinutes) {
                isTimeout = true;
              }
            }

            if (isTimeout) {
              // Mark No Show
              const logEntries = r.log ? [...r.log] : [];
              logEntries.push({
                w: `إلغاء تلقائي وتحرير للموقف لعدم حضور الزائر وتجاوز المهلة المسموحة (${graceMinutes} دقيقة)`,
                t: Date.now(),
                type: 'bad'
              });

              const gate = Array.isArray(r.gate) ? [...r.gate] : [];
              for (let i = 0; i < r.plates.length; i++) {
                if (!gate[i]) gate[i] = { in: null, out: null };
                gate[i].noShow = true;
              }

              await db.updateRequest(r.id, {
                status: 'completed', // Complete the booking
                releasedAt: Date.now(),
                spots: [],
                spot: null,
                gate,
                log: logEntries
              });

              const audit: any = {
                id: 'A' + Date.now().toString(36) + Math.random().toString(36).slice(2, 4),
                at: Date.now(),
                who: 'النظام التلقائي (No-Show)',
                whoRole: 'admin',
                action: 'released',
                reqId: r.id,
                detail: `إلغاء تلقائي للحجز رقم ${r.id} لعدم الحضور وإخلاء الموقف`
              };
              await db.addAuditLog(audit);

              changed = true;
            }
          } else if (r.status === 'in_progress' && r.arrivedAt && settings.autoRelease) {
            const isPastDate = r.date < todayStr;
            const isToday = r.date === todayStr;
            let isAutoRelease = false;

            if (isPastDate) {
              isAutoRelease = true;
            } else if (isToday) {
              const [toH, toM] = r.to.split(':').map(Number);
              const departureMins = toH * 60 + toM;
              if (currentMins >= departureMins) {
                isAutoRelease = true;
              }
            }

            if (isAutoRelease) {
              const logEntries = r.log ? [...r.log] : [];
              logEntries.push({
                w: `تحرير وإخلاء تلقائي للموقف لانتهاء الوقت المحدد للحجز`,
                t: Date.now(),
                type: 'done'
              });

              const gate = Array.isArray(r.gate) ? [...r.gate] : [];
              for (let i = 0; i < r.plates.length; i++) {
                if (!gate[i]) gate[i] = { in: r.arrivedAt, out: null };
                if (!gate[i].out) gate[i].out = Date.now();
              }

              await db.updateRequest(r.id, {
                status: 'completed', // Complete the booking
                releasedAt: Date.now(),
                gate,
                log: logEntries
              });

              const audit: any = {
                id: 'A' + Date.now().toString(36) + Math.random().toString(36).slice(2, 4),
                at: Date.now(),
                who: 'النظام التلقائي (Auto-Release)',
                whoRole: 'admin',
                action: 'released',
                reqId: r.id,
                detail: `إخلاء تلقائي للحجز رقم ${r.id} لانتهاء الوقت المحدد`
              };
              await db.addAuditLog(audit);
              changed = true;
            }
          }
        });

        if (changed) {
          await processWaitingList(); // Fill newly freed spots
        }
      } catch (e) {
        console.error('Error in No Show Cron:', e);
      }
    }, 300000); // Check every 5 minutes
  }

  startNoShowCron();

  // --- Vite Dev Middleware Setup ---

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', async (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
