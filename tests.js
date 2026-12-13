(function(){
'use strict';
const api=typeof module==='object'&&module.exports?require('./app.js'):window.SevaSaathi;
const equal=(a,b)=>{if(a!==b)throw Error('Expected '+b+' but got '+a);};
const ok=x=>{if(!x)throw Error('Assertion failed');};
const example={detail:'Need temporary shelter for a family tonight.',city:'Ahmedabad',area:'Paldi',people:2};
const modelReply={summary:'A reported need for meals, not independently verified.',en:'Please confirm a safe meal handoff.',hi:'कृपया भोजन सहायता की पुष्टि करें।',category:'Food',possibleImmediateDanger:false};
const apiResponse=(g=modelReply)=>({ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify(g)}]}}]})});
const local=()=>api.makeAnalysis(example);
const refine=(fetcher,opts={})=>{const input=opts.input||example;return api.refineAnalysis(api.makeAnalysis(input),input,'mock-test-key',null,opts.signal,fetcher);};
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
 ['Short nonblank text is rejected',()=>ok(api.validate({...example,detail:'short'}).errors.detail)],
 ['Missing area has a specific error',()=>{const {errors}=api.validate({...example,area:' '});ok(errors.area);equal(Object.keys(errors).length,1);}],
 ['Localized Hindi digits accepted',()=>equal(api.validate({...example,people:'१७'}).value.people,17)],
 ['Localized Gujarati digits accepted',()=>equal(api.validate({...example,people:'૫૦'}).value.people,50)],
 ['Count exponent not accepted',()=>ok(api.validate({...example,people:'1e3'}).errors.people)],
 ['Count hex not accepted',()=>ok(api.validate({...example,people:'0x10'}).errors.people)],
 ['Maximum count accepted',()=>equal(api.validate({...example,people:'10000'}).value.people,10000)],
 ['Overflow count rejected',()=>ok(api.validate({...example,people:'10001'}).errors.people)],
 ['Whitespace count remains unknown',()=>equal(api.validate({...example,people:' '}).value.people,null)],
 ['Hindi emergency variants are recognized',()=>{ok(api.priority('एक व्यक्ति को सांस लेने में मुश्किल है','Medicine').danger);ok(api.priority('जान को ख़तरा है','Other').danger);}],
 ['Mixed Hinglish rising water recognized',()=>{const d='Pani chadh raha hai aur log fase hue hain';equal(api.classify(d).rule[0],'Rescue');ok(api.priority(d,'Rescue').danger);}],
 ['High food count is not immediate danger',()=>{const q=api.priority('Need food tonight, families have no food','Food',50);equal(q.level,'High');equal(q.danger,false);}],
 ['Keyword boundaries ignore accidental English substring',()=>equal(api.classify('Bride needs assistance').rule[0],'Other')],
 ['Ahmedabad Hindi place names match same zone',()=>equal(api.matchResources('Rescue',{city:'अहमदाबाद',area:'निकोल'})[0].zone,'Nikol')],
 ['Different city has no misleading matches',()=>equal(api.matchResources('Shelter',{city:'Surat',area:'Paldi'}).length,0)],
 ['Offline drafts remove recognizable contact details',()=>{const q=api.makeAnalysis({...example,detail:'Need shelter. My email is hidden@example.test.'});ok(!q.draft.en.includes('hidden@example.test'));}],
 ['Fictional urgency and category stay consistent',()=>{for(const x of api.sample){const a=api.makeAnalysis(x);equal(a.rule[0],x.category);equal(a.urgency.level,x.level);}}],
 ['Gemini fetch uses current stable model and no credentials or redirects',async()=>{const r=await refine(async(url,config)=>{ok(url.includes('/gemini-3.5-flash-lite:generateContent'));equal(config.credentials,'omit');equal(config.redirect,'error');const body=JSON.parse(config.body);ok(body.generationConfig.responseSchema.required.includes('possibleImmediateDanger'));return apiResponse();});equal(r.mode,'gemini');}],
 ['Gemini HTTP failure preserves offline draft',async()=>{const x=await refine(async()=>({ok:false,status:429}));equal(x.mode,'offline');equal(x.analysis.draft.en,local().draft.en);}],
 ['Gemini malformed JSON preserves offline draft',async()=>{const x=await refine(async()=>({ok:true,json:async()=>({candidates:[{content:{parts:[{text:'invalid response'}]}}]})}));equal(x.mode,'offline');}],
 ['Gemini missing required fields falls back',async()=>{const x=await refine(async()=>apiResponse({category:'Food',en:'English only'}));equal(x.mode,'offline');}],
 ['Canceled/stale result does not replace offline draft',async()=>{const control=new AbortController();const x=await refine(async()=>{control.abort();return apiResponse();},{signal:control.signal});equal(x.mode,'offline');}],
 ['Gemini never clears a real danger flag',async()=>{const x=await refine(async()=>apiResponse(),{input:{...example,danger:true}});ok(x.analysis.urgency.danger);equal(x.analysis.urgency.score,97);}],
 ['Gemini can flag danger when uncertain',async()=>{const x=await refine(async()=>apiResponse({...modelReply,possibleImmediateDanger:true}));ok(x.analysis.urgency.danger);}],
 ['Gemini keeps the chosen need type',async()=>{const x=await refine(async()=>apiResponse(),{input:{...example,need:'Transport'}});equal(x.analysis.rule[0],'Transport');}],
 ['PNG signature matches supported image',()=>ok(api.matchesMediaHeader('image/png',Uint8Array.from([137,80,78,71,13,10,26,10])))],
 ['Filename/type mismatch does not pass file check',()=>equal(api.matchesMediaHeader('image/png',Uint8Array.from([255,216,255])),false)],
 ['Short file fails format check',()=>equal(api.matchesMediaHeader('image/webp',Uint8Array.from([82,73,70,70])),false)],
 ['WAVE container matches WAV',()=>ok(api.matchesMediaHeader('audio/wav',Uint8Array.from([82,73,70,70,0,0,0,0,87,65,86,69])))],
 ['Unsupported media denied by signature allowlist',()=>equal(api.matchesMediaHeader('text/plain',Uint8Array.from([65,66,67])),false)],
 ['Six labelled fictional cases',()=>{equal(api.sample.length,6);ok(api.sample.every(x=>x.id.startsWith('SS-SAMPLE-')));}]
];
async function run(){
 let pass=0;
 for(const [name,runOne] of checks){try{await runOne();pass++;console.log('PASS · '+name);}catch(e){console.error('FAIL · '+name+': '+e.message);}}
 console.log(pass+'/'+checks.length+' tests passed');
 return {pass,total:checks.length};
}
if(typeof window!=='undefined'){window.runSevaSaathiTests=run;if(location.search.includes('test=1'))run();}
if(typeof module==='object'&&module.exports){run().then(r=>{if(r.pass!==r.total)process.exitCode=1;});}
})();
