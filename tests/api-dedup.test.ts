import {test} from 'node:test';
import assert from 'node:assert/strict';
import {api} from '../src/api';

test('parallel reads survive navigation telemetry, but writes and sign-out invalidate them',async()=>{
  const originalFetch=globalThis.fetch;
  const oldWindow=globalThis.window;
  const pending:{path:string;method:string;resolve:(response:Response)=>void}[]=[];
  globalThis.window={dispatchEvent:()=>true} as any;
  globalThis.fetch=((url:any,options:any)=>new Promise<Response>(resolve=>pending.push({path:String(url),method:options.method,resolve}))) as any;
  const finish=(index:number,value:any)=>pending[index].resolve(new Response(JSON.stringify(value),{headers:{'Content-Type':'application/json'}}));
  try{
    const first=api('/students'),same=api('/students');assert.equal(first,same);
    const telemetry=api('/portal-events','POST',{module:'students'});
    assert.equal(api('/students'),first,'Navigation must not cause duplicate roster requests');
    finish(1,{ok:true});await telemetry;
    const write=api('/students/one','PUT',{name:'Updated'});
    const during=api('/students');assert.notEqual(during,first);
    finish(2,{ok:true});await write;
    const after=api('/students');assert.notEqual(after,during,'Reads begun before a write completed must not be reused');
    finish(0,[{name:'Old'}]);finish(3,[{name:'Old'}]);finish(4,[{name:'Updated'}]);
    assert.deepEqual(await after,[{name:'Updated'}]);await Promise.all([first,during]);
    const oldSession=api('/students'),logout=api('/auth/logout','POST',{});
    finish(6,{ok:true});await logout;
    const newSession=api('/students');assert.notEqual(newSession,oldSession);
    finish(5,[{name:'Previous user'}]);finish(7,[]);
    await oldSession;assert.deepEqual(await newSession,[]);
    const retry=api('/students');finish(8,[]);await retry;
    assert.equal(pending.length,9,'Completed user data is not cached');
  }finally{globalThis.fetch=originalFetch;globalThis.window=oldWindow;}
});
