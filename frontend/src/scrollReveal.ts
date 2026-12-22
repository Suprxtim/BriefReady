// Progressive enhancement: content stays visible without this observer or CSS.
export function installScrollReveals(root:HTMLElement):()=>void{
 const preference=window.matchMedia('(prefers-reduced-motion: reduce)');
 if(preference.matches||typeof window.IntersectionObserver!=='function')return ()=>{};
 const targets=Array.from(root.querySelectorAll<HTMLElement>('[data-scroll-reveal]'));
 const reveal=(target:HTMLElement)=>{
  target.dataset.revealState='shown';
  observer.unobserve(target);
 };
 const observer=new window.IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting)reveal(entry.target as HTMLElement);
 },{threshold:0.08,rootMargin:'0px 0px -24px 0px'});
 // Never hide something already visible, above the viewport, or focused.
 for(const target of targets){
  if(target.getBoundingClientRect().top<window.innerHeight||target.contains(document.activeElement))continue;
  target.dataset.revealState='pending';observer.observe(target);
 }
 const onFocus=(event:FocusEvent)=>{
  if(!(event.target instanceof HTMLElement))return;
  let target:HTMLElement|null=event.target;
  while(target&&root.contains(target)){
   if(target.dataset.revealState==='pending')reveal(target);
   target=target.parentElement;
  }
 };
 const onPreference=()=>{
  if(!preference.matches)return;
  observer.disconnect();
  for(const target of targets)target.dataset.revealState='shown';
 };
 root.addEventListener('focusin',onFocus);
 preference.addEventListener('change',onPreference);
 return ()=>{
  observer.disconnect();root.removeEventListener('focusin',onFocus);
  preference.removeEventListener('change',onPreference);
  for(const target of targets)delete target.dataset.revealState;
 };
}
