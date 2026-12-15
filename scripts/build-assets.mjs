import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {assetRefs,sources} from './assets.mjs';

const root=path.resolve(import.meta.dirname,'..');
const version='0.25.12';
const binary=process.env.AUTO_MIKULSKI_ESBUILD;
const run=(...args)=>execFileSync(binary||'npx',binary?args:['--yes','esbuild@'+version,...args],{cwd:root,encoding:'utf8'});
if(run('--version').trim()!==version)throw new Error('Expected esbuild '+version);
run('--minify','--charset=utf8','--target=es2020','--outdir=assets',
    '--out-extension:.js=.min.js','--out-extension:.css=.min.css',...sources.map(name=>'assets/'+name));

const refs=assetRefs(root);
const sitemap=fs.readFileSync(path.join(root,'sitemap.xml'),'utf8');
for(const [,url] of sitemap.matchAll(/<loc>(.*?)<\/loc>/g)){
  const file=path.join(root,new URL(url).pathname,'index.html');
  const html=fs.readFileSync(file,'utf8');
  let output=html;
  if(file===path.join(root,'index.html')){
    const css=run('--minify','--charset=utf8','assets/welcome.css').trim();
    output=output.replace(/<link rel="stylesheet" href="\/assets\/welcome.css[^"]*">|<style id="welcome-css">[\s\S]*?<\/style>/,()=>'<style id="welcome-css">'+css+'</style>');
  }
  for(const {name,compressed,href} of refs){
    let replaced=0;
    output=output.replace(/"\/assets\/([\w.-]+)(?:\?[^"]*)?"/g,(match,asset)=>{
      if(asset!==name&&asset!==compressed)return match;
      replaced++;
      return '"'+href+'"';
    });
    if(replaced!==1)throw new Error(file+' needs a single reference to '+name);
  }
  if(output!==html)fs.writeFileSync(file,output);
}
console.log('Updated CSS and JS references on sitemap pages.');
