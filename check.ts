import { db_instance as db } from './server/db';
async function run() {
  const users = await db.getUsers();
  console.log('Users:', users);
  process.exit(0);
}
run().catch(console.error);
