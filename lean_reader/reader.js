// A citation opens beside its passage. The text stays available as the reader follows the code.
;(()=>{
if(!document.getElementById("lean-margin"))return
const $=id=>document.getElementById(id)
const drawer=$('lean-margin'),reader=drawer.querySelector('.margin-body')
const buttons=$('lean-sections'),frame=$('lean-text'),view=frame.querySelector('code')
const link=$('lean-original'),closer=$('close-lean')
const live=$('live-lean'), launch=$('launch-lean')
// A side panel on wide displays, a bottom panel on narrow displays.
const handle=$('lean-handle')
const compact=matchMedia('(max-width:760px)')
const preferredSize={}
function sizePanel(px,manual=true){
 const vertical=!compact.matches
 const span=vertical?innerWidth:innerHeight
 const min=vertical?350:Math.min(300,Math.round(span*.5))
 const max=vertical?span-380:Math.floor(span*.94)
 const value=Math.max(min,Math.min(max,px))
 const orientation=vertical?'vertical':'horizontal'
 if(manual)preferredSize[orientation]=value/span
 handle.setAttribute('aria-orientation',orientation)
 handle.setAttribute('aria-valuemin',min)
 handle.setAttribute('aria-valuemax',max)
 handle.setAttribute('aria-valuenow',Math.round(value))
 handle.setAttribute('aria-valuetext',Math.round(value*100/span)+'%')
 document.body.style.setProperty(vertical?'--lean-width':'--lean-height-mobile',value+'px')
}
function resizePanel(){
 const vertical=!compact.matches
 const preferred=preferredSize[vertical?'vertical':'horizontal']
 const initial=vertical?Math.min(600,innerWidth*.42):innerHeight*.69
 sizePanel(preferred?preferred*(vertical?innerWidth:innerHeight):initial,false)
}
window.addEventListener('resize',resizePanel)
resizePanel()
handle.onpointerdown=e=>{
 if(e.button!==0)return
 handle.setPointerCapture(e.pointerId)
 drawer.classList.add('sizing')
}
handle.onpointermove=e=>{
 if(handle.hasPointerCapture(e.pointerId))sizePanel(compact.matches?innerHeight-e.clientY:innerWidth-e.clientX)
}
handle.onlostpointercapture=()=>drawer.classList.remove('sizing')
handle.onkeydown=e=>{
 const horizontal=compact.matches
 const change=horizontal?{ArrowUp:24,ArrowDown:-24}:{ArrowLeft:24,ArrowRight:-24}
 const current=horizontal?drawer.offsetHeight:drawer.offsetWidth
 if(e.key==='Home')sizePanel(0)
 else if(e.key==='End')sizePanel(Infinity)
 else if(Object.hasOwn(change,e.key))sizePanel(current+change[e.key])
 else return
 e.preventDefault()
}

// Reading never needs a server. The same saved inputs power the optional live copy.
const receipt=$('lean-availability'),experiment=$('try-assumption'),statusRow=$('check-row')
const readings=Object.assign(Object.create(null),inlineReadings)
let passage=null,loadingAnnotations=false,loadingIndex=false
function showCode(){
 browser.hide()
 browser.clearSelection()
 const {url,body,item,at,modified}=passage
 const variant=variants[url]
 const code=modified?body.replace(variant.original,()=>variant.replacement):body
 const row=modified?readings[variant.key]:body===extracts[url]?readings[url]:null
 const draw=browser.drawPassage(code,row?.tokens)
 view.replaceChildren()
 if(modified){
  const mark=document.createElement('mark'),i=body.indexOf(variant.original)
  draw(code.slice(0,i),view,0)
  draw(variant.replacement,mark,i)
  view.append(mark)
  draw(code.slice(i+mark.textContent.length),view,i+mark.textContent.length)
 }else if(item)paint(body,item,at,draw)
 else draw(body,view,0)
 frame.classList.toggle('changed',modified)
 $('lean-guide').hidden=!view.querySelector('a')
}
function loadRecord(url,body,item=null,at=0){
 passage={url,body,item,at,modified:false,hint:$('lean-hint').textContent}
 updateReading()
 if(annotationsUrl&&liveContexts[url]&&!readings[url]&&!loadingAnnotations){
  loadingAnnotations=true
  const script=document.createElement('script')
  script.src=annotationsUrl
  script.onload=()=>{
   loadingAnnotations=false
   Object.assign(readings,script.readings)
   script.remove()
   if(active){updateReading();requestAnimationFrame(browser.resumeHover)}
  }
  script.onerror=()=>{loadingAnnotations=false;script.remove()}
  document.head.append(script)
 }
}
function updateReading(){
 const {url,body,modified}=passage
 const row=body===extracts[url]?readings[url]:null
 // No check mark for a matching name, an unverified source or a failed load.
 const verified=row&&row.errors.length===0
 showCode()
 const variant=variants[url]
 experiment.hidden=!(verified&&variant&&readings[variant.key]&&passage.item)
 experiment.textContent=modified?(variant.restore||'Restore original'):(variant?.label||'Try a change')
 const canEdit=verified||(!liveContexts[url]&&exercise())
 launch.hidden=!canEdit||typeof live.open!=='function'
 launch.textContent=verified?'Edit in Live Lean':'Live example'
 launch.title=verified?'Edit these lines and their setup on live.lean-lang.org':'Try a separate exercise with Live Lean'
 receipt.textContent=verified?'✓ Checked · Lean '+leanVersion:
  url.startsWith('local:')?'Pasted Lean · Unchecked':'Source excerpt'
 statusRow.className=modified?'failed':verified?'verified':'excerpt'
 receipt.title=verified?'Recorded with Mathlib at the pinned revision. Live Lean uses its own release.':'No independent check available here.'
 if(modified){
  $('lean-hint').textContent=variant.hint||''
  receipt.textContent=variant.message||'Lean rejected this change'
  receipt.title=readings[variant.key].errors[0]
 }
}
experiment.onclick=()=>{
 browser.hide()
 passage.modified=!passage.modified
 active.querySelectorAll('.linked').forEach(e=>e.classList.remove('linked'))
 $('lean-hint').textContent=passage.hint
 updateReading()
}
function exercise(){
 const symbol=$('lean-back').hidden?null:$('lean-heading').textContent
 return liveExample(active.dataset.lean,symbol,passage.url)
}
function editorOptions(){
 const {url,body,modified}=passage
 const preview=view.textContent,context=liveContexts[url]
 if(context&&body===extracts[url]&&readings[url]?.errors.length===0){
  const note=modified?variants[url].prompt:context.prompt
  return {preview,code:context.before+preview+context.after,
          note:note||'Edit this passage. Lean checks your copy using the server’s Mathlib release.'}
 }
 const code=exercise()
 return typeof code==='string'?{code,note:passage.item?.exampleNote||'Editable exercise in Live Lean.'}:code
}
function loadSourceIndex(){
 if(!indexUrl||loadingIndex||Object.keys(declarations.symbols).length)return
 loadingIndex=true
 const script=document.createElement('script')
 script.src=indexUrl
 script.onload=()=>{
  loadingIndex=false
  if(!script.definitions)return
  Object.assign(declarations.symbols,script.definitions.symbols)
  Object.assign(declarations.aliases,script.definitions.aliases)
  Object.assign(browser.sources,script.definitions.locations)
  Object.assign(browser.scope,script.definitions.bindings)
  Object.assign(browser.spellings,script.definitions.spellings)
  Object.assign(browser.signatures,script.definitions.signatures)
  Object.assign(browser.overrides,script.definitions.overrides)
  if(active&&passage){showCode();requestAnimationFrame(browser.resumeHover)}
  script.remove()
 }
 script.onerror=()=>{loadingIndex=false;script.remove()}
 document.head.append(script)
}
function startLive(){
 if(!active||launch.hidden){loadSourceIndex();return}
 if(navigator.onLine===false){
  loadSourceIndex()
  launch.textContent='Offline · Retry'
  return
 }
 browser.hide()
 live.open(editorOptions())
}
launch.onclick=startLive
live.addEventListener('lean-open',()=>{reader.inert=true;drawer.classList.add('has-editor');launch.setAttribute('aria-expanded','true')})
live.addEventListener('lean-close',()=>{
 reader.inert=false
 launch.setAttribute('aria-expanded','false')
 if(!active||changing)return
 loadSourceIndex()
 launch.focus({preventScroll:true})
})
let changing=false
function suspendLive(){
 changing=true
 live.close?.()
 changing=false
}
let active=null,word=-1,origin=null,openingScroll=null,reference=null
const openers=[...document.querySelectorAll('[data-open-lean]')]
function updateOpeners(){
 for(const button of openers){
  const opened=!reference&&button.bound===active
  button.setAttribute('aria-expanded',String(opened))
  button.querySelector('span').textContent=opened?'Close Lean':'View in Lean'
 }
}
const browser=declarationReader({drawer,reader,frame,view,link,buttons,phrase,section,loadRecord,updateReading,currentPassage:()=>passage})
$('lean-guide').querySelector('.lean-modifier').textContent=browser.modifier
// The cursor follows the actual destination. Ordinary clicks stay in the margin.
function directSource(e){
 if(!drawer.hidden)drawer.classList.toggle('direct-source',e.ctrlKey||e.metaKey)
}
document.addEventListener('keydown',directSource)
document.addEventListener('keyup',directSource)
frame.addEventListener('pointerenter',directSource)
window.addEventListener('blur',()=>drawer.classList.remove('direct-source'))
function phrase(item,index){
 word=index
 $('lean-hint').textContent=item.gloss[index][1]
 const spans=[...active.querySelectorAll('[data-word]')]
 for(const e of spans)e.classList.toggle('linked',Number(e.dataset.word)===index||(item.relatedWords?.[index]||[]).includes(Number(e.dataset.word)))
 for(const b of view.querySelectorAll('[data-word]'))b.classList.toggle('matched',Number(b.dataset.word)===index)
}
function paint(code,item,at,draw){
 view.replaceChildren()
 const matches=[]
 for(const [i,[t,,page=0]] of (item.gloss||[]).entries()){
  if(page!==at)continue
  const start=item.glossOffsets?.[i]??code.indexOf(t)
  if(start>=0&&code.startsWith(t,start))matches.push({i,t,start})
 }
 if(at===0&&item.focus){
  const start=code.indexOf(item.focus)
  if(start>=0)matches.push({i:-1,t:item.focus,start})
 }
 let pos=0
 for(const {i,t,start} of matches.sort((a,b)=>a.start-b.start)){
  if(start<pos)continue
  draw(code.slice(pos,start),view,pos)
  const b=document.createElement(i===-1?'mark':'span')
  draw(t,b,start)
  if(i!==-1){
   b.dataset.word=i
   b.onclick=()=>phrase(item,i)
   if(!b.querySelector('a,.lean-type,.lean-keyword')){
    b.tabIndex=0
    b.setAttribute('role','button')
    b.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();phrase(item,i)}}
   }
  }
  view.append(b)
  pos=start+t.length
 }
 draw(code.slice(pos),view,pos)
 $('lean-guide').hidden=!view.querySelector('a')
 if(word>=0&&matches.some(m=>m.i===word))phrase(item,word)
}
function section(item,at){
 suspendLive()
 browser.open(item,at)
 const [label,url]=item.sections[at]
 browser.sourceLink(url)
 $('lean-hint').textContent=item.notes?.[label]||item.hint||''
 active.querySelectorAll('.linked').forEach(e=>e.classList.remove('linked'))
 loadRecord(url,extracts[url],item,at)
 frame.scrollTop=0
 for(const [n,b] of Array.from(buttons.children).entries())b.setAttribute('aria-pressed',String(n===at))
}
// Keep the clicked line in view when the margin takes space from the article.
function reveal(trigger,targetY,start,focus,toggle=null){
 const wasOpen=!drawer.hidden
 drawer.hidden=false
 drawer.inert=false
 document.body.classList.add('with-lean')
 const bounds=drawer.getBoundingClientRect()
 const limit=bounds.left<4?bounds.top:innerHeight
 const pos=trigger.getBoundingClientRect()
 const bottom=bounds.left<4&&toggle?Math.max(pos.bottom,toggle.getBoundingClientRect().bottom):pos.bottom
 const desired=Math.max(12,Math.min(targetY,limit-(bottom-pos.top)-12))
 if(start<3&&pos.bottom<=limit-12&&bounds.left>4)window.scrollTo({top:0,behavior:'instant'})
 else if(window.scrollY>1||bottom>limit-12||pos.top<0)window.scrollBy({top:pos.top-desired,behavior:'instant'})
 if(!wasOpen)openingScroll={start,end:window.scrollY}
 focus.focus({preventScroll:true})
}
// An article can lend its own reference view to the margin. Leave the mounted
// Lean view, its definition stack and any live editor untouched underneath.
const leanLabel=drawer.getAttribute('aria-label')
const resizeLabel=handle.getAttribute('aria-label')
function leaveReference(){
 if(!reference)return
 reference.trigger.setAttribute('aria-expanded','false')
 reference.note.hidden=true
 reference=null
 drawer.setAttribute('aria-label',leanLabel)
 handle.setAttribute('aria-label',resizeLabel)
 if(active)active.setAttribute('aria-expanded','true')
 updateOpeners()
}
function backFromReference(){
 if(!active){close();return}
 leaveReference()
 closer.focus({preventScroll:true})
}
drawer.showReference=(trigger,note)=>{
 if(reference?.trigger===trigger){backFromReference();return}
 const top=trigger.getBoundingClientRect().top,start=window.scrollY
 browser.hide()
 reference?.trigger.setAttribute('aria-expanded','false')
 if(reference&&reference.note!==note)reference.note.hidden=true
 reference={trigger,note}
 trigger.setAttribute('aria-expanded','true')
 active?.setAttribute('aria-expanded','false')
 updateOpeners()
 const back=note.querySelector('[data-back-lean]'),exit=note.querySelector('[data-close-margin]')
 back.hidden=!active
 back.onclick=backFromReference
 exit.onclick=()=>close()
 drawer.setAttribute('aria-label',trigger.getAttribute('aria-label')||'Reference')
 handle.setAttribute('aria-label','Resize reference panel')
 note.hidden=false
 note.scrollTop=0
 reveal(trigger,top,start,exit)
}
function close(returnFocus=true){
 if(!active&&!reference)return
 const src=reference?.trigger||active,focus=reference?.trigger||origin||active
 leaveReference()
 suspendLive()
 const top=src.getBoundingClientRect().top,atTop=window.scrollY<3
 const reset=openingScroll&&Math.abs(window.scrollY-openingScroll.end)<2
 active?.setAttribute('aria-expanded','false')
 active?.querySelectorAll('.linked').forEach(e=>e.classList.remove('linked'))
 active=null
 updateOpeners()
 browser.hide()
 browser.clearSelection()
 drawer.classList.remove('direct-source')
 drawer.inert=true
 drawer.hidden=true
 document.body.classList.remove('with-lean')
 if(returnFocus)focus.focus({preventScroll:true})
 origin=null
 if(reset)window.scrollTo({top:openingScroll.start,behavior:'instant'})
 else if(atTop)window.scrollTo({top:0,behavior:'instant'})
 else if(top>=0&&top<innerHeight)window.scrollBy({top:src.getBoundingClientRect().top-top,behavior:'instant'})
}
function display(trigger,index=-1,from=trigger){
 if(reference&&trigger===active&&index<0){backFromReference();return}
 leaveReference()
 if(active===trigger&&index<0){close();return}
 const item=folios[trigger.dataset.lean]
 if(!item)return
 word=index
 const page=item.gloss?.[word]?.[2]??0
 if(active===trigger){
  section(item,page)
  loadSourceIndex()
  reader.scrollTop=0
  return
 }
 const targetY=trigger.getBoundingClientRect().top,start=window.scrollY
 active?.setAttribute('aria-expanded','false')
 active?.querySelectorAll('.linked').forEach(e=>e.classList.remove('linked'))
 active=trigger
 origin=from
 updateOpeners()
 active.setAttribute('aria-expanded','true')
 drawer.classList.toggle('parallel',Boolean(item.relatedWords))
 $('lean-heading').textContent=item.title
 $('lean-hint').textContent=item.hint
 buttons.replaceChildren()
 if(item.sections.length>1)item.sections.forEach(([label],i)=>{
   const b=document.createElement('button')
   b.type='button'
   b.textContent=label
   b.onclick=()=>section(item,i)
   buttons.append(b)
 })
 section(item,page)
 loadSourceIndex()
 reader.scrollTop=0
 reveal(trigger,targetY,start,closer,openers.find(b=>b.bound===trigger))
}
function keyPhrase(el){
 return active===el?-1:folios[el.dataset.lean]?.defaultWord??Number(el.querySelector('.ink-link [data-word]')?.dataset.word??-1)
}
for(const b of openers){
 b.bound=(b.closest('[data-lean-scope]')||document).querySelector('[data-lean="'+b.dataset.openLean+'"]')
 if(b.bound)b.onclick=()=>display(b.bound,keyPhrase(b.bound),b)
}
for(const el of document.querySelectorAll('[data-lean]')){
 el.addEventListener('click',e=>{
  if(e.target.closest('a')||window.getSelection()?.type==='Range')return
  display(el,Number(e.target.closest('[data-word]')?.dataset.word??-1))
 })
 el.addEventListener('keydown',e=>{
  if(e.key==='Enter'||e.key===' '){e.preventDefault();display(el,keyPhrase(el))}
 })
}
// A shared link can open a local, indexed passage. It never launches Live Lean.
const requested=new URLSearchParams(location.search).get('lean')
if(requested)window.addEventListener('load',()=>requestAnimationFrame(()=>{
 const scope=document.getElementById(location.hash.slice(1))||document
 const target=[...scope.querySelectorAll('[data-lean]')].find(el=>el.dataset.lean===requested)
 if(active||reference||!target||!target.getClientRects().length)return
 target.scrollIntoView({block:'center',behavior:'instant'})
 display(target,keyPhrase(target),target)
}),{once:true})
window.addEventListener('hashchange',()=>{
 const source=reference?.trigger||active
 if(source&&!source.getClientRects().length)close(false)
})
closer.onclick=()=>close()
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||(!active&&!reference)||document.querySelector('dialog[open]'))return
 e.preventDefault()
 if(reference)backFromReference()
 else if(live.hasAttribute('open'))live.close()
 else close()
})
document.addEventListener('click',e=>{
 if((active||reference)&&e.target.closest('a[href^="#"]'))close(false)
})
})()
