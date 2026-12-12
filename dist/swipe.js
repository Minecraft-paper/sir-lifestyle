export function swipeDirection(dx,dy){
  return Math.abs(dx)>=48 && Math.abs(dx)>Math.abs(dy)*1.4 ? (dx<0?1:-1) : 0;
}
export function mountSwipeActions(root,onSwipe,signal){
  let start, suppressUntil=0;
  root.addEventListener('pointerdown',event=>{
    if(event.pointerType!=='touch'||!event.isPrimary)return;
    const surface=event.target.closest('[data-swipe]');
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
