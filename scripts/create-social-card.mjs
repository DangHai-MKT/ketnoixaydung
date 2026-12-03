// Render the site's vector brand layout once; deployed pages serve the small JPG.
import {readFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
const logo=await readFile(new URL('../public/brand/ket-noi-xay-dung.svg',import.meta.url));
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="#092746"/><stop offset="1" stop-color="#174d73"/></linearGradient><pattern id="grid" width="52" height="52" patternUnits="userSpaceOnUse"><path d="M52 0H0V52" fill="none" stroke="#c2e4ff" stroke-opacity=".055"/></pattern></defs>
<rect width="1200" height="630" fill="url(#bg)"/><rect width="1200" height="630" fill="url(#grid)"/>
<circle cx="1160" cy="10" r="330" fill="#21628b" opacity=".25"/>
<g fill="none" stroke="#a5d5ee" stroke-width="3" opacity=".14"><path d="M940 630V275h88v355m-66-315h44m-44 37h44m-44 37h44m-44 37h44m-44 37h44M1060 630V195h100v435m-78-393h54m-54 42h54m-54 42h54m-54 42h54m-54 42h54m-54 42h54M894 206h280M1092 85v120m-180 0 180-120 62 120m-186 0v48"/></g>
<rect x="0" y="0" width="1200" height="8" fill="#ff8a19"/>
<image x="72" y="64" width="76" height="76" href="data:image/svg+xml;base64,${logo.toString('base64')}"/>
<g font-family="Arial, sans-serif"><text x="169" y="112" fill="#fff" font-size="32" font-weight="700">KẾT NỐI XÂY DỰNG</text>
<text x="72" y="274" fill="#fff" font-size="74" font-weight="700">Kết nối dự án.</text>
<text x="72" y="369" fill="#ff9a36" font-size="74" font-weight="700">Mở rộng đối tác.</text>
<text x="75" y="434" fill="#deebf6" font-size="27">Thông tin dự án &amp; doanh nghiệp xây dựng Việt Nam</text>
<rect x="72" y="513" width="300" height="54" rx="27" fill="#fff" fill-opacity=".1" stroke="#fff" stroke-opacity=".2"/>
<circle cx="98" cy="540" r="5" fill="#ff9a36"/><text x="115" y="548" fill="#fff" font-size="24">ketnoixaydung.vn</text></g></svg>`;
const output=new URL('../public/brand/social-card-v1.jpg',import.meta.url);
await mkdir(new URL('../public/brand/',import.meta.url),{recursive:true});
await sharp(Buffer.from(svg)).jpeg({quality:88,mozjpeg:true}).toFile(fileURLToPath(output));
console.log('Created brand/social-card-v1.jpg (1200 × 630)');
