import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makePacer,retryUntil,LibraryPaused} from '../web/open-library.mjs';

function clock() {
  let time=Date.now();
  const map=new Map();
  return {
    now:()=>time, sleep:async ms=>{time+=ms},
    storage:{getItem:key=>map.get(key),setItem:(key,v)=>map.set(key,v)}
  };
}
test('queued checks and another view share the minimum interval',async()=>{
  const state=clock(), queue=makePacer(state);
  const calls=[];
  const send=async()=>{calls.push(state.now());return {status:200}};
  await Promise.all([queue(1200,send),queue(1200,send),queue(1200,send)]);
  await makePacer(state)(1200,send);
  assert.deepEqual(calls.map(t=>t-calls[0]),[0,1200,2400,3600]);
});
test('429 honours Retry-After across views and causes no automatic network retry',async()=>{
  const state=clock(), queue=makePacer(state);
  let calls=0;
  const limited=async()=>{calls++;return {status:429,headers:new Headers({'Retry-After':'120'})}};
  await assert.rejects(queue(1200,limited),LibraryPaused);
  await state.sleep(61000);
  await assert.rejects(makePacer(state)(1200,limited),LibraryPaused);
  assert.equal(calls,1);
  await state.sleep(59000);
  await queue(1200,async()=>{calls++;return {status:200}});
  assert.equal(calls,2);
});
test('429 duration uses a one-minute floor or the supplied HTTP date',()=>{
  const now=Date.parse('2026-09-01T12:00:00Z');
  for (const header of [null,'5','bad value'])assert.equal(retryUntil(header,now),now+60000);
  assert.equal(retryUntil(new Date(now+120000).toUTCString(),now),now+120000);
});
