'use strict';
let account='',adminRole=false,registration=false;
const bus=typeof BroadcastChannel==='function'?new BroadcastChannel('buildwise-auth-v7'):null;
const steps={site:'जगह की तैयारी',foundation:'नींव',structure:'ढाँचा',walls:'दीवारें',roof:'छत',plumbing:'प्लंबिंग',electrical:'बिजली',finishing:'फिनिशिंग'};
function node(root,tag,text,cls=''){
 const n=document.createElement(tag);n.className=cls;n.textContent=text;root.append(n);return n;
}
for(const [k,label] of Object.entries(steps)){
 const box=node($('stages'),'label','');
 const n=node(box,'input','');n.type='checkbox';n.value=k;box.append(label);
}
const boxes=[...$('stages').querySelectorAll('input')];
function progressData(){
 return {done:boxes.filter(n=>n.checked).map(n=>n.value),target:$('target').value||null,note:$('note').value};
}
function dueText(d,completed){
 if(completed===8)return 'सभी चरण पूरे';
 if(!d)return 'तारीख तय नहीं';
 const left=Math.round((Date.parse(d)-Date.parse(new Date(Date.now()+19800000).toISOString().slice(0,10)))/86400000);
 return left===0?'आज तय तारीख है':left>0?left+' दिन बाकी':-left+' दिन की देरी';
}
function showProgress(){
 const {done,target}=progressData();
 $('doneCount').textContent=done.length+' / 8 चरण • '+done.length*12.5+'%';
 $('bar').value=done.length;
 $('due').textContent=dueText(target,done.length);
 $('due').className=$('due').textContent.includes('देरी')?'late':'';
}
function setProgress(plan){
 for(const n of boxes)n.checked=(plan.done||[]).includes(n.value);
 $('target').value=plan.target||'';$('note').value=plan.note||'';showProgress();
}
$('tracking').oninput=()=>{showProgress();dirty()};
function lockScreen(){
 changed=false;account='';resetVoice();$('workspace').hidden=$('actions').hidden=true;
 location.reload();
}
async function dashboard(){
 const projects=await api('dashboard');
 $('myProjects').replaceChildren();
 $('savedCount').textContent=projects.length;
 $('budgets').textContent=money(projects.reduce((n,p)=>n+Number(p.budget),0));
 $('payments').textContent=money(projects.reduce((n,p)=>n+Number(p.paid),0));
 for(const p of projects){
  const row=node($('myProjects'),'div','','row');
  node(row,'b',p.name);node(row,'span',p.completed+'/8 चरण • '+dueText(p.target,p.completed));
  const rem=p.budget-p.paid;
  node(row,'span',money(Math.abs(rem))+(rem<0?' अधिक':' शेष'),rem<0?'late':'');
  node(row,'button','खोलें').onclick=()=>{$('list').value=p.id;$('open').click()};
 }
 $('users').replaceChildren();$('admin').hidden=!adminRole;
 if(adminRole){
  for(const u of await api('account/admin/users')){
   const row=node($('users'),'div','','row');
   node(row,'b',u.username+' • '+(u.admin?'एडमिन':u.active?'सक्रिय':'रोका हुआ'));
   if(!u.admin)node(row,'button',u.active?'खाता रोकें':'फिर चालू करें').onclick=()=>{
    if(confirm(u.username+' का खाता '+(u.active?'रोकें?':'चालू करें?')))run(async()=>{
     await api('account/admin/users/'+u.id,'PATCH',{active:!u.active});await dashboard();
    });
   };
  }
 }
}
async function enterWorkspace(){
 const me=await api('account/me');
 account=me.username;adminRole=me.admin;$('identity').textContent='@'+account;
 $('auth').hidden=true;$('actions').hidden=$('workspace').hidden=false;
 await run(refresh);
}
$('switch').onclick=()=>{
 registration=!registration;$('pass').value='';$('pass').autocomplete=registration?'new-password':'current-password';
 $('heading').textContent=$('submit').textContent=registration?'खाता बनाएँ':'लॉग इन करें';
 $('switch').textContent=registration?'पहले से खाता है? लॉग इन करें':'नया खाता बनाएँ';
 $('error').textContent='';
};
$('signin').onsubmit=async e=>{
 e.preventDefault();$('submit').disabled=true;$('error').textContent='';
 try{
  await api('account/'+(registration?'register':'login'),'POST',{username:$('user').value,password:$('pass').value});
  bus?.postMessage('changed');await enterWorkspace();
 }catch(e){$('error').textContent=e.message}
 finally{$('pass').value='';$('submit').disabled=false}
};
$('logout').onclick=async()=>{
 if(!canLeave())return;
 try{await api('account/logout','POST');bus?.postMessage('changed');lockScreen()}
 catch{showError('लॉग आउट नहीं हुआ। सर्वर जाँचें।')}
};
$('sync').onclick=()=>run(refresh);
if(bus)bus.onmessage=lockScreen;
window.addEventListener('pageshow',e=>{if(e.persisted)lockScreen()});
document.addEventListener('visibilitychange',()=>{if(account&&!document.hidden)api('account/me').catch(()=>{})});
setProgress({});
enterWorkspace().catch(()=>{$('auth').hidden=false});
