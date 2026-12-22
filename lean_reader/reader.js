// A citation opens beside its passage. The text stays available as the reader follows the code.
;(()=>{
if(!document.getElementById("lean-margin"))return
const $=id=>document.getElementById(id)
const drawer=$('lean-margin'),reader=drawer.querySelector('.margin-body')
const buttons=$('lean-sections'),frame=$('lean-text'),view=frame.querySelector('code')
const link=$('lean-original'),folder=$('lean-folder'),closer=$('close-lean')
const live=$('live-lean'), launch=$('launch-lean')
const more=$('lean-more'),details=$('lean-details')
function disclosure(show){
  more.setAttribute('aria-expanded',String(show))
  details.hidden=!show
  more.textContent=show?'Hide details':$('lean-info').hidden||!$('lean-info').childElementCount?'Source details':'Full statement and sources'
}
more.onclick=()=>disclosure(details.hidden)
launch.onclick=()=>{
 if(!active)return
 browser.hide()
 const code=liveExample(active.dataset.lean,$('lean-back').hidden?null:$('lean-heading').textContent,link.href)
 if(code)live.open({code,note:folios[active.dataset.lean].exampleNote||'Editable exercise in Live Lean.'})
}
live.addEventListener('lean-open',()=>{reader.inert=true})
live.addEventListener('lean-close',()=>{reader.inert=false;launch.focus({preventScroll:true})})
let active=null,word=-1,origin=null,openingScroll=null
const openers=[...document.querySelectorAll('[data-open-lean]')]
function updateOpeners(){
 for(const button of openers){
  const opened=button.bound===active
  button.setAttribute('aria-expanded',String(opened))
  button.querySelector('span').textContent=opened?'Close Lean':'View in Lean'
 }
}
function typeset(code,box){
 for(const token of code.split(/(\b(?:def|theorem|class|abbrev|exact|by|have|let|intro|induction|using|with|apply|obtain|refine|by_cases|rw|rcases|inferInstance|match|open|in|rfl|simpa|show|fun|from)\b|[∀∃≃↔→∧∨⊤⊥])/gu).entries()){
  const [n,part]=token
  if(!part)continue
  if(n%2){
    const el=document.createElement('b')
    el.textContent=part
    box.append(el)
  }else{
   const pieces=part.split(/(?<=[._])(?=[a-zA-Z])/u)
   for(const [i,p] of pieces.entries()){
    if(i)box.append(document.createElement('wbr'))
    box.append(document.createTextNode(p))
   }
  }
 }
}
const browser=declarationReader({drawer,reader,frame,view,link,folder,buttons,typeset,phrase,section,disclosure})
function phrase(item,index){
 word=index
 $('lean-hint').textContent=item.gloss[index][1]
 const spans=[...active.querySelectorAll('[data-word]')]
 for(const e of spans)e.classList.toggle('linked',Number(e.dataset.word)===index||(item.relatedWords?.[index]||[]).includes(Number(e.dataset.word)))
 for(const b of view.querySelectorAll('[data-word]'))b.classList.toggle('matched',Number(b.dataset.word)===index)
}
function paint(code,item,at){
 view.replaceChildren()
 const matches=[]
 for(const [i,[t,,page=0]] of (item.gloss||[]).entries()){
  if(page!==at)continue
  const start=code.indexOf(t)
  if(start!==-1)matches.push({i,t,start})
 }
 if(at===0&&item.focus){
  const start=code.indexOf(item.focus)
  if(start>=0)matches.push({i:-1,t:item.focus,start})
 }
 let pos=0
 for(const {i,t,start} of matches.sort((a,b)=>a.start-b.start)){
  if(start<pos)continue
  browser.render(code.slice(pos,start),view)
  const b=document.createElement(i===-1?'mark':'span')
  browser.render(t,b)
  if(i!==-1){
   b.dataset.word=i
   b.onclick=()=>phrase(item,i)
   if(!b.querySelector('a')){
    b.tabIndex=0
    b.setAttribute('role','button')
    b.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();phrase(item,i)}}
   }
  }
  view.append(b)
  pos=start+t.length
 }
 browser.render(code.slice(pos),view)
 $('lean-guide').hidden=!view.querySelector('a')
 if(word>=0&&matches.some(m=>m.i===word))phrase(item,word)
}
function section(item,at){
 live.dispose?.()
 browser.open(item,at)
 disclosure(false)
 const [label,url]=item.sections[at]
 browser.sourceLink(url,item.related)
 launch.hidden=typeof live.open!=='function'||!liveExample(active.dataset.lean,null,url)
 $('lean-hint').textContent=item.notes?.[label]||item.hint||''
 active.querySelectorAll('.linked').forEach(e=>e.classList.remove('linked'))
 paint(extracts[url],item,at)
 frame.scrollTop=0
 for(const [n,b] of Array.from(buttons.children).entries())b.setAttribute('aria-pressed',String(n===at))
}
function close(returnFocus=true){
 if(!active)return
 live.dispose?.()
 const src=active, top=src.getBoundingClientRect().top,atTop=window.scrollY<3
 const reset=openingScroll&&Math.abs(window.scrollY-openingScroll.end)<2
 src.setAttribute('aria-expanded','false')
 src.querySelectorAll('.linked').forEach(e=>e.classList.remove('linked'))
 active=null
 updateOpeners()
 browser.hide()
 drawer.hidden=true
 document.body.classList.remove('with-lean')
 if(returnFocus)(origin||src).focus({preventScroll:true})
 origin=null
 if(reset)window.scrollTo({top:openingScroll.start,behavior:'instant'})
 else if(atTop)window.scrollTo({top:0,behavior:'instant'})
 else if(top>=0&&top<innerHeight)window.scrollBy({top:src.getBoundingClientRect().top-top,behavior:'instant'})
}
function display(trigger,index=-1,from=trigger){
 if(active===trigger&&index<0){close();return}
 const item=folios[trigger.dataset.lean]
 if(!item)return
 word=index
 const page=item.gloss?.[word]?.[2]??0
 if(active===trigger){
  section(item,page)
  reader.scrollTop=0
  return
 }
 const targetY=trigger.getBoundingClientRect().top,atTop=window.scrollY<3
 const start=window.scrollY,wasOpen=Boolean(active)
 active?.setAttribute('aria-expanded','false')
 active?.querySelectorAll('.linked').forEach(e=>e.classList.remove('linked'))
 active=trigger
 origin=from
 updateOpeners()
 active.setAttribute('aria-expanded','true')
 drawer.classList.toggle('parallel',Boolean(item.relatedWords))
 $('lean-heading').textContent=item.title
 $('lean-hint').textContent=item.hint
 const scope=$('lean-info')
 scope.replaceChildren()
 if(item.scope){
   const h=document.createElement('h3'),p=document.createElement('p')
   h.textContent='Full statement'
   p.textContent=item.scope
   scope.append(h,p)
 }
 buttons.replaceChildren()
 if(item.sections.length>1)item.sections.forEach(([label],i)=>{
   const b=document.createElement('button')
   b.type='button'
   b.textContent=label
   b.onclick=()=>section(item,i)
   buttons.append(b)
 })
 section(item,page)
 drawer.hidden=false
 document.body.classList.add('with-lean')
 reader.scrollTop=0
 const bounds=drawer.getBoundingClientRect()
 const limit=bounds.left<4?bounds.top:innerHeight
 const pos=trigger.getBoundingClientRect()
 const toggle=openers.find(b=>b.bound===trigger)
 const bottom=bounds.left<4&&toggle?Math.max(pos.bottom,toggle.getBoundingClientRect().bottom):pos.bottom
 const desired=Math.max(12,Math.min(targetY,limit-(bottom-pos.top)-12))
 if(atTop&&pos.bottom<=limit-12&&bounds.left>4)window.scrollTo({top:0,behavior:'instant'})
 else if(window.scrollY>1||bottom>limit-12||pos.top<0)window.scrollBy({top:pos.top-desired,behavior:'instant'})
 openingScroll=wasOpen?null:{start,end:window.scrollY}
 closer.focus({preventScroll:true})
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
 if(active||!target||!target.getClientRects().length)return
 target.scrollIntoView({block:'center',behavior:'instant'})
 display(target,keyPhrase(target))
}),{once:true})
window.addEventListener('hashchange',()=>{
 if(active&&(!active.getClientRects().length))close(false)
})
closer.onclick=()=>close()
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&active&&!document.querySelector('dialog[open]')){e.preventDefault();if(live.hasAttribute('open'))live.close();else close()}
})
document.addEventListener('click',e=>{
 if(active&&e.target.closest('a[href^="#"]'))close(false)
})
})()
