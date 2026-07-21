import { readFileSync, writeFileSync } from 'fs';
let content = readFileSync('server.ts', 'utf8');

const routeCode = `
  // Auto-allocate
  app.post('/api/requests/:id/auto-allocate', authenticateToken, requireRole(['admin', 'security']), async (req: any, res) => {
    const { id } = req.params;
    const request = await db.getRequestById(id);
    if (!request) return res.status(404).json({ error: 'الطلب غير موجود' });
    
    if (request.status !== 'waiting' && request.status !== 'endorsed') {
      return res.status(400).json({ error: 'الطلب ليس في حالة الانتظار أو الاعتماد' });
    }

    const { smartPickSpots } = require('./server/db_helpers');
    const numPlates = request.plates.length;
    const spots = await smartPickSpots(request, numPlates);
    
    if (!spots) {
      return res.status(400).json({ error: 'المواقف الشاغرة غير كافية للتخصيص الآلي' });
    }

    const logEntries = request.log ? [...request.log] : [];
    logEntries.push({
      w: \`تخصيص ذكي للمواقف: \${spots.join('، ')}\`,
      t: Date.now(),
      type: 'done'
    });
    
    const gate = Array.isArray(request.gate) ? [...request.gate] : [];
    for (let i = 0; i < numPlates; i++) {
      if (!gate[i]) gate[i] = { in: null, out: null };
    }

    // Generate signed permits for promoted requests
    const { signPermitQR } = require('./server/security');
    const [fromH, fromM] = request.from.split(':').map(Number);
    const [toH, toM] = request.to.split(':').map(Number);
    const scheduledDate = new Date(request.date);
    const validFrom = new Date(scheduledDate).setHours(fromH, fromM - 30, 0, 0);
    const validTo = new Date(scheduledDate).setHours(toH, toM + 30, 0, 0);

    const qrPermits = spots.map((spot: string, idx: number) => {
      return signPermitQR({
        id: request.id,
        plate: request.plates[idx] || request.plates[0] || '',
        spot,
        from: validFrom,
        to: validTo,
        v: 1
      });
    });

    await db.updateRequest(request.id, {
      status: 'reserved',
      spots,
      spot: spots[0],
      qrPermits,
      reserver: req.user.name,
      reservedAt: Date.now(),
      gate,
      log: logEntries
    });

    await addAudit(req.user.name, req.user.role, 'reserved', request.id, \`تخصيص ذكي للمواقف: \${spots.join('، ')}\`);
    res.json(await db.getRequestById(request.id));
  });

  app.post('/api/requests/:id/decide'`;

content = content.replace("app.post('/api/requests/:id/decide'", routeCode);

writeFileSync('server.ts', content, 'utf8');
