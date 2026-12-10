import {gzipSync} from 'node:zlib';
const origin=new URL(process.argv[2]??'http://localhost:3103');
const response=await fetch(origin,{headers:{'user-agent':'Googlebot'},signal:AbortSignal.timeout(60000)});
if(!response.ok)throw Error('HOME_HTTP_'+response.status);
const html=await response.text();
const styles=[...new Set([...html.matchAll(/<link\b[^>]*>/g)].map(m=>m[0]).filter(tag=>/rel="stylesheet"/.test(tag)).map(tag=>tag.match(/href="([^"]+)"/)?.[1]).filter(Boolean))];
const css=[];
for(const href of styles){const url=new URL(href,origin);if(url.origin!==origin.origin||!url.pathname.startsWith('/_next/static/'))continue;
  const result=await fetch(url,{signal:AbortSignal.timeout(30000)});if(!result.ok)throw Error('CSS_HTTP_'+result.status);const text=await result.text();
  css.push({url:url.pathname,bytes:Buffer.byteLength(text),estimatedGzipBytes:gzipSync(text).length,workspaceStyles:text.includes('.dash-shell')||text.includes('.dash-admin'),text});
}
const links=[...html.matchAll(/<link\b[^>]*>/g)].map(m=>m[0]).filter(tag=>/as="image"/.test(tag));
console.log(JSON.stringify({origin:origin.origin,stylesheets:css.map(({text,...row})=>row),cssBytes:css.reduce((sum,row)=>sum+row.bytes,0),estimatedGzipBytes:css.reduce((sum,row)=>sum+row.estimatedGzipBytes,0),
  heroPreloads:links.filter(tag=>/construction-hero|home-hero/.test(tag)),responsiveHero:html.includes('mk-hero-image'),highPriorityHero:/<img[^>]*fetchPriority="high"[^>]*home-hero|<img[^>]*home-hero[^>]*fetchPriority="high"/i.test(html),
  oldHeroReferenced:html.includes('href="/images/marketplace/construction-hero.webp"'),
},null,2));
