import test from 'node:test';
import assert from 'node:assert/strict';
import {createProductThumbnails} from '../public/product-thumbs.js';

test('product thumbnails reuse matching sizes, evict least recently used entries and cancel pending work', () => {
 const saved = {document:globalThis.document, requestAnimationFrame:globalThis.requestAnimationFrame, cancelAnimationFrame:globalThis.cancelAnimationFrame, IntersectionObserver:globalThis.IntersectionObserver};
 let next=0; const frames=new Map(), renders=[];
 globalThis.requestAnimationFrame=fn=>{const id=++next; frames.set(id,fn); return id;};
 globalThis.cancelAnimationFrame=id=>frames.delete(id);
 globalThis.IntersectionObserver=undefined;
 const canvas=(id,w=100)=>({width:w,height:100,isConnected:true,dataset:{productThumb:id},getContext:()=>({drawImage(){}})});
 globalThis.document={createElement:()=>canvas('copy')};
 const flush=()=>{while(frames.size){const [id,fn]=frames.entries().next().value;frames.delete(id);fn();}};
 try {
  const thumbs=createProductThumbnails({lookup:id=>({slot:'shoes',design:{id}}),render:(c,s,d)=>{renders.push([d.id,c.width]);return true;},limit:2});
  const show=(...items)=>{thumbs.start({querySelectorAll:()=>items});flush();};
  show(canvas('a'),canvas('b')); show(canvas('a')); show(canvas('c')); show(canvas('b'));
  assert.deepEqual(renders.map(x=>x[0]),['a','b','c','b']);
  show(canvas('b',200)); assert.deepEqual(renders.at(-1),['b',200]);
  thumbs.start({querySelectorAll:()=>[canvas('pending')]}); thumbs.stop(); flush();
  assert.equal(renders.some(x=>x[0]==='pending'),false);
 } finally { for(const [key,value] of Object.entries(saved)) {if(value===undefined)delete globalThis[key];else globalThis[key]=value;} }
});
