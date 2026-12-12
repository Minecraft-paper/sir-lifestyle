export function swipeDirection(dx,dy){
  return Math.abs(dx)>=48 && Math.abs(dx)>Math.abs(dy)*1.4 ? (dx<0?1:-1) : 0;
}
export function mountSwipeActions(root,onSwipe,signal){
  let start, suppressUntil=0;
  root.addEventListener('pointerdown',event=>{
    if(event.pointerType!=='touch'||!event.isPrimary)return;
    suppressUntil=0;
    const surface=event.target.closest('[data-swipe="cart"]');
    if(surface)start={surface,id:event.pointerId,x:event.clientX,y:event.clientY};
  },{signal,passive:true});
  root.addEventListener('pointermove',event=>{
    if(!start||event.pointerId!==start.id)return;
    if(swipeDirection(event.clientX-start.x,event.clientY-start.y)){
      start.surface.setPointerCapture(event.pointerId);
    }
  },{signal,passive:true});
  root.addEventListener('pointerup',event=>{
    if(!start||event.pointerId!==start.id)return;
    const {surface,x,y}=start;start=null;
    const direction=swipeDirection(event.clientX-x,event.clientY-y);
    if(direction){suppressUntil=performance.now()+400;onSwipe(surface,direction);}
  },{signal,passive:true});
  root.addEventListener('pointercancel',()=>{start=null;},{signal,passive:true});
  root.addEventListener('click',event=>{
    if(event.detail&&performance.now()<suppressUntil){event.preventDefault();event.stopImmediatePropagation();}
  },{signal,capture:true});
}

export function photoSwipeDirection(offset,width,velocity=0){
  const projected=offset+Math.max(-2,Math.min(2,velocity))*120;
  return Math.abs(offset)>=16 && Math.abs(projected)>=Math.min(width*.22,100) ? (projected<0?1:-1) : 0;
}

// Only transforms change during a drag; layout is measured once at its start.
export function mountPhotoSwipes(root,{selector,getLayer,createNeighbor,commit,hold=()=>{}},signal){
  let drag,frame=0,suppressUntil=0;
  const transform=x=>'translate3d('+x+'px,0,0)';
  function draw(){
    frame=0;if(!drag?.layers)return;
    drag.layers.forEach(({node,shift})=>{node.style.transform=transform(drag.offset+shift*drag.width);});
  }
  function clear(){
    cancelAnimationFrame(frame);frame=0;
    const previous=drag;drag=null;
    if(!previous)return;
    previous.animations?.forEach(animation=>animation.cancel());
    previous.layers?.forEach(({node,shift})=>{
      if(shift)node.remove();
      else {node.style.transform=previous.originalTransform;node.classList.remove('photo-swipe-layer');}
    });
    previous.surface.classList.remove('photo-swipe-active');hold(false);
  }
  function complete(state){
    if(drag!==state||signal.aborted)return;
    if(state.destination)commit(state.surface,state.destination);
    clear();
  }
  function settle(direction){
    const state=drag;if(!state)return;
    if(!state.layers){clear();return;}
    cancelAnimationFrame(frame);draw();
    state.id=null;state.destination=direction;state.settling=true;
    const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?0:260;
    state.animations=state.layers.map(({node,shift})=>node.animate([
      {transform:transform(state.offset+shift*state.width)},
      {transform:transform((shift-direction)*state.width)}
    ],{duration,easing:'cubic-bezier(.22,1,.36,1)',fill:'forwards'}));
    const animations=state.animations;
    Promise.allSettled(animations.map(animation=>animation.finished)).then(()=>{
      if(drag===state&&state.animations===animations)complete(state);
    });
  }
  function prepare(){
    const state=drag,source=getLayer(state.surface);if(!source)return false;
    state.surface.classList.add('photo-swipe-active');
    source.classList.add('photo-swipe-layer');
    const bounds=source.getBoundingClientRect(),surfaceBounds=state.surface.getBoundingClientRect();
    state.width=surfaceBounds.width;state.originalTransform=source.style.transform;
    state.layers=[{node:source,shift:0}];
    for(const shift of [-1,1]){
      const neighbor=createNeighbor(state.surface,shift);if(!neighbor)continue;
      neighbor.classList.add('photo-swipe-layer');neighbor.setAttribute('aria-hidden','true');neighbor.inert=true;
      Object.assign(neighbor.style,{position:'absolute',inset:'auto',left:(bounds.left-surfaceBounds.left)+'px',top:(bounds.top-surfaceBounds.top)+'px',width:bounds.width+'px',height:bounds.height+'px',margin:'0'});
      state.surface.append(neighbor);state.layers.push({node:neighbor,shift});
    }
    return true;
  }
  root.addEventListener('pointerdown',event=>{
    if(event.pointerType!=='touch')return;
    if(!event.isPrimary){clear();return;}
    suppressUntil=0;
    const surface=event.target.closest(selector);if(!surface)return;
    if(drag?.settling&&drag.surface===surface){
      const offset=new DOMMatrixReadOnly(getComputedStyle(drag.layers[0].node).transform).m41;
      const animations=drag.animations;drag.animations=null;animations.forEach(animation=>animation.cancel());
      Object.assign(drag,{id:event.pointerId,x:event.clientX,y:event.clientY,origin:offset,offset,lastX:event.clientX,lastTime:event.timeStamp,velocity:0,settling:false});draw();
    }else{
      if(drag?.settling)complete(drag);else clear();
      drag={surface,id:event.pointerId,x:event.clientX,y:event.clientY,origin:0,offset:0,lastX:event.clientX,lastTime:event.timeStamp,velocity:0};hold(true);
    }
  },{signal,passive:true});
  root.addEventListener('pointermove',event=>{
    if(!drag||event.pointerId!==drag.id)return;
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
    if(!drag.layers){
      if(Math.abs(dy)>8&&Math.abs(dy)>Math.abs(dx)){clear();return;}
      if(Math.abs(dx)<8||Math.abs(dx)<Math.abs(dy)*1.3)return;
      if(!prepare()){clear();return;}
      drag.surface.setPointerCapture(event.pointerId);
    }
    const elapsed=event.timeStamp-drag.lastTime;
    if(elapsed>0)drag.velocity=(event.clientX-drag.lastX)/elapsed;
    drag.lastX=event.clientX;drag.lastTime=event.timeStamp;
    drag.offset=Math.max(-drag.width,Math.min(drag.width,drag.origin+dx));
    if(!frame)frame=requestAnimationFrame(draw);
  },{signal,passive:true});
  root.addEventListener('pointerup',event=>{
    if(!drag||event.pointerId!==drag.id)return;
    if(!drag.layers){clear();return;}
    suppressUntil=performance.now()+400;
    const velocity=event.timeStamp-drag.lastTime<100?drag.velocity:0;
    settle(photoSwipeDirection(drag.offset,drag.width,velocity));
  },{signal,passive:true});
  root.addEventListener('pointercancel',event=>{if(drag?.id===event.pointerId)settle(0);},{signal,passive:true});
  root.addEventListener('click',event=>{
    if(event.detail&&performance.now()<suppressUntil){suppressUntil=0;event.preventDefault();event.stopImmediatePropagation();}
    else if(event.target.closest('[data-gallery-index]'))clear();
  },{signal,capture:true});
  window.addEventListener('resize',clear,{signal,passive:true});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();},{signal});
  signal.addEventListener('abort',clear,{once:true});
}
