import { cp, copyFile, lstat, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const input = path.join(root, 'materials');
const dist = path.join(root, 'dist');
const order = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
const cmp = (a, b) => (a.order ?? 1000) - (b.order ?? 1000) || order.compare(a.title, b.title);
const visible = (name) => !name.startsWith('.') && !name.startsWith('_');
const esc = (x) => String(x).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const slug = (x) => x.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const link = (...parts) => './materials/' + parts.map(encodeURIComponent).join('/');
const extensions = new Map([['.html','Activity'],['.pdf','PDF'],['.docx','Document'],['.pptx','Slides'],['.xlsx','Spreadsheet'],['.md','Markdown']]);
const toTitle = (n) => n.replace(/[-_]+/g,' ').replace(/^./u,c=>c.toUpperCase());
const isReadme = (n) => /^readme(?:\.|$)/i.test(n);
const isMetadata = (n) => ['section.json','material.json'].includes(n.toLowerCase());

async function entries(dir) {
  const res = await readdir(dir,{withFileTypes:true});
  for (const x of res) if (visible(x.name) && x.isSymbolicLink()) throw new Error('Symbolic links are not published: '+path.join(dir,x.name));
  return res.filter((x) => visible(x.name));
}
async function meta(file) {
  try {
    const v = JSON.parse(await readFile(file,'utf8'));
    if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('Expected a JSON object');
    for (const f of ['title','description','type']) if (f in v && typeof v[f] !== 'string') throw new Error(f+' must be text');
    if ('order' in v && !Number.isFinite(v.order)) throw new Error('order must be a number');
    if ('draft' in v && typeof v.draft !== 'boolean') throw new Error('draft must be true or false');
    return v;
  } catch (e) {
    if (e.code === 'ENOENT') return {};
    throw new Error(path.relative(root,file)+': '+e.message);
  }
}

async function collect(dir, parts, cards, skipped) {
  for (const x of await entries(dir)) {
    const p = path.join(dir,x.name);
    const segments = [...parts,x.name];
    if (x.isDirectory()) {
      const files = await entries(p);
      const m = await meta(path.join(p,'material.json'));
      if (m.draft) { skipped.add(p); continue; }
      if (files.some(y => y.isFile() && y.name === 'index.html')) {
        cards.push({ title:m.title || toTitle(x.name), description:m.description || '', type:m.type || 'Activity', order:m.order, href:link(...segments)+'/' });
      } else await collect(p,segments,cards,skipped);
    } else {
      const ext = path.extname(x.name).toLowerCase();
      if (x.isFile() && extensions.has(ext) && !isReadme(x.name) && x.name !== 'index.html') {
        cards.push({ title:toTitle(path.basename(x.name,ext)), type:extensions.get(ext), href:link(...segments) });
      }
    }
  }
}

async function copyPublic(src,dest,skip) {
  await mkdir(dest,{recursive:true});
  for (const x of await entries(src)) {
    const p = path.join(src,x.name);
    const q = path.join(dest,x.name);
    if (skip.has(p) || isMetadata(x.name) || isReadme(x.name)) continue;
    if (x.isDirectory()) {
      const m = await meta(path.join(p,'material.json'));
      if (!m.draft) await copyPublic(p,q,skip);
    } else if (x.isFile()) await copyFile(p,q);
  }
}

const sections = [];
const skip = new Set();
for (const d of await entries(input)) {
  if (!d.isDirectory()) continue;
  const dir = path.join(input,d.name);
  const m = await meta(path.join(dir,'section.json'));
  if (m.draft) { skip.add(dir); continue; }
  const id = slug(d.name);
  if (!id) throw new Error('Section folder needs a recognizable name: '+d.name);
  if (sections.some(x => x.id === id)) throw new Error('Two section names resolve to the same link: '+id);
  const cards = [];
  await collect(dir,[d.name],cards,skip);
  sections.push({id,title:m.title||toTitle(d.name),description:m.description||'',order:m.order,cards});
}
const activities = sections.find(x=>x.id==='activities');
if (!activities) throw new Error('The Activities section is required for the existing Function Lab.');
if (!sections.some(x=>x.id==='extended-essay')) throw new Error('The Extended Essay section is required.');
activities.cards.push({title:'Function Lab',description:'Practise logarithms and function transformations in an adaptive AA SL challenge.',type:'Interactive activity',href:'./function-lab.html',order:0});
sections.sort(cmp);
for (const x of sections) x.cards.sort(cmp);
const nav = sections.map(x=>`<a href="#${x.id}">${esc(x.title)} <span class="count">${x.cards.length}</span></a>`).join('\n');
const cards = (x) => x.cards.length
  ? `<div class="grid">${x.cards.map(a=>`<a class="resource" href="${esc(a.href)}"><p class="kind">${esc(a.type)}</p><h3>${esc(a.title)}</h3>${a.description ? `<p class="resource-summary">${esc(a.description)}</p>` : ''}</a>`).join('')}</div>`
  : `<div class="empty"><p>${x.id === 'extended-essay' ? 'No Extended Essay resources have been posted yet.' : 'No materials have been posted here yet.'}</p></div>`;
const html = sections.map(x=>`<section class="section" id="${x.id}" aria-labelledby="${x.id}-title"><div><h2 id="${x.id}-title">${esc(x.title)}</h2>${x.description?`<p class="section-copy">${esc(x.description)}</p>`:''}${x.id==='activities'?'<p><a href="./teacher.html">Function Lab teacher scanner</a></p>':''}</div>${cards(x)}</section>`).join('\n');

await rm(dist,{recursive:true,force:true});
await mkdir(dist,{recursive:true});
const template = await readFile(path.join(root,'site','index.html'),'utf8');
for (const token of ['<!-- LIBRARY_NAV -->','<!-- LIBRARY_SECTIONS -->']) if (!template.includes(token)) throw new Error('Missing template insertion point: '+token);
await writeFile(path.join(dist,'index.html'),template.replace('<!-- LIBRARY_NAV -->',()=>nav).replace('<!-- LIBRARY_SECTIONS -->',()=>html));
await writeFile(path.join(dist,'.nojekyll'),'');
await writeFile(path.join(dist,'materials.json'),JSON.stringify(sections,null,2)+'\n');
await cp(path.join(root,'site','assets'),path.join(dist,'assets'),{recursive:true});
await copyPublic(input,path.join(dist,'materials'),skip);
await copyFile(path.join(root,'index.html'),path.join(dist,'function-lab.html'));
for (const f of ['teacher.html','LICENSES.md','APACHE-2.0.txt']) await copyFile(path.join(root,f), path.join(dist,f));
if ((await lstat(path.join(root,'art'))).isDirectory()) await copyPublic(path.join(root,'art'),path.join(dist,'art'),skip);
for (const sec of sections) for (const item of sec.cards) {
  const href = decodeURIComponent(item.href.substring(2));
  const target = path.join(dist,href,href.endsWith('/')?'index.html':'');
  if (!(await lstat(target)).isFile()) throw new Error('Built link does not resolve: '+item.href);
}
console.log(`Built ${sections.length} sections and ${sections.reduce((a,b)=>a+b.cards.length,0)} materials.`);
