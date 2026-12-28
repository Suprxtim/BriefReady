import React,{useState} from 'react';
import {test,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {Reconciliation,ReconciliationSummary,type FollowUpSummary} from '../src/Reconciliation';
import type {Draft} from '../src/review';
afterEach(cleanup);
test('follow-up is previewed, explicitly approved, retried safely and applied without losing manual edits',async()=>{
 const old={id:'old',text:'Old deadline',quote:'Launch in May.',slot:'deadline',status:'Confirmed' as const,reason:'Date',start:0,end:14};
 const newer={...old,id:'new',text:'New deadline',quote:'Launch in June.',end:15};
 const gallery={...old,id:'gallery',text:'Gallery',quote:'Maybe add a gallery.',slot:'features',status:'Unclear' as const,start:16,end:36};
 const replySource=newer.quote+' '+gallery.quote;
 const review={source:old.quote,items:[old],rejected:[],questions:[],provider:'Gemini',notice:'Review',extraction:{items:[old]},brief:'Generated'};
 const draft:Draft={review,brief:'My custom brief',questions:'My question',checked:[],briefEdited:true,questionsEdited:true};
 let applied:Draft|undefined,summary:FollowUpSummary|undefined,calls=0,analyses=0;
 globalThis.fetch=async(path,options)=>{
  const body=JSON.parse(String(options?.body));
  if(path==='/api/analyze'){
   if(++analyses===1)return Response.json({detail:'Temporary AI outage'},{status:429,headers:{'Retry-After':'1'}});
   return Response.json({...review,source:replySource,items:[newer,gallery],extraction:{items:[newer,gallery]}});
  }
  calls++;
  if(calls===1)return Response.json({detail:'Temporary usage outage'},{status:503,headers:{'Retry-After':'1'}});
  const offset=body.source.length-replySource.length;
  const items=[old,newer,gallery].map(entry=>({
   ...entry,
   start:entry.start+(entry===old?0:offset),
   end:entry.end+(entry===old?0:offset),
   included:!body.actions.some((action:{id:string;action:string})=>action.id===entry.id&&action.action==='omit'),
  }));
  return Response.json({...review,source:body.source,items,brief:'Regenerated'});
 };
 function Host(){const [busy,setBusy]=useState(false);return <Reconciliation draft={draft} disabled={busy} onBusy={setBusy} onApply={(d,changes)=>{applied=d;summary=changes}}/>}
 render(<Host/>);
 fireEvent.change(screen.getByLabelText('Client follow-up'),{target:{value:replySource}});
 fireEvent.click(screen.getByRole('button',{name:'Review follow-up'}));
 await screen.findByRole('alert');
 const reviewCooldown=screen.getByRole('button',{name:/Retry in \d+s/}) as HTMLButtonElement;
 assert.equal(reviewCooldown.disabled,true);
 fireEvent.click(reviewCooldown);
 assert.equal(analyses,1);
 assert.equal((screen.getByLabelText('Client follow-up') as HTMLTextAreaElement).value,replySource);
 fireEvent.click(await screen.findByRole('button',{name:'Review follow-up'},{timeout:3000}));
 await screen.findByRole('heading',{name:'Proposed changes'});
 assert.equal(applied,undefined);
 assert.equal((screen.getByRole('button',{name:'Apply approved changes'}) as HTMLButtonElement).disabled,true);
 fireEvent.click(screen.getAllByRole('radio',{name:'Approve'})[0]);
 fireEvent.click(screen.getAllByRole('radio',{name:'Reject'})[1]);
 fireEvent.change(screen.getByRole('combobox'),{target:{value:'old'}});
 fireEvent.click(screen.getByRole('button',{name:'Apply approved changes'}));
 await screen.findByRole('alert');
 assert.equal(applied,undefined);
 assert.equal(summary,undefined);
 const applyCooldown=screen.getByRole('button',{name:/Retry in \d+s/}) as HTMLButtonElement;
 assert.equal(applyCooldown.disabled,true);
 fireEvent.click(applyCooldown);
 assert.equal(calls,1);
 fireEvent.click(await screen.findByRole('button',{name:'Apply approved changes'},{timeout:3000}));
 await waitFor(()=>assert.ok(applied));
 assert.equal(applied!.brief,'My custom brief');
 assert.equal(applied!.questions,'My question');
 assert.equal(applied!.decisions!.old,'omit');
 assert.ok(applied!.review.source.includes(old.quote));
 assert.equal(applied!.decisions!.gallery,'omit');
 assert.deepEqual(summary,[
  {id:'new',slot:'deadline',kind:'replaced',before:old.quote,after:newer.quote},
  {id:'gallery',slot:'features',kind:'rejected',wording:gallery.quote},
 ]);
 cleanup();
 let opened=false;
 render(<ReconciliationSummary changes={summary!} briefEdited onViewBrief={()=>{opened=true}}/>);
 assert.ok(screen.getByText('Before'));
 assert.ok(screen.getByText(old.quote));
 assert.ok(screen.getByText('After'));
 assert.ok(screen.getByText(newer.quote));
 assert.ok(screen.getByText('Rejected'));
 assert.ok(screen.getByText(gallery.quote));
 assert.ok(screen.getByText(/Your manual brief edits were kept/));
 fireEvent.click(screen.getByRole('button',{name:'View updated brief'}));
 assert.equal(opened,true);
});
