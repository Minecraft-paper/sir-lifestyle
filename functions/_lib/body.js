export class BodyError extends Error {
  constructor(status,message){super(message);this.status=status;}
}

// Content-Length is only an early check. The stream itself is always bounded.
export async function readLimitedBody(source,limit,{timeoutMs=10000}={}){
  const declared=Number(source.headers.get('Content-Length'));
  if(declared>limit){void source.body?.cancel().catch(()=>{});throw new BodyError(413,'File is too large.');}
  if(!source.body)return new Uint8Array();
  const reader=source.body.getReader(),chunks=[];
  let size=0,timer;
  const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(new BodyError(408,'File transfer timed out.')),timeoutMs);});
  try{
    for(;;){
      const {done,value}=await Promise.race([reader.read(),timeout]);
      if(done)break;
      if(value.byteLength>limit-size)throw new BodyError(413,'File is too large.');
      chunks.push(value);size+=value.byteLength;
    }
    const bytes=new Uint8Array(size);
    let offset=0;
    for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
    return bytes;
  }catch(error){void reader.cancel().catch(()=>{});throw error;}
  finally{clearTimeout(timer);reader.releaseLock();}
}

export async function readJson(request,limit=16384){
  try{return JSON.parse(new TextDecoder().decode(await readLimitedBody(request,limit)));}
  catch(error){if(error instanceof BodyError)throw error;throw new BodyError(400,'Invalid JSON request.');}
}
