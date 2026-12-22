import {JSDOM} from 'jsdom';
import {registerHooks} from 'node:module';

// Exercise real workspace components in a DOM without running a model or browser.
registerHooks({load(url,context,nextLoad){
 if(url.endsWith('.css'))return {format:'module',source:'export default {};',shortCircuit:true};
 return nextLoad(url,context);
}});
const dom=new JSDOM('<!doctype html><html><body></body></html>',{url:'http://localhost/workspace'});
for(const key of Object.getOwnPropertyNames(dom.window)){
 if(!(key in globalThis))Object.defineProperty(globalThis,key,{get:()=>dom.window[key],configurable:true});
}
for(const key of ['window','document','HTMLElement','HTMLInputElement','HTMLTextAreaElement','Node','NodeFilter','MutationObserver','CustomEvent','Event','EventTarget','KeyboardEvent','MouseEvent','getComputedStyle','localStorage']){
 Object.defineProperty(globalThis,key,{value:key==='getComputedStyle'?dom.window.getComputedStyle.bind(dom.window):dom.window[key],configurable:true});
}
window.scrollTo=()=>{};
window.matchMedia=()=>({matches:true,addEventListener(){},removeEventListener(){}});
HTMLElement.prototype.scrollIntoView=()=>{};
globalThis.requestAnimationFrame=callback=>setTimeout(callback,0);
globalThis.cancelAnimationFrame=clearTimeout;
