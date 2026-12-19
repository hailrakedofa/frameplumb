'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('../src/core.js');
test('demo provides five exact wall marks with an independent height at each hook',()=>{
  const result=C.inspect(C.demo());
  assert.equal(result.ready,true);
  assert.deepEqual(result.marks.map(({label,left,floor,top})=>[label,left,floor,top]),[
    ['1',10100,16100,7900],['2A',14800,17250,6750],['2B',19900,17050,6950],
    ['3',24700,16850,7150],['4',24700,11550,12450]]);
});
test('local frame offsets add to position; taller walls only change distance above floor',()=>{
  const a=C.demo();
  a.frames=a.frames.slice(0,1);
  let [initial]=C.inspect(a).marks;
  a.wall.height+=1200;
  a.frames[0].x+=321;
  a.frames[0].y+=130;
  const [next]=C.inspect(a).marks;
  assert.equal(next.left,initial.left+321);
  assert.equal(next.top,initial.top+130);
  assert.equal(next.floor,initial.floor+1070);
  assert.equal(next.floor+next.top,a.wall.height);
});
test('diagonal or edge-only contact does not count as overlap',()=>{
  const a={x:0,y:0,width:100,height:100};
  assert.equal(C.overlaps(a,{...a,x:100}),false);
  assert.equal(C.overlaps(a,{...a,y:100}),false);
  assert.equal(C.overlaps(a,{...a,x:100,y:100}),false);
  assert.equal(C.overlaps(a,{...a,x:99,y:99}),true);
  assert.equal(C.overlaps(a,{...a,x:101,y:99}),false);
});
test('the last tenth of a millimetre can change wall fit',()=>{
  const p=C.demo();p.frames=p.frames.slice(0,1);
  const f=p.frames[0];f.x=p.wall.width-f.width;f.y=p.wall.height-f.height;
  assert.equal(C.inspect(p).ready,true);
  f.x++;assert.deepEqual(C.inspect(p).issues.get(f.id),['Outside the wall']);
});
test('negative position and crossing each wall edge are invalid',()=>{
  const cases=[['x',-1],['y',-1],['x',29601],['y',16601]];
  for(const [key,value] of cases){
    const p=C.demo();p.frames=p.frames.slice(0,1);p.frames[0][key]=value;
    assert.match(C.inspect(p).issues.get(1)[0],/Outside/);
  }
});
test('the overlap map is symmetric and touching neighbours can still export',()=>{
  const p=C.demo();p.frames=p.frames.slice(0,2);
  p.frames[1].x=p.frames[0].x+p.frames[0].width;
  assert.equal(C.inspect(p).ready,true);
  p.frames[1].x--;
  const r=C.inspect(p);
  assert.deepEqual(r.pairs,[[1,2]]);
  assert.deepEqual(r.issues.get(1),['Overlaps Blue Hour']);
  assert.deepEqual(r.issues.get(2),['Overlaps Orbit Study']);
  assert.throws(()=>C.csv(p,'mm'),/layout warnings/);
});
test('hook outside the frame and coincident hooks warn separately',()=>{
  const p=C.demo();
  p.frames[1].pins=[{x:8000,y:100},{x:8000,y:100}];
  const r=C.inspect(p);
  assert.deepEqual(r.issues.get(2),['Hanging point outside frame','Hanging points coincide']);
  assert.equal(r.ready,false);
  assert.equal(r.marks.filter(m=>m.ready).length,3);
});
test('empty plans never deliver an empty marking list',()=>{
  const p=C.demo();p.frames=[];
  const report=C.inspect(p);
  assert.equal(report.ready,false);
  assert.deepEqual(report.marks,[]);
  assert.throws(()=>C.csv(p,'mm'),/layout warnings/);
});
test('valid saved plans round-trip and unrelated object members are dropped',()=>{
  const p=C.demo();
  assert.deepEqual(C.normalize(JSON.parse(JSON.stringify(p))),p);
  assert.deepEqual(C.normalize({...p,authority:'unknown',frames:p.frames.map(f=>({...f,flag:'unknown'}))}),p);
  assert.throws(()=>C.normalize({...p,version:2}),/not a valid/);
});
test('import rejects nonfinite, duplicate and out-of-bound frame state',()=>{
  const base=C.demo();
  const mutations=[x=>x.wall.width=-1,x=>x.wall.height=1.8,x=>x.frames[1].id=1,x=>x.frames[0].x=NaN,
    x=>x.frames[0].width=40,x=>x.frames[0].name=' ',x=>x.frames[0].art='remote',x=>x.frames[0].pins=[],
    x=>x.frames[0].pins[0].x=-1,x=>x.frames=Array.from({length:37},(_,i)=>({...base.frames[0],id:i+1})),
    x=>x.frames[0].name='x'.repeat(49),x=>x.frames[0].pins.push(null)];
  for(const mutate of mutations){const p=C.copy(base);mutate(p);assert.throws(()=>C.normalize(p));}
});
test('inch conversion is not cumulative across the full supported range',()=>{
  for(let d=-120000;d<=120000;d+=37){
    assert.equal(C.parseLength(C.formatLength(d,'in'),'in'),d);
    assert.equal(C.parseLength(C.formatLength(d,'mm'),'mm'),d);
  }
  assert.equal(C.parseLength(C.formatLength(120000,'in'),'in'),120000);
  assert.equal(C.parseLength('1','in'),254);
  assert.equal(C.parseLength('.5','in'),127);
  assert.equal(C.parseLength('-0','in'),0);
});
test('measurement parser rejects incomplete, nondecimal and excessively large input',()=>{
  for(const s of ['',' ','1,000','1e2','Infinity','nan','12ft','--2','1/4','+', '.','1..2','12001'])
    assert.equal(C.parseLength(s,'mm'),null,s);
  assert.equal(C.parseLength(' 4.5 ','mm'),45);
  assert.equal(C.parseLength('1010.34','mm'),10103);
});
test('CSV export includes both vertical references and quotes user labels',()=>{
  const p=C.demo();
  p.frames[0].name='Hall, "Left"';
  const csv=C.csv(p,'mm');
  assert.match(csv,/^Mark,Frame,Unit,From left,Above floor,Below wall top\r\n/);
  assert.match(csv,/"1","Hall, ""Left""","mm","1010","1610","790"\r\n/);
  assert.match(C.csv(p,'in'),/"2A","Blue Hour","in","58.268","67.913","26.575"/);
});
test('spreadsheet-formula-like labels stay text in CSV exports',()=>{
  for(const name of ['=4+8','@name',' +9','\t-99']){
    const p=C.demo();p.frames[0].name=name;
    assert.match(C.csv(p,'mm'),/^"1","'/m);
  }
});
test('pair comparison matches exhaustive integer occupied-cell geometry on generated cases',()=>{
  let checks=0;
  const cells=f=>new Set(Array.from({length:f.width*f.height},(_,i)=>[f.x+i%f.width,f.y+Math.floor(i/f.width)].join(',')));
  const frames=[];
  for(let x=-2;x<=2;x++) for(let y=-2;y<=2;y++) for(let width=1;width<=3;width++) for(let height=1;height<=2;height++)frames.push({x,y,width,height});
  for(const a of frames){
    const ac=cells(a);
    for(const b of frames){assert.equal(C.overlaps(a,b),[...cells(b)].some(k=>ac.has(k)));checks++;}
  }
  assert.equal(checks,22500);
});
