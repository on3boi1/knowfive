// Refresh only intentionally selected titles. All accepted facts come from the returned entity revision.
import { writeFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';

const selections = {
  music: 'Beyoncé|Prince (musician)|Stevie Wonder|Fela Kuti|Burna Boy|Wizkid|Angélique Kidjo|Miriam Makeba|David Bowie|Freddie Mercury|Elton John|Dolly Parton|Aretha Franklin|Ella Fitzgerald|Billie Holiday|Louis Armstrong|Bob Marley|Shakira|Celia Cruz|Björk|Stromae|Adele|Taylor Swift|Kendrick Lamar|Daft Punk|Dua Lipa|Fiona Apple|Joni Mitchell|Tracy Chapman|Sade (singer)|Enya|Lorde|Rihanna|Alicia Keys|Bruno Mars|Youssou N\'Dour',
  movies: 'Spirited Away|Princess Mononoke|My Neighbor Totoro|Howl\'s Moving Castle (film)|Parasite (2019 film)|The Host (2006 film)|Train to Busan|Amélie|The Intouchables|Cinema Paradiso|Life Is Beautiful|Crouching Tiger, Hidden Dragon|Hero (2002 film)|In the Mood for Love|Pan\'s Labyrinth|Roma (2018 film)|City of God (2002 film)|Black Panther (film)|The Dark Knight|Inception|Interstellar (film)|Jurassic Park (film)|E.T. the Extra-Terrestrial|Jaws (film)|Raiders of the Lost Ark|The Matrix|Toy Story|Finding Nemo|Ratatouille (film)|Coco (2017 film)|WALL-E|The Incredibles|Up (2009 film)|The Lion King|The Truman Show|Titanic (1997 film)|Avatar (2009 film)|Everything Everywhere All at Once',
  sports: 'Serena Williams|Venus Williams|Naomi Osaka|Roger Federer|Rafael Nadal|Novak Djokovic|Steffi Graf|Simone Biles|Nadia Comăneci|Michael Phelps|Katie Ledecky|Usain Bolt|Shelly-Ann Fraser-Pryce|Allyson Felix|Eliud Kipchoge|Haile Gebrselassie|Mo Farah|Kenenisa Bekele|Lionel Messi|Cristiano Ronaldo|Marta (footballer)|Pelé|Didier Drogba|Jay-Jay Okocha|Asisat Oshoala|Mohamed Salah|Megan Rapinoe|Mia Hamm|LeBron James|Michael Jordan|Diana Taurasi|Stephen Curry|Hakeem Olajuwon|Giannis Antetokounmpo|Lewis Hamilton|Ayrton Senna',
  general: 'Nigeria|Ghana|Kenya|Ethiopia|South Africa|Senegal|Morocco|Egypt|Algeria|Botswana|Japan|South Korea|Vietnam|Thailand|Malaysia|India|Indonesia|Philippines|Mongolia|Singapore|Brazil|Argentina|Uruguay|Chile|Peru|Colombia|Mexico|Canada|Jamaica|France|Germany|Italy|Norway|Sweden|Poland|Finland|Australia|New Zealand',
};
const props = {
  music: {country:'P27',genre:'P136',instrument:'P1303',birthplace:'P19'},
  sports: {country:'P27',sport:'P641',position:'P413',birthplace:'P19'},
  movies: {country:'P495',genre:'P136',director:'P57',language:'P364'},
  general: {continent:'P30',capital:'P36',currency:'P38',language:'P37'},
};
const userAgent = 'KNOWFIVE/1.0 (https://github.com/on3boi1/knowfive; CC0 reference data)';
async function entities(parameters) {
  const url = new URL('https://www.wikidata.org/w/api.php');
  url.search = new URLSearchParams({action:'wbgetentities',format:'json',languages:'en',maxlag:'5',...parameters});
  for (let attempt=0; attempt<3; attempt++) {
    const r = await fetch(url, {headers:{'User-Agent':userAgent}, signal:AbortSignal.timeout(60000)});
    if (r.status === 429 || r.status === 503) { await sleep(5000); continue; }
    if (!r.ok) throw Error('Wikidata HTTP '+r.status);
    const body = await r.json();
    if (body.error?.code==='maxlag') { await sleep(6000); continue; }
    if (!body.entities) throw Error('Wikidata returned no entities');
    return Object.values(body.entities);
  }
  throw Error('Wikidata busy; keep the last verified export');
}
function statements(entity, id) {
  const claims = (entity.claims[id]??[]).filter(c=>c.rank!=='deprecated' && c.mainsnak.snaktype==='value' && !c.qualifiers?.P582 && !c.qualifiers?.P518);
  const preferred=claims.filter(c=>c.rank==='preferred');
  return (preferred.length?preferred:claims).map(c=>c.mainsnak.datavalue.value);
}
function chunks(items, count) {
  return Array.from({length:Math.ceil(items.length/count)},(_,i)=>items.slice(i*count,(i+1)*count));
}
const result={}, lookups=new Set();
for (const [group,names] of Object.entries(selections)) {
  const rows=[];
  for (const parts of chunks(names.split('|'),6)) {
    for (const e of await entities({sites:'enwiki',titles:parts.join('|'),props:'labels|claims|info'})) {
      if (!e.id?.startsWith('Q') || !e.labels?.en?.value || !e.lastrevid || !e.claims) continue;
      const f={};
      for (const [field,prop] of Object.entries(props[group])) {
        const ids=[...new Set(statements(e,prop).map(v=>v.id).filter(Boolean))].slice(0,5);
        if (ids.length) {f[field]=ids; ids.forEach(id=>lookups.add(id));}
      }
      if (group==='general') {
        const area=statements(e,'P2046').find(v=>v.unit?.endsWith('/Q712226'));
        if (area) f.area=Math.round(Number(area.amount));
      } else {
        const years=statements(e,group==='movies'?'P577':'P569').filter(v=>v.precision>=9 && v.time?.startsWith('+')).map(v=>Number(v.time.slice(1,5)));
        if (years.length) f.year=Math.min(...years);
      }
      const name=e.labels.en.value, acronym=name.split(/\s+/u).map(w=>Array.from(w)[0]).join('').slice(0,6).toUpperCase();
      const symbol=group==='general' ? statements(e,'P297')[0] : acronym;
      if (!symbol || !Number.isFinite(group==='general'?f.area:f.year) || Object.keys(f).length<3) continue;
      rows.push({id:e.id,name,symbol,fields:f,sourceUrl:'https://www.wikidata.org/w/index.php?title='+e.id+'&oldid='+e.lastrevid,observedAt:e.modified,revision:e.lastrevid});
    }
  }
  result[group]=rows;
  console.log(group+': '+rows.length+' verified records');
}
const labels=new Map();
for (const batch of chunks([...lookups],45)) {
  for (const e of await entities({ids:batch.join('|'),props:'labels'})) if(e.labels?.en?.value) labels.set(e.id,e.labels.en.value);
}
for(const rows of Object.values(result)) {
  if(rows.length<20) throw Error('Release requires twenty verified records per enabled category');
  rows.sort((a,b)=>a.id.localeCompare(b.id,'en'));
  for(const row of rows) for(const [key,x] of Object.entries(row.fields)) {
    if(Array.isArray(x)) {
      const named=x.map(id=>labels.get(id)).filter(Boolean);
      if(named.length) row.fields[key]=named; else delete row.fields[key];
    }
  }
}
const content={retrievedAt:new Date().toISOString(),license:'CC0-1.0',categories:result};
await writeFile(new URL('../src/data/culture.json',import.meta.url), JSON.stringify(content,null,2)+'\n');
