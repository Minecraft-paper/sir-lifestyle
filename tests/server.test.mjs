import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {get} from 'node:http';
import {createPreviewServer} from '../scripts/serve.mjs';
test('localhost serves the home page, catalogue, portal, JSON and photos from the project directory',async()=>{
  const server=createPreviewServer().listen(0,'127.0.0.1');await once(server,'listening');
  const origin='http://127.0.0.1:'+server.address().port;
  try{
    for(const [route,type] of [['/','text/html'],['/catalogue/','text/html'],['/merchant-portal/','text/html'],['/catalogue-data.js','text/javascript'],['/data/instagram-products.json','application/json'],['/assets/products/sir-fashion-4.jpg','image/jpeg']]){
      const response=await fetch(origin+route);assert.equal(response.status,200,route);assert.ok(response.headers.get('content-type').startsWith(type),route);await response.arrayBuffer();
    }
    assert.equal((await fetch(origin+'/missing-file')).status,404);
    assert.equal((await fetch(origin+'/%2e%2e%2fpackage.json')).status,404);
    assert.equal((await fetch(origin+'/_local/merchant-test')).status,204);
    const foreignHostStatus = await new Promise((resolve, reject) => {
      get(origin+'/_local/merchant-test', {headers:{host:'example.com'}}, (response) => {
        response.resume();
        resolve(response.statusCode);
      }).on('error', reject);
    });
    assert.equal(foreignHostStatus,404);
    assert.equal((await fetch(origin+'/_local/merchant-test',{method:'POST'})).status,404);
  }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});
