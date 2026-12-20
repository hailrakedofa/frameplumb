(() => {
  'use strict';
  const C=window.Frameplumb, el=id=>document.getElementById(id), qs=(s)=>[...document.querySelectorAll(s)];
  const scene=el('scene');
  let plan=C.demo(), unit='mm', view='gallery', selected=2, dirty=false, drag=null;
  const N=d=>C.formatLength(d,unit);
  const esc=s=>String(s).replace(/[&<>"']/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[a]));
  const current=()=>plan.frames.find(f=>f.id===selected);
  const step=()=>unit==='in'?254:100;
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  const assets={
    orbit:'<rect width="100" height="100" fill="#d8a584"/><path d="M-5 67L31 40 99 13 114 34 47 66 4 100Z" fill="#875340"/><circle cx="57" cy="44" r="23" fill="#eaad70"/><path d="M18 35Q44 12 86 22M14 55Q51 34 92 40M9 83Q47 67 94 62" fill="none" stroke="#f2c1a9" stroke-width="1.2"/><circle cx="27" cy="73" r="9" fill="#672d2a"/>',
    blue:'<rect width="100" height="100" fill="#527078"/><path d="M0 54Q14 41 28 57T52 50T72 54T100 39V100H0" fill="#28464e"/><path d="M0 70Q22 57 38 73T66 64T100 59V100H0" fill="#a5a69b"/><path d="M0 83Q20 68 37 82T62 81T100 70V100H0" fill="#3e5964"/><circle cx="70" cy="31" r="14" fill="#e4b882"/><path d="M0 88Q30 98 51 90T100 83" stroke="#e4b882" fill="none" stroke-width=".8"/>',
    field:'<rect width="100" height="100" fill="#c2bb8d"/><path d="M0 62L35 47 69 55 100 39V100H0" fill="#8c9368"/><path d="M2 100Q28 70 84 70L100 58V100" fill="#5f704e"/><path d="M26 100Q39 77 77 76T93 57" stroke="#e1c3a3" stroke-width="3" fill="none"/><path d="M17 34h24m2 4h9m14-10h12" stroke="#5f704e" stroke-width="1.5"/><circle cx="22" cy="45" r="3" fill="#92503d"/>',
    tile:'<rect width="100" height="100" fill="#d8aa7b"/><rect x="11" y="14" width="37" height="30" fill="#9e5b47"/><rect x="53" y="14" width="36" height="30" fill="#5c7468"/><path d="M11 53h37v32H11zm42 0h36v32H53z" fill="#e6c2a2"/><path d="M12 84L48 55M53 85l36-31" stroke="#6a5647" stroke-width="2"/>'
  };
  function tell(message){ el('notice').textContent=message; }
  function setPress(id,state){el(id).setAttribute('aria-pressed',String(state));}
  function draw() {
    const w=plan.wall.width/10,h=plan.wall.height/10, p=Math.max(w,h)*.072, base=Math.min(w,h);
    const boardW=w+2.3*p, boardH=h+1.37*p, dark=view==='blueprint', sc=Math.min(boardW/700,boardH/380);
    const font=Math.max(9*sc,base*.018);
    const a=C.inspect(plan);
    scene.setAttribute('width',boardW);
    scene.setAttribute('height',boardH);
    scene.setAttribute('viewBox',[-1.15*p,-.62*p,boardW,boardH].join(' '));
    const ink=dark?'#e7e5cb':'#3d4e42';
    const tick=Math.max(4,base*.022), lw=Math.max(.65,base*.0028), tracking=font*.12;
    let decor='';
    if(dark) {
      const spacing = 10 ** Math.floor(Math.log10(base/7));
      const grid=spacing*Math.ceil((base/9)/spacing);
      decor='<g stroke="#567068" stroke-width="'+(lw*.4)+'">';
      for (let x=grid;x<w;x+=grid) decor+='<path d="M'+x+' 0V'+h+'"/>';
      for (let y=grid;y<h;y+=grid) decor+='<path d="M0 '+y+'H'+w+'"/>';
      decor+='</g><path d="M0 '+h/2+'H'+w+'" stroke="#a1a993" stroke-width="'+lw*.6+'" stroke-dasharray="'+(lw*4)+' '+(lw*3)+'"/>';
    } else {
      decor='<rect y="'+h*.967+'" width="'+w+'" height="'+h*.033+'" fill="#ddd1bb" stroke="#c7b99e" stroke-width="'+lw*.4+'"/>';
    }
    const frameMarkup=plan.frames.map((f,i)=>{
      const x=f.x/10,y=f.y/10,fw=f.width/10,fh=f.height/10,n=i+1;
      const active=selected===f.id, bad=a.issues.get(f.id).length;
      const edge=Math.min(fw,fh)*.018, pad=Math.min(fw,fh)*.09;
      const stroke=bad?(dark?'#f8a488':'#9c3f2c'):(active?(dark?'#ffe0ad':'#3d6048'):(dark?'#a8b3a4':'#473b2e'));
      const frame=dark?'<rect width="'+fw+'" height="'+fh+'" fill="'+(active?'#567468':'#425c54')+'" fill-opacity=".34" stroke="'+stroke+'" stroke-width="'+lw+'" />':
          '<rect x="'+lw+'" y="'+lw*1.8+'" width="'+fw+'" height="'+fh+'" fill="#645b47" opacity=".28"/><rect width="'+fw+'" height="'+fh+'" fill="#553e31" stroke="'+stroke+'" stroke-width="'+(active?lw*1.2:lw*.55)+'"/><rect x="'+edge+'" y="'+edge+'" width="'+(fw-edge*2)+'" height="'+(fh-edge*2)+'" fill="#f3e7ce"/><svg x="'+pad+'" y="'+pad+'" width="'+(fw-pad*2)+'" height="'+(fh-pad*2)+'" viewBox="0 0 100 100" preserveAspectRatio="none">'+assets[f.art]+'</svg>';
      const labelText=dark?(String(n).padStart(2,'0')+' '+f.name.toUpperCase()):String(n);
      const badge=Math.min(font*.65,Math.min(fw,fh)*.16);
      const label=dark?'<text x="'+(fw*.5)+'" y="'+Math.min(fh*.9,Math.max(font*1.55,fh*.78))+'" text-anchor="middle" textLength="'+Math.min(fw*.80,labelText.length*font*.64)+'" lengthAdjust="spacingAndGlyphs" fill="#f8f0d9">'+esc(labelText)+'</text>':
          '<circle cx="'+(badge*1.30)+'" cy="'+(badge*1.30)+'" r="'+badge+'" fill="'+(bad?'#943e2c':(active?'#3d6048':'#64594a'))+'" stroke="#f7e7cb" stroke-width="'+badge*.12+'"/><text x="'+(badge*1.30)+'" y="'+(badge*1.30+badge*.45)+'" text-anchor="middle" fill="#fff9ec" font-size="'+badge*(n>9?1.04:1.36)+'">'+n+'</text>';
      return '<g transform="translate('+x+' '+y+')" data-frame="'+f.id+'" class="frame-hit">'+frame+label+'<rect width="'+fw+'" height="'+fh+'" fill="transparent"/></g>';
    }).join('');
    let marks='';
    if(dark) {
      const m=a.marks.find(m=>m.frame===selected);
      const guides = m ? '<path d="M'+(m.left/10)+' '+(m.top/10)+'V'+h+'M0 '+(m.top/10)+'H'+(m.left/10)+'" fill="none" stroke="#e5aa74" stroke-width="'+lw*.75+'" stroke-dasharray="'+lw*3+' '+lw*2+'"/>' : '';
      marks='<g pointer-events="none">'+guides+a.marks.map(m=>{
        const x=m.left/10,y=m.top/10,r=font*.53, bw=font*(m.label.length*.64+.6);
        return '<g transform="translate('+x+' '+y+')"><circle r="'+r+'" fill="#20352e" stroke="#ffc784" stroke-width="'+lw*.7+'"/><path d="M'+(-r*.58)+' 0H'+r*.58+'M0 '+(-r*.58)+'V'+r*.58+'" stroke="#ffc784" stroke-width="'+lw*.42+'"/><rect x="'+r*1.45+'" y="'+(-r*1.12)+'" width="'+bw+'" height="'+r*2.13+'" rx="'+r*.28+'" fill="#ffc784"/><text x="'+(r*1.45+bw*.5)+'" y="'+r*.51+'" fill="#26332a" text-anchor="middle" font-size="'+font*.86+'">'+m.label+'</text></g>';
      }).join('')+'</g>';
    }
    const widthLabel=esc(N(plan.wall.width)+' '+unit), heightLabel=esc(N(plan.wall.height)+' '+unit);
    scene.innerHTML='<defs><clipPath id="wall-clip"><rect width="'+w+'" height="'+h+'"/></clipPath>'+
      '<pattern id="papergrain" width="'+font*.9+'" height="'+font*.9+'" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="'+lw*.18+'" fill="#7a6d56" opacity=".27"/></pattern></defs>'+
      '<g font-family="ui-monospace, monospace" font-size="'+font+'">'+
      '<rect x="'+(-2*lw)+'" y="'+(lw*3)+'" width="'+(w+lw*4)+'" height="'+h+'" rx="'+lw*.5+'" fill="#544c3f" opacity=".14"/>'+
      '<rect width="'+w+'" height="'+h+'" fill="'+(dark?'#314d43':'#e6dac4')+'"/>'+
      '<rect width="'+w+'" height="'+h+'" fill="url(#papergrain)"/>'+decor+
      '<g clip-path="url(#wall-clip)">'+frameMarkup+marks+'</g>'+
      '<rect width="'+w+'" height="'+h+'" fill="none" stroke="'+ink+'" stroke-width="'+lw*.6+'" pointer-events="none"/>'+
      '<g stroke="#596556" stroke-width="'+lw*.62+'" fill="none"><path d="M0 '+(-p*.22)+'H'+w+'M0 '+(-p*.22-tick*.38)+'v'+tick*.76+'M'+w+' '+(-p*.22-tick*.38)+'v'+tick*.76+'M'+(-p*.28)+' 0V'+h+'M'+(-p*.28-tick*.38)+' 0h'+tick*.76+'M'+(-p*.28-tick*.38)+' '+h+'h'+tick*.76+'"/></g>'+
      '<g fill="#425344" text-anchor="middle" letter-spacing="'+tracking+'"><text x="'+(w*.5)+'" y="'+(-p*.26)+'">'+widthLabel+'</text><text transform="translate('+(-p*.43)+' '+h*.5+') rotate(-90)">'+heightLabel+'</text></g>'+
      '<text x="0" y="'+(h+font*1.52)+'" fill="#4c5b4d" font-size="'+font*.72+'" letter-spacing="'+tracking+'">FLOOR / 0 '+unit.toUpperCase()+'</text><text x="'+w+'" y="'+(h+font*1.52)+'" text-anchor="end" fill="#4c5b4d" font-size="'+font*.72+'" letter-spacing="'+tracking+'">'+(dark?'HANGING PLAN':'WALL ELEVATION')+'</text></g>';
  }
  function renderMarks() {
    const report=C.inspect(plan), warning=el('warning');
    const problem=report.marks.length && !report.ready;
    warning.toggleAttribute('data-bad',Boolean(problem));
    let note='';
    if(!report.marks.length) note='No marks to calculate yet.';
    else if(report.ready) note=report.marks.length+' hanging '+(report.marks.length===1?'point':'points')+' · No frame overlaps or wall-edge conflicts';
    else {
      const errors=plan.frames.filter(f=>report.issues.get(f.id).length).map(f=>'<li>'+esc(f.name)+': '+report.issues.get(f.id).map(esc).join('; ')+'</li>').join('');
      note='Resolve the layout warnings before exporting.<ul>'+errors+'</ul>';
    }
    if(warning.innerHTML!==note) warning.innerHTML=note;
    el('export').disabled=el('hook-open').disabled=!report.ready;
    el('rows').innerHTML=report.marks.map(m=>'<tr'+(m.ready?'':' data-bad')+'><td><span class="mark-id">'+m.label+'</span></td><td>'+esc(m.name)+'</td><td>'+esc(N(m.left))+' '+unit+'</td><td>'+esc(N(m.floor))+' '+unit+'</td></tr>').join('');
    el('wall-size').textContent=N(plan.wall.width)+' × '+N(plan.wall.height)+' '+unit;
    el('board-note').textContent=view==='blueprint'?'Crosshairs locate the measured hanging points.':'Drag a frame or use the position controls.';
  }
  function editor() {
    const f=current(), has=!!f;
    el('editor').hidden=!has;
    el('empty').hidden=has;
    el('wallWidth').value=N(plan.wall.width);
    el('wallHeight').value=N(plan.wall.height);
    el('nudge-unit').textContent=N(step())+' '+unit;
    qs('.measure-unit').forEach(s=>s.textContent=unit);
    if(!has) return;
    for(const k of ['width','height','x','y'])el(k).value=N(f[k]);
    el('name').value=f.name;
    el('pin-mode').value=f.pins.length;
    el('pin-count').textContent=f.pins.length===1?'1 point':'2 points';
    for(const [i,pre] of ['a','b'].entries())for(const k of ['x','y'])el(pre+k).value=f.pins[i]?N(f.pins[i][k]):'';
    qs('.pin-b').forEach(n=>n.hidden=f.pins.length<2);
  }
  function renderList(focusId=null) {
    const a=C.inspect(plan);
    el('frame-count').textContent=plan.frames.length?String(plan.frames.length).padStart(2,'0'):'';
    const limited=plan.frames.length>=C.LIMIT;
    el('add').disabled=el('duplicate').disabled=limited;
    el('frame-list').innerHTML=plan.frames.map((f,i)=>'<button type="button" data-id="'+f.id+'" aria-pressed="'+(selected===f.id)+'"'+(a.issues.get(f.id).length?' data-bad':'')+'><span class="frame-number" aria-hidden="true">'+(i+1)+'</span><span class="frame-name">'+esc(f.name)+'</span></button>').join('');
    if(focusId) el('frame-list').querySelector('[data-id="'+focusId+'"]')?.focus({preventScroll:true});
  }
  function full(focusId) { renderList(focusId); editor(); draw(); renderMarks(); }
  function edit() { dirty=true; full(); }
  function select(id,focusId) { selected=id; full(focusId); }
  function updateNumber(id,target,key,min,max) {
    el(id).addEventListener('change',e=>{
      const t=target();
      if(!t)return;
      const n=C.parseLength(e.currentTarget.value,unit);
      if(n===null||n<min||n>max){
        e.currentTarget.value=N(t[key]);
        tell('Enter a measurement between '+N(min)+' and '+N(max)+' '+unit+'.');
        return;
      }
      if(n!==t[key]){t[key]=n;edit();}
      else e.currentTarget.value=N(t[key]);
    });
  }
  for(const [id,k] of [['wallWidth','width'],['wallHeight','height']]) updateNumber(id,()=>plan.wall,k,1000,120000);
  for(const k of ['width','height','x','y']) updateNumber(k,current,k,['x','y'].includes(k)?-120000:100,120000);
  for(const [i,pre] of ['a','b'].entries()) for(const k of ['x','y']) updateNumber(pre+k,()=>current()?.pins[i],k,0,120000);
  qs('input[type="number"], #name').forEach(n=>n.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur();}}));
  el('name').addEventListener('change',e=>{const f=current();if(!f)return;const val=e.currentTarget.value.trim();if(val&&val!==f.name){f.name=val;edit();}else e.currentTarget.value=f.name;});
  el('pin-mode').addEventListener('change',e=>{
    const f=current();if(!f)return;
    if(e.currentTarget.value==='2'&&f.pins.length===1) {
      const x=Math.round(f.width*.8);
      f.pins.push({x:x===f.pins[0].x?Math.round(f.width*.2):x,y:f.pins[0].y});
    } else if(e.currentTarget.value==='1'&&f.pins.length===2) f.pins.splice(1,1);
    edit();
  });
  qs('.nudge button').forEach(b=>b.addEventListener('click',()=>{
    const f=current();if(!f)return;
    const [dx,dy]=b.dataset.move.split(',').map(Number);
    f.x=clamp(f.x+dx*step(),-120000,120000);f.y=clamp(f.y+dy*step(),-120000,120000);
    edit();tell(f.name+': '+N(f.x)+' '+unit+' from left, '+N(f.y)+' '+unit+' from top.');
  }));
  el('frame-list').addEventListener('click',e=>{const b=e.target.closest('[data-id]');if(b)select(+b.dataset.id,+b.dataset.id);});
  function nextId(){let id=1;while(plan.frames.some(f=>f.id===id))id++;return id;}
  function place(f){
    const start=[f.x,f.y]; const w=plan.wall.width-f.width,h=plan.wall.height-f.height;
    if(w<0||h<0){f.x=0;f.y=0;return;}
    const px=Math.min(w,Math.max(0,Math.round(w*.1))),py=Math.min(h,Math.max(0,Math.round(h*.14)));
    for(const [x,y] of [start,[px,py],[0,0],[w,0],[0,h],[w,h]]) {
      f.x=clamp(x,0,w); f.y=clamp(y,0,h);
      if(!plan.frames.some(q=>C.overlaps(f,q))) return;
    }
    const increment=Math.round(Math.max(200,Math.min(f.width,f.height)/3,w/23,h/23));
    for(let gy=0;gy<=h;gy+=increment) for(let gx=0;gx<=w;gx+=increment) {
      f.x=gx;f.y=gy;if(!plan.frames.some(q=>C.overlaps(f,q)))return;
    }
    f.x=clamp(start[0],0,w); f.y=clamp(start[1],0,h);
  }
  function insert(duplicate){
    if(plan.frames.length>=C.LIMIT)return;
    const id=nextId(), index=plan.frames.length;
    let f;
    if(duplicate){f=C.copy(duplicate);f.id=id;f.name=duplicate.name.slice(0,43)+' copy';f.x+=f.width+300;}
    else f={id,name:'Frame '+id,art:C.ART[index%C.ART.length],x:1500,y:1500,width:4000,height:5000,pins:[{x:2000,y:500}]};
    place(f);plan.frames.push(f);selected=id;edit();el('name').focus();el('name').select();tell(f.name+' added.');
  }
  el('add').addEventListener('click',()=>insert(null));
  el('duplicate').addEventListener('click',()=>insert(current()));
  el('remove').addEventListener('click',()=>{
    const index=plan.frames.findIndex(f=>f.id===selected);if(index<0)return;
    const removed=plan.frames.splice(index,1)[0];selected=plan.frames[Math.min(plan.frames.length-1,index)]?.id??null;
    edit();(el('frame-list').querySelector('[aria-pressed="true"]')||el('add')).focus();tell(removed.name+' removed.');
  });
  for(const u of ['mm','in'])el(u).addEventListener('click',()=>{
    unit=u;for(const k of ['mm','in'])setPress(k,u===k);full();
  });
  for(const v of ['gallery','blueprint'])el(v).addEventListener('click',()=>{
    view=v;for(const k of ['gallery','blueprint'])setPress(k,v===k);draw();renderMarks();
  });
  function point(e){
    const pt=scene.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;
    return pt.matrixTransform(scene.getScreenCTM().inverse());
  }
  scene.addEventListener('pointerdown',e=>{
    const id=e.target.closest('[data-frame]')?.dataset.frame;
    if(!id||!e.isPrimary||e.button!==0)return;
    const f=plan.frames.find(o=>o.id===+id); if(!f)return;
    e.preventDefault();scene.setPointerCapture(e.pointerId);
    const p=point(e);drag={id:e.pointerId,frame:f,px:p.x,py:p.y,x:f.x,y:f.y,changed:false};
    scene.dataset.drag='';select(f.id);
  });
  scene.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const p=point(e), f=drag.frame;
    const x=clamp(drag.x+Math.round((p.x-drag.px)*10),-120000,120000);
    const y=clamp(drag.y+Math.round((p.y-drag.py)*10),-120000,120000);
    if(x===f.x&&y===f.y)return;
    f.x=x;f.y=y;drag.changed=true;el('x').value=N(x);el('y').value=N(y);draw();
  });
  function endDrag(e){
    if(!drag||drag.id!==e.pointerId)return;
    const old=drag;drag=null;delete scene.dataset.drag;
    if(e.type==='pointercancel'){old.frame.x=old.x;old.frame.y=old.y;full();}
    else if(old.changed){edit();tell(old.frame.name+' moved.');}
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])scene.addEventListener(type,endDrag);
  function download(name,mime,value){
    const url=URL.createObjectURL(new Blob([value],{type:mime}));
    const link=document.createElement('a');link.href=url;link.download=name;
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  el('export').addEventListener('click',()=>{try{download('Frameplumb-marks.csv','text/csv;charset=utf-8','\ufeff'+C.csv(plan,unit));tell('Hanging mark list downloaded.');}catch(err){tell(err.message);}});
  const hookDialog=el('hook-dialog'), hookPaper=el('hook-paper'), hookFrame=el('hook-frame'), hookMap=el('hook-map');
  const mm=value=>value/10;
  const paperName=result=>(result.paper==='a4'?'A4':'US Letter')+' '+(result.w>result.h?'landscape':'portrait');
  const hookOrigins=m=>N(m.left)+' '+unit+' from wall left · '+N(m.floor)+' '+unit+' above floor';
  function refreshTemplate() {
    const t=C.template(plan,+hookFrame.value,hookPaper.value), out=el('hook-result'), ready=t.state==='ready';
    hookMap.toggleAttribute('hidden',!ready);
    el('hook-print').disabled=!ready;
    if(!ready){
      out.textContent=t.state==='too-large'?'This span needs '+t.count+' sheets, above the '+C.TILE_MAX+'-sheet limit. Use the wall coordinates in the mark list instead.':'Resolve layout warnings before printing a template.';
      hookMap.replaceChildren();
      return;
    }
    const a=t.marks[0], multi=t.marks.length===2;
    out.innerHTML='<p class="hook-status"><strong>'+t.count+' '+(t.count===1?'sheet':'sheets')+' · '+paperName(t)+'</strong> · '+(multi?esc(N(t.spanX)+' '+unit+' horizontal × '+N(t.spanY)+' '+unit+' vertical'):'One hanging point')+'</p><p class="hook-origin">Start at <b>'+a.label+'</b>: '+esc(hookOrigins(a))+'</p>';
    const w=mm(t.overallW),h=mm(t.overallH), n=Math.max(w,h)/45, p=n*2;
    hookMap.setAttribute('viewBox',[-p,-p,w+2*p,h+2*p].join(' '));
    const rects=t.sheets.map(q=>'<rect x="'+mm(q.x)+'" y="'+mm(q.y)+'" width="'+mm(t.tw)+'" height="'+mm(t.th)+'" rx="'+n*.25+'" fill="#fffbf4" fill-opacity=".48" stroke="#526353" stroke-width="'+n*.12+'"/><text x="'+mm(q.x+t.tw/2)+'" y="'+mm(q.y+t.th/2)+'" text-anchor="middle" fill="#455a49" font-size="'+n*1.5+'">'+q.number+'</text>').join('');
    const dots=t.marks.map(m=>'<circle cx="'+mm(m.x)+'" cy="'+mm(m.y)+'" r="'+n*.34+'" fill="#9d432f"/><text x="'+(mm(m.x)+n*.6)+'" y="'+(mm(m.y)-n*.45)+'" text-anchor="'+(m.x>t.overallW*.75?'end':'start')+'" fill="#863e2d" font-size="'+n+'">'+m.label+'</text>').join('');
    hookMap.innerHTML='<g font-family="ui-monospace, monospace">'+rects+'<path stroke="#9d432f" stroke-width="'+n*.12+'" stroke-dasharray="'+n*.48+' '+n*.36+'" d="M0 '+mm(a.y)+'H'+w+'"/>'+dots+'</g>';
  }
  function printSheet(t,q) {
    const w=mm(t.w),h=mm(t.h),x0=mm(t.xMargin),y0=mm(t.yStart),tw=mm(t.tw),th=mm(t.th),a=t.marks[0];
    const lineY=y0+mm(a.y-q.y);
    const edge='<rect x="'+x0+'" y="'+y0+'" width="'+tw+'" height="'+th+'" fill="none" stroke="#969696" stroke-width=".17" stroke-dasharray="2 1.4"/>';
    const level=lineY>=y0&&lineY<=y0+th?'<path d="M'+x0+' '+lineY+'H'+(x0+tw)+'" stroke="#606060" stroke-width=".22" stroke-dasharray="2 1.5"/>':'';
    const hooks=q.marks.map(m=>{
      const x=mm(m.x),y=mm(m.y),side=x>x0+tw-20?-1:1;
      return '<g data-label="'+m.label+'" transform="translate('+x+' '+y+')"><path d="M-4 0H4M0 -4V4" stroke="#161616" stroke-width=".32"/><circle r="2.4" fill="none" stroke="#161616" stroke-width=".23"/><text x="'+(side*5.2)+'" y="-2.6" text-anchor="'+(side<0?'end':'start')+'" font-size="3.2" font-weight="700">'+m.label+'</text></g>';
    }).join('');
    const guides=q.guides.map(g=>{
      const x=mm(g.x),y=mm(g.y),side=x>x0+tw/2?-1:1;
      return '<g transform="translate('+x+' '+y+')"><path d="M0 -2.2L2.2 0 0 2.2 -2.2 0Z M-1 0H1M0 -1V1" fill="none" stroke="#464646" stroke-width=".27"/><text font-size="2.45" x="'+(side*3.2)+'" y=".82" text-anchor="'+(side<0?'end':'start')+'">'+g.label+'</text></g>';
    }).join('');
    const next=t.count>1?'Match labeled diamonds across overlaps. Trim one paper edge or hold both sheets up to a light.':'Place the crosshair on the measured wall mark and keep the dashed line level.';
    return '<div class="hook-sheet"><svg xmlns="http://www.w3.org/2000/svg" width="'+w+'mm" height="'+h+'mm" viewBox="0 0 '+w+' '+h+'"><g font-family="Arial, sans-serif" fill="#181818">'+
      '<text x="'+x0+'" y="12" font-size="2.75">FRAMEPLUMB  /  ACTUAL SIZE  /  TOP EDGE ↑</text>'+
      '<text x="'+(w-x0)+'" y="12" text-anchor="end" font-size="3.3">Sheet '+q.number+' / '+t.count+' · '+paperName(t)+'</text>'+
      '<text x="'+x0+'" y="18" font-weight="700" font-size="4.0"'+(Array.from(t.name).length*4.2>tw?' textLength="'+tw+'" lengthAdjust="spacingAndGlyphs"':'')+'>'+esc(t.name)+'</text>'+
      '<text x="'+x0+'" y="23" font-size="3.15">Start at '+a.label+': '+esc(hookOrigins(a))+'</text>'+edge+level+guides+hooks+
      '<text x="'+x0+'" y="'+(h-23)+'" font-size="2.7">'+next+'</text>'+
      '<path d="M'+x0+' '+(h-12)+'V'+(h-17)+'H'+(x0+100)+'V'+(h-12)+'" fill="none" stroke="#161616" stroke-width=".28"/>'+
      '<text x="'+x0+'" y="'+(h-7)+'" font-size="2.8">100 mm check line · Do not use a scaled print.</text></g></svg></div>';
  }
  function clearPrint(){
    document.body.removeAttribute('data-hook-print');
    el('hook-sheets').replaceChildren();
    el('hook-page-size').textContent='';
  }
  window.addEventListener('afterprint',clearPrint);
  el('hook-open').addEventListener('click',()=>{
    if(!C.inspect(plan).ready)return;
    hookFrame.replaceChildren(...plan.frames.map((f,i)=>new Option((i+1)+'. '+f.name,f.id)));
    hookFrame.value=String(selected??plan.frames[0]?.id);
    refreshTemplate();
    hookDialog.showModal();
    hookFrame.focus();
  });
  hookFrame.addEventListener('change',refreshTemplate);
  hookPaper.addEventListener('change',refreshTemplate);
  el('hook-print').addEventListener('click',()=>{
    const t=C.template(plan,+hookFrame.value,hookPaper.value);
    if(t.state!=='ready')return;
    el('hook-sheets').innerHTML=t.sheets.map(q=>printSheet(t,q)).join('');
    // Sub-millimetre height slack keeps roundoff at the page edge from adding blank sheets.
    el('hook-page-size').textContent='@page frameplumb-template{size:'+mm(t.w)+'mm '+mm(t.h)+'mm;margin:0}'+
      '.hook-sheet{width:'+mm(t.w)+'mm;height:'+(mm(t.h)-.8)+'mm}';
    document.body.setAttribute('data-hook-print','');
    try{window.print();}catch{clearPrint();tell('The browser could not open print preview.');}
  });
  el('save').addEventListener('click',()=>{download('Frameplumb-plan.json','application/json',JSON.stringify(plan,null,2)+'\n');dirty=false;tell('Plan downloaded.');});
  function replace(p,msg){plan=p;selected=p.frames.length?p.frames[0].id:null;dirty=false;full();tell(msg);}
  function allowReplace(){return !dirty||window.confirm('Replace the current plan? Save it first if you want to keep your changes.');}
  el('open').addEventListener('click',()=>{if(allowReplace())el('file').click();});
  el('file').addEventListener('change',async e=>{
    const file=e.currentTarget.files[0];e.currentTarget.value='';if(!file)return;
    try{if(file.size>250000)throw new Error('Choose a Frameplumb plan under 250 KB.');replace(C.normalize(JSON.parse(await file.text())),'Plan opened.');}
    catch(err){ const msg=err instanceof SyntaxError?'This file is not valid JSON.':err.message;tell(msg);window.alert(msg);}
  });
  el('blank').addEventListener('click',()=>{if(allowReplace())replace({version:1,wall:C.demo().wall,frames:[]},'Blank plan opened.');});
  el('demo').addEventListener('click',()=>{if(allowReplace())replace(C.demo(),'Example opened.');});
  full();
})();
