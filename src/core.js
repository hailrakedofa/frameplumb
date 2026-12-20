/* Frameplumb geometry. All distances use integer tenths of a millimetre. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Frameplumb = api;
})(globalThis, function () {
  'use strict';
  const ART = ['orbit', 'blue', 'field', 'tile'];
  const LIMIT = 36;
  const copy = value => JSON.parse(JSON.stringify(value));
  function parseLength(value, unit) {
    const input = String(value).trim();
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(input)) return null;
    const n = Number(input);
    const value10 = Math.round(n * (unit === 'in' ? 254 : 10));
    if (!Number.isFinite(value10) || Math.abs(value10) > 120000) return null;
    return value10 || 0;
  }
  function formatLength(value, unit) {
    const n = +(value / (unit === 'in' ? 254 : 10)).toFixed(unit === 'in' ? 3 : 1);
    return String(n || 0);
  }
  function demo() {
    return {version: 1, wall: {width: 36000, height: 24000}, frames: [
      {id: 1, name: 'Orbit Study', art: 'orbit', x:6900,y:7200,width:6400,height:7400,pins:[{x:3200,y:700}]},
      {id: 2, name: 'Blue Hour', art: 'blue', x:13600,y:5700,width:7500,height:9200,pins:[{x:1200,y:1050},{x:6300,y:1250}]},
      {id: 3, name: 'Field Notes', art: 'field', x:21600,y:6500,width:6200,height:5200,pins:[{x:3100,y:650}]},
      {id: 4, name: 'Terrace', art: 'tile', x:21600,y:12100,width:6200,height:3600,pins:[{x:3100,y:350}]}
    ]};
  }
  function normalize(input) {
    const int = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max;
    if (!input || input.version !== 1 || !input.wall || !int(input.wall.width, 1000, 120000) ||
        !int(input.wall.height, 1000, 120000) || !Array.isArray(input.frames) || input.frames.length > LIMIT)
      throw new Error('This is not a valid Frameplumb plan.');
    const ids = new Set();
    const frames = input.frames.map(f => {
      if (!f || !int(f.id, 1, 1e9) || ids.has(f.id) || typeof f.name !== 'string' || !f.name.trim() ||
          f.name.length > 48 || !int(f.x, -120000, 120000) || !int(f.y, -120000, 120000) ||
          !int(f.width, 100, 120000) || !int(f.height, 100, 120000) || !ART.includes(f.art) ||
          !Array.isArray(f.pins) || !int(f.pins.length,1,2) ||
          f.pins.some(p=>!p || !int(p.x,0,120000)||!int(p.y,0,120000)))
        throw new Error('A frame or its hanging points are invalid.');
      ids.add(f.id);
      return {id:f.id,name:f.name.trim(),art:f.art,x:f.x,y:f.y,width:f.width,height:f.height,
        pins:f.pins.map(p=>({x:p.x,y:p.y}))};
    });
    return {version:1,wall:{width:input.wall.width,height:input.wall.height},frames};
  }
  function overlaps(a, b) {
    return a.x < b.x+b.width && a.x+a.width > b.x && a.y < b.y+b.height && a.y+a.height > b.y;
  }
  function inspect(plan) {
    const {wall,frames}=plan;
    const issues=new Map(), pairs=[];
    for (const f of frames) {
      let bad=[];
      if(f.x<0||f.y<0||f.x+f.width>wall.width||f.y+f.height>wall.height) bad.push('Outside the wall');
      if(f.pins.some(p=>p.x>f.width||p.y>f.height)) bad.push('Hanging point outside frame');
      if(f.pins.length===2 && f.pins[0].x===f.pins[1].x && f.pins[0].y===f.pins[1].y) bad.push('Hanging points coincide');
      issues.set(f.id,bad);
    }
    for(let i=0;i<frames.length;i++) for(let j=i+1;j<frames.length;j++) {
      if(overlaps(frames[i],frames[j])){
        pairs.push([frames[i].id, frames[j].id]);
        issues.get(frames[i].id).push('Overlaps '+frames[j].name);
        issues.get(frames[j].id).push('Overlaps '+frames[i].name);
      }
    }
    const marks=frames.flatMap((f,index)=>f.pins.map((p,i)=>({
      frame:f.id,name:f.name,label:String(index+1)+(f.pins.length===2?String.fromCharCode(65+i):''),left:f.x+p.x,
      floor:wall.height-f.y-p.y,top:f.y+p.y,ready:!issues.get(f.id).length
    })));
    return {issues,pairs,marks,ready:frames.length>0 && marks.every(m=>m.ready)};
  }
  function csv(plan, unit) {
    const result=inspect(plan);
    if(!result.ready) throw new Error('Resolve the layout warnings before exporting marks.');
    const field = value => {
      let s=String(value);
      if (/^[\s\u0000-\u001f]*[=+\-@]/.test(s)) s="'"+s;
      return '"'+s.replace(/"/g,'""')+'"';
    };
    const headers=['Mark','Frame','Unit','From left','Above floor','Below wall top'];
    return [headers.join(','), ...result.marks.map(m=>[m.label,m.name,unit,
      formatLength(m.left,unit),formatLength(m.floor,unit),formatLength(m.top,unit)].map(field).join(','))].join('\r\n')+'\r\n';
  }
  const PAPERS=Object.freeze({a4:Object.freeze([2100,2970]),letter:Object.freeze([2159,2794])});
  const TILE_OVERLAP=200, TILE_MAX=12, X_MARGIN=100, Y_START=280, Y_END=300, ANCHOR_PAD=100;
  function template(plan,frameId,paper) {
    const paperSize=PAPERS[paper];
    if(!Object.hasOwn(PAPERS,paper)) throw new Error('Choose A4 or US Letter.');
    const f=plan.frames.find(x=>x.id===frameId);
    if(!f) return {state:'no-frame'};
    const report=inspect(plan);
    if(!report.ready) return {state:'warnings'};
    const hooks=report.marks.filter(m=>m.frame===frameId);
    const xLow=Math.min(...hooks.map(m=>m.left)),xHigh=Math.max(...hooks.map(m=>m.left));
    const yLow=Math.min(...hooks.map(m=>m.top)),yHigh=Math.max(...hooks.map(m=>m.top));
    const spanX=xHigh-xLow,spanY=yHigh-yLow;
    function fit(w,h) {
      const tw=w-2*X_MARGIN,th=h-Y_START-Y_END;
      const sx=tw-TILE_OVERLAP,sy=th-TILE_OVERLAP;
      const cols=Math.max(1,Math.ceil((spanX+2*ANCHOR_PAD-TILE_OVERLAP)/sx));
      const rows=Math.max(1,Math.ceil((spanY+2*ANCHOR_PAD-TILE_OVERLAP)/sy));
      return {w,h,tw,th,sx,sy,cols,rows,count:cols*rows};
    }
    const portrait=fit(...paperSize),landscape=fit(paperSize[1],paperSize[0]);
    // Minimize sheets; on a multi-sheet tie, minimize the assembled paper footprint.
    const size=t=>(t.tw+(t.cols-1)*t.sx)*(t.th+(t.rows-1)*t.sy);
    const layout=portrait.count<landscape.count || (portrait.count===landscape.count &&
      (portrait.count===1 || size(portrait)<=size(landscape)))?portrait:landscape;
    const {w,h,tw,th,sx,sy,cols,rows,count}=layout;
    if(count>TILE_MAX) return {state:'too-large',count};
    const overallW=tw+(cols-1)*sx,overallH=th+(rows-1)*sy;
    const ox=xLow-Math.floor((overallW-spanX)/2),oy=yLow-Math.floor((overallH-spanY)/2);
    const marks=hooks.map(m=>({...m,x:m.left-ox,y:m.top-oy}));
    const sheets=[];
    for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
      const x=sx*col,y=sy*row;
      const local=marks.filter(m=>m.x-x>=50&&m.x-x<=tw-50&&m.y-y>=50&&m.y-y<=th-50)
        .map(m=>({label:m.label,x:m.x-x+X_MARGIN,y:m.y-y+Y_START}));
      // Same cross positions on both neighbouring sheets; keep them a fixed distance from the tile corners.
      const guides=[];
      const addX=(xx,seam)=>{for(const yy of [280,th-280]) guides.push({x:xx+X_MARGIN,y:yy+Y_START,label:'X'+seam+'.'+(row+1),axis:'x'});};
      const addY=(yy,seam)=>{for(const xx of [280,tw-280]) guides.push({x:xx+X_MARGIN,y:yy+Y_START,label:'Y'+seam+'.'+(col+1),axis:'y'});};
      if(col>0) addX(TILE_OVERLAP/2,col);
      if(col+1<cols) addX(tw-TILE_OVERLAP/2,col+1);
      if(row>0) addY(TILE_OVERLAP/2,row);
      if(row+1<rows) addY(th-TILE_OVERLAP/2,row+1);
      sheets.push({number:sheets.length+1,row,col,x,y,marks:local,guides});
    }
    return {state:'ready',paper,name:f.name,spanX,spanY,overallW,overallH,marks,sheets,xMargin:X_MARGIN,yStart:Y_START,...layout};
  }
  return {ART,LIMIT,copy,parseLength,formatLength,demo,normalize,overlaps,inspect,csv,PAPERS,TILE_OVERLAP,TILE_MAX,template};
});
