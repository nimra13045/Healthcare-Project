// Offline plan only. Deliberately no --apply, copying, restart or database access.
import { readFile, writeFile, lstat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { resolve, join } from 'node:path';
const backend=fileURLToPath(new URL('../',import.meta.url)),project=resolve(backend,'..');
if(process.argv.length!==2)throw Error('Preparation only; no apply mode');
const hash=async p=>createHash('sha256').update(await readFile(p)).digest('hex');
const oldHash=async p=>{try{return await hash(p)}catch(e){if(e.code==='ENOENT')return null;throw e}};
const pairs=[];
const frontend=[
 'app/internship/page.tsx','app/student/page.tsx','app/internships/[id]/apply/page.tsx',
 'components/internships/Bookmarks.tsx','components/internships/PublicInternships.tsx',
 'components/internships/StudentApplicationDialog.tsx','components/internships/ApplicationDetailsDialog.tsx',
 'components/internships/InternshipManagement.tsx','lib/bookmarks-api.ts','lib/internships-api.ts',
];
for(const name of frontend)pairs.push([resolve(project,'Frontend',name),resolve(backend,'.temp/demo/frontend',name)]);
// Preserve isolated main/AppModule/auth/target/TLS/CORS patches. Only these modules may sync.
for(const name of ['bookmarks.controller','bookmarks.service','internship.module','private-cv.storage','application-details.service','application-input','internship.controller'])for(const extension of ['.js','.js.map','.d.ts'])pairs.push([resolve(backend,'.temp/application-activation-build/internships',name+extension),resolve(backend,'.temp/demo/backend/internships',name+extension)]);
pairs.push([resolve(backend,'dev-db/activation-demo-preflight.mjs'),resolve(backend,'.temp/demo/preflight.mjs')]);
const files=[];
for(const [source,target] of pairs){
 if((await lstat(source)).isSymbolicLink())throw Error('Source link rejected');
 const sourceSha256=await hash(source),targetSha256=await oldHash(target);
 if(sourceSha256!==targetSha256)files.push({source,target,sourceSha256,targetSha256});
}
const guards=[];
for(const name of ['start.ps1','Start-ExistingDemo.ps1','frontend/next.config.ts','frontend/package.json','backend/main.js','backend/app.module.js','backend/database/dev-target.js','backend/database/local-browser.js','backend/database/runtime-database.js']){
 const file=join(backend,'.temp/demo',name);guards.push({file,sha256:await hash(file)});
}
await writeFile(join(backend,'.temp/application-activation-sync.json'),JSON.stringify({version:1,files,guards,requires:'Explicit sync approval, 3100/3101 stopped under separate approval, source/target/guard hashes rechecked, targeted source checkpoint, ready-stage DB postflight; no copying of env/config/auth/main/target files. No server startup included.'},null,2));
console.log(`PASS: offline targeted synchronization plan, ${files.length} changed files; live snapshot untouched.`);
