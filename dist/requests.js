// One bounded fetch for the storefront and the portal's Supabase client.
export async function fetchWithTimeout(input,init={},timeoutMs=15000){
  // The deadline remains active while callers consume the response body.
  const deadline=AbortSignal.timeout(timeoutMs);
  const caller=init.signal||(typeof Request!=='undefined'&&input instanceof Request?input.signal:null);
  let signal=deadline;
  if(caller){
    if(AbortSignal.any)signal=AbortSignal.any([caller,deadline]);
    else{
      const controller=new AbortController();
      const cancel=event=>{controller.abort(event.target.reason);caller.removeEventListener('abort',cancel);deadline.removeEventListener('abort',cancel);};
      if(caller.aborted)controller.abort(caller.reason);
      else{caller.addEventListener('abort',cancel,{once:true});deadline.addEventListener('abort',cancel,{once:true});}
      signal=controller.signal;
    }
  }
  return fetch(input,{...init,signal});
}

// Fetch bounded pages instead of silently losing rows at the provider's row cap.
export async function readPages(fetchPage,{pageSize=200,maxRows=10000}={}){
  if(!Number.isInteger(pageSize)||pageSize<1||!Number.isInteger(maxRows)||maxRows<1)throw new Error('Invalid page limits.');
  const rows=[];
  for(let offset=0;offset<=maxRows;offset+=pageSize){
    const page=await fetchPage(offset,pageSize);
    if(!Array.isArray(page))throw new Error('Invalid paginated response.');
    if(page.length>pageSize||rows.length+page.length>maxRows)throw new Error('This collection is too large to load at once.');
    rows.push(...page);
    if(page.length<pageSize)return rows;
  }
  throw new Error('This collection is too large to load at once.');
}
