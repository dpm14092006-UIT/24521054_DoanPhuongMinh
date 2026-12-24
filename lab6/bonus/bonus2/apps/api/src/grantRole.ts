import { db } from './db';

const [uid, displayName, role] = process.argv.slice(2);
if (!uid || !displayName || !role) {
  console.error('Cách dùng: npm run grant -w apps/api -- <uid> "<Tên>" moderator');
  process.exit(1);
}
await db().user.upsert({ where: { id: uid }, create: { id: uid, displayName }, update: { displayName } });
const { id: roleId } = await db().role.findUniqueOrThrow({ where: { name: role } });
await db().userRole.upsert({ where: { userId_roleId: { userId: uid, roleId } }, create: { userId: uid, roleId }, update: {} });
console.log(`Đã cấp quyền ${role} cho ${displayName}`);
await db().$disconnect();
