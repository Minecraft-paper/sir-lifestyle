import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

test('all relative Pages Function imports resolve before deployment',async()=>{
  const root=fileURLToPath(new URL('../functions/',import.meta.url));
  async function inspect(directory){
    for(const entry of await fs.readdir(directory,{withFileTypes:true})){
      const file=path.join(directory,entry.name);
      if(entry.isDirectory()){await inspect(file);continue;}
      if(!file.endsWith('.js'))continue;
      const code=await fs.readFile(file,'utf8');
      for(const [,relative] of code.matchAll(/from\s+['"]([^'"]+)['"]/g)){
        if(!relative.startsWith('.'))continue;
        assert.ok((await fs.stat(path.resolve(path.dirname(file),relative))).isFile(),`${file}: ${relative}`);
      }
    }
  }
  await inspect(root);
});
