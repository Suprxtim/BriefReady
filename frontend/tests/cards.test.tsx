import React from 'react';
import {test,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {ReviewSummary} from '../src/ReviewSummary';
import {ReviewCards} from '../src/ReviewCards';
afterEach(cleanup);
const item={id:'form',text:'Contact form',quote:'contact form',status:'Confirmed' as const,slot:'features',reason:'Stated',start:0,end:12};
test('summary excludes dismissed items and selects the requested review filter',()=>{
 let selected='';
 render(<ReviewSummary items={[item,{...item,id:'omitted',included:false}]} selected="All" onSelect={value=>{selected=value}}/>);
 const confirmed=screen.getByRole('button',{name:/Confirmed 1/});
 fireEvent.click(confirmed);assert.equal(selected,'Confirmed');
 fireEvent.click(screen.getByRole('button',{name:/Missing 0/}));assert.equal(selected,'Missing');
});
test('evidence controls select original quotes and human decisions remain undoable',()=>{
 let source='',action:unknown='unchanged';
 render(<ReviewCards items={[{...item,review_action:'confirm',original_status:'Unclear',human_confirmed:true}]} filter="All" active="form" onSource={value=>{source=value.quote||''}} onAction={(_item,value)=>{action=value}} disabled={false} legacy={false}/>);
 const quote=screen.getByRole('button',{name:'Show source for Contact form'});
 assert.equal(quote.getAttribute('aria-pressed'),'true');fireEvent.click(quote);assert.equal(source,'contact form');
 assert.ok(screen.getByText('Original label: Unclear.'));
 fireEvent.click(screen.getByRole('button',{name:'Undo review decision'}));assert.equal(action,null);
});
