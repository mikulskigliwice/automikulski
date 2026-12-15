import fs from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function validateRealizations(data,root){
  if(data.version!==1||!Array.isArray(data.items))throw new Error('Unsupported realizations data');
  const ids=new Set();
  for(const item of data.items){
    if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.id||'')||ids.has(item.id))throw new Error('Invalid or duplicate realization id');ids.add(item.id);
    if(item.approvedForPublication!==true||item.platesAndPersonalDataChecked!==true)throw new Error('Each realization requires publication approval and privacy review');
    for(const key of ['brand','model','city','condition','description','service'])if(typeof item[key]!=='string'||!item[key].trim()||item[key].length>700)throw new Error('Missing or overlong realization '+key);
    for(const [key,limit] of Object.entries({engine:70,teaser:260,tipTitle:120,tip:540})){
      if(item[key]!=null&&(typeof item[key]!=='string'||!item[key].trim()||item[key].length>limit))throw new Error('Invalid realization '+key);
    }
    if(Boolean(item.tip)!==Boolean(item.tipTitle))throw new Error('Provide both tip and tipTitle');
    if(item.year!=null&&(!Number.isInteger(item.year)||item.year<1886||item.year>new Date().getFullYear()+1))throw new Error('Invalid realization year');
    if(!['skup','demontaz'].includes(item.service))throw new Error('Invalid realization service');
    if(!Array.isArray(item.photos)||!item.photos.length||item.photos.length>5)throw new Error('Realization requires one to five approved photos');
    for(const photo of item.photos){
      if(!/^\/assets\/realizations\/[a-zA-Z0-9/_-]+\.(?:jpg|jpeg|png|webp)$/.test(photo.src||'')||photo.src.includes('..'))throw new Error('Photo must be an approved local image');
      if(photo.webp!=null&&(!/^\/assets\/realizations\/[a-zA-Z0-9/_-]+\.webp$/.test(photo.webp)||!fs.existsSync(path.join(root,photo.webp.slice(1)))))throw new Error('Invalid WebP alternative');
      if(photo.width!=null||photo.height!=null){
        for(const v of [photo.width,photo.height])if(!Number.isInteger(v)||v<1||v>20000)throw new Error('Invalid realization image size');
      }
      if(typeof photo.alt!=='string'||!photo.alt.trim()||photo.alt.length>180)throw new Error('Photo requires useful alt');
      if(!fs.existsSync(path.join(root,photo.src.slice(1))))throw new Error('Missing realization image '+photo.src);
    }
  }
  return data.items;
}
function picture(photo){
  const source=photo.webp?'<source type="image/webp" srcset="'+escape(photo.webp)+'">':'';
  return '<picture>'+source+'<img src="'+escape(photo.src)+'" alt="'+escape(photo.alt)+'" loading="lazy" decoding="async" width="'+(photo.width??960)+'" height="'+(photo.height??640)+'"></picture>';
}

function card(item,detailUrl,featured){
  const id='realizacja-'+item.id;
  const title=[item.brand,item.model,item.condition].map(escape).join(' ');
  const service=item.service==='skup'?'Skup auta':'Przekazanie do stacji';
  const spec=[item.year,item.engine,service].filter(Boolean).map(escape).join(' · ');
  const heading=featured?'h2':'h3';
  const tipHeading=featured?'h3':'h4';
  const label=detailUrl?'Zobacz realizację':item.service==='skup'?'Wyceń podobne auto':'Zapytaj o demontaż';
  const link=detailUrl?'href="'+escape(detailUrl)+'#'+id+'"':'href="#wycena" data-valuation-service="'+item.service+'"';
  const photos=detailUrl?item.photos.slice(0,1):item.photos;
  const description=detailUrl&&item.teaser?item.teaser:item.description;
  const advice=!detailUrl&&item.tip
    ? '<div class="realization-advice"><'+tipHeading+' class="realization-tip">'+escape(item.tipTitle)+'</'+tipHeading+'><p>'+escape(item.tip)+'</p></div>'
    : '';
  return '<article class="realization-card" id="'+id+'" aria-labelledby="'+id+'-title">'+
    '<div class="realization-photos"'+(photos.length>1?' tabindex="0" role="group" aria-label="Zdjęcia samochodu"':'')+'>'+photos.map(picture).join('')+'</div>'+
    '<div class="realization-copy"><p class="eyebrow">Nasze realizacje · '+escape(item.city)+'</p>'+
    '<'+heading+' class="realization-title" id="'+id+'-title">'+title+'</'+heading+'>'+
    '<p class="realization-spec">'+spec+'</p><p>'+escape(description)+'</p>'+
    '<a class="btn '+(detailUrl?'btn-dark':'btn-yellow')+'" '+link+'>'+label+' <span aria-hidden="true">→</span></a>'+
    '</div>'+advice+'</article>';
}

export function renderRealizations(items,city='',routes=new Map(),mode='gallery'){
  // Keep old local anchors reachable even after the case leaves the home page.
  const selected=city?items.filter(i=>i.city===city):items;
  const featured=mode==='featured';
  const visible=featured?selected.slice(0,1):mode==='older'?selected.slice(1):selected;
  if(!visible.length)return '';
  const cards=visible.map(i=>card(i,city?'':routes.get(i.city),featured)).join('');
  if(featured)return '<section class="section realizations realization-feature" id="realizacje"><div class="wrap">'+cards+'</div></section>';
  const older=mode==='older';
  return '<section class="section realizations" id="'+(older?'pozostale-realizacje':'realizacje')+'"><div class="wrap">'+
    '<div class="section-head"><h2>'+(older?'Wcześniejsze realizacje':'Nasze realizacje')+'</h2></div>'+
    '<div class="realization-grid">'+cards+'</div></div></section>';
}

export function buildRealizations(root){
  const items=validateRealizations(JSON.parse(fs.readFileSync(path.join(root,'data/realizations.json'),'utf8')),root);
  const urls=[...fs.readFileSync(path.join(root,'sitemap.xml'),'utf8').matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
  const pages=[],routes=new Map();
  for(const url of urls){
    const pathname=new URL(url).pathname;
    const file=path.join(root,pathname.slice(1),'index.html');
    const source=fs.readFileSync(file,'utf8');
    if(!source.includes('<!-- realizations:start -->'))continue;
    const city=source.includes('data-page-type="city"')?source.match(/data-page-city="([^"]+)"/)?.[1]:'';
    if(city)routes.set(city,pathname);
    pages.push({file,source,city,home:pathname==='/',collection:source.includes('data-page-type="gallery"')});
  }
  const version=items.length?createHash('sha256').update(fs.readFileSync(path.join(root,'assets/realizations.css'))).digest('hex').slice(0,12):'';
  const css='<link rel="stylesheet" href="/assets/realizations.css?v='+version+'">';
  for(const {file,source,city,home,collection} of pages){
    const split=source.includes('<!-- featured-realization:start -->');
    const first=split?renderRealizations(items,city,routes,'featured'):'';
    const gallery=home?'':collection
      ? items.map(item=>renderRealizations([item],'',routes,'featured').replace(' id="realizacje"','')).join('')
      : renderRealizations(items,city,routes,split?'older':'gallery');
    const output=source
      .replace(/<!-- featured-realization:start -->[\s\S]*?<!-- featured-realization:end -->/,()=> '<!-- featured-realization:start -->'+first+'<!-- featured-realization:end -->')
      .replace(/<!-- realizations:start -->[\s\S]*?<!-- realizations:end -->/,()=> '<!-- realizations:start -->'+gallery+'<!-- realizations:end -->')
      .replace(/  <link rel="stylesheet" href="\/assets\/realizations\.css\?v=[a-f0-9]+">\n/,'')
      .replace('</head>',()=> (first||gallery?'  '+css+'\n':'')+'</head>');
    if(output!==source)fs.writeFileSync(file,output);
  }
  return {approvedItems:items.length,pages:pages.length};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  const arg=process.argv.indexOf('--root');const root=arg===-1?path.resolve(import.meta.dirname,'..'):path.resolve(process.argv[arg+1]);
  console.log(JSON.stringify(buildRealizations(root)));
}
