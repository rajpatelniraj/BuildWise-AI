'use strict';
const $=id=>document.getElementById(id);
const canvas=$('map'),ctx=canvas.getContext('2d');
const names={scale:'स्केल',outline:'बाहरी सीमा',room:'कमरा',wall:'दीवार',door:'दरवाज़ा',window:'खिड़की'};
const colors={scale:'#8b3ec0',outline:'#1166af',room:'#007d64',wall:'#bf5d00',door:'#b02450',window:'#1168c2'};
const fmt=n=>n.toLocaleString('en-IN',{maximumFractionDigits:2});
const tell=text=>$('msg').textContent=text;
let bg=null,pdf=null,page=1,tool='scale',pending=[],marks=[],locked=false;
const scale=()=>marks.find(m=>m.type==='scale');
const ratio=()=>scale()?scale().feet/dist(...scale().points):0;
const unit=t=>['room','outline'].includes(t)?'वर्ग फ़ुट':t==='wall'?'फ़ुट':'नग';
const count=t=>marks.filter(m=>m.type===t).length;
const sum=t=>marks.filter(m=>m.type===t).reduce((a,m)=>a+measure(m,ratio()),0);
const replaceOK=()=>!(pending.length||marks.length)||confirm('इस पेज के माप हटेंगे। पहले CSV या PDF रखना चाहें तो रद्द करें। आगे बढ़ें?');
function select(t){
 tool=t;pending=[];
 $('known').hidden=t!=='scale';$('naming').hidden=t!=='room';
 $('finish').hidden=!['room','outline'].includes(t);
 for(const button of $('tools').children){
  button.setAttribute('aria-pressed',String(button.dataset.tool===t));
  button.disabled=!scale()&&button.dataset.tool!=='scale';
 }
 tell({scale:'असल दूरी फ़ुट में डालें। फिर नक्शे पर उसी दूरी के दोनों सिरे छुएँ।',
  room:'कमरे के अंदर के कोने क्रम से चुनें। अंत में “आकृति पूरी करें” दबाएँ।',
  outline:'बाहरी किनारे के सभी कोने क्रम से चुनें। पहला बिंदु दोहराए बिना आकृति पूरी करें।',
  wall:'दीवार का आरंभ और अंत चुनें। एक ही भाग को दो बार न गिनें।',
  door:'हर दरवाज़े पर एक बार टैप करें।',window:'हर खिड़की पर एक बार टैप करें।'}[t]);
 render();
}
function draw(points,type,label,done){
 const size=Math.max(canvas.width/55,canvas.height/85,5);
 ctx.save();ctx.lineWidth=size*.17;ctx.strokeStyle=ctx.fillStyle=colors[type];
 ctx.beginPath();points.forEach(({x,y},i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
 if(done&&['room','outline'].includes(type)){
  ctx.closePath();ctx.globalAlpha=type==='room'?.14:.06;ctx.fill();ctx.globalAlpha=1;
 }
 ctx.stroke();
 for(const {x,y} of points){ctx.beginPath();ctx.arc(x,y,size*.25,0,Math.PI*2);ctx.fill()}
 if(label){
  let x=points.reduce((a,p)=>a+p.x,0)/points.length;
  let y=points.reduce((a,p)=>a+p.y,0)/points.length;
  if(type==='outline')y=Math.min(...points.map(p=>p.y))-size;
  if(['scale','wall'].includes(type))y-=size;
  ctx.font='bold '+size+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  const w=Math.min(canvas.width,ctx.measureText(label).width+size);
  x=Math.max(w/2,Math.min(canvas.width-w/2,x));y=Math.max(size,Math.min(canvas.height-size,y));
  ctx.fillRect(x-w/2,y-size*.8,w,size*1.6);ctx.fillStyle='white';ctx.fillText(label,x,y,w-size*.5);
 }
 ctx.restore();
}
function pair(parent,title,value){
 const row=document.createElement('div');row.className='pair';
 const text=document.createElement('span');text.textContent=title;
 const b=document.createElement('b');b.textContent=value;row.append(text,b);parent.append(row);return row;
}
function render(){
 if(!bg)return;
 ctx.drawImage(bg,0,0);
 $('summary').replaceChildren();$('entries').replaceChildren();
 for(const t of ['outline','room','wall','door','window']){
   pair($('summary'),t==='room'?'कमरे ('+count(t)+')':names[t],count(t)?fmt(sum(t))+' '+unit(t):'—');
 }
 const r=ratio();
 marks.forEach((m,i)=>{
  const type=m.type;
  const val=type==='scale'?m.feet+' फ़ुट':fmt(measure(m,r))+' '+unit(type);
  const title=m.name||names[type];
  draw(m.points,type,type==='door'?'D':type==='window'?'W':(type==='room'?title+' • ':'')+val,true);
  if(type==='scale')return;
  const row=pair($('entries'),title,val);
  const del=document.createElement('button');del.textContent='हटाएँ';del.onclick=()=>{marks.splice(i,1);render()};row.append(del);
 });
 if(pending.length)draw(pending,tool,'',false);
 $('scaleInfo').textContent=(r?'स्केल • '+scale().feet+' फ़ुट = '+fmt(dist(...scale().points))+' पिक्सेल':'स्केल सेट नहीं है')+'  /  चुने बिंदु '+pending.length+'  /  पेज '+page;
 $('use').disabled=!count('outline')||pending.length>0||!window.parent.applyDrawing;
 $('download').disabled=marks.length<2||pending.length>0;
 $('print').disabled=pending.length>0;
 $('finish').disabled=pending.length<3;
 $('undo').disabled=!pending.length&&!marks.length;
 $('cancel').disabled=!pending.length;
}
function commit(){
 const points=pending.slice();
 if(tool==='room'||tool==='outline'){
  if(points.length>3&&dist(points[0],points.at(-1))<2)points.pop();
  if(!valid(points)){tell('आकृति मान्य नहीं है। कम से कम तीन अलग कोने क्रम में चुनें। रेखाएँ आपस में न काटें।');return}
  if(tool==='outline'&&count('outline')){
    if(!confirm('पहले से बनी बाहरी सीमा बदलें?'))return;
    marks=marks.filter(m=>m.type!=='outline');
  }
 }
 if(tool==='wall'&&marks.some(m=>m.type==='wall'&&points.every(p=>m.points.some(q=>dist(p,q)<2)))){
   pending=[];render();tell('यह दीवार पहले गिनी गई है।');return;
 }
 if(tool==='scale'){
  if(!$('feet').valueAsNumber||!$('feet').checkValidity()){pending=[];render();tell('सही दूरी भरकर दोनों सिरे फिर चुनें।');return}
  if(scale()&&!confirm('नए स्केल पर सभी माप फिर से निकालें?')){pending=[];render();return}
  marks=marks.filter(m=>m.type!=='scale');
  marks.unshift({type:tool,points,feet:Number($('feet').value)});
  select('outline');return;
 }
 const name=tool==='room'?$('label').value.trim()||'कमरा '+(count('room')+1):'';
 marks.push({type:tool,points,name});pending=[];$('label').value='';
 if(tool==='outline')select('room');else render();
}
canvas.onclick=e=>{
 if(locked||!bg)return;
 const rect=canvas.getBoundingClientRect();
 const p={x:(e.clientX-rect.left)*canvas.width/rect.width,y:(e.clientY-rect.top)*canvas.height/rect.height};
 if(bg.dataset.demo){
   const nearest=bg.snap.find(q=>dist(q,p)<=12);
   if(nearest)Object.assign(p,nearest);
 }
 if(pending.length&&dist(pending.at(-1),p)<1)return;
 if(['door','window'].includes(tool)&&marks.some(m=>m.type===tool&&dist(m.points[0],p)<canvas.width/100)){
  tell('इस जगह वही निशान पहले से है।');return;
 }
 pending.push(p);
 if(['door','window'].includes(tool)||(['scale','wall'].includes(tool)&&pending.length===2))commit();
 else render();
};
for(const b of $('tools').children)b.onclick=()=>select(b.dataset.tool);
$('finish').onclick=commit;
$('undo').onclick=()=>{if(pending.length)pending.pop();else marks.pop();if(!scale())select('scale');else render()};
$('cancel').onclick=()=>select(tool);
$('zoom').onchange=()=>canvas.style.width=Number($('zoom').value)*100+'%';
$('use').onclick=()=>window.parent.applyDrawing(Number(sum('outline').toFixed(2)));
$('close').onclick=()=>window.parent.closeDrawing?window.parent.closeDrawing():history.back();
$('print').onclick=()=>window.print();
$('feet').max='100000';
$('feet').required=true;
$('download').onclick=()=>{
 const quote=x=>'"'+String(x).replace(/^[\s]*[=+@-]/,"'$&").replaceAll('"','""')+'"';
 const rows=[['पेज','मद','नाम','माप','इकाई'],...marks.map(m=>[page,names[m.type],m.name||'',m.type==='scale'?m.feet:measure(m,ratio()).toFixed(2),m.type==='scale'?'फ़ुट':unit(m.type)])];
 for(const t of ['room','wall','door','window'])rows.push([page,names[t]+' कुल','',sum(t).toFixed(2),unit(t)]);
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\uFEFF',rows.map(row=>row.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
 a.download='BuildWise-measurements-'+page+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
};
function paper(w,h){
 const c=document.createElement('canvas');c.width=Math.ceil(w);c.height=Math.ceil(h);
 const x=c.getContext('2d');x.fillStyle='white';x.fillRect(0,0,c.width,c.height);return c;
}
function present(c,doc=null,n=1){
 if(pdf&&pdf!==doc)pdf.destroy();
 bg=c;pdf=doc;page=n;
 canvas.width=c.width;canvas.height=c.height;
 $('work').hidden=false;$('pages').hidden=!pdf||pdf.numPages===1;$('page').replaceChildren();
 if(doc)for(let i=1;i<=doc.numPages;i++)$('page').add(new Option(i,i,false,i===n));
 $('zoom').value='1';$('zoom').onchange();$('label').value='';$('feet').value='10';
 marks=[];select('scale');
}
async function raster(doc,n){
 const p=await doc.getPage(n),raw=p.getViewport({scale:1});
 const viewport=p.getViewport({scale:2200/Math.max(raw.width,raw.height)});
 const c=paper(viewport.width,viewport.height);
 await p.render({canvasContext:c.getContext('2d'),viewport}).promise;p.cleanup();return c;
}
async function loading(fn){
 locked=true;$('work').inert=true;
 $('pick').disabled=$('demo').disabled=$('page').disabled=true;tell('नक्शा पढ़ रहे हैं…');
 try{await fn()}catch{
   $('page').value=page;tell('फ़ाइल नहीं खुली। सही JPG, PNG या बिना पासवर्ड की PDF चुनें। 15 MB, 24 मेगापिक्सेल और 60 पेज की सीमा है।');
 }finally{locked=false;$('work').inert=false;$('pick').disabled=$('demo').disabled=$('page').disabled=false}
}
$('pick').onclick=()=>$('file').click();
$('file').onchange=()=>{
 const file=$('file').files[0];$('file').value='';
 if(!file||!replaceOK())return;
 loading(async()=>{
  if(!file.size||file.size>15*1024*1024)throw Error();
  if(/\.pdf$/i.test(file.name)){
    const lib=await import('./pdf.min.mjs');
    lib.GlobalWorkerOptions.workerSrc=new URL('pdf.worker.min.mjs',location.href).href;
    const task=lib.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,maxImageSize:24000000});
    try{
      const doc=await task.promise;if(doc.numPages>60)throw Error();
      present(await raster(doc,1),doc);
    }catch(e){await task.destroy();throw e}
  }else{
    if(!/\.(jpe?g|png)$/i.test(file.name))throw Error();
    const img=await createImageBitmap(file);
    try{
      if(img.width*img.height>24000000)throw Error();
      const k=2200/Math.max(img.width,img.height);
      const c=paper(img.width*k,img.height*k);
      c.getContext('2d').drawImage(img,0,0,c.width,c.height);present(c);
    }finally{img.close()}
  }
 });
};
$('page').onchange=()=>{
 const n=Number($('page').value);
 if(!replaceOK()){$('page').value=page;return}
 loading(async()=>present(await raster(pdf,n),pdf,n));
};
$('demo').onclick=()=>{
 if(!replaceOK())return;
 const c=paper(1200,850),g=c.getContext('2d');
 g.strokeStyle='#e7eff3';g.lineWidth=1;
 for(let x=0;x<1200;x+=30){g.beginPath();g.moveTo(x,0);g.lineTo(x,850);g.stroke()}
 for(let y=0;y<850;y+=30){g.beginPath();g.moveTo(0,y);g.lineTo(1200,y);g.stroke()}
 const line=(x,y,X,Y,color='#28465c',w=10)=>{g.strokeStyle=color;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke()};
 g.strokeStyle='#28465c';g.lineWidth=10;g.strokeRect(150,120,900,600);
 line(600,120,600,720);line(600,420,1050,420);
 for(const [x,y] of [[300,120],[760,120],[760,720]]){
   line(x,y,x+110,y,'white',14);line(x,y-3,x+110,y-3,'#258ab8',3);line(x,y+3,x+110,y+3,'#258ab8',3);
 }
 for(const [x,y] of [[300,720],[680,420],[680,720]]){
   line(x,y,x+90,y,'white',14);line(x,y,x,y-90,'#946327',5);
   g.beginPath();g.arc(x,y,90,-Math.PI/2,0);g.lineWidth=2;g.stroke();
 }
 g.font='bold 25px sans-serif';g.fillStyle='#29445c';g.textAlign='center';
 for(const [x,y,t] of [[375,360,'15 × 20 ft'],[825,225,'15 × 10 ft'],[825,535,'15 × 10 ft'],[600,52,'30 ft × 20 ft  /  SAMPLE'],[300,830,'10 ft']])g.fillText(t,x,y);
 line(150,780,450,780,'#ca552a',5);
 for(const x of [150,450]){g.fillStyle='#ca552a';g.beginPath();g.arc(x,780,9,0,7);g.fill()}
 c.dataset.demo='true';
 c.snap=[[150,780],[450,780],[150,120],[600,120],[1050,120],[1050,420],[600,420],[600,720],[150,720],[1050,720]].map(([x,y])=>({x,y}));
 present(c);tell('अभ्यास • दूरी 10 फ़ुट रखें और नीचे नारंगी रेखा के दोनों बिंदु चुनें। फिर बाहरी सीमा के चार कोने चुनें।');
};
