import assert from 'node:assert/strict';
const origin=new URL(process.argv[2]??'http://localhost:3103');assert(['localhost','127.0.0.1'].includes(origin.hostname));
const response=await fetch(new URL('/kham-pha',origin));assert.equal(response.status,200);const hub=await response.text();
assert(hub.includes('Từ cơ hội dự án đến đối tác phù hợp'));
const hrefs=html=>[...html.matchAll(/href="([^"]+)"/g)].map(m=>m[1].replaceAll('&amp;','&'));
const all=hrefs(hub),company=all.find(h=>h.startsWith('/doanh-nghiep/')),project=all.find(h=>h.startsWith('/du-an/'));
assert(company);assert(project);
for(const path of [company,project,'/guides/information-quality','/guides/buyer','/guides','/projects','/find-partners']){
  const response=await fetch(new URL(path,origin),{headers:{'user-agent':'Googlebot'},signal:AbortSignal.timeout(60000)});assert.equal(response.status,200,path);const html=await response.text();
  assert(html.includes('discovery-section'),path+' missing server-rendered links');assert(!html.includes('PRIVATE_EXACT_LOCATION'));
  assert(hrefs(html).includes('/kham-pha'));console.log('PASS HTML cross links:',new URL(path,origin).pathname);
}
// Check a bounded sample of the actual href targets; no login, purchases or writes.
const sample=[...new Set(all.filter(h=>/^\/(?:projects\?|find-partners\?|du-an\/|doanh-nghiep\/|guides\/)/.test(h)))].slice(0,18);
for(const path of sample){const response=await fetch(new URL(path,origin),{signal:AbortSignal.timeout(60000)});assert.equal(response.status,200,path);}
console.log('PASS '+sample.length+' public href targets and anonymous HTML discovery');
