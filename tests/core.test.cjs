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
test('the demo reproduces unequal Blue Hour hook heights on two landscape A4 sheets',()=>{
  const t=C.template(C.demo(),2,'a4');
  assert.equal(t.state,'ready');
  assert.deepEqual([t.count,t.w,t.h,t.spanX,t.spanY],[2,2970,2100,5100,200]);
  assert.deepEqual(t.marks.map(m=>[m.label,m.left,m.floor]),[['2A',14800,17250],['2B',19900,17050]]);
  assert.equal(t.marks[1].x-t.marks[0].x,5100);
  assert.equal(t.marks[1].y-t.marks[0].y,200);
  assert.deepEqual(t.sheets.map(p=>p.marks.map(m=>m.label)),[['2A'],['2B']]);
  assert.equal(C.template(C.demo(),2,'letter').count,3);
});
test('single hook uses one portrait page and keeps the current wall datum',()=>{
  const t=C.template(C.demo(),1,'letter');
  assert.deepEqual([t.count,t.w,t.h,t.spanX,t.spanY],[1,2159,2794,0,0]);
  assert.equal(t.sheets[0].guides.length,0);
  assert.deepEqual([t.marks[0].left,t.marks[0].floor],[10100,16100]);
  assert.deepEqual(t.sheets[0].marks[0],{label:'1',x:1079,y:1387});
});
test('invalid, unknown or impractically large templates cannot print',()=>{
  const a=C.demo();
  assert.throws(()=>C.template(a,2,'A5'),/A4 or US Letter/);
  assert.throws(()=>C.template(a,2,'__proto__'),/A4 or US Letter/);
  assert.equal(C.template(a,100,'a4').state,'no-frame');
  a.frames[1].pins[0].x=8000;
  assert.equal(C.template(a,2,'letter').state,'warnings');
  a.frames=[{...a.frames[0],x:0,y:0,width:120000,height:120000,pins:[{x:0,y:0},{x:120000,y:120000}]}];
  a.wall={width:120000,height:120000};
  const tooLarge=C.template(a,1,'a4');
  assert.equal(tooLarge.state,'too-large');
  assert.ok(tooLarge.count>C.TILE_MAX);
  assert.ok(!tooLarge.sheets);
});
test('label order is preserved when the second mark lies left and above the first',()=>{
  const p=C.demo(), f=p.frames[1];
  f.pins.reverse();
  const t=C.template(p,2,'a4');
  assert.deepEqual(t.marks.map(m=>[m.label,m.left,m.floor]),[['2A',19900,17050],['2B',14800,17250]]);
  assert.equal(t.marks[1].x-t.marks[0].x,-5100);
  assert.equal(t.marks[1].y-t.marks[0].y,-200);
  assert.ok(t.sheets[0].marks.some(m=>m.label==='2B'));
  assert.ok(t.sheets[1].marks.some(m=>m.label==='2A'));
});
test('1,600 generated plans preserve exact relative crosshairs and matching registration',()=>{
  let state=73497, wide=0, tall=0, both=0, large=0;
  const rand=n=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state%n;};
  function possible(w,h,dx,dy) {
    // Independent literal paper grid: try every admissible tile shape, not the production formula.
    const tw=w-200,th=h-580;
    let least=Infinity;
    for(let c=1;c<=C.TILE_MAX;c++)for(let r=1;r*c<=C.TILE_MAX;r++){
      if(tw*c-200*(c-1)>=dx+200 && th*r-200*(r-1)>=dy+200)least=Math.min(least,c*r);
    }
    return least;
  }
  for(let i=0;i<1600;i++){
    const source={version:1,wall:{width:120000,height:120000},frames:[{
      id:9,name:'Calibration sample',x:rand(900),y:rand(900),width:12000,height:12000,art:'orbit',
      pins:[{x:rand(12001),y:rand(12001)},{x:rand(12001),y:rand(12001)}]
    }]};
    const [a,b]=source.frames[0].pins;
    if(a.x===b.x&&a.y===b.y)b.x=(b.x+1)%12001;
    const dx=Math.abs(b.x-a.x),dy=Math.abs(b.y-a.y),paper=i%2?'a4':'letter';
    const [w,h]=paper==='a4'?[2100,2970]:[2159,2794];
    const expected=Math.min(possible(w,h,dx,dy),possible(h,w,dx,dy));
    const t=C.template(source,9,paper);
    if(expected===Infinity){large++;assert.equal(t.state,'too-large');continue;}
    assert.equal(t.count,expected);
    if(t.cols>1)wide++;if(t.rows>1)tall++;if(t.cols>1&&t.rows>1)both++;
    assert.equal(t.sheets.length,t.cols*t.rows);
    assert.equal(t.marks[1].x-t.marks[0].x,b.x-a.x);
    assert.equal(t.marks[1].y-t.marks[0].y,b.y-a.y);
    const placed=new Set(),align=new Map();
    for(const q of t.sheets){
      assert.equal(q.number,q.row*t.cols+q.col+1);
      for(const m of q.marks){
        placed.add(m.label);
        const actual=t.marks.find(g=>g.label===m.label);
        assert.equal(q.x+m.x-t.xMargin,actual.x);
        assert.equal(q.y+m.y-t.yStart,actual.y);
      }
      for(const g of q.guides){
        assert.ok(g.x>=t.xMargin && g.x<t.xMargin+t.tw && g.y>=t.yStart && g.y<t.yStart+t.th);
        const key=[g.label,q.x+g.x-t.xMargin,q.y+g.y-t.yStart].join('|');
        align.set(key,(align.get(key)||0)+1);
      }
    }
    assert.deepEqual([...placed].sort(),['1A','1B']);
    assert.equal(align.size,2*((t.cols-1)*t.rows+(t.rows-1)*t.cols));
    for(const repeat of align.values())assert.equal(repeat,2);
  }
  assert.ok(wide>100&&tall>100&&both>100&&large>0);
});
