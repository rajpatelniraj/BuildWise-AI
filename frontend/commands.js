'use strict';
function normalizeVoice(s){
 return s.normalize('NFC').toLowerCase().replace(/़/g,'').replace(/[०-९]/g,c=>String(c.charCodeAt(0)-2406))
  .replace(/[?।!₹]/g,' ').replace(/\.$/,'').replace(/\s+/g,' ').trim();
}
const numbers=new Map('शून्य एक दो तीन चार पांच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उन्नासी अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सतासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पंचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे'.split(' ').map((s,i)=>[normalizeVoice(s),i]));
for(const [word,n] of Object.entries({'पाँच':5,'छः':6,'छह':6,'पन्द्रह':15,'दू':2}))numbers.set(word,n);
const scales={'सौ':100,'हजार':1000,'लाख':100000,'thousand':1000,'hundred':100,'lakh':100000};
function parseAmount(s){
 if(/[-+−]|\d\s*[\/×x]\s*\d|डेढ|सवा|साढे|पौने|आधा|आधे|ढाई|पैसे|दशमलव/.test(s))return null;
 const words=s.split(/\s+/);
 let total=0,cur=null,last=Infinity,ended=false,started=false;
 for(const w of words){
  const mult=Object.hasOwn(scales,w)?scales[w]:0;
  let n=numbers.get(w);
  if(/\d/.test(w)){
   if(!/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d{1,2})?$/.test(w))return null;
   n=Number(w.replaceAll(',',''));
  }
  if(mult||n!==undefined){
   if(ended)return null;
   started=true;
   if(mult){
    if(mult>=last||cur===null||cur<=0)return null;
    total+=cur*mult;cur=null;last=mult;
   }else{
    if(cur!==null||n>=last)return null;
    cur=n;
   }
  }else if(started)ended=true;
 }
 const val=total+(cur||0);
 return val>=.01&&val<=1e9?Math.round(val*100)/100:null;
}
const materialsRE=[/सीमेंट|सीमेन्ट|cement/,/सरिया|स्टील|sariya|steel|tmt/,/ईंट|ईट|brick|eent/,/बालू|रेत|sand|balu/,/गिट्टी|गिटटी|gitti|aggregate/];
function command(input){
 const s=normalizeVoice(input);
 const ids=materialsRE.map((re,i)=>re.test(s)?i:-1).filter(i=>i!==-1);
 const i=ids[0];
 const question=/कितन|केतना|कतना|क्या|बताइ|बताओ|बताएं|बताईं|सुनाओ|how much|kitna|kitni|ketna/.test(s);
 const spend=/खर्च|भुगतान|दिया|दिहनी|payment|paid|kharch/.test(s);
 const price=/भाव|कीमत|दाम|रेट|दर(?: |$)|rate|price/.test(s);
 const set=/करो|करें|कर दी|कर द|रख|बदल|लगाओ|सेट|set|update|karo|karen|kara/.test(s);
 if(!s||ids.length>1||/मत |नहीं|नइखे|cancel|रद्द|घटा|बढा|कम कर|हटा|डिलीट|delete|वापस/.test(s))return {kind:'help'};
 if(/ओटीपी|otp|आधार|पासवर्ड|बैंक|खाता नंबर/.test(s))return {kind:'private'};
 if(!question&&(spend||set)){
  const value=parseAmount(s.replace(/(कर|जोड|लिख|रख) दो$/,'$1'));
  if(!value||/कल |परसों|yesterday|पिछले|पिछला|अगले|उधार|बाकी|बचा|लौटा/.test(s))return {kind:'help'};
  if(price&&set&&!spend&&i!==undefined){
   if(/सैकड़ा|सैकडा|टन|क्विंटल|ट्रॉली|ट्राली|tonne|tractor|प्रति हजार|प्रति सौ|ट्रक|ठेकेदार|contractor|कोटेशन/.test(s))return {kind:'help'};
   const units=[/बोरी|बैग|\bbag/,/किलो|\bkg/,/नग|पीस|pcs/,/घन|cft/];
   if(units.some((re,k)=>re.test(s)&&k!==Math.min(i,3)))return {kind:'help'};
   return {kind:'rate',i,value};
  }
  const others=[[/मजदूरी|labour|labor/,'मज़दूरी'],[/ढुलाई|किराया|भाडा|transport/,'ढुलाई'],[/प्लंबिंग|plumbing/,'प्लंबिंग'],[/बिजली|electric/,'बिजली'],[/पेंट|paint/,'पेंट']].filter(([re])=>re.test(s));
  if(spend&&!price&&ids.length+others.length===1)return {kind:'expense',i,label:others[0]?.[1],value};
  return {kind:'help'};
 }
 if(/बाकी|बचा|बची|शेष|balance|bacha/.test(s))return {kind:'balance'};
 if(/अनुमान|लागत|estimate|कुल लागत|खर्च आएगा|खर्च आई/.test(s))return {kind:'estimate'};
 if(/ठेकेदार|contractor|कोटेशन/.test(s))return {kind:'offers'};
 if(spend&&i===undefined)return {kind:'paid'};
 if(i!==undefined&&!spend)return {kind:price?'local':'qty',i};
 if(/बजट|budget/.test(s))return {kind:'budget'};
 return {kind:'help'};
}
if(typeof module!=='undefined')module.exports={command,parseAmount,normalizeVoice};
