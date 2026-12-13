(function(){
'use strict';
const api=typeof module==='object'&&module.exports?require('./app.js'):window.SevaSaathi;
const equal=(a,b)=>{if(a!==b)throw Error('Expected '+b+' but got '+a);};
const ok=x=>{if(!x)throw Error('Assertion failed');};
const example={detail:'Need temporary shelter for a family tonight.',city:'Ahmedabad',area:'Paldi',people:2};
const checks=[
 ['English food request',()=>equal(api.classify('We need food for 50 residents.').rule[0],'Food')],
 ['Hindi shelter',()=>equal(api.classify('आज रात आश्रय चाहिए').rule[0],'Shelter')],
 ['Hinglish medicine',()=>equal(api.classify('Patient ko dawai chahiye').rule[0],'Medicine')],
 ['Flood is classified as rescue',()=>equal(api.classify('Flood and rising water near houses').rule[0],'Rescue')],
 ['Blood support',()=>equal(api.classify('Blood donor may be needed').rule[0],'Blood')],
 ['Transport classified',()=>equal(api.classify('Relief transport and gaadi are needed').rule[0],'Transport')],
 ['Volunteer need',()=>equal(api.classify('We need a volunteer team').rule[0],'Volunteers')],
 ['Unknown report is not overconfident',()=>equal(api.classify('Something happened').confidence,0)],
 ['Danger overrides low priority',()=>equal(api.priority('A quiet report','Food',1,true).score,97)],
 ['High priority flood report',()=>equal(api.priority('Children trapped by the flood','Rescue',12).level,'High')],
 ['Large food request raises priority',()=>ok(api.priority('Need food today','Food',50).score>api.priority('Need food today','Food',2).score)],
 ['Empty input reports required fields',()=>equal(Object.keys(api.validate({}).errors).length,3)],
 ['Very long description is rejected',()=>ok(api.validate({...example,detail:'x'.repeat(1501)}).errors.detail)],
 ['Invalid person count is rejected',()=>ok(api.validate({...example,people:1.5}).errors.people)],
 ['Explicit category overrides auto-detection',()=>equal(api.makeAnalysis({...example,need:'Transport'}).rule[0],'Transport')],
 ['Both languages preserve location',()=>{const d=api.makeAnalysis(example).draft;ok(d.en.includes('Paldi, Ahmedabad'));ok(d.hi.includes('सहायता अनुरोध'));}],
 ['Same-area match comes first and explains why',()=>{const m=api.matchResources('Shelter',example);equal(m[0].zone,'Paldi');ok(m[0].why.includes('same area'));}],
 ['Unsupported resource type produces no invented match',()=>equal(api.matchResources('Other',example).length,0)],
 ['SOS draft names area but includes no actual sending',()=>ok(api.sosText(example,'Shelter').includes('Paldi, Ahmedabad'))],
 ['XSS escaping',()=>equal(api.escapeHTML('<img onerror="x">'),'&lt;img onerror=&quot;x&quot;&gt;')],
 ['Tracking ID format',()=>ok(/^SS-[A-Z2-9]{8}$/.test(api.trackingId()))],
 ['Gemini contacts suppressed',()=>equal(api.removeContacts('See https://test.example help@x.com'),'See [link omitted] [contact omitted]')],
 ['Six labelled fictional cases',()=>{equal(api.sample.length,6);ok(api.sample.every(x=>x.id.startsWith('SS-SAMPLE-')));}]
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
