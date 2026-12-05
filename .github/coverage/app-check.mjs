import A from 'node:assert/strict';import fs from 'node:fs';import {test,after} from 'node:test';import {resolveObjectURL} from 'node:buffer';
const html=fs.readFileSync('index.html','utf8'),key='kata-sound-lab.v1';let seq=0;
async function boot(disk=new Map(),blocked=false){
 const dl=[],draw=[],listeners=new Map(),win=new Map();
 function node(tag,attr=''){
  const events=new Map(),flags={},dataset={},cls=new Set();
  const e={id:attr.match(/\bid="([^"]*)"/)?.[1],tagName:tag.toUpperCase(),type:attr.match(/\btype="([^"]*)"/)?.[1],name:attr.match(/\bname="([^"]*)"/)?.[1],value:attr.match(/\bvalue="([^"]*)"/)?.[1]??'',
   dataset,children:[],style:{setProperty(){}},parentElement:{classList:{toggle(){}}},classList:{toggle(k,v){cls[v?'add':'delete'](k)}},checked:false,setAttribute(k,v){flags[k]=v},getAttribute:k=>flags[k],
   append(...n){for(const el of n)el.parentElement=this;this.children.push(...n)},remove(){},getBoundingClientRect:()=>({width:128,height:80}),getContext:()=>new Proxy({},{get:(o,k)=>o[k]??(()=>draw.push(k))}),
   addEventListener(k,f){events.set(k,f)},dispatch(k,o={}){return events.get(k)?.({target:this,preventDefault(){},...o})},click(){if(this.download)dl.push([this.download,this.href]);else if(!this.disabled)return this.dispatch('click')},
   closest(q){return q.split(',').map(x=>x.trim()).includes(tag)?this:null;},
   querySelector(s){return walk(e).slice(1).find(x=>fits(s,x))??(this.id==='play'?node(s==='span'?'span':'path'):null);}};
  Object.defineProperty(e,'innerHTML',{set(v){this.markup=v;this.children=[...v.matchAll(/<(input|span|path)\b([^>]*)>/g)].map(([,t,a])=>node(t,a));},get(){return this.markup}});
  return e;
 }
 const roots=[...html.matchAll(/<(\w+)\b([^>]*)>/g)].map(([,t,a])=>node(t,a));const walk=e=>[e,...e.children.flatMap(walk)];
 function fits(q,e){if(q.startsWith('.'))return e.className===q.slice(1);if(q.startsWith('input'))return e.tagName==='INPUT'&&[...q.matchAll(/\[(\w+)=["']?([^\]"']+)["']?\]/g)].every(([,k,v])=>e[k]===v);return e.tagName.toLowerCase()===q;}
 const all=()=>roots.flatMap(walk),e=id=>all().find(x=>x.id===id);
 Object.assign(globalThis,{window:{addEventListener:(k,f)=>win.set(k,f)},devicePixelRatio:1,ResizeObserver:class{observe(){}},cancelAnimationFrame(){},requestAnimationFrame:()=>1,
   document:{body:node('body'),getElementById:e,createElement:node,querySelector:s=>all().find(n=>fits(s,n)),querySelectorAll:s=>all().filter(n=>fits(s,n)),addEventListener:(k,f)=>listeners.set(k,f)},
   localStorage:{getItem:k=>disk.get(k)??null,setItem(k,v){if(blocked)throw Error('blocked');disk.set(k,v)}}});
 await import('./stage/src/app.js?ui='+(++seq));
 function capture(fn){const t=setTimeout;globalThis.setTimeout=(f,ms)=>{if(ms<1000)return t(f,ms)};return Promise.resolve().then(fn).finally(()=>globalThis.setTimeout=t);}
 return {e,dl,draw,disk,capture,state:()=>JSON.parse(disk.get(key)),docEvent:(k,o)=>listeners.get(k)({target:document.body,preventDefault(){},...o}),win};
}
test('presets, noise, numeric edits, history and WAV/settings exports use active real synth state',async()=>{
 const u=await boot(),{e}=u;A.match(e('sound-title').textContent,/Coin/);A.ok(u.draw.includes('stroke'));e('presets').children[1].click();A.match(e('sound-title').textContent,/Laser/);
 e('wave-noise').dispatch('change');A.equal(e('wave-hint').hidden,false);A.equal(e('frequency').disabled,true);A.equal(u.state().params.wave,'noise');
 e('undo').click();A.notEqual(u.state().params.wave,'noise');e('redo').click();A.equal(u.state().params.wave,'noise');
 const vol=e('volume-number');vol.value='oops';vol.dispatch('change');A.match(e('status').textContent,/finite number/);vol.value='0.3';vol.dispatch('change');A.equal(u.state().params.volume,.3);
 e('filename').value='My sound!';e('filename').dispatch('input');
 await u.capture(()=>{e('download-wav').click();e('download-settings').click();});
 A.equal(u.dl[0][0],'My-sound.wav');const wav=Buffer.from(await resolveObjectURL(u.dl[0][1]).arrayBuffer());A.equal(wav.toString('ascii',0,4),'RIFF');A.equal(wav.readUInt32LE(24),44100);
 A.equal(u.dl[1][0],'My-sound.json');A.ok((await resolveObjectURL(u.dl[1][1]).text()).includes('noise'));
});
test('settings import rejects bad or oversized files, restores valid file, and tolerates unavailable audio',async()=>{
 const u=await boot(new Map([[key,'{bad']])),{e}=u;A.match(e('status').textContent,/Could not restore/);
 e('presets').children[2].click();const before=u.state().params;await u.capture(()=>e('download-settings').click());
 const raw=await resolveObjectURL(u.dl[0][1]).text(),f=e('settings-file');
 f.files=[{size:20000}];await f.dispatch('change');A.match(e('status').textContent,/smaller than 16/);
 f.files=[{size:4,text:async()=>'{bad'}];await f.dispatch('change');A.match(e('status').textContent,/unchanged/);
 f.files=[{name:'fixture.json',size:raw.length,text:async()=>raw}];await f.dispatch('change');A.match(e('sound-title').textContent,/Imported sound/);A.deepEqual(u.state().params,before);
 await e('play').click();A.match(e('status').textContent,/does not support Web Audio/);
 const ready=await boot(u.disk);A.match(ready.e('status').textContent,/last sound is back/);
 const blocked=await boot(new Map(),true);blocked.e('presets').children[1].click();A.match(blocked.e('session-note').textContent,/BROWSER SAVE UNAVAILABLE/);
});
test('audio scheduling and keyboard stop, wavedraw progress, reset and alternate variation paths',async()=>{
 const u=await boot(),{e}=u;let context,source,frame;
 window.AudioContext=class{constructor(){context=this;this.currentTime=0;this.state='suspended';this.destination={};}async resume(){this.state='running'}
 createBuffer(ch,length,rate){return {duration:length/rate,copyToChannel(){}}}
 createGain(){return {connect(){},disconnect(){},gain:{cancelScheduledValues(){},setValueAtTime(){},linearRampToValueAtTime(){},setTargetAtTime(){}}}}
 createBufferSource(){source={connect(){},disconnect(){},start(){this.started=true},stop(){this.stopped=true}};return source}};
 globalThis.requestAnimationFrame=f=>{frame=f;return 1};
 await e('play').click();A.equal(e('signal-state').textContent,'PLAYING');A.equal(source.started,true);
 context.currentTime=.1;frame();A.ok(u.draw.includes('lineTo'));
 const ended=source.onended;ended();A.equal(e('signal-state').textContent,'READY');
 await e('play').click();e('play').click();A.equal(e('signal-state').textContent,'READY');A.match(e('status').textContent,/Preview stopped/);
 const k=(o)=>u.docEvent('keydown',{code:'Space',...o});k({repeat:true});k({ctrlKey:true});k({target:e('filename')});A.equal(e('signal-state').textContent,'READY');
 k({});A.equal(e('signal-state').textContent,'PLAYING');document.hidden=true;u.docEvent('visibilitychange',{});A.equal(e('signal-state').textContent,'READY');
});
test('variation, reset and grouped range history maintain a playable session',async()=>{
 const u=await boot(),{e}=u;
 const original=Object.getOwnPropertyDescriptor(globalThis,'crypto');let seed=618;Object.defineProperty(globalThis,'crypto',{configurable:true,value:{getRandomValues(words){words[0]=++seed;return words}}});e('randomize').click();A.match(e('sound-title').textContent,/Happy accident/);A.equal(u.state().preset,null);
 try{e('mutate').click()}finally{if(original)Object.defineProperty(globalThis,'crypto',original);else delete globalThis.crypto;}A.match(e('sound-title').textContent,/variation/);e('reset').click();A.match(e('sound-title').textContent,/Coin/);
 const r=e('frequency');const old=u.state().params.frequency;r.value=String(old+100);r.dispatch('input');r.dispatch('change');A.equal(u.state().params.frequency,old+100);
 e('undo').click();A.equal(u.state().params.frequency,old);const n=e('frequency-number');n.value='';n.dispatch('change');A.ok(n.value);e('seed').value='';e('seed').dispatch('change');A.ok(e('seed').value);
 e('auto-preview').checked=true;e('auto-preview').dispatch('change');A.match(e('status').textContent,/Auto-preview is on/);
 e('presets').children[1].click();await Promise.resolve();A.match(e('status').textContent,/Web Audio/);
 const settings=e('settings-file');settings.files=[];await settings.dispatch('change');
 e('filename').value='???';e('filename').dispatch('input');await u.capture(()=>e('download-settings').click());A.equal(u.dl[0][0],'kata-sound.json');
});
test('keyboard ignores modifier shortcuts and grouped edits retain a bounded undo history',async()=>{
 const u=await boot(),{e}=u;
 const k=o=>u.docEvent('keydown',{code:'Space',...o});
 k({code:'KeyA'});k({metaKey:true});k({altKey:true});
 A.notEqual(e('signal-state').textContent,'PLAYING');
 const r=e('frequency');const initial=Number(r.value);
 r.value=String(initial);r.dispatch('input');r.dispatch('change');
 A.equal(e('undo').disabled,true);
 for(let i=1;i<=41;i++){
   r.value=String(initial+i);r.dispatch('input');r.dispatch('change');
 }
 for(let i=0;i<40;i++)e('undo').click();
 A.equal(u.state().params.frequency,initial+1);
 A.equal(e('undo').disabled,true);
 e('auto-preview').checked=false;e('auto-preview').dispatch('change');
 A.match(e('status').textContent,/Auto-preview is off/);
 u.docEvent('visibilitychange',{});
});

after(()=>fs.writeFileSync('stage/ui.json',JSON.stringify(globalThis.__coverage__??{})));
