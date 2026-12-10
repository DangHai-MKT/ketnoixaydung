// Re-encode the existing banner; no image service is needed at runtime.
import sharp from 'sharp';
import {fileURLToPath} from 'node:url';
const source=fileURLToPath(new URL('../public/images/marketplace/construction-hero-v2.webp',import.meta.url));
const metadata=await sharp(source).metadata();
for(const width of [960,1600,2172]){
  await sharp(source).resize({width,withoutEnlargement:true}).webp({quality:68,effort:6}).toFile(fileURLToPath(new URL(`../public/images/marketplace/home-hero-${width}.webp`,import.meta.url)));
}
const cropWidth=Math.round(metadata.height*.8),left=Math.round((metadata.width-cropWidth)*.66);
for(const width of [480,768]){
  await sharp(source).extract({left,top:0,width:cropWidth,height:metadata.height}).resize({width,height:Math.round(width*1.25)}).webp({quality:65,effort:6})
    .toFile(fileURLToPath(new URL(`../public/images/marketplace/home-hero-mobile-${width}.webp`,import.meta.url)));
}
console.log('Created five responsive banner assets from the existing image.');

await sharp(fileURLToPath(new URL('../public/images/marketplace/construction-thumbnails.webp',import.meta.url))).resize({width:1200}).webp({quality:65,effort:6}).toFile(fileURLToPath(new URL('../public/images/marketplace/home-thumbnails.webp',import.meta.url)));
