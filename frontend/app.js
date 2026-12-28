
const $=id=>document.getElementById(id),v=id=>Number($(id).value),money=n=>'₹'+n.toLocaleString('en-IN',{maximumFractionDigits:2});
const mats=[['सीमेंट','बैग (50 kg)',.4,390,410,385],['सरिया','kg',3.5,62,65,64],['ईंट','नग',8,9,10,9],['बालू','घन फ़ुट',1.5,52,56,54],['गिट्टी','घन फ़ुट',1.2,62,66,60]];
const field=(id,t,n)=>'<label>'+t+'<input type="number" id="'+id+'" value="'+n+'"></label>';
for(const [i,[name,unit,q,r,a,b]] of mats.entries()){
 $('materials').insertAdjacentHTML('beforeend','<div class="mat"><b>'+name+'<br><small id="count'+i+'"></small></b>'+field('q'+i,unit,q)+field('r'+i,'स्थानीय भाव',r)+field('a'+i,'दर A',a)+field('b'+i,'दर B',b)+'<output id="sub'+i+'"></output></div>');
}
for(const x of ['a','b']){
 $('offers').insertAdjacentHTML('beforeend','<div><b>ठेकेदार '+x.toUpperCase()+'</b><div class="grid">'+field(x+'L','मज़दूरी ₹',x==='a'?310000:330000)+field(x+'O','अन्य व टैक्स ₹',355000)+field(x+'T','ढुलाई ₹',x==='a'?18000:21000)+'</div><b id="'+x+'sum"></b></div>');
}
const inputs=[...document.querySelectorAll('#plan input')],key='buildwise-phase1-v1';
for(const n of inputs){n.required=true;n.min=n.min||0;n.max=n.max||1000000000;n.step=n.id==='trips'?1:'any'}
let expenses=[],changed=false;
function calc(){
 const valid=inputs.every(n=>n.validity.valid);
 $('notice').textContent=valid?'':'कृपया सभी संख्याएँ सही भरें। खाली फ़ील्ड में ज़रूरत हो तो 0 डालें।';
 const paid=expenses.reduce((s,e)=>s+e.amount,0);
 $('paid').textContent='दर्ज खर्च  '+money(paid);
 $('tips').textContent=valid?(paid>v('budget')?'बजट से ज़्यादा खर्च ':'खर्च के बाद शेष बजट ')+money(Math.abs(v('budget')-paid)):'';
 if(!valid){document.querySelectorAll('.stats b,output,[id^=count],#plot,#freight,#matTotal,#asum,#bsum,#insight').forEach(n=>n.textContent='—');return false}
 const area=v('area'),f=$('mode').value==='factor'?area:1;
 $('plot').textContent='प्लॉट का क्षेत्रफल '+(v('width')*v('length')).toLocaleString('en-IN')+' वर्ग फ़ुट। अनुमान '+area+' वर्ग फ़ुट निर्मित क्षेत्र पर है।';
 let cost={a:0,b:0,r:0},diff={a:[],b:[]};
 mats.forEach(([name,unit],i)=>{
   let q=Number((v('q'+i)*f).toFixed(8));
   if(i===0||i===2)q=Math.ceil(q);
   $('count'+i).textContent=q.toLocaleString('en-IN',{maximumFractionDigits:6})+' '+unit;
   $('sub'+i).textContent=money(q*v('r'+i));
   for(const x of ['r','a','b']){
     cost[x]+=q*v(x+i);
     if(x!=='r')diff[x].push([name,q*(v(x+i)-v('r'+i))]);
   }
 });
 const t=v('trips')*v('fare'),base=cost.r+t+v('labour')+v('other'),reserve=base*v('extra')/100,total=base+reserve;
 $('total').textContent=money(total);$('rate').textContent=money(total/area);
 $('gap').textContent=money(Math.abs(v('budget')-total))+(total>v('budget')?' अधिक':' शेष');
 $('matTotal').textContent='स्थानीय सामग्री '+money(cost.r);$('freight').textContent='ढुलाई '+money(t)+' • गुंजाइश '+money(reserve);
 const lines=['स्थानीय कुल '+money(base)+' (गुंजाइश से पहले)'];
 for(const x of ['a','b']){
   cost[x]+=v(x+'L')+v(x+'O')+v(x+'T');
   $(x+'sum').textContent=money(cost[x]);
   diff[x].push(['मज़दूरी',v(x+'L')-v('labour')],['ढुलाई',v(x+'T')-t],['अन्य',v(x+'O')-v('other')]);
   const [m,d]=diff[x].sort((a,b)=>b[1]-a[1])[0];
   if(d>=.005)lines.push(x.toUpperCase()+' में सबसे बड़ा अतिरिक्त खर्च • '+m+' पर स्थानीय हिसाब से '+money(d)+' अधिक।');
 }
 const gap=cost.a-cost.b;
 lines.unshift(Math.abs(gap)<.005?'दोनों कोटेशन बराबर हैं।':(gap>0?'B':'A')+' का कोटेशन '+money(Math.abs(gap))+' कम है।');
 $('insight').textContent=lines.join('\n');return true;
}
function dirty(){resetVoice();invalidate();changed=true;$('status').textContent='बदलाव अभी सेव नहीं हुए हैं।';calc()}
function render(){
 $('expenses').replaceChildren();
 expenses.forEach((e,i)=>{
 const d=document.createElement('div');d.className='row';d.textContent=e.date+' • '+e.item+' • '+money(e.amount);
 const b=document.createElement('button');b.textContent='हटाएँ';b.onclick=()=>{if(confirm('यह खर्च हटाएँ?')){expenses.splice(i,1);render();dirty()}};d.append(b);$('expenses').append(d);
 });calc()
}
$('plan').oninput=dirty;
let previous='factor';
$('mode').onchange=()=>{
 if(previous===$('mode').value)return;
 if(!inputs.every(n=>n.validity.valid)){$('mode').value=previous;calc();return}
 const multiplier=previous==='factor'?v('area'):1/v('area');
 for(let i=0;i<mats.length;i++)$('q'+i).value=Number((v('q'+i)*multiplier).toPrecision(14));
 previous=$('mode').value;dirty();
};
$('date').value=new Date(Date.now()+19800000).toISOString().slice(0,10);
$('addExpense').onsubmit=e=>{e.preventDefault();if(!$('item').value.trim())return;expenses.push({date:$('date').value,item:$('item').value.trim(),amount:v('amount')});$('amount').value=$('item').value='';render();dirty()};
let id=null,rev=null,busy=false;
function tell(message){$('connection').textContent=message}
function showError(message){$('notice').textContent=message;$('notice').scrollIntoView({block:'center'})}
function active(label){
 $('delete').disabled=!id;
 $('active').textContent=id?'खुला प्रोजेक्ट • '+label+'  /  संस्करण '+rev:'नया बजट • '+label;
}
function body(){
 const name=$('name').value.trim();
 if(!name||!calc()||!$('target').validity.valid)throw Error('नाम और सभी आँकड़े सही भरें।');
 return {...progressData(),name,mode:previous,values:Object.fromEntries(inputs.map(n=>[n.id,n.value])),expenses};
}
async function api(url='',method='GET',data){
 const r=await fetch('/api/'+url,{method,headers:{'Content-Type':'application/json',...(account?{'X-BuildWise-User':account}:{})},body:JSON.stringify(data)});
 if(!r.ok){
  if(r.status===401&&account){lockScreen();throw Error('फिर से लॉग इन करें।')}
  if(url.startsWith('account/'))throw Error(({401:'लॉगिन नहीं हुआ। नाम, पासवर्ड और खाते की स्थिति जाँचें।',409:'यह नाम पहले से दर्ज है।',429:'पाँच मिनट बाद कोशिश करें।',422:'नाम या पासवर्ड का प्रारूप जाँचें।'})[r.status]||'खाते में बदलाव नहीं हुआ।');
  const e=await r.json().catch(()=>({}));
  if(e.detail==='duplicate')throw Error('इस नाम का प्रोजेक्ट है। दूसरा नाम दें।');
  if(r.status===409)throw Error('यह रिकॉर्ड दूसरे टैब में बदला या हटाया गया है। बदलाव की कॉपी सेव करें या प्रोजेक्ट फिर खोलें।');
  throw Error(r.status===404?'प्रोजेक्ट नहीं मिला। सूची के लिए पेज रीफ़्रेश करें।':'डेटा की जाँच करें। फ़ाइल या राशि अमान्य है।');
 }
 return await r.json();
}
async function run(fn){
 if(busy)return;
 busy=true;$('notice').textContent='';
 const locked=[...document.querySelectorAll('button,input,select')].filter(n=>!n.disabled);
 locked.forEach(n=>n.disabled=true);
 try{await fn()}catch(e){showError(e instanceof TypeError?'कनेक्शन नहीं मिला। Start.bat से सर्वर चलाएँ।':e.message)}
 finally{busy=false;locked.forEach(n=>n.disabled=false);$('delete').disabled=!id}
}
async function refresh(){
 const items=await api('projects');
 $('list').replaceChildren(new Option('प्रोजेक्ट चुनें',''));
 for(const p of items)$('list').add(new Option(p.name,p.id));
 $('list').value=id||'';tell(items.length+' प्रोजेक्ट • सर्वर जुड़ा है');await dashboard();
}
const canLeave=()=>!changed||confirm('बिना सेव किए बदलाव छोड़ें?');
function fill(plan,record=null){resetVoice();invalidate();setProgress(plan);
 if($("editor").hasAttribute("src"))$("editor").removeAttribute("src");
 for(const n of inputs)n.value=plan.values[n.id];
 previous=$('mode').value=plan.mode;
 expenses=plan.expenses.map(e=>({...e,amount:Number(e.amount)}));
 $('name').value=plan.name;$('item').value=$('amount').value='';
 id=record?.id??null;rev=record?.revision??null;
 $('list').value=id||'';
 changed=!id;render();
 active(id?plan.name:'सेव करने से पहले जाँचें');
 $('status').textContent=id?'सेव किया प्रोजेक्ट खुल गया।':'बजट को नाम देकर सेव करें।';
}
$('name').oninput=dirty;
$('save').onclick=()=>{
 if(!calc()||!$('name').value.trim()||!$('target').validity.valid)return showError('नाम और सभी आँकड़े जाँचें।');
 const data=body();
 run(async()=>{
  const r=await api(id?'projects/'+id:'projects',id?'PUT':'POST',id?{...data,revision:rev}:data);
  id=r.id;rev=r.revision;changed=false;active(data.name);
  $('status').textContent='सेव हुआ • अनुमान '+money(+r.summary.estimate)+' • दर्ज खर्च '+money(+r.summary.paid);
  await refresh();
 });
};
$('open').onclick=()=>{
 if(!$('list').value)return showError('सूची से कोई प्रोजेक्ट चुनें।');
 if(canLeave())run(async()=>{const r=await api('projects/'+$('list').value);fill(r.plan,r)});
};
$('reset').onclick=()=>{
 if(canLeave())fill({name:'',mode:'factor',expenses:[],values:Object.fromEntries(inputs.map(n=>[n.id,n.defaultValue]))});
};
$('copy').onclick=()=>{
 id=rev=null;$('list').value='';$('name').value=$('name').value.slice(0,60)+' कॉपी';
 active('कॉपी को नया नाम दें और सेव करें');dirty();$('name').focus();
};
$('delete').onclick=()=>{
 if(id&&confirm($('active').textContent+' को उसके सभी खर्चों सहित हमेशा के लिए हटाएँ?')){
  run(async()=>{await api('projects/'+id+'?revision='+rev,'DELETE');changed=false;$('reset').onclick();changed=false;await refresh();tell('प्रोजेक्ट हटा दिया गया।')});
 }
};
$('print').onclick=()=>{if(calc()){$('printed').textContent=$('name').value;window.print()}};
$('export').onclick=()=>{
 try{
 const data=body(),link=document.createElement('a');
 link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
 link.download='BuildWise-'+data.name.replace(/[^\p{L}\p{M}\p{N}_-]/gu,'_')+'.json';
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000);
 }catch(e){showError(e.message)}
};
$('import').onclick=()=>$('file').click();
$('file').onchange=()=>{
 const file=$('file').files[0];$('file').value='';
 if(!file||!canLeave())return;
 run(async()=>{
  if(file.size>3000000)throw Error('3 MB तक की JSON फ़ाइल चुनें।');
  let p;
  try{p=JSON.parse(await file.text())}catch{throw Error('JSON नहीं पढ़ सके।')}
  if(Array.isArray(p?.inputs)&&p.inputs.length===inputs.length)
   p={name:'Phase 1 बजट',mode:p.mode,values:Object.fromEntries(inputs.map((n,i)=>[n.id,p.inputs[i]])),expenses:p.expenses};
  const checked=await api('estimate','POST',p);
  fill(checked.plan);tell('आयात हुआ • नया नाम देकर सेव करें');
 });
};
window.addEventListener('beforeunload',e=>{if(changed){e.preventDefault();e.returnValue=''}});
render();

$('launch').onclick=()=>{
 if(!$('editor').hasAttribute('src'))$('editor').src='/assets/drawing/index.html';
 $('studio').showModal();
};
function closeDrawing(){$('studio').close()}
function applyDrawing(area){
 if(!Number.isFinite(area)||area<.01||area>1e9)return;
 const fixed=$('mode').value==='fixed';
 if(!confirm('“'+$('name').value+'” में सभी मंज़िलों का क्षेत्र '+$('area').value+' से बदलकर '+area+' वर्ग फ़ुट करें? '+(fixed?'कुल मात्रा मोड में सामग्री की मात्रा नहीं बदलेगी।':'प्रति वर्ग फ़ुट की दर से सामग्री की मात्रा भी बदलेगी।')))return;
 $('area').value=area;dirty();closeDrawing();
 $('area').scrollIntoView({block:'center'});
}

function clearQuote(){$('quoteFrame').removeAttribute('src')}
$('quoteDialog').addEventListener('close',clearQuote);
$('quoteOpen').onclick=()=>{
 if(!calc())return showError('पहले बजट के आँकड़े ठीक करें।');
 $('quoteFrame').src='/assets/quote/index.html';
 $('quoteDialog').showModal();
};
function quoteContext(){
 const multiplier=$('mode').value==='factor'?v('area'):1;
 return mats.map(([name,unit],i)=>{
   const qty=Number((v('q'+i)*multiplier).toFixed(8));
   return {name,unit,qty:[0,2].includes(i)?Math.ceil(qty):qty,local:v('r'+i),a:v('a'+i),b:v('b'+i)};
 });
}
function importRates(target,rows){
 if(!['a','b'].includes(target)||!rows.length||!rows.every(({i,rate})=>Number.isInteger(i)&&i>=0&&i<5&&Number.isFinite(rate)&&rate>0&&rate<=1e9))return;
 const lines=rows.map(({i,rate})=>mats[i][0]+' • '+money(v(target+i))+' → '+money(rate));
 if(!confirm('ठेकेदार '+target.toUpperCase()+' की ये दरें बदलें?\n'+lines.join('\n')+'\nमात्रा और बाकी दरें पहले जैसी रहेंगी।'))return;
 for(const {i,rate} of rows)$(target+i).value=rate;
 dirty();$('quoteDialog').close();$('materials').scrollIntoView({block:'center'});
}
