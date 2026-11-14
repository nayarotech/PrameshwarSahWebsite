import 'dotenv/config';
import { runMaintenance } from '../src/lib/scheduler';
import { db } from '../src/lib/db';
try {
  console.log(await runMaintenance());
} finally {
  await db.$disconnect();
}
