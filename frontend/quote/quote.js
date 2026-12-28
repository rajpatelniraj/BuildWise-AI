'use strict';
const $=id=>document.getElementById(id);
const data=parent.quoteContext();
const money=n=>'₹'+Number(n).toLocaleString('en-IN',{maximumFractionDigits:2});
const base=new URL('vendor/',location.href).href;
let busy=false,worker=null,closed=false;
const statusMsg=t=>$('status').textContent=t;
function add(root,tag,text='',cls=''){
 const el=document.createElement(tag);el.textContent=text;el.className=cls;root.append(el);return el;
}
const fields=data.map((row,i)=>{
 const line=add($('items'),'div','','line');
 
 const mat=add(line,'div');add(mat,'b',row.name);add(mat,'small',row.qty.toLocaleString('en-IN',{maximumFractionDigits:6})+' '+row.unit);
 const local=add(line,'div');add(local,'small','स्थानीय / इकाई');add(local,'b',money(row.local));
 const input=add(line,'label','बिल की दर ₹');const rate=add(input,'input');
 rate.type='number';rate.min='.01';rate.step='.01';rate.max='1000000000';rate.required=true;rate.id='price'+i;
 const subtotal=add(mat,'small');const delta=add(line,'div');const hint=add(delta,'small');const amount=add(delta,'b');
 const select=add(line,'label');const check=add(select,'input');check.type='checkbox';check.id='ok'+i;select.append(' जाँचा');
 rate.oninput=()=>{check.checked=false;refresh()};check.onchange=refresh;
 return {line,rate,check,hint,amount,subtotal,reason:''};
});
function selected(){
 return fields.flatMap(({rate,check},i)=>check.checked&&rate.validity.valid?[{...data[i],rate:Number(rate.value),i}]:[]);
}
function refresh(){
 fields.forEach(({line,check,rate,hint,amount,subtotal,reason},i)=>{
  const {local,qty}=data[i];
  check.disabled=busy||!rate.validity.valid;
  if(check.disabled)check.checked=false;
  line.classList.toggle('checked',check.checked);
  subtotal.textContent=rate.validity.valid?'बिल का हिसाब '+money(Number(rate.value)*qty):'';
  const diff=(Number(rate.value)-local)*qty;
  hint.textContent=rate.validity.valid?(local>0&&qty>0?'मात्रा पर अंतर':'स्थानीय दर या मात्रा शून्य'):rate.value?'सही दर भरें':reason||'दर भरें';
  amount.textContent=rate.validity.valid&&qty>0&&local>0?money(Math.abs(diff))+(diff>0?' अधिक':diff<0?' कम':' बराबर'):'—';
  amount.className=diff>0?'over':'';
 });
 const rows=selected(),valid=rows.filter(r=>r.qty>0&&r.local>0);
 const {quote,local,higher,net}=comparison(valid);
 $('summary').replaceChildren();
 for(const [label,value] of [['चुनी दरों पर कुल',quote],['स्थानीय कुल',local],[net<0?'शुद्ध कमी':'शुद्ध बढ़ोतरी',Math.abs(net)],['संभावित बचत',higher]]){
  const div=add($('summary'),'div',label);add(div,'b',valid.length?money(value):'—');
 }
 $('title').textContent='ठेकेदार '+$('target').value.toUpperCase()+' • '+valid.length+' सामग्री की तुलना';
 $('explain').textContent=(valid.length?'संभावित बचत केवल महँगी मदों को स्थानीय भाव पर लेने का अंतर है। शुद्ध अंतर में सस्ती मदें भी शामिल हैं।':'तुलना के लिए दर जाँचकर टिक करें।')+
 (rows.length>valid.length?' शून्य मात्रा या स्थानीय भाव वाली मदें कुल और PDF तुलना से बाहर हैं।':'');
 $('apply').disabled=busy||!rows.length;$('print').disabled=busy||!valid.length||valid.length!==rows.length;
 if(rows.length>valid.length)$('explain').textContent+=' PDF के लिए उन मदों से टिक हटाएँ।';
}
function parse(){
 const results=parseQuote($('text').value);
 fields.forEach((f,i)=>{
   f.rate.value=results[i].rate;f.reason=results[i].reason;f.check.checked=false;
 });
 statusMsg(results.filter(r=>r.rate).length+' दरें मिलीं। यूनिट और दर जाँचें। छूटी हुई दरें हाथ से भरें।');refresh();
}
$('target').onchange=refresh;
$('parse').onclick=parse;
$('apply').onclick=()=>parent.importRates($('target').value,selected());
$('print').onclick=()=>window.print();
$('close').onclick=()=>parent.document.getElementById('quoteDialog').close();
$('choose').onclick=()=>$('file').click();
$('file').onchange=()=>{const file=$('file').files[0];$('file').value='';if(file)scan(file)};
$('demo').onclick=()=>scan(null);
function paper(w,h){
 const c=document.createElement('canvas');c.width=Math.ceil(w);c.height=Math.ceil(h);
 const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);return c;
}
function sample(){
 const c=paper(1550,720),g=c.getContext('2d');g.fillStyle='#101010';g.font='50px Arial, sans-serif';
 ['SAMPLE QUOTATION','Cement bag Rate 425','Steel kg Rate 65','Bricks pcs Rate 8','Sand cft Rate 55','Gitti cft Rate 60'].forEach((line,i)=>g.fillText(line,72,96+105*i));return c;
}
async function recognize(c,n){
 statusMsg('पेज '+n+' • OCR जारी है…');
 if(!worker)worker=await Tesseract.createWorker($('lang').value.split('+'),1,{
  workerPath:base+'worker.min.js',corePath:base+'tesseract-core-lstm.wasm.js',
  langPath:base.slice(0,-1),cacheMethod:'none',workerBlobURL:false
 });
 if(closed){worker.terminate();throw Error()}
 await worker.setParameters({tessedit_pageseg_mode:'6'});
 const result=await worker.recognize(c);
 c.width=c.height=1;
 return result.data.text;
}
async function readPDF(file){
 const lib=await import('../drawing/pdf.min.mjs');
 lib.GlobalWorkerOptions.workerSrc=new URL('../drawing/pdf.worker.min.mjs',location.href).href;
 const task=lib.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,maxImageSize:24000000});
 try{
  const doc=await task.promise;
  if(doc.numPages>5)throw Error();
  const out=[];
  for(let n=1;n<=doc.numPages;n++){
   const page=await doc.getPage(n);
   const content=await page.getTextContent();
   let text='',y=null;
   for(const part of content.items){
    if(!part.str)continue;
    if(y!==null&&Math.abs(part.transform[5]-y)>3)text+='\n';
    text+=part.str+' ';y=part.transform[5];if(part.hasEOL)text+='\n';
   }
   if(!parseQuote(text).some(r=>r.rate)){
    const raw=page.getViewport({scale:1}),view=page.getViewport({scale:2050/Math.max(raw.width,raw.height)});
    const c=paper(view.width,view.height);
    await page.render({canvasContext:c.getContext('2d'),viewport:view}).promise;
    text=await recognize(c,n);
   }
   out.push('--- '+n+' ---\n'+text);page.cleanup();
  }
  return out.join('\n');
 }finally{await task.destroy()}
}
async function scan(file){
 if(busy)return;
 busy=true;$('text').value='';$('edit').open=false;
 fields.forEach(f=>{f.rate.value='';f.reason='';f.check.checked=false});
 const controls=['choose','demo','lang','parse','text'].map($).concat(fields.map(f=>f.rate));
 controls.forEach(n=>n.disabled=true);
 refresh();statusMsg('फ़ाइल पढ़ रहे हैं…');
 let success=false;
 try{
  let text;
  if(!file)text=await recognize(sample(),1);
  else if(!file.size||file.size>12*1024*1024)throw Error();
  else if(/\.pdf$/i.test(file.name))text=await readPDF(file);
  else{
   if(!/\.(png|jpe?g)$/i.test(file.name))throw Error();
   const img=await createImageBitmap(file);
   try{
    if(img.width*img.height>24000000)throw Error();
    const k=Math.min(2,2050/Math.max(img.width,img.height)),c=paper(img.width*k,img.height*k);
    c.getContext('2d').drawImage(img,0,0,c.width,c.height);
    text=await recognize(c,1);
   }finally{img.close()}
  }
  $('text').value=text;success=true;
 }catch{statusMsg('फ़ाइल नहीं पढ़ सके। साफ़ फोटो या बिना पासवर्ड की PDF चुनें, या टेक्स्ट पेस्ट करें।')}
 finally{worker?.terminate();worker=null;busy=false;controls.forEach(n=>n.disabled=false);if(success)parse();else refresh()}
}
$('text').oninput=()=>{
 fields.forEach(f=>{f.rate.value='';f.reason='';f.check.checked=false});
 refresh();statusMsg('बदले हुए पाठ से दरें निकालने के लिए “टेक्स्ट से फिर पढ़ें” दबाएँ।');
};
window.addEventListener('pagehide',()=>{closed=true;worker?.terminate()});
refresh();
document.querySelector('main').inert=false;
