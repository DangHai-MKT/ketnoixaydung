// Read-only checks against public pages. A user-agent response is not proof that
// verified crawler IPs pass the host's firewall; confirm that in webmaster tools.
const origin=new URL(process.argv[2]??'https://ketnoixaydung.vn');
if(!['https:','http:'].includes(origin.protocol))throw new Error('Use an HTTP(S) website URL');
const agents=['Mozilla/5.0','OAI-SearchBot','Googlebot','bingbot'];
let failures=0;
for(const path of ['/robots.txt','/sitemap.xml','/find-partners',...process.argv.slice(3)]) {
  const url=new URL(path,origin);
  if(url.origin!==origin.origin)throw new Error('Only pages on the selected website can be checked');
  for(const agent of agents) {
    try {
      const response=await fetch(url,{headers:{'user-agent':agent},signal:AbortSignal.timeout(20000)});
      const body=await response.text();
      const challenge=/cf-chl-|Just a moment\.\.\.|Verify you are human/i.test(body);
      const result={path:url.pathname,agent,status:response.status,challenge,bytes:Buffer.byteLength(body)};
      if(path.endsWith('robots.txt'))Object.assign(result,{sitemap:/Sitemap:/i.test(body),blocksAll:/Disallow:\s*\/\s*(?:\r?\n|$)/i.test(body)});
      else if(!path.endsWith('.xml'))Object.assign(result,{hasHeading:/<h1[\s>]/i.test(body),canonical:/rel=["']canonical["']/i.test(body),schema:/application\/ld\+json/i.test(body),noindex:/<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(body)});
      if(!response.ok||challenge)failures++;
      console.log(JSON.stringify(result));
    } catch(error) { failures++;console.log(JSON.stringify({path:url.pathname,agent,error:error.name,code:error.cause?.code??'FETCH_FAILED'})); }
  }
}
process.exitCode=failures?1:0;
