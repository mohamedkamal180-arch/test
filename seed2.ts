import { db_instance as db } from './server/db';

async function run() {
  const req = await db.getRequestById('PR-TEST-3');
  if (req) {
    req.gate = [{ in: null, out: null, noShow: false }];
    await db.updateRequest(req.id, req);
    console.log('Updated PR-TEST-3');
  }
  process.exit(0);
}

run();
