const assert=require('node:assert/strict');
const {parseQuote,comparison}=require('../frontend/quote/parser.js');
const read=(text,i=0)=>parseQuote(text)[i].rate;
assert.equal(read('सीमेंट बोरी दर ४२५'),'425');
assert.equal(read('Steel 400 kg 65 26,000',1),'65');
assert.equal(read('ईंट नग दर 9.50',2),'9.50');
assert.equal(read('बालू घन फ़ुट भाव ₹55',3),'55');
assert.equal(read('Gitti 62/cft',4),'62');
assert.equal(read('Cement 50 kg bag Rate 390'),'390');
assert.equal(read('Steel tonne Rate 66000',1),'');
assert.equal(read('Bricks 1000 pcs rate 8000',2),'');
assert.equal(read('cement 20 bags 400 9000'),'');
assert.equal(read('Cement bag Rate 400\nCement bag Rate 500'),'');
assert.equal(read('Cement bag total 5000'),'');
assert.equal(read('Cement and Steel Rate 500 kg'),'');
assert.deepEqual(comparison([{local:10,rate:15,qty:10},{local:8,rate:6,qty:4}]),{quote:174,local:132,higher:50,net:42});
console.log('13 quote checks passed')
