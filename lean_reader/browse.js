// The symbols come from a pinned declaration index. Unknown tokens stay in plain type.
function declarationReader({drawer,reader,frame,view,link,folder,buttons,typeset,phrase,section,disclosure}){
 const {symbols,aliases}=declarations
 const get=id=>document.getElementById(id)
 const heading=get('lean-heading'),hint=get('lean-hint'),scope=get('lean-info')
 const back=get('lean-back'),tip=get('declaration-tip'),guide=get('lean-guide')
 const syntax={
  Prop:['Prop','The universe of propositions. A term of a proposition is a proof of it.','The-Type-System/Universes/'],
  Type:['Type u','The universe of types at level u. Type on its own means Type 0.','The-Type-System/Universes/'],
  '∀':['∀ x, P x','For every x in the specified type, the proposition P x holds.','Basic-Propositions/Quantifiers/']
 }
 let stack=[],base,current=null,hot=null,delay
 function info(source){
  const [file,range]=source.split('#'),repo=file.split('/')[4]
  const owner=repositories[repo]||repo
  const numbers=[...new Set(range.replaceAll('L','').split('-'))].join('–')
  return {file,owner,repo,lines:file.split('/').at(-1)+' · '+numbers}
 }
 function sourceLink(url,related){
  const {file,owner,repo,lines}=info(url)
  link.href=url
  link.textContent=owner+' source ↗'
  folder.href=file.slice(0,file.lastIndexOf('/')).replace('/blob/','/tree/')
  const extra=get('lean-related')
  extra.hidden=!related||owner===related[0]
  if(!extra.hidden){
   extra.textContent=related[0]+' source ↗'
   extra.href=related[1]
  }
  get('lean-file').textContent=lines
  const ref=file.split('/blob/')[1].split('/')[0]
  get('lean-revision').textContent=repo+' · '+(ref.length===40?ref.slice(0,7):ref)
 }
 function hide(){
  clearTimeout(delay)
  hot?.removeAttribute('aria-describedby')
  hot=null
  tip.hidden=true
 }
 function preview(a,name,data){
  hide()
  hot=a
  const loc=data.syntax?null:info(data.source)
  tip.querySelector('strong').textContent=name
  const lines=data.code.split('\n'),snippet=lines.slice(0,4).join('\n')
  tip.querySelector('code').textContent=snippet.slice(0,230)+(lines.length>4||snippet.length>230?' …':'')
  tip.querySelector('p').textContent=data.hint||''
  tip.querySelector('small').textContent=loc?loc.owner+' · '+loc.lines:'Lean Language Reference ↗'
  if(loc)tip.querySelector('small').textContent+='   ·   '+(/Mac|iPhone|iPad/.test(navigator.platform)?'⌘':'Ctrl')+' + click for source'
  tip.hidden=false
  a.setAttribute('aria-describedby',tip.id)
  const anchor=a.getBoundingClientRect(),edge=drawer.getBoundingClientRect()
  const w=Math.min(380,window.innerWidth-24)
  tip.style.width=w+'px'
  const left=Math.min(window.innerWidth-w-12,Math.max(12,edge.left+12,anchor.left-18))
  const h=tip.offsetHeight
  const area=frame.getBoundingClientRect()
  const above=Math.min(area.top,anchor.top),below=Math.max(area.bottom,anchor.bottom)
  const y=above>=h+16?above-h-7:below+h+16<=innerHeight?below+7:
    anchor.top>=h+16?anchor.top-h-7:anchor.bottom+7
  tip.style.left=left+'px'
  tip.style.top=Math.max(8,Math.min(y,window.innerHeight-h-8))+'px'
 }
 function delayedHide(){clearTimeout(delay);delay=setTimeout(hide,140)}
 tip.addEventListener('pointerenter',()=>clearTimeout(delay))
 tip.addEventListener('pointerleave',hide)
 reader.addEventListener('scroll',hide,{passive:true})
 frame.addEventListener('scroll',hide,{passive:true})
 window.addEventListener('resize',hide)
 function resolve(token){
  if(Object.hasOwn(syntax,token)){
   const [code,hint,page]=syntax[token]
   return [token,{code,hint,source:'https://lean-lang.org/doc/reference/latest/'+page,syntax:true}]
  }
  const key=Object.hasOwn(aliases,token)?aliases[token]:token
  return Object.hasOwn(symbols,key)?[key,symbols[key]]:null
 }
 function render(text,box){
  const lex=/\/--?[\s\S]*?-\/|--[^\n]*|"(?:\\.|[^"\\])*"|\.?[\p{L}_][\p{L}\p{M}\p{N}_']*(?:\.[\p{L}_][\p{L}\p{M}\p{N}_']*)*|≃\*?|∃|∀/gu
  let cursor=0
  for(const m of text.matchAll(lex)){
   const token=m[0],found=resolve(token)
   if(!found)continue
   const [name,data]=found
   if(name===current)continue
   typeset(text.slice(cursor,m.index),box)
   const a=document.createElement('a')
   a.className='lean-name'
   a.href=data.source
   a.target='_blank'
   a.rel='noopener'
   a.textContent=token
   a.dataset.symbol=name
   a.addEventListener('pointerenter',e=>{
    if(e.pointerType!=='touch'){hide();delay=setTimeout(()=>preview(a,name,data),240)}
   })
   a.addEventListener('pointerleave',delayedHide)
   a.addEventListener('focus',()=>{if(a.matches(':focus-visible'))preview(a,name,data)})
   a.addEventListener('blur',hide)
   a.addEventListener('click',e=>{
    e.stopPropagation()
    hide()
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||data.syntax)return
    e.preventDefault()
    const pair=a.closest('[data-word]')
    if(!current&&pair)phrase(base.item,Number(pair.dataset.word))
    stack.push({current,frame:frame.scrollTop,reader:reader.scrollTop,expanded:!get("lean-details").hidden,position:[...view.querySelectorAll('a')].indexOf(a)})
    show(name)
    back.focus({preventScroll:true})
   })
   box.append(a)
   cursor=m.index+token.length
  }
  typeset(text.slice(cursor),box)
 }
 function open(item,at){
  hide()
  base={item,at}
  stack=[]
  current=null
  scope.hidden=buttons.hidden=hint.hidden=false
  back.hidden=true
  heading.textContent=item.title
 }
 function show(name){
  hide()
  current=name
  const entry=symbols[name]
  sourceLink(entry.source)
  heading.textContent=name
  hint.textContent=entry.hint||''
  hint.hidden=!entry.hint
  buttons.hidden=scope.hidden=true
  disclosure(false)
  back.hidden=false
  back.textContent='← Back to '+(stack.at(-1).current||(base.item.backTitle||base.item.title))
  view.replaceChildren()
  render(entry.code,view)
  guide.hidden=!view.querySelector('a')
  reader.scrollTop=frame.scrollTop=0
 }
 function restore(){
  hide()
  const last=stack.pop()
  if(!last)return
  if(last.current)show(last.current)
  else section(base.item,base.at)
  disclosure(last.expanded)
  const target=view.querySelectorAll('a')[last.position]||frame
  target.focus({preventScroll:true})
  reader.scrollTop=last.reader
  frame.scrollTop=last.frame
  hide()
 }
 back.onclick=restore
 document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||get('live-lean').hasAttribute('open')||drawer.hidden||document.querySelector('dialog[open]'))return
  if(!tip.hidden){hide();e.preventDefault();e.stopImmediatePropagation()}
  else if(stack.length){restore();e.preventDefault();e.stopImmediatePropagation()}
 },true)
 return {render,open,hide,sourceLink}
}
