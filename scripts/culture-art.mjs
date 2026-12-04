// Select rights-cleared identity images and retain attribution when resizing.
import {readFile,writeFile,mkdir,access} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
const culture=JSON.parse(await readFile('src/data/culture.json','utf8'));
const headers={'User-Agent':'KNOWFIVE identity catalogue (https://github.com/on3boi1/knowfive)'};
const output='src/data/culture-art.json',assets='web/public/identities';
await mkdir(assets,{recursive:true});await mkdir('.local/media',{recursive:true});
let credits={};try{credits=JSON.parse(await readFile(output,'utf8'))}catch{}
async function fetchSafe(url){
 for(let i=0;i<3;i++){try{const r=await fetch(url,{headers,signal:AbortSignal.timeout(25000)});if(r.ok)return r;if(r.status!==429&&r.status<500)return null;await delay(1200*(i+1))}catch{if(i<2)await delay(500)}}
 return null;
}
async function query(host,params){
 const url=new URL('/w/api.php','https://'+host);url.search=new URLSearchParams({format:'json',formatversion:'2',...params});
 const r=await fetchSafe(url);return r?await r.json():{};
}
const strip=s=>(s||'').replace(/<[^>]+>/g,' ').replace(/&amp;/g,'&').replace(/&#39;|&apos;/g,"'").replace(/&quot;/g,'"').replace(/\s+/g,' ').trim();
const work=Object.entries(culture.categories).flatMap(([cat,items])=>items.map(x=>({cat,...x}))).sort((a,b)=>Number(/Billie Holiday|Pelé|Spirited Away|Björk/.test(b.name))-Number(/Billie Holiday|Pelé|Spirited Away|Björk/.test(a.name)));
const fileCache='.local/media/files.json';
let sources={};try{sources=JSON.parse(await readFile(fileCache,'utf8'))}catch{}
for(let i=0;i<work.length;i+=4){
 await Promise.all(work.slice(i,i+4).map(async row=>{
 if(credits[row.id]||row.id in sources)return;
 const prop=row.cat==='general'?'P41':row.cat==='movies'?'P154':'P18';
 const data=await query('www.wikidata.org',{action:'wbgetclaims',entity:row.id,property:prop});
 if(!data.claims)return;
 const claims=(data.claims[prop]||[]).filter(x=>x.rank!=='deprecated').sort((a,b)=>Number(b.rank==='preferred')-Number(a.rank==='preferred'));
 sources[row.id]=claims.find(x=>x.mainsnak?.datavalue?.type==='string')?.mainsnak.datavalue.value||null;
 }));await writeFile(fileCache,JSON.stringify(sources));
}
for(let i=0;i<work.length;i+=8){
 const group=work.slice(i,i+8).filter(x=>sources[x.id]&&!credits[x.id]);if(!group.length)continue;
 const data=await query('commons.wikimedia.org',{action:'query',prop:'imageinfo',iiprop:'url|extmetadata',iiextmetadatafilter:'Artist|LicenseShortName|LicenseUrl|Attribution|Credit',iiurlwidth:'500',titles:group.map(x=>'File:'+sources[x.id]).join('|')});
 const pages=data.query?.pages||[];
 for(const row of group){const file=sources[row.id],page=pages.find(p=>p.title.replaceAll('_',' ').toLowerCase()===('File:'+file).replaceAll('_',' ').toLowerCase());const info=page?.imageinfo?.[0];if(!info)continue;
 const meta=info.extmetadata,license=strip(meta?.LicenseShortName?.value),author=strip(meta?.Attribution?.value||meta?.Artist?.value);
 if(!/^(public domain|CC0|CC BY(?:-SA)? [1-4]\.\d)$/i.test(license)||(!author&&!/public domain|CC0/i.test(license)))continue;
 const remote=info.thumburl||info.url;if(!remote?.startsWith('https://upload.wikimedia.org/'))continue;
 const r=await fetchSafe(remote);if(!r)continue;
 const input='.local/media/'+row.id,outputImage=assets+'/'+row.id+'.webp';
 await writeFile(input,Buffer.from(await r.arrayBuffer()));
 const converted=spawnSync('python',['-c',"from PIL import Image,ImageOps;import sys;im=ImageOps.exif_transpose(Image.open(sys.argv[1])).convert('RGBA');im.thumbnail((640,720));im.save(sys.argv[2],'WEBP',quality=84,method=5)",input,outputImage],{encoding:'utf8'});
 if(converted.status)continue;
 credits[row.id]={image:'/identities/'+row.id+'.webp',kind:row.cat==='general'?'flag':row.cat==='movies'?'wordmark':'portrait',author,license,licenseUrl:meta?.LicenseUrl?.value||'',source:info.descriptionurl,change:'Resized and converted to WebP. Card layouts may crop the image.'};
 }
 await writeFile(output,JSON.stringify(credits,null,2)+'\n');
}
console.log('Attributed images:',Object.keys(credits).length,'of',work.length,'identities.');

