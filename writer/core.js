// A draft is plain text, source snippets and ranges. No draft content becomes executable code.
const WriterCore = (() => {
 const escape=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))
 const json=data=>JSON.stringify(data).replaceAll('<','\\u003c')
 const matches=(body,at,quote)=>Number.isInteger(at)&&at>=0&&typeof quote==='string'&&quote.trim()&&body.startsWith(quote,at)
 const rangeEnd=link=>link.start+link.words.length
 function validate(draft,library){
  const invalid=()=>{throw Error('This draft is incomplete or its Lean source has changed.')}
  if(draft?.format!==1||typeof draft.title!=='string'||typeof draft.text!=='string'||
     !Array.isArray(draft.links)||!Array.isArray(draft.snippets))invalid()
  const {title,text}=draft
  const snippets=draft.snippets.map(s=>{
   if(!s||typeof s.title!=='string'||!s.title.trim()||typeof s.code!=='string'||!s.code.trim())invalid()
   return {title:s.title,code:s.code}
  })
  let end=0
  const links=draft.links.map(link=>{
   if(!link)invalid()
   const {start,words,source,offset,quote,note}=link
   const proof=find(library,snippets,source)
   if(!proof||typeof note!=='string'||!matches(text,start,words)||start<end||
      !matches(proof.code,offset,quote)||words.includes('\n'))invalid()
   end=start+words.length
   return {start,words,source,offset,quote,note}
  })
  return {format:1,title,text,snippets,links}
 }
 function find(library,snippets,id){
  if(typeof id!=='string')return
  if(/^local:(0|[1-9][0-9]*)$/.test(id))return snippets[Number(id.slice(6))]
  return library.find(p=>p.url===id)
 }
 // Preserve anchors only across a demonstrably disjoint edit. A selection
 // captured before the edit disambiguates repeated words and adjacent inserts.
 function revise(old,text,links,selection){
  if(old===text)return links
  const delta=text.length-old.length
  let a=0,b=old.length,exact=false
  if(selection){
   let [i,j,action]=selection
   if(i===j&&delta<0){
    if(action?.endsWith('Backward'))i+=delta
    else if(action?.endsWith('Forward'))j-=delta
   }
   if(i>=0&&j<=old.length&&j+delta>=i&&old.slice(0,i)===text.slice(0,i)&&old.slice(j)===text.slice(j+delta)){
    a=i;b=j;exact=true
   }
  }
  if(!exact){
   while(a<b&&a<text.length&&old[a]===text[a])a++
   while(b>a&&b+delta>a&&old[b-1]===text[b+delta-1])b--
  }
  return links.flatMap(link=>{
   if(rangeEnd(link)<=a)return [link]
   if(link.start>=b)return [{...link,start:link.start+delta}]
   return []
  }).filter(l=>matches(text,l.start,l.words))
 }
 function attach(links,link,editing){
  const rest=links.filter(l=>l!==editing)
  if(rest.some(l=>l.start<rangeEnd(link)&&rangeEnd(l)>link.start))
   throw Error('That phrase already has a link. Choose its entry under Linked phrases to edit it.')
  return [...rest,link].sort((a,b)=>a.start-b.start)
 }
 // A declaration should come before a passing reference to its name.
 function rank(library,snippets,filter){
  const term=filter.trim().toLowerCase(),matches=[]
  function include(p,key){
   const title=p.title.toLowerCase()
   const code=p.code.toLowerCase()
   const score=!term||title===term||p.key===term?0:title.startsWith(term)?1:title.includes(term)?2:
      code.startsWith(term)||['def ','theorem ','abbrev ','class ','structure ','inductive '].some(
       keyword=>code.includes(keyword+term))?3:code.includes(term)?4:-1
   if(score>=0)matches.push({title:p.title,key,score})
  }
  library.forEach(p=>include(p,p.url))
  snippets.forEach((p,i)=>include(p,'local:'+i))
  return matches.sort((a,b)=>a.score-b.score)
 }
 function article(draft,resources,render){
  const {text,title,links,snippets}=validate(draft,resources.library)
  const folios={},extracts={}
  const claim=(i,inner)=>
   '<span class="claim" role="button" tabindex="0" aria-controls="lean-margin" aria-expanded="false" title="View in Lean" data-lean="phrase-'+i+'">'+
   '<span class="ink-link" data-word="0">'+inner+'&#8288;'+resources.icon+'</span><span class="assist"> View in Lean</span></span>'
  let html='',last=0
  for(const [i,link] of links.entries()){
   const {source,start,words,quote,offset,note}=link
   const proof=find(resources.library,snippets,source)
   const key='phrase-'+i
   if(source.startsWith('local:'))extracts[source]=proof.code
   folios[key]={title:proof.title,sections:[['Proof',source]],defaultWord:0,hint:note,
      gloss:[[quote,note]],glossOffsets:[offset]}
   if(!render)html+=escape(text.slice(last,start))+claim(i,escape(words))
   last=rangeEnd(link)
  }
  if(render)html=render(claim)
  else html+=escape(text.slice(last))
  const heading=escape(title.trim()||'Untitled')
  const body='<main><h1>'+heading+'</h1><div class="article'+(render?' typeset':'')+'">'+html+'</div></main>'
  const head='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+heading+'</title>'
  const data='<script type="application/json" id="article-data">'+json({folios,extracts})+'<\/script>'
  const math=render&&html.includes('class="katex')?resources.mathStyle||'':''
  return head+resources.styles+math+'<body>'+body+(links.length?data+resources.reader:'')+'</body></html>'
 }
 return {find,validate,attach,revise,article,rank,rangeEnd}
})()
if(typeof module==='object')module.exports=WriterCore
