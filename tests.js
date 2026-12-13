(function(){
'use strict';
const api=typeof module==='object'&&module.exports?require('./app.js'):window.SevaSaathi;
const equal=(a,b)=>{if(a!==b)throw Error('Expected '+b+' but got '+a);};
const ok=x=>{if(!x)throw Error('Assertion failed');};
const sample={detail:'Street light has stopped working since yesterday.',city:'Ahmedabad',area:'Vastrapur'};
const checks=[
 ['English pothole',()=>equal(api.classify('A pothole appeared in the road').rule[0],'Roads')],
 ['Hindi sanitation',()=>equal(api.classify('कचरा अभी तक नहीं उठाया गया').rule[0],'Sanitation')],
 ['Hinglish water',()=>equal(api.classify('Paani nahi aa raha hai').rule[0],'Water supply')],
 ['Flood wins over generic water',()=>equal(api.classify('Flood and rising water near houses').rule[0],'Flood')],
 ['Streetlights separated from electricity',()=>equal(api.classify(sample.detail).rule[0],'Streetlights')],
 ['Ration help',()=>equal(api.classify('राशन कार्ड में समस्या है').rule[0],'Ration')],
 ['Unknown concern not overconfident',()=>equal(api.classify('Something happened today').confidence,0)],
 ['Explicit danger gets high priority',()=>equal(api.priority('Children trapped by the flood','Flood').level,'High')],
 ['Priority increases with waiting',()=>ok(api.priority('paani 10 din se nahi','Water supply').score>api.priority('paani nahi','Water supply').score)],
 ['Empty input has three friendly errors',()=>equal(Object.keys(api.validate({}).errors).length,3)],
 ['Very long input is rejected',()=>ok(api.validate({...sample,detail:'x'.repeat(1501)}).errors.detail)],
 ['English and Hindi letters preserve location',()=>{const d=api.makeAnalysis(sample).draft;ok(d.en.includes('Vastrapur, Ahmedabad'));ok(d.hi.includes('सेवा में'));}],
 ['XSS escaping',()=>equal(api.escapeHTML('<img onerror="x">'),'&lt;img onerror=&quot;x&quot;&gt;')],
 ['Tracking ID format',()=>ok(/^SS-[A-Z2-9]{8}$/.test(api.trackingId()))],
 ['Gemini contacts suppressed',()=>equal(api.removeContacts('See https://test.example help@x.com'),'See [link omitted] [contact omitted]')],
 ['Six labelled fictional records',()=>{equal(api.sample.length,6);ok(api.sample.every(x=>x.id.startsWith('SS-SAMPLE-')));}]
];
function run(){
 let pass=0;
 for(const [name,runOne] of checks){try{runOne();pass++;console.log('PASS · '+name);}catch(e){console.error('FAIL · '+name+': '+e.message);}}
 console.log(pass+'/'+checks.length+' tests passed');
 return {pass,total:checks.length};
}
if(typeof window!=='undefined'){window.runSevaSaathiTests=run;if(location.search.includes('test=1'))run();}
if(typeof module==='object'&&module.exports){const r=run();if(r.pass!==r.total)process.exitCode=1;}
})();
