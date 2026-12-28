'use strict';
let resetVoice;
(()=>{
 const recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
 const synth=window.speechSynthesis;
 let active=null,timer,talk=null,pending=null;
 const bho=()=>$('dialect').value==='bho';
 const say=(h,b)=>bho()?b:h;
 const info=s=>$('voiceStatus').textContent=s;
 const today=()=>new Date(Date.now()+19800000).toISOString().slice(0,10);
 function silence(){
  if(talk){talk=null;synth?.cancel()}
  $('playState').textContent='';$('silence').hidden=true;
 }
 function stop(){
  const r=active;active=null;clearTimeout(timer);
  if(r)try{r.abort()}catch{}
  $('heard').readOnly=false;$('check').disabled=false;
  $('mic').textContent=say('माइक शुरू करें','बोलीं');
  $('mic').setAttribute('aria-pressed','false');
 }
 function discard(){
  silence();pending=null;$('voiceBox').hidden=true;$('change').hidden=true;
  $('answer').textContent='';$('voiceBox').classList.remove('pending');
 }
 resetVoice=()=>{
  stop();discard();$('heard').value='';
  info(!recognition?'माइक से लिखना उपलब्ध नहीं है। लिखें या उदाहरण चुनें।':say('एक बार में एक सवाल पूछें। बदलाव के लिए पुष्टि ज़रूरी है।','माइक हिंदी में सुनेला। बदलला से पहिले रकम जाँच लीं।'));
 };
 function setup(){
  resetVoice();
  $('mic').disabled=!recognition;
  $('check').textContent=say('जाँचें','देखीं');
  $('speak').textContent=say('जवाब सुनें','जवाब सुनीं');
  $('accept').textContent=say('पुष्टि करें','हाँ, लागू करीं');
  $('samples').replaceChildren();
  const prompts=bho()?['बजट में केतना बाकी बा','सीमेंट के भाव बताईं','सरिया के दाम 65 कर दीं','बालू पर 2000 खर्च भइल']:
   ['कुल लागत कितनी है','कितना बजट बचा है','कौन सा ठेकेदार सस्ता है','सीमेंट का भाव 420 करो','ईंट पर 2500 खर्च जोड़ो'];
  for(const text of prompts){
   const b=document.createElement('button');b.textContent=text;
   b.onclick=()=>{stop();$('heard').value=text;answer()};$('samples').append(b);
  }
 }
 function show(msg){
  $('answer').textContent=msg;$('voiceBox').hidden=false;
  $('voiceBox').classList.toggle('pending',!!pending);
  $('change').hidden=!pending;
  info(pending?say('अभी बदलाव नहीं हुआ है। रकम और इकाई जाँचें।','अभी बदलाव नइखे भइल। रकम जाँच लीं।'):say('मौजूदा बजट का जवाब','अभी के बजट के हिसाब'));
 }
 function answer(){
  if(active||busy)return;
  discard();
  const c=command($('heard').value);
  if(c.kind==='private'){$('heard').value='';show('केवल निर्माण खर्च या बजट का सवाल पूछें।');return}
  if(!calc()){show('पहले बजट में खाली या गलत आँकड़े ठीक करें।');return}
  const paid=expenses.reduce((sum,e)=>sum+e.amount,0);
  const left=v('budget')-paid;
  const item=c.i===undefined?null:quoteContext()[c.i];
  const label=item?.name||c.label;
  const project=$('name').value.trim()||'नया बजट';
  const unit=item?.unit;
  switch(c.kind){
   case 'budget':return show(say('तय बजट ','तय बजट बा ')+money(v('budget'))+'।');
   case 'paid':return show(say('अब तक दर्ज भुगतान ','अब ले दर्ज भुगतान बा ')+money(paid)+'।');
   case 'balance':return show(say('दर्ज भुगतान के बाद ','दर्ज खर्च के बाद ')+money(Math.abs(left))+(left<0?say(' बजट से ज़्यादा खर्च हुए।',' बजट से जादे खरचा भइल।'):say(' बचे हैं।',' बाकी बा।')));
   case 'estimate':return show(say('गुंजाइश सहित अनुमानित लागत ','गुंजाइश मिला के लागत बा ')+$('total').textContent+'। '+say('दर्ज भुगतान ','दर्ज खर्च ')+money(paid)+'।');
   case 'offers':return show($('insight').textContent.split('\n')[0]+say(' दोनों के काम और शर्तें मिलाएँ।',' दुनो के काम आ शर्त मिला लीं।'));
   case 'local':return show(label+say(' का स्थानीय भाव ',' के दाम बा ')+money(item.local)+' प्रति '+unit+'।');
   case 'qty':return show(label+say(' की अनुमानित मात्रा ',' के मात्रा बा ')+item.qty.toLocaleString('en-IN',{maximumFractionDigits:4})+' '+unit+'।');
   case 'rate':
    if(c.value===item.local)return show('यह भाव पहले से दर्ज है।');
    pending=c;
    return show(project+' • '+label+' / '+unit+'\n'+say('स्थानीय भाव ','स्थानीय दाम ')+money(item.local)+' से '+money(c.value)+say(' करें?',' करीं?'));
   case 'expense':
    if(expenses.length>=3000)return show('इस प्रोजेक्ट में 3,000 खर्च पहले से हैं।');
    pending={...c,label,date:today()};
    return show(project+' • '+today().split('-').reverse().join('/')+'\n'+label+say(' का खर्च ',' पर खरचा ')+money(c.value)+say(' जोड़ें?',' जोड़ीं?')+
     (expenses.some(e=>e.item===label&&e.date===today()&&e.amount===c.value)?' इसी तारीख पर ऐसा खर्च पहले से है।':''));
   default:return show(say('एक मद और एक राशि बोलें। जैसे “सीमेंट का भाव 420 करो” या “मज़दूरी पर 500 खर्च जोड़ो”।','एक मद आ एक रकम बोलीं। जइसे “बालू पर 2000 खर्च भइल”।'));
  }
 }
 $('accept').onclick=()=>{
  if(!pending||busy)return;
  const c=pending;
  if(c.date&&today()!==c.date){resetVoice();info('दिन बदल गया है। खर्च दोबारा जाँचें।');return}
  pending=null;
  if(c.kind==='rate')$('r'+c.i).value=String(c.value);
  else {expenses.push({date:c.date,item:c.label,amount:c.value});render()}
  dirty();
  show((c.kind==='rate'?mats[c.i][0]+' • '+money(c.value)+' प्रति '+mats[c.i][1]:c.label+' • '+money(c.value))+
   say(' लागू हुआ। डेटाबेस में रखने के लिए ऊपर सेव करें।',' लागू भइल। ऊपर सेव करें दबाईं।'));
 };
 $('reject').onclick=()=>{resetVoice();info('बदलाव रद्द हुआ।')};
 $('dialect').onchange=setup;
 $('heard').oninput=()=>{discard();info('शब्द और रकम जाँचकर बटन दबाएँ।')};
 $('heard').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)answer()};
 $('check').onclick=answer;
 $('mic').onclick=()=>{
  if(active){stop();info('माइक बंद है।');return}
  discard();$('heard').value='';
  try{
   const r=new recognition();active=r;r.lang='hi-IN';r.continuous=false;r.interimResults=false;
   $('mic').textContent='माइक रोकें';$('mic').setAttribute('aria-pressed','true');$('heard').readOnly=true;$('check').disabled=true;
   info('माइक की अनुमति दें।');
   r.onstart=()=>{if(r===active)info(say('सुन रहा हूँ…','सुनत बानी…'))};
   r.onresult=e=>{
    if(active!==r)return;
    const value=e.results[0][0].transcript.trim();stop();
    if(value.length>160){info('छोटा सवाल बोलें।');return}
    $('heard').value=value;info(say('शब्द मिलाएँ और जाँचें दबाएँ।','लिखल बात मिला के देखीं दबाईं।'));$('heard').focus();
   };
   r.onerror=e=>{
    if(active!==r)return;stop();
    info(({'not-allowed':'माइक की अनुमति नहीं मिली।',network:'आवाज़ सेवा तक पहुँच नहीं मिली।','audio-capture':'माइक नहीं मिला।'}[e.error]||'बात समझ नहीं आई।')+' लिखें या उदाहरण चुनें।');
   };
   r.onend=()=>{if(active===r){stop();info('आवाज़ नहीं मिली। फिर कोशिश करें।')}};
   timer=setTimeout(()=>{if(active===r){stop();info('माइक का समय पूरा हुआ।')}},20000);
   r.start();
  }catch{stop();info('माइक शुरू नहीं हुआ। लिखकर पूछें।')}
 };
 $('speak').onclick=()=>{
  silence();
  const status=$('playState');
  const fail=()=>{status.textContent='आवाज़ नहीं चली। डिवाइस की हिंदी आवाज़ जाँचें।';$('silence').hidden=true};
  try{
   const u=new SpeechSynthesisUtterance((pending?$('answer').textContent.split('\n').slice(1).join(' '):$('answer').textContent).replace(/₹([0-9,.]+)/g,(_,n)=>n.replaceAll(',','')+' रुपये').replace(/kg/g,'किलोग्राम'));
   const find=code=>synth.getVoices().find(v=>v.lang.toLowerCase().split(/[-_]/)[0]===code);
   const native=bho()&&find('bho'),voice=native||find('hi');
   if(voice)u.voice=voice;
   u.lang=voice?.lang||'hi-IN';u.rate=.92;talk=u;
   status.textContent=bho()&&!native?'भोजपुरी पाठ हिंदी आवाज़ में पढ़ने की कोशिश हो रही है।':'आवाज़ शुरू हो रही है…';
   u.onend=()=>{if(talk===u)silence()};
   u.onerror=()=>{if(talk===u)fail()};
   $('silence').hidden=false;synth.speak(u);
  }catch{fail()}
 };
 $('silence').onclick=silence;
 window.addEventListener('pagehide',resetVoice);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){silence();if(active){stop();info('माइक बंद हुआ।')}}});
 for(const id of ['launch','quoteOpen'])$(id).addEventListener('click',resetVoice);
 setup();
})();
