import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
const db = new PrismaClient();
const rl = createInterface({ input: stdin, output: stdout });
const email = (process.env.ADMIN_EMAIL || (await rl.question('Administrator email: ')))
  .toLowerCase()
  .trim();
const name = process.env.ADMIN_NAME || (await rl.question('Administrator display name: '));
// Read password via stdin/env for automation; never accept it in command arguments.
let password = process.env.ADMIN_PASSWORD;
if (!password) {
  if (!stdin.isTTY)
    throw new Error(
      'Set ADMIN_PASSWORD through a secret-aware environment for noninteractive setup.',
    );
  stdout.write('Password (at least 14 characters; input hidden): ');
  rl.close();
  stdin.setRawMode(true);
  stdin.resume();
  password = await new Promise<string>((resolve) => {
    let value = '';
    const read = (data: Buffer) => {
      for (const c of data.toString()) {
        if (c === '\u0003') process.exit(130);
        if (c === '\r' || c === '\n') {
          stdin.off('data', read);
          stdin.setRawMode(false);
          stdout.write('\n');
          resolve(value);
          return;
        }
        if (c === '\u007f') value = value.slice(0, -1);
        else value += c;
      }
    };
    stdin.on('data', read);
  });
}
rl.close();
if (
  !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
  !name.trim() ||
  password.length < 14 ||
  Buffer.byteLength(password, 'utf8') > 72
)
  throw new Error(
    'Provide a valid email, name and a password of at least 14 characters and at most 72 UTF-8 bytes.',
  );
if (!(await db.role.findUnique({ where: { name: 'SUPER_ADMIN' } })))
  throw new Error('Run npm run db:seed first.');
await db.user.create({
  data: {
    email,
    name: name.trim(),
    passwordHash: await bcrypt.hash(password, 12),
    roleName: 'SUPER_ADMIN',
  },
});
console.log('Super Administrator created. Sign in at /admin/login.');
await db.$disconnect();
process.exit(0);
