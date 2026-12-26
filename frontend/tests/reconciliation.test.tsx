import React,{useState} from 'react';
import {test,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {Reconciliation} from '../src/Reconciliation';
import type {Draft} from '../src/review';
afterEach(cleanup);
test('follow-up is previewed, explicitly approved, retried safely and applied without losing manual edits',async()=>{
 const old={id:'old',text:'Old deadline',quote:'Launch in May.',slot:'deadline',status:'Confirmed' as const,reason:'Date',start:0,end:14};
 const newer={...old,id:'new',text:'New deadline',quote:'Launch in June.',end:15};
 const review={source:old.quote,items:[old],rejected:[],questions:[],provider:'Gemini',notice:'Review',extraction:{items:[old]},brief:'Generated'};
 const draft:Draft={review,brief:'My custom brief',questions:'My question',checked:[],briefEdited:true,questionsEdited:true};
 let applied:Draft|undefined,calls=0;
 globalThis.fetch=async(path,options)=>{
  const body=JSON.parse(String(options?.body));
  if(path==='/api/analyze')return Response.json({...review,source:newer.quote,items:[newer],extraction:{items:[newer]}});
  calls++;
  if(calls===1)return Response.json({detail:'Temporary usage outage'},{status:503});
  return Response.json({...review,source:body.source,items:[old,{...newer,start:body.source.length-newer.quote.length,end:body.source.length}],brief:'Regenerated'});
 };
 function Host(){const [busy,setBusy]=useState(false);return <Reconciliation draft={draft} disabled={busy} onBusy={setBusy} onApply={d=>{applied=d}}/>}
 render(<Host/>);
 fireEvent.change(screen.getByLabelText('Client follow-up'),{target:{value:newer.quote}});
 fireEvent.click(screen.getByRole('button',{name:'Review follow-up'}));
 await screen.findByRole('heading',{name:'Proposed changes'});
 assert.equal(applied,undefined);
 assert.equal((screen.getByRole('button',{name:'Apply approved changes'}) as HTMLButtonElement).disabled,true);
 fireEvent.click(screen.getByRole('radio',{name:'Approve'}));
 fireEvent.change(screen.getByRole('combobox'),{target:{value:'old'}});
 fireEvent.click(screen.getByRole('button',{name:'Apply approved changes'}));
 await screen.findByRole('alert');
 assert.equal(applied,undefined);
 fireEvent.click(screen.getByRole('button',{name:'Apply approved changes'}));
 await waitFor(()=>assert.ok(applied));
 assert.equal(applied!.brief,'My custom brief');
 assert.equal(applied!.questions,'My question');
 assert.equal(applied!.decisions!.old,'omit');
 assert.ok(applied!.review.source.includes(old.quote));
});
