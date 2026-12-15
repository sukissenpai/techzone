import { closeDatabase, updateDb } from '../utils/db.js';

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email || email.startsWith('--')) {
    throw new Error('Usage: npm run admin:promote -- user@example.com');
  }

  const user = await updateDb(db => {
    const account = (db.users || []).find(item => String(item.email || '').toLowerCase() === email);
    if (!account) throw new Error(`No account found for ${email}. Have the user register first.`);
    account.role = 'admin';
    return { id: account.id, email: account.email };
  });
  console.log(`Granted admin access to ${user.email}. Ask them to sign in again.`);
}

try {
  await main();
} finally {
  await closeDatabase();
}
