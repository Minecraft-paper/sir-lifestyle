import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../dist/intro.js', import.meta.url), 'utf8');

function entrance({reduced=false, pathname='/', hash='', search='', readyState='complete', navigationType='navigate', legacyType=0, referrer=''}={}) {
  let now=0, next=0, removed=false;
  const classes=new Set(), timers=new Map(), events=new Map();
  const el={classList:{add(){}},setAttribute(){},remove(){removed=true;}};
  const window={matchMedia:()=>({matches:reduced}),addEventListener:(name,fn)=>events.set(name,fn),performance:{getEntriesByType:()=>navigationType?[{type:navigationType}]:[],navigation:{type:legacyType}}};
  const document={
    documentElement:{classList:{add:name=>classes.add(name),remove:name=>classes.delete(name)}},
    readyState,referrer,getElementById:()=>el,
    addEventListener:(name,fn)=>events.set(name,fn),removeEventListener:name=>events.delete(name),
  };
  vm.runInNewContext(source,{
    document,window,location:{origin:'https://shop.test',pathname,hash,search},URL,URLSearchParams,Date:{now:()=>now},
    setTimeout:(fn,delay)=>{timers.set(++next,{fn,at:now+delay});return next;},clearTimeout:id=>timers.delete(id),
  });
  function advance(ms) {
    const end=now+ms;
    for(;;) {
      const due=[...timers].filter(([,timer])=>timer.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];
      if(!due)break;
      timers.delete(due[0]);now=due[1].at;due[1].fn();
    }
    now=end;
  }
  return {classes,window,el,events,advance,get removed(){return removed;},get timers(){return timers.size;}};
}

test('a ready collection dismisses the intro promptly and releases the page',()=>{
  const intro=entrance();
  assert.ok(intro.classes.has('intro-on'));
  intro.window.__hideIntro();
  intro.advance(1000);
  assert.ok(intro.classes.has('intro-on'));
  intro.advance(700);
  assert.equal(intro.classes.has('intro-on'),false);
  assert.equal(intro.removed,false,'keep the overlay in the DOM for the full fade');
  intro.advance(1000);
  assert.equal(intro.removed,true);
  assert.equal(intro.timers,0);
});

test('a failed or slow collection cannot leave the intro blocking the shop',()=>{
  const intro=entrance();
  intro.advance(4500);
  assert.equal(intro.classes.has('intro-on'),false);
  assert.equal(intro.removed,true);
});

test('keyboard navigation releases the page while the overlay fades away',()=>{
  for(const action of [intro=>intro.events.get('keydown')({key:'Escape'}),intro=>intro.events.get('keydown')({key:'Tab'})]) {
    const intro=entrance();action(intro);
    assert.equal(intro.classes.has('intro-on'),false);
    assert.equal(intro.el.inert,true);
    intro.advance(1100);
    assert.equal(intro.removed,true);
    assert.equal(intro.timers,0);
  }
});

test('direct arrivals open the intro on the homepage and catalogue',()=>{
  for(const pathname of ['/','/index.html','/catalogue','/catalogue/','/catalogue/index.html']) {
    const intro=entrance({pathname});
    assert.ok(intro.classes.has('intro-on'));
    intro.window.__hideIntro();
    intro.advance(3000);
    assert.equal(intro.removed,true);
  }
});

test('refreshes, history returns and internal links skip the intro',()=>{
  for(const options of [{navigationType:'reload'},{navigationType:'back_forward'},{navigationType:null,legacyType:1},{navigationType:null,legacyType:2},{referrer:'https://shop.test/catalogue/'}]) {
    const intro=entrance(options);
    assert.equal(intro.classes.has('intro-on'),false);
    assert.equal(intro.timers,0);
    intro.window.__hideIntro();
  }
  assert.ok(entrance({referrer:'https://another.test/'}).classes.has('intro-on'));
});

test('reduced motion keeps a short static intro instead of hiding the brand entrance',()=>{
  const intro=entrance({reduced:true});
  assert.ok(intro.classes.has('intro-on'));
  intro.window.__hideIntro();
  intro.advance(400);
  assert.ok(intro.classes.has('intro-on'));
  intro.advance(1100);
  assert.equal(intro.removed,true);
});

test('the visible duration starts after markup is ready even when products finish earlier',()=>{
  const intro=entrance({readyState:'loading'});
  intro.window.__hideIntro();
  intro.advance(500);
  intro.events.get('DOMContentLoaded')();
  intro.advance(800);
  assert.ok(intro.classes.has('intro-on'));
  intro.advance(1900);
  assert.equal(intro.removed,true);
});

test('checkout and authentication returns open directly',()=>{
  for(const options of [{pathname:'/checkout/'},{pathname:'/orders/'},{search:'?code=callback'},{hash:'#access_token=callback'}]) {
    const intro=entrance(options);
    assert.equal(intro.classes.has('intro-on'),false);
    assert.equal(intro.timers,0);
    intro.window.__hideIntro();
  }
});
