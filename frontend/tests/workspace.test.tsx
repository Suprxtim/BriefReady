import React from 'react';
import {test,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {render,screen,fireEvent,waitFor,cleanup,within} from '@testing-library/react';
import {createMemoryRouter,RouterProvider} from 'react-router-dom';
import Workspace from '../src/Workspace';
import {GUIDED_REQUEST,GUIDED_FOLLOW_UP,GUIDED_BOOKING_QUOTE} from '../src/guidedExample';

afterEach(()=>{cleanup();localStorage.clear()});
const source='Build a contact form.';
const item={id:'form',text:'Contact form',quote:'contact form',slot:'features',status:'Confirmed',reason:'Explicit request',start:8,end:20,kind:'requirement'};
const review={source,items:[item],rejected:[],questions:[{id:'when',text:'When is delivery?',slot:'deadline'}],provider:'Gemini',notice:'Review required',brief:'# Generated brief',extraction:{items:[item]}};
function mount(respond:(path:string,body:any)=>Response|Promise<Response>,entry='/workspace',health=()=>Promise.resolve(Response.json({provider:'Gemini'}))){
 globalThis.fetch=async(path,options)=>String(path)==='/api/health'?health():respond(String(path),JSON.parse(String(options?.body)));
 render(<RouterProvider router={createMemoryRouter([{path:'/workspace',element:<Workspace/>}],{initialEntries:[entry]})}/>);
}
async function firstReview(){
 fireEvent.change(screen.getByLabelText(/CLIENT REQUEST/),{target:{value:source}});
 fireEvent.click(screen.getByRole('button',{name:'Review request'}));
 await screen.findByRole('heading',{name:'Your request, made clearer'});
}
async function editDraft(){
 fireEvent.click(screen.getByRole('tab',{name:'Brief & checklist'}));
 fireEvent.click(screen.getByRole('button',{name:'Edit brief'}));
 fireEvent.change(screen.getByLabelText('Editable project brief'),{target:{value:'My carefully edited brief'}});
 fireEvent.click(screen.getByRole('checkbox'));
 fireEvent.click(screen.getByRole('tab',{name:'Client questions'}));
 fireEvent.change(screen.getByRole('textbox',{name:/questions/i}),{target:{value:'My client question'}});
}
async function assertEdits(checked=true){
 fireEvent.click(screen.getByRole('tab',{name:'Brief & checklist'}));
 fireEvent.click(screen.getByRole('button',{name:'Edit brief'}));
 assert.equal((screen.getByLabelText('Editable project brief') as HTMLTextAreaElement).value,'My carefully edited brief');
 if(checked)assert.equal((screen.getByRole('checkbox') as HTMLInputElement).checked,true);
 else assert.equal(screen.queryByRole('checkbox'),null);
 fireEvent.click(screen.getByRole('tab',{name:'Client questions'}));
 assert.equal((screen.getByRole('textbox',{name:/questions/i}) as HTMLTextAreaElement).value,'My client question');
}
test('AI retry preserves edits through failure and cancellation, then replaces only after confirmation',async()=>{
 let analyses=0;
 mount(()=>++analyses===2?Response.json({detail:'AI is temporarily unavailable.'},{status:503,headers:{'Retry-After':'1'}}):Response.json(review));
 await firstReview();await editDraft();
 fireEvent.click(screen.getByRole('button',{name:'Review request'}));
 fireEvent.click(await screen.findByRole('button',{name:'Start new review'}));
 const alert=await screen.findByRole('alert');
 await waitFor(()=>assert.ok(document.activeElement===alert,'Failure panel should receive focus'));
 assert.equal((within(alert).getByRole('button',{name:/Retry/}) as HTMLButtonElement).disabled,true);
 await assertEdits();
 await waitFor(()=>assert.equal((within(alert).getByRole('button',{name:'Retry review'}) as HTMLButtonElement).disabled,false),{timeout:2500});
 fireEvent.click(within(alert).getByRole('button',{name:'Retry review'}));
 fireEvent.click(await screen.findByRole('button',{name:'Cancel'}));
 assert.equal(analyses,2);await assertEdits();
 fireEvent.click(within(alert).getByRole('button',{name:'Retry review'}));
 fireEvent.click(await screen.findByRole('button',{name:'Start new review'}));
 await waitFor(()=>assert.ok(screen.queryByRole('alert')===null,'Error should clear after recovery'));
 assert.equal(analyses,3);
 fireEvent.click(screen.getByRole('tab',{name:'Brief & checklist'}));
 fireEvent.click(screen.getByRole('button',{name:'Edit brief'}));
 assert.equal((screen.getByLabelText('Editable project brief') as HTMLTextAreaElement).value,'# Generated brief');
});
test('editing request text after failure does not silently replay the old request',async()=>{
 const requests:string[]=[];
 mount((_path,body)=>{requests.push(body.source);return requests.length===1?Response.json({detail:'Temporary outage'},{status:503}):Response.json({...review,source:body.source})});
 fireEvent.change(screen.getByLabelText(/CLIENT REQUEST/),{target:{value:source}});
 fireEvent.click(screen.getByRole('button',{name:'Review request'}));
 const alert=await screen.findByRole('alert');
 assert.ok(within(alert).getByRole('button',{name:'Retry review'}));
 fireEvent.change(screen.getByLabelText(/CLIENT REQUEST/),{target:{value:source+' New scope.'}});
 assert.equal(within(alert).queryByRole('button',{name:'Retry review'}),null);
 fireEvent.click(screen.getByRole('button',{name:'Review request'}));
 await screen.findByRole('heading',{name:'Your request, made clearer'});
 assert.deepEqual(requests,[source,source+' New scope.']);
});
test('retrying a review decision preserves manual edits and never calls AI again',async()=>{
 let analyses=0,composes=0;
 mount((path,body)=>{
  if(path==='/api/analyze'){analyses++;return Response.json(review)}
  composes++;
  assert.deepEqual(body.actions,[{id:'form',action:'uncertain'}]);
  return composes===1?Response.json({detail:'Could not update review.'},{status:503}):Response.json({...review,brief:'Updated brief',items:[{...item,status:'Unclear',review_action:'uncertain',original_status:'Confirmed'}]});
 });
 await firstReview();await editDraft();
 fireEvent.click(screen.getByRole('tab',{name:/^Review/}));
 fireEvent.click(screen.getByRole('button',{name:'Needs clarification'}));
 const alert=await screen.findByRole('alert');await assertEdits();
 fireEvent.click(within(alert).getByRole('button',{name:'Retry decision update'}));
 await waitFor(()=>assert.ok(screen.queryByRole('alert')===null,'Error should clear after recovery'));
 await assertEdits(false);
 assert.equal(analyses,1);assert.equal(composes,2);
});
test('non-retryable AI errors ask for action instead of offering repeated identical calls',async()=>{
 mount(()=>Response.json({detail:'Revise the request wording.'},{status:503,headers:{'X-Review-Retryable':'false'}}));
 fireEvent.change(screen.getByLabelText(/CLIENT REQUEST/),{target:{value:source}});
 fireEvent.click(screen.getByRole('button',{name:'Review request'}));
 const alert=await screen.findByRole('alert');
 assert.equal(within(alert).queryByRole('button',{name:/Retry/}),null);
 assert.equal((screen.getByLabelText(/CLIENT REQUEST/) as HTMLTextAreaElement).value,source);
});

test('saving a reconciled source clears the unsaved-work indicator',async()=>{
 const reply='Add a searchable photo gallery.';
 const added={...item,id:'gallery',text:reply,quote:reply,start:0,end:reply.length};
 mount((path,body)=>{
  if(path==='/api/analyze')return Response.json(body.source===source?review:{...review,source:reply,items:[added],extraction:{items:[added]}});
  return Response.json({...review,source:body.source,items:[item,{...added,start:body.source.length-reply.length,end:body.source.length}],extraction:body.extraction});
 });
 await firstReview();
 fireEvent.click(screen.getByRole('tab',{name:'Refine'}));
 fireEvent.click(screen.getByRole('button',{name:/Update from a client reply/}));
 fireEvent.change(screen.getByLabelText('Client follow-up'),{target:{value:reply}});
 fireEvent.click(screen.getByRole('button',{name:'Review follow-up'}));
 await screen.findByRole('heading',{name:'Proposed changes'});
 fireEvent.click(screen.getByRole('radio',{name:'Approve'}));
 fireEvent.change(screen.getByRole('combobox'),{target:{value:'keep'}});
 fireEvent.click(screen.getByRole('button',{name:'Apply approved changes'}));
 await waitFor(()=>assert.ok(screen.queryByRole('heading',{name:'Proposed changes'})===null));
 assert.ok(screen.getByText('Unsaved changes · save on this browser or download to keep them.'));
 fireEvent.click(screen.getByRole('button',{name:'Save on this browser'}));
 assert.equal(screen.queryByText('Unsaved changes · save on this browser or download to keep them.'),null);
});


test('ambiguity retry and adding a question preserve review labels and manual question edits',async()=>{
 const unclear={...item,status:'Unclear'};
 const question='Should enquiries be emailed or stored for review?';
 let attempts=0;
 mount((path,body)=>{
  if(path==='/api/analyze')return Response.json({...review,items:[unclear]});
  assert.equal(path,'/api/explore-ambiguity');
  assert.equal(body.item_id,item.id);
  if(++attempts===1)return Response.json({detail:'Temporary AI outage'},{status:503,headers:{'Retry-After':'1'}});
  return Response.json({question,alternatives:[
   {interpretation:'Email enquiries',scope_impact:'Send each entry to the team.'},
   {interpretation:'Review enquiries online',scope_impact:'Add a dashboard for the team.'},
  ]});
 });
 await firstReview();
 fireEvent.click(screen.getByRole('tab',{name:'Client questions'}));
 fireEvent.change(screen.getByRole('textbox',{name:/questions/i}),{target:{value:'1. My existing client question?'}});
 fireEvent.click(screen.getByRole('tab',{name:/^Review/i}));
 fireEvent.click(screen.getByRole('button',{name:'Explore interpretations'}));
 fireEvent.click(screen.getByRole('button',{name:'Generate interpretations'}));
 await screen.findByRole('alert');
 assert.equal((screen.getByRole('button',{name:/Retry in \d+s/}) as HTMLButtonElement).disabled,true);
 fireEvent.click(await screen.findByRole('button',{name:'Retry exploration'},{timeout:3000}));
 await screen.findByText('Hypothetical interpretations');
 fireEvent.click(screen.getByRole('button',{name:'Add to client questions'}));
 assert.equal((screen.getByRole('button',{name:'Question added'}) as HTMLButtonElement).disabled,true);
 assert.ok(screen.getByRole('button',{name:'Confirm after review'}));
 fireEvent.click(screen.getByRole('tab',{name:'Client questions'}));
 assert.equal((screen.getByRole('textbox',{name:/questions/i}) as HTMLTextAreaElement).value,'1. My existing client question?\n\n2. '+question);
 assert.equal(attempts,2);
});


test('scenario retry, question addition and dismissal leave the review intact',async()=>{
 const question='Who gets the last spot when requests arrive together?';
 let calls=0;
 mount((path,body)=>{
  if(path==='/api/analyze')return Response.json(review);
  assert.equal(path,'/api/stress-test');
  assert.equal(body.source,source);
  if(++calls===1)return Response.json({detail:'AI temporarily unavailable'},{status:503,headers:{'Retry-After':'1'}});
  if(calls===3)return Response.json({detail:'Daily allowance reached'},{status:429,headers:{'Retry-After':'3600'}});
  return Response.json({scenarios:[
   {requirement_id:item.id,situation:'Two clients request the last spot.',question},
   {requirement_id:item.id,situation:'A client cancels a reservation.',question:'How much cancellation notice is required?'},
  ]});
 });
 await firstReview();
 fireEvent.click(screen.getByRole('tab',{name:'Refine'}));
 const panel=screen.getByRole('region',{name:'Scenario Stress Test'});
 fireEvent.click(within(panel).getByRole('button',{name:'Generate scenarios'}));
 await within(panel).findByRole('alert');
 assert.equal((within(panel).getByRole('button',{name:/Retry in \d+s/}) as HTMLButtonElement).disabled,true);
 fireEvent.click(await within(panel).findByRole('button',{name:'Retry stress test'},{timeout:3000}));
 await within(panel).findByText(question);
 fireEvent.click(within(panel).getByRole('button',{name:/Dismiss scenario: A client cancels/}));
 assert.equal(within(panel).queryByText('How much cancellation notice is required?'),null);
 fireEvent.click(within(panel).getByRole('button',{name:'Add to client questions'}));
 assert.equal((within(panel).getByRole('button',{name:'Question added'}) as HTMLButtonElement).disabled,true);
 fireEvent.click(within(panel).getByRole('button',{name:'Generate new scenarios'}));
 await within(panel).findByRole('alert');
 assert.equal((within(panel).getByRole('button',{name:/Retry after /}) as HTMLButtonElement).disabled,true);
 assert.ok(within(panel).getByText(question));
 fireEvent.click(screen.getByRole('tab',{name:/^Review/}));
 assert.ok(screen.getByRole('button',{name:'Needs clarification'}));
 fireEvent.click(screen.getByRole('tab',{name:'Client questions'}));
 const questions=screen.getByRole('textbox',{name:/questions/i}) as HTMLTextAreaElement;
 assert.equal(questions.value,'1. When is delivery?\n\n2. '+question);
 assert.equal(calls,3);
});


for(const tool of ['Ambiguity Explorer','Scenario Stress Test']){
 test(`${tool} flags similar questions before adding and preserves manual edits`,async()=>{
  const ambiguity=tool==='Ambiguity Explorer';
  const existing='Do staff need to approve a class booking, or can visitors reserve a spot immediately?';
  const edited=`1. ${existing}\n\n2. My handwritten question?  `;
  const suggestion='Should class bookings be approved by staff or confirmed instantly?';
  mount(path=>{
   if(path==='/api/analyze')return Response.json(ambiguity?{...review,items:[{...item,status:'Unclear'}]}:review);
   if(path==='/api/explore-ambiguity'&&ambiguity)return Response.json({question:suggestion,alternatives:[]});
   assert.equal(path,'/api/stress-test');
   return Response.json({scenarios:[{requirement_id:item.id,situation:'Two clients request the last spot.',question:suggestion}]});
  });
  await firstReview();
  fireEvent.click(screen.getByRole('tab',{name:'Brief & checklist'}));
  fireEvent.click(screen.getByRole('button',{name:'Edit brief'}));
  fireEvent.change(screen.getByLabelText('Editable project brief'),{target:{value:'My carefully edited brief'}});
  fireEvent.click(screen.getByRole('tab',{name:'Client questions'}));
  fireEvent.change(screen.getByRole('textbox',{name:/questions/i}),{target:{value:edited}});
  fireEvent.click(screen.getByRole('tab',{name:/^Review/i}));
  if(ambiguity){
   fireEvent.click(screen.getByRole('button',{name:'Explore interpretations'}));
   fireEvent.click(screen.getByRole('button',{name:'Generate interpretations'}));
  }else{
   fireEvent.click(screen.getByRole('tab',{name:'Refine'}));
   fireEvent.click(screen.getByRole('button',{name:'Generate scenarios'}));
  }
  await screen.findByText('Similar question already in your draft');
  assert.ok(screen.getByText(existing));
  assert.ok(screen.getByRole('button',{name:'View client questions'}));
  assert.equal(screen.queryByRole('button',{name:'Add to client questions'}),null);
  fireEvent.click(screen.getByRole('button',{name:'Add anyway'}));
  assert.equal((screen.getByRole('button',{name:'Question added'}) as HTMLButtonElement).disabled,true);
  fireEvent.click(screen.getByRole('button',{name:'View client questions'}));
  assert.equal((screen.getByRole('textbox',{name:/questions/i}) as HTMLTextAreaElement).value,`${edited}\n\n3. ${suggestion}`);
  fireEvent.click(screen.getByRole('tab',{name:'Brief & checklist'}));
  fireEvent.click(screen.getByRole('button',{name:'Edit brief'}));
  assert.equal((screen.getByLabelText('Editable project brief') as HTMLTextAreaElement).value,'My carefully edited brief');
 });
}

for(const [health,notice] of [
 [Response.json({provider:'Gemini'}),'Analysed by AI. Avoid sensitive information.'],
 [Response.json({provider:'Local review',local_allowed:true}),'Local mode keeps text on this server. No AI provider is called.'],
 [new Response(null,{status:503}),'Review service unavailable. Try again shortly.'],
] as const)test(`pending service check uses neutral copy before showing: ${notice}`,async()=>{
 let resolveHealth!:(response:Response)=>void;
 const pendingHealth=new Promise<Response>(resolve=>{resolveHealth=resolve});
 mount(()=>{throw new Error('Opening the workspace must not start a review')},'/workspace?example=gym',()=>pendingHealth);
 assert.ok(screen.getByText('Checking whether AI review is available.'));
 assert.equal(screen.queryByText(/Local mode keeps text/),null);
 assert.equal((screen.getByRole('textbox',{name:'CLIENT REQUEST'}) as HTMLTextAreaElement).value,GUIDED_REQUEST);
 resolveHealth(health);
 await screen.findByText(notice);
 assert.equal(screen.queryByText('Checking whether AI review is available.'),null);
});

test('workspace keyboard navigation reaches all four tabs and wraps at both ends',async()=>{
 mount(()=>Response.json(review));
 await firstReview();
 let current=screen.getByRole('tab',{name:/^Review/});
 current.focus();

 for(const [key,name] of [
  ['ArrowRight','Refine'], ['ArrowRight','Brief & checklist'], ['ArrowRight','Client questions'],
  ['ArrowRight',/^Review/], ['ArrowLeft','Client questions'], ['ArrowLeft','Brief & checklist'],
  ['Home',/^Review/], ['End','Client questions'],
 ] as const){
  fireEvent.keyDown(current,{key});
  const next=screen.getByRole('tab',{name,selected:true});
  assert.ok(document.activeElement===next,`Focus should move on ${key}`);
  assert.equal(next.tabIndex,0);
  assert.equal(current.tabIndex,-1);
  assert.equal(screen.getByRole('tabpanel').getAttribute('aria-labelledby'),next.id);
  current=next;
 }
});

test('guided sample is opt-in and tools focus their destination',async()=>{
 const quote='Make class booking simple for visitors.';
 const start=GUIDED_REQUEST.indexOf(quote);
 let calls=0;
 mount((_path,body)=>{
  calls++;
  assert.equal(body.source,GUIDED_REQUEST);
  return Response.json({...review,source:GUIDED_REQUEST,items:[{...item,text:quote,quote,start,end:start+quote.length,status:'Unclear'}]});
 },'/workspace?example=guided');
 assert.equal((screen.getByRole('textbox',{name:'CLIENT REQUEST'}) as HTMLTextAreaElement).value,GUIDED_REQUEST);
 assert.equal(calls,0);
 const viewSample=screen.getByRole('button',{name:'View sample results'});
 fireEvent.click(viewSample);
 const sample=screen.getByRole('region',{name:'Sample review results'});
 await waitFor(()=>assert.ok(document.activeElement===sample));
 assert.equal(calls,0);
 fireEvent.click(within(sample).getByRole('button',{name:'Close example results'}));
 await waitFor(()=>assert.ok(document.activeElement===viewSample));
 assert.equal(viewSample.getAttribute('aria-expanded'),'false');
 fireEvent.click(screen.getByRole('button',{name:'Review sample'}));
 fireEvent.click(await screen.findByRole('tab',{name:'Refine'}));
 await screen.findByRole('navigation',{name:'Review tools'});
 fireEvent.click(await screen.findByRole('button',{name:/Explore unclear requirements/}));
 const panel=screen.getByRole('region',{name:`Ambiguity Explorer for ${quote}`});
 const explore=within(panel).getByRole('button',{name:'Generate interpretations'});
 await waitFor(()=>assert.ok(document.activeElement===explore,'Generation action should receive focus'));
 assert.equal(calls,1,'Opening Explorer should not spend AI allowance');
 fireEvent.click(screen.getByRole('tab',{name:'Refine'}));
 fireEvent.click(screen.getByRole('button',{name:/Check edge cases/}));
 await waitFor(()=>assert.ok(document.activeElement===screen.getByRole('region',{name:'Scenario Stress Test'}),'Scenario panel should receive focus'));
 assert.ok(within(screen.getByRole('tabpanel',{name:'Refine'})).getByRole('region',{name:'Scenario Stress Test'}));
 assert.ok(screen.getByRole('region',{name:'Original source text'}));
 fireEvent.click(screen.getByRole('button',{name:/Update from a client reply/}));
 const field=screen.getByRole('textbox',{name:'Client follow-up'}) as HTMLTextAreaElement;
 await waitFor(()=>assert.ok(document.activeElement===screen.getByRole('region',{name:'Brief Reconciliation'}),'Reconciliation section should receive focus'));
 fireEvent.click(screen.getByRole('button',{name:'Load sample follow-up'}));
 assert.equal(field.value,GUIDED_FOLLOW_UP);
 assert.equal(calls,1);
 fireEvent.change(field,{target:{value:'My own reply'}});
 assert.equal((screen.getByRole('button',{name:'Load sample follow-up'}) as HTMLButtonElement).disabled,true);
 fireEvent.click(screen.getByRole('tab',{name:'Client questions'}));
 fireEvent.click(screen.getByRole('tab',{name:'Refine'}));
 assert.equal((screen.getByRole('textbox',{name:'Client follow-up'}) as HTMLTextAreaElement).value,'My own reply');
});


test('guided next steps take a judge from booking ambiguity to the reconciled brief',async()=>{
 const makeItem=(id:string,quote:string,slot:string,sourceText:string,status='Confirmed')=>{
  const start=sourceText.indexOf(quote);
  assert.ok(start>=0);
  return {...item,id,text:quote,quote,slot,start,end:start+quote.length,status};
 };
 const booking=makeItem('booking',GUIDED_BOOKING_QUOTE,'booking',GUIDED_REQUEST,'Unclear');
 const oldDate=makeItem('old-date','Launch by 20 February 2027','deadline',GUIDED_REQUEST);
 const instant=makeItem('instant','Confirm class bookings instantly when a spot is available.','booking',GUIDED_FOLLOW_UP);
 const waitlist=makeItem('waitlist','When a class reaches capacity, offer a waitlist.','booking',GUIDED_FOLLOW_UP);
 const date=makeItem('new-date','Launch by 27 February 2027.','deadline',GUIDED_FOLLOW_UP);
 const gallery=makeItem('gallery','Maybe add a photo gallery if the budget allows.','scope',GUIDED_FOLLOW_UP,'Unclear');
 const earlier=[booking,oldDate];
 const proposals=[instant,waitlist,date,gallery];
 const interpretations='Do visitors request a spot or book one instantly?';
 const capacity='What should the next visitor see when the last spot is taken?';
 const calls:string[]=[];
 mount((path,body)=>{
  calls.push(path);
  if(path==='/api/analyze'){
   const items=body.source===GUIDED_REQUEST?earlier:proposals;
   assert.ok(body.source===GUIDED_REQUEST||body.source===GUIDED_FOLLOW_UP);
   return Response.json({...review,source:body.source,items,extraction:{items}});
  }
  if(path==='/api/explore-ambiguity'){
   assert.equal(body.item_id,booking.id);
   return Response.json({question:interpretations,alternatives:[
    {interpretation:'Email requests to staff',scope_impact:'Staff confirm each booking.'},
    {interpretation:'Reserve available spots instantly',scope_impact:'Track remaining capacity.'},
   ]});
  }
  if(path==='/api/stress-test')return Response.json({scenarios:[{requirement_id:booking.id,situation:'Two visitors try to book the last spot.',question:capacity}]});
  assert.equal(path,'/api/compose');
  const offset=body.source.length-GUIDED_FOLLOW_UP.length;
  const items=[...earlier,...proposals.map(value=>({...value,start:value.start+offset,end:value.end+offset}))];
  const actions=body.actions as {id:string;action:string}[];
  if(actions.length)assert.deepEqual(actions.map(action=>action.id).sort(),[booking.id,oldDate.id,gallery.id].sort());
  return Response.json({...review,source:body.source,items:items.map(value=>({...value,included:!actions.some(action=>action.id===value.id)})),
   brief:`# Updated brief\n\n- ${instant.quote}\n- ${waitlist.quote}\n- ${date.quote}`});
 },'/workspace?example=guided');

 fireEvent.click(screen.getByRole('button',{name:'Review sample'}));
 fireEvent.click(await screen.findByRole('button',{name:'Start with Ambiguity Explorer'}));
 assert.equal(calls.length,1);
 fireEvent.click(screen.getByRole('button',{name:'Generate interpretations'}));
 fireEvent.click(await screen.findByRole('button',{name:'Add to client questions'}));
 fireEvent.click(screen.getByRole('button',{name:'Next: Check booking edge cases'}));
 const scenarios=screen.getByRole('region',{name:'Scenario Stress Test'});
 await waitFor(()=>assert.ok(document.activeElement===scenarios));
 assert.equal(calls.length,2);
 fireEvent.click(screen.getByRole('tab',{name:/^Review/}));
 assert.ok(screen.getByText(interpretations));
 fireEvent.click(screen.getByRole('button',{name:'Next: Check booking edge cases'}));
 assert.equal(calls.length,2);
 fireEvent.click(within(scenarios).getByRole('button',{name:'Generate scenarios'}));
 fireEvent.click(await within(scenarios).findByRole('button',{name:'Add to client questions'}));
 fireEvent.click(within(scenarios).getByRole('button',{name:'Next: Review the client’s reply'}));
 await waitFor(()=>assert.ok(document.activeElement===screen.getByRole('region',{name:'Brief Reconciliation'})));
 assert.equal(calls.length,3);
 fireEvent.click(screen.getByRole('button',{name:'Load sample follow-up'}));
 fireEvent.click(screen.getByRole('button',{name:'Review follow-up'}));
 await screen.findByRole('heading',{name:'Proposed changes'});
 const reconciliation=screen.getByRole('region',{name:'Brief Reconciliation'});
 for(const [proposal,choice] of [[instant,booking.id],[waitlist,'keep'],[date,oldDate.id],[gallery,'']] as const){
  const card=within(reconciliation).getAllByRole('article').find(article=>within(article).queryByRole('heading',{name:proposal.text}))!;
  fireEvent.click(within(card).getByRole('radio',{name:choice?'Approve':'Reject'}));
  if(choice)fireEvent.change(within(card).getByRole('combobox'),{target:{value:choice}});
 }
 fireEvent.click(within(reconciliation).getByRole('button',{name:'Apply approved changes'}));
 const summary=await screen.findByRole('region',{name:'Latest follow-up changes'});
 assert.ok(within(summary).getByText('Rejected'));
 fireEvent.click(within(summary).getByRole('button',{name:'Next: View updated brief'}));
 const brief=screen.getByRole('region',{name:'Project brief preview'});
 assert.ok(within(brief).getByText(waitlist.quote));
 assert.ok(within(brief).getByText(date.quote));
 assert.equal(within(brief).queryByText(gallery.quote),null);
 fireEvent.click(screen.getByRole('tab',{name:'Client questions'}));
 const questions=(screen.getByRole('textbox',{name:/questions/i}) as HTMLTextAreaElement).value;
 assert.ok(questions.includes(interpretations)&&questions.includes(capacity));
 assert.deepEqual(calls,['/api/analyze','/api/explore-ambiguity','/api/stress-test','/api/analyze','/api/compose','/api/compose']);
});

test('guided steps can skip both quota-blocked tools and reach the follow-up heading',async()=>{
 const start=GUIDED_REQUEST.indexOf('class booking simple');
 const booking={...item,id:'booking',quote:'class booking simple',text:'Class booking',slot:'booking',status:'Unclear',start,end:start+'class booking simple'.length};
 const calls:string[]=[];
 mount(path=>{
  calls.push(path);
  if(path==='/api/analyze')return Response.json({...review,source:GUIDED_REQUEST,items:[booking]});
  return Response.json({detail:'Daily AI allowance reached.'},{status:429,headers:{'Retry-After':'3600'}});
 },'/workspace?example=guided');
 fireEvent.click(screen.getByRole('button',{name:'Review sample'}));
 fireEvent.click(await screen.findByRole('button',{name:'Start with Ambiguity Explorer'}));
 const explorer=screen.getByRole('region',{name:'Ambiguity Explorer for Class booking'});
 assert.ok(within(explorer).getByText('1 of 3 · Clarify booking'));
 assert.ok(within(explorer).getByRole('button',{name:'Skip to booking edge cases'}));
 fireEvent.click(within(explorer).getByRole('button',{name:'Generate interpretations'}));
 await within(explorer).findByRole('alert');
 fireEvent.click(within(explorer).getByRole('button',{name:'Skip to booking edge cases'}));
 const stress=screen.getByRole('region',{name:'Scenario Stress Test'});
 assert.ok(within(stress).getByText('2 of 3 · Check edge cases'));
 fireEvent.click(within(stress).getByRole('button',{name:'Generate scenarios'}));
 await within(stress).findByRole('alert');
 fireEvent.click(within(stress).getByRole('button',{name:'Skip to the client’s reply'}));
 const reconciliation=screen.getByRole('region',{name:'Brief Reconciliation'});
 assert.ok(within(reconciliation).getByText('3 of 3 · Review the reply'));
 await waitFor(()=>assert.ok(document.activeElement===reconciliation));
 fireEvent.click(within(reconciliation).getByRole('button',{name:'Load sample follow-up'}));
 assert.equal((within(reconciliation).getByLabelText('Client follow-up') as HTMLTextAreaElement).value,GUIDED_FOLLOW_UP);
 fireEvent.click(within(reconciliation).getByRole('button',{name:'Skip to the current brief'}));
 assert.ok(screen.getByRole('region',{name:'Project brief preview'}));
 assert.deepEqual(calls,['/api/analyze','/api/explore-ambiguity','/api/stress-test']);
});

for(const bookingStatus of ['missing','Confirmed'])test(`guided review explains a ${bookingStatus} booking card without opening unrelated evidence`,async()=>{
 const quote='Make class booking simple for visitors';
 const start=GUIDED_REQUEST.indexOf(quote);
 const otherQuote='The contact form should email our team';
 const otherStart=GUIDED_REQUEST.indexOf(otherQuote);
 const other={...item,text:'Contact form',quote:otherQuote,status:'Unclear',start:otherStart,end:otherStart+otherQuote.length};
 const booking={...item,id:'booking',text:quote,quote,slot:'booking',status:'Confirmed',start,end:start+quote.length};
 const items=bookingStatus==='missing'?[other]:[other,booking];
 mount(()=>Response.json({...review,source:GUIDED_REQUEST,items}),'/workspace?example=guided');
 fireEvent.click(screen.getByRole('button',{name:'Review sample'}));
 fireEvent.click(await screen.findByRole('tab',{name:'Refine'}));
 fireEvent.click(screen.getByRole('button',{name:/Explore unclear requirements/}));
 await waitFor(()=>assert.equal(document.activeElement?.id,'sample-start'));
 assert.equal(screen.queryByRole('region',{name:/Ambiguity Explorer for/}),null);
 if(bookingStatus==='missing'){
  assert.ok(screen.getByText(/booking wording wasn’t found/));
  fireEvent.change(screen.getByRole('textbox',{name:'CLIENT REQUEST'}),{target:{value:'An unreviewed edit to the sample request.'}});
  const opener=screen.getByRole('button',{name:'View saved sample results'});
  fireEvent.click(opener);
  const saved=screen.getByRole('region',{name:'Sample review results'});
  fireEvent.click(within(saved).getByRole('button',{name:'Close example results'}));
  await waitFor(()=>assert.ok(document.activeElement===opener));
 }else{
  assert.ok(screen.getByText(/marked booking as Confirmed/));
  fireEvent.click(screen.getByRole('button',{name:'Find the booking card'}));
  await waitFor(()=>assert.equal(document.activeElement?.id,'review-item-booking'));
 }
});

for(const status of [429,503])test(`recorded gym results are available after HTTP ${status} without another AI call`,async()=>{
 let calls=0;
 mount((_path,body)=>{
  calls++;
  if(body.source===source)return Response.json(review);
  assert.equal(body.source,GUIDED_REQUEST);
  return Response.json({detail:'Live AI is unavailable for this request.'},{status,headers:{'Retry-After':'60'}});
 });
 await firstReview();
 fireEvent.click(screen.getByRole('button',{name:'Load sample request'}));
 fireEvent.click(screen.getByRole('button',{name:'Review sample'}));
 await screen.findByRole('alert');
 fireEvent.click(screen.getByRole('button',{name:'View sample results'}));
 const example=screen.getByRole('region',{name:'Sample review results'});
 assert.ok(within(example).getByText('Brief Reconciliation'));
 assert.ok(within(example).getByText('Launch by 27 February 2027.',{selector:'dd'}));
 assert.ok(within(example).getByText('Maybe add a photo gallery if the budget allows.',{selector:'blockquote'}));
 assert.ok(within(example).getByText('When a class reaches capacity, offer a waitlist.',{selector:'li'}));
 assert.equal(calls,2);
 assert.ok(screen.getByRole('region',{name:'Your request, made clearer'}));
 fireEvent.change(screen.getByRole('textbox',{name:'CLIENT REQUEST'}),{target:{value:GUIDED_REQUEST+' Add invoices.'}});
 assert.equal(screen.queryByRole('region',{name:'Sample review results'}),null);
 assert.equal(screen.queryByRole('button',{name:'View sample results'}),null);
 assert.equal(calls,2);
});
