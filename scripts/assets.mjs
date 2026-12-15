import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const sources=['site.css','valuation.js','site.js'];

// Include the source in the key so the offline validator also catches stale HTML.
export function assetRefs(root){
  return [...sources,'form-config.js'].map(name=>{
    const compressed=name==='form-config.js'?name:name.replace('.', '.min.');
    const hash=createHash('sha256');
    for(const file of new Set([name,compressed]))hash.update(fs.readFileSync(path.join(root,'assets',file)));
    return {name,compressed,href:'/assets/'+compressed+'?v='+hash.digest('hex').slice(0,12)};
  });
}
