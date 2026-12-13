'use strict';
/** Measure the actual app in constrained browsers, including its longest demo output. */
async function probe(frame, large){
 const doc=frame.contentDocument;
 const wait=async()=>{for(let i=0;i<100&&!doc.querySelector('#sampleList button');i++)await new Promise(r=>setTimeout(r,20));};
 await wait();
 if(large)doc.documentElement.style.fontSize='200%';
 doc.querySelector('#heroSample').click();
 await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
 const result=doc.documentElement;
 return {ok:result.scrollWidth<=result.clientWidth&&!doc.querySelector('#result').hidden,width:result.clientWidth,scroll:result.scrollWidth};
}
async function inspect(){
 const ids=['compact','textsize'];
 try{
  const results=await Promise.all(ids.map(async(id,i)=>{
   const f=document.getElementById(id);
   if(!f.contentDocument?.getElementById('heroSample'))await new Promise(r=>f.addEventListener('load',r,{once:true}));
   return probe(f,i===1);
  }));
  document.getElementById('qa-result').textContent=results.map((r,i)=>(r.ok?'PASS':'FAIL')+' · '+(i===0?'320px reflow':'200% text-size stress')+' ('+r.scroll+'/'+r.width+' CSS px)').join(' | ');
 }catch{document.getElementById('qa-result').textContent='Could not complete the layout check. Serve the files on the same origin.';}
}
inspect();
