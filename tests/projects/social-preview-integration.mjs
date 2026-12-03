import assert from 'node:assert/strict';
import sharp from 'sharp';
const origin=new URL(process.argv[2]??'http://localhost:3103');
assert(['localhost','127.0.0.1'].includes(origin.hostname),'Only check the local preview server');
const agents=['Zalo/24.8.1','facebookexternalhit/1.1','TelegramBot'];
const read=async(path,agent)=>{const response=await fetch(new URL(path,origin),{headers:{'user-agent':agent},signal:AbortSignal.timeout(60000)});assert.equal(response.status,200,path);return response.text();};
const links=html=>[...html.matchAll(/href="([^"]+)"/g)].map(m=>m[1].replaceAll('&amp;','&'));
const companies=links(await read('/find-partners',agents[0]));
const projects=links(await read('/projects',agents[0]));
const projectListing=await (await fetch(new URL('/api/projects?pageSize=1',origin))).json();
const firstProject=projectListing.data?.[0];
const pages=['/',companies.find(link=>link.startsWith('/doanh-nghiep/')),projects.find(link=>link.startsWith('/du-an/'))||(firstProject?'/projects/'+firstProject.id:undefined)];
assert(pages.every(Boolean),'Seed a public company and project before checking');
for(const path of pages)for(const agent of agents){
  const html=await read(path,agent),head=html.slice(html.indexOf('<head>'),html.indexOf('</head>')+7);
  for(const key of ['og:title','og:description','og:image','og:url','og:site_name'])assert(head.includes(`property="${key}"`),agent+' '+path+' missing head '+key);
  assert(head.includes('summary_large_image'));
  const image=head.match(/property="og:image" content="([^"]+)"/)?.[1];assert(image?.startsWith('https://ketnoixaydung.vn/'));
  console.log('PASS initial HTML preview:',agent,new URL(path,origin).pathname);
}
const response=await fetch(new URL('/brand/social-card-v1.jpg',origin),{headers:{'user-agent':agents[0]}});
assert.equal(response.status,200);assert(response.headers.get('content-type')?.includes('image/jpeg'));
const bytes=Buffer.from(await response.arrayBuffer()),metadata=await sharp(bytes).metadata();
assert.equal(metadata.width,1200);assert.equal(metadata.height,630);assert(bytes.length<150000);
console.log('PASS anonymous JPG: 1200x630, '+bytes.length+' bytes');
