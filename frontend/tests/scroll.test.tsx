import {test} from 'node:test';
import assert from 'node:assert/strict';
import {installScrollReveals} from '../src/scrollReveal';

test('below-fold reveals run once, keep visible content readable, and clean up',()=>{
 const original=window.matchMedia,originalObserver=window.IntersectionObserver;
 const listeners=new Set<()=>void>();
 const preference={matches:false,addEventListener:(_type:string,fn:()=>void)=>listeners.add(fn),removeEventListener:(_type:string,fn:()=>void)=>listeners.delete(fn)};
 const observed=new Set<Element>();let disconnected=false;
 let deliver:(entries:any[])=>void=()=>{};
 class Observer{
  constructor(callback:(entries:any[])=>void){deliver=callback}
  observe(target:Element){observed.add(target)}
  unobserve(target:Element){observed.delete(target)}
  disconnect(){disconnected=true;observed.clear()}
 }
 window.matchMedia=(()=>preference) as any;window.IntersectionObserver=Observer as any;
 const root=document.createElement('div');
 root.innerHTML='<div data-scroll-reveal>Visible</div><div data-scroll-reveal><button>Focusable</button></div><div data-scroll-reveal>Later</div><div data-scroll-reveal>Still waiting</div>';
 document.body.append(root);
 const [visible,pending,later,waiting]=Array.from(root.children) as HTMLElement[];
 for(const target of [pending,later,waiting])target.getBoundingClientRect=()=>({top:2000}) as DOMRect;
 try{
  const cleanup=installScrollReveals(root);
  assert.ok(!visible.dataset.revealState);assert.equal(observed.size,3);
  deliver([{target:later,isIntersecting:false}]);assert.equal(later.dataset.revealState,'pending');
  deliver([{target:later,isIntersecting:true}]);assert.equal(later.dataset.revealState,'shown');assert.ok(!observed.has(later));
  deliver([{target:later,isIntersecting:false}]);assert.equal(later.dataset.revealState,'shown');
  pending.querySelector('button')!.focus();assert.equal(pending.dataset.revealState,'shown');
  preference.matches=true;for(const listener of listeners)listener();assert.ok(disconnected);assert.equal(waiting.dataset.revealState,'shown');
  cleanup();assert.equal(listeners.size,0);assert.ok(!later.dataset.revealState);
 }finally{root.remove();window.matchMedia=original;window.IntersectionObserver=originalObserver}
});
test('reduced motion and missing observer leave all content visible',()=>{
 const original=window.matchMedia,originalObserver=window.IntersectionObserver;
 const root=document.createElement('div');root.innerHTML='<div data-scroll-reveal>Always readable</div>';
 try{
  for(const reduce of [true,false]){
   window.matchMedia=(()=>({matches:reduce})) as any;window.IntersectionObserver=undefined as any;
   installScrollReveals(root)();assert.ok(!root.firstElementChild?.hasAttribute('data-reveal-state'));
  }
 }finally{window.matchMedia=original;window.IntersectionObserver=originalObserver}
});
