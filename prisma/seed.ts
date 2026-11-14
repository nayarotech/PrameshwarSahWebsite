import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { defaultSettings, routes } from '../src/lib/config';
const db=new PrismaClient();
export async function seed() {
  const permissions=['content:edit','content:approve','content:publish','media:edit','inquiries:manage','settings:manage','users:manage','audit:read'];
  for (const name of permissions) await db.permission.upsert({where:{name},create:{name},update:{}});
  for (const name of ['SUPER_ADMIN','ADMIN','EDITOR']) {
    await db.role.upsert({where:{name},create:{name},update:{}});
    const allowed=name==='SUPER_ADMIN'?permissions:name==='ADMIN'?permissions.filter(p=>p!=='users:manage'):['content:edit','media:edit'];
    for (const permissionName of allowed) await db.rolePermission.upsert({where:{roleName_permissionName:{roleName:name,permissionName}},create:{roleName:name,permissionName},update:{}});
  }
  await db.siteSettings.upsert({where:{id:'site'},create:{id:'site',draft:JSON.stringify(defaultSettings),published:JSON.stringify(defaultSettings)},update:{}});
  for (const [position,route] of routes.entries()) await db.navigation.upsert({where:{path:route.path},create:{path:route.path,labelNe:route.ne,labelEn:route.en,position,visible:route.path!=='articles'&&route.path!=='events'},update:{}});
  for (const category of [{slug:'official',nameNe:'आधिकारिक सूचना',nameEn:'Official announcement'},{slug:'community',nameNe:'समुदाय',nameEn:'Community'},{slug:'perspectives',nameNe:'विचार',nameEn:'Perspectives'}]) await db.category.upsert({where:{slug:category.slug},create:category,update:{}});
  console.log('Roles, navigation, categories and identity settings are ready. No accounts or public achievements were seeded.');
}
seed().finally(()=>db.$disconnect());
