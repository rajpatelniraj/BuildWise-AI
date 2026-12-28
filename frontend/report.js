let version=0;
function invalidate(){
 version++;
 if(!$('report').hidden||$('analyze').disabled)$('progress').textContent='आँकड़े बदल गए हैं। नई जाँच चलाएँ।';
 $('report').hidden=true;$('analyze').disabled=false;
}
function addText(root,tag,text,cls=''){
 const n=document.createElement(tag);n.textContent=text;n.className=cls;root.append(n);return n;
}
function card(title,headline){
 const n=addText($('cards'),'article','');
 addText(n,'h3',title);addText(n,'b',headline);return n;
}
function pair(n,name,value){
 const line=addText(n,'div','','pair');
 addText(line,'span',name);addText(line,'span',value);
}
const rupees=n=>money(Number(n));
const relative=n=>+n===0?'बराबर':rupees(Math.abs(n))+(n>0?' अधिक':' कम');
function displayReport(r,name){
 const {materials:m,budget:b,offers:o,freight:f,spending:s}=r;
 $('reportTitle').textContent=name+' • जाँच रिपोर्ट';
 $('cards').replaceChildren();
 const alerts=[];
 if(s.left<0)alerts.push('दर्ज खर्च बजट से '+rupees(-s.left)+' ऊपर है। नए भुगतान से पहले खर्च जाँचें।');
 if(b.gap<0)alerts.push('अनुमान बजट से '+rupees(-b.gap)+' अधिक है। बड़ी मदों पर नए कोटेशन लें।');
 if(s.above_estimate>0)alerts.push('दर्ज भुगतान अनुमान से '+rupees(s.above_estimate)+' ज़्यादा है।');
 const missing=m.rows.filter(x=>x.check).map(x=>x.name);
 if(missing.length)alerts.push('शून्य दर जाँचें • '+missing.join(', '));
 if(f.check)alerts.push('किसी विकल्प में ढुलाई शून्य है। पुष्टि करें कि भाड़ा शामिल है।');
 $('priority').textContent=alerts.join('\n')||'दर्ज खर्च और स्थानीय अनुमान बजट के अंदर हैं। बाकी खर्च और कोटेशन की शर्तें जाँचें।';
 $('priority').className=alerts.length?'warn':'';
 let n=card('01 / सामग्री',rupees(m.total));
 for(const row of m.rows)pair(n,row.name+' • '+Number(row.qty).toLocaleString('en-IN',{maximumFractionDigits:6})+' '+row.unit,rupees(row.cost));
 n=card('02 / बजट',rupees(b.total));
 pair(n,'गुंजाइश से पहले',rupees(b.base));pair(n,'अतिरिक्त गुंजाइश',rupees(b.reserve));
 pair(n,'तय बजट',rupees(b.limit));pair(n,b.gap<0?'कमी':'अनुमान के बाद शेष',rupees(Math.abs(b.gap)));
 n=card('03 / ठेकेदार',+o.spread===0?'दोनों कोटेशन बराबर हैं':(Number(o.rows[0].total)<Number(o.rows[1].total)?'A':'B')+' का कुल '+rupees(o.spread)+' कम है');
 addText(n,'p','स्थानीय तुलना में अतिरिक्त गुंजाइश शामिल नहीं है।');
 for(const row of o.rows){
   pair(n,row.label+' • '+rupees(row.total),'स्थानीय कुल से '+relative(row.difference));
   addText(n,'p',row.increases.length?'अधिक खर्च • '+row.increases.map(x=>x.name+' '+rupees(x.amount)).join(', '):'कोई मद स्थानीय लागत से अधिक नहीं है।',row.increases.length?'alert':'');
 }
 n=card('04 / ढुलाई','सबसे कम • '+f.lowest.join(' और '));
 pair(n,f.trips+' ट्रिप × '+rupees(f.fare),rupees(f.costs['स्थानीय']));
 pair(n,'ठेकेदार A',rupees(f.costs.A));pair(n,'ठेकेदार B',rupees(f.costs.B));pair(n,'अधिकतम और न्यूनतम का अंतर',rupees(f.spread));
 n=card('05 / खर्च',rupees(s.paid)+' दर्ज');
 pair(n,'भुगतान की एंट्री',s.count);pair(n,'बजट का उपयोग',s.percent===null?'बजट शून्य है':Number(s.percent).toFixed(1)+'%');
 pair(n,s.left<0?'बजट के ऊपर':'भुगतान के बाद शेष',rupees(Math.abs(s.left)));
 addText(n,'p','दर्ज खर्च को अनुमान में दोबारा नहीं जोड़ा गया है।');
 $('report').hidden=false;
}
$('analyze').onclick=async()=>{
 const token=++version;
 $('report').hidden=true;$('analyze').disabled=true;
 $('progress').textContent='जाँच जारी है…';
 try{
   const data=body();
   const result=await api('analyze','POST',data);
   if(token!==version)return;
   displayReport(result,data.name);
   $('progress').textContent='5 जाँच पूरी हुईं • '+new Date().toLocaleString('hi-IN');
   $('agents').scrollIntoView({block:'start'});
 }catch(e){if(token===version)$('progress').textContent=e instanceof TypeError?'सर्वर जाँचें और फिर कोशिश करें।':e.message}
 finally{if(token===version)$('analyze').disabled=false}
};
$('reportPDF').onclick=()=>{document.body.classList.add('reportOnly');window.print()};
window.addEventListener('afterprint',()=>document.body.classList.remove('reportOnly'));
