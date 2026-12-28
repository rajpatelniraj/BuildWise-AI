'use strict';
const patterns=[
 /\bcement\b|सीमेंट|सीमेन्ट/iu,
 /\b(?:tmt|steel|sariya|rebar)\b|सरिया|स्टील/iu,
 /\b(?:bricks?|eent)\b|ईंट|ईट/iu,
 /\b(?:sand|balu)\b|बालू|रेत/iu,
 /\b(?:gitti|aggregate|stone chips)\b|गिट्टी|गिटटी/iu
];
const units=[
 /\b(?:bags?|sacks?)\b|बोरी|बैग/iu,
 /\b(?:kgs?|kilograms?)\b|किलो(?:ग्राम)?|कि\.ग्रा/iu,
 /\b(?:pcs?|pieces?|nos?|each)\b|नग|प्रति ईंट/iu,
 /\b(?:cft|cu\.?\s*ft|cubic feet|ft3)\b|घन\s*फुट/iu
];
function parseQuote(text){
 const found=patterns.map(()=>[]);
 for(const raw of text.split(/\r?\n/)){
  const s=raw.normalize('NFC').replace(/़/g,'').replace(/[०-९]/g,c=>String(c.charCodeAt(0)-2406)).replace(/(\d),(?=\d{2,3}(?:,|\D|$))/g,'$1').trim();
  const ids=patterns.map((p,i)=>p.test(s)?i:-1).filter(i=>i>=0);
  if(ids.length!==1)continue;
  const i=ids[0],u=units[Math.min(i,3)],unit=s.match(u);
  let rate='',reason='';
  const marker=s.match(/(?:\brate\b|दर|भाव|@)\s*[:=]?\s*(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d{1,2})?)(?![\d.])/iu);
  const per=s.match(/(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d{1,2})?)\s*(?:\/|per\b|प्रति)\s*(.+)/iu);
  const after=unit?s.slice(unit.index+unit[0].length):'';
  const nums=after.match(/\d+(?:\.\d+)?/g)||[];
  const before=unit?s.slice(0,unit.index):'';
  if(!unit||/tonne?s?\b|\btons?\b|quintal|क्विंटल|ट्रॉली|ट्रैक्टर|हजार|हज़ार|\b1000\s*(?:pcs?|nos?)\b|\b25\s*kg\b|प्रति\s*टन|\/\s*टन/iu.test(s))reason='इकाई की पुष्टि करें';
  else if(marker)rate=marker[1];
  else if(per&&u.test(per[2]))rate=per[1];
  else if(nums.length===2&&/\d\s*$/.test(before)){
    const qty=Number(before.match(/(\d+(?:\.\d+)?)\s*$/)?.[1]);
    if(Math.abs(qty*Number(nums[0])-Number(nums[1]))<=.01)rate=nums[0];
    else reason='मात्रा और कुल नहीं मिले';
  }else reason='प्रति इकाई दर स्पष्ट नहीं है';
  if(rate&&(!(+rate>0)||+rate>1e9||!/^[0-9]+(?:\.[0-9]{1,2})?$/.test(rate))){
    rate='';reason='दर जाँचें';
  }
  found[i].push({rate,reason,raw});
 }
 return found.map(items=>items.length===1?items[0]:{rate:'',reason:items.length?'एक से अधिक पंक्तियाँ':'दर नहीं मिली',raw:items.map(x=>x.raw).join('\n')});
}
function comparison(rows){
 const quote=rows.reduce((s,r)=>s+r.qty*r.rate,0);
 const local=rows.reduce((s,r)=>s+r.qty*r.local,0);
 const higher=rows.reduce((s,r)=>s+r.qty*Math.max(0,r.rate-r.local),0);
 return {quote,local,higher,net:quote-local};
}
if(typeof module!=='undefined')module.exports={parseQuote,comparison};
