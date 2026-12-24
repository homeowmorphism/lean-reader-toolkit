// SubVerso supplies resolved names and types. Pinned sources supply the declaration text.
function declarationReader({drawer,reader,frame,view,link,buttons,phrase,section,loadRecord,updateReading,currentPassage}){
 const {symbols,aliases}=declarations
 const get=id=>document.getElementById(id)
 const heading=get('lean-heading'),hint=get('lean-hint')
 const back=get('lean-back'),tip=get('declaration-tip'),guide=get('lean-guide')
 const inspect=get('lean-inspect')
 const modifier=/Mac|iPhone|iPad/.test(globalThis.navigator?.platform)?'⌘':'Ctrl'
 const table=key=>Object.assign(Object.create(null),declarations[key])
 const sources=table('locations'),signatures=table('signatures'),spellings=table('spellings')
 const scope=table('bindings'),overrides=table('overrides')
 const syntax={
  Prop:'The universe of propositions. A term of a proposition is a proof of it.',
  Type:'A universe of types. Type on its own means Type 0.',
  '∀':'For every value of the specified type, the proposition holds.'
 }
 let stack=[],base,current=null,hot=null,selected=null
 function info(source){
  const [file,range]=source.split('#'),repo=file.split('/')[4]
  const owner=repositories[repo]||repo
  const numbers=[...new Set(range.replaceAll('L','').split('-'))].join('–')
  return {owner,lines:file.split('/').at(-1)+' · '+numbers}
 }
 function sourceLink(url){
  link.hidden=url.startsWith('local:')
  if(link.hidden){
   link.removeAttribute('href')
   link.removeAttribute('title')
   return
  }
  const {owner,lines}=info(url)
  link.href=url
  link.textContent=owner+' source ↗'
  link.title=lines
 }
 // A move between names should never blank the popup. Pending opens are
 // independent of the grace period for moving onto the popup itself.
 const previews=new WeakMap()
 let pending=null,openTimer,closeTimer
 function cancelOpen(){
  clearTimeout(openTimer)
  pending=null
 }
 function hide(){
  cancelOpen()
  clearTimeout(closeTimer)
  hot?.removeAttribute('aria-describedby')
  hot=null
  tip.hidden=true
 }
 function clearSelection(focus=false){
  if(!selected)return
  const el=selected
  selected=null
  el.setAttribute('aria-expanded','false')
  inspect.hidden=true
  if(focus){el.focus({preventScroll:true});hide()}
 }
 // A short signature is useful even when the full declaration isn't bundled.
 // Keep this selection independent of the transient hover and definition stack.
 function inspectName(el){
  hide()
  if(selected===el){clearSelection(true);return}
  clearSelection()
  const {name,data}=previews.get(el)
  selected=el
  el.setAttribute('aria-expanded','true')
  const {owner,lines}=info(data.source)
  inspect.querySelector('strong').textContent=name
  inspect.querySelector('code').textContent=data.signature||data.code||''
  inspect.querySelector('p').textContent=data.hint||''
  const source=inspect.querySelector('a')
  source.href=data.source
  source.title=owner+' · '+lines
  source.setAttribute('aria-label','Open '+name+' on GitHub in a new tab')
  const close=inspect.querySelector('button')
  close.onclick=()=>clearSelection(true)
  inspect.hidden=false
  close.focus({preventScroll:true})
  const screen=reader.getBoundingClientRect(), box=inspect.getBoundingClientRect()
  if(box.bottom>screen.bottom)reader.scrollTop+=Math.min(box.bottom-screen.bottom+8,box.top-screen.top)
 }
 function preview(a){
  cancelOpen()
  clearTimeout(closeTimer)
  if(!a.isConnected||drawer.hidden||!previews.has(a))return
  if(a===selected){hide();return}
  if(hot===a&&!tip.hidden)return
  hot?.removeAttribute('aria-describedby')
  hot=a
  const {name,data}=previews.get(a)
  const loc=data.source?info(data.source):null
  const anchor=a.getBoundingClientRect(),edge=drawer.getBoundingClientRect()
  const area=frame.getBoundingClientRect()
  const top=Math.max(0,anchor.top),bottom=Math.min(innerHeight,anchor.bottom)
  // Keep the whole source available to the pointer. On small screens
  // prefer the space outside the code block and never cover the active line.
  const side=edge.left>=300
  const width=side?Math.min(380,edge.left-20):Math.min(380,innerWidth-24)
  const left=side?edge.left-width-8:Math.min(innerWidth-width-12,Math.max(12,anchor.left-18))
  const cap=Math.min(310,innerHeight*.45)
  let y=(top+bottom)/2,above=false,height=cap
  if(!side){
   const over=Math.min(area.top,top),under=Math.max(area.bottom,bottom)
   if(Math.max(over,innerHeight-under)>=Math.min(cap+16,200)){
    above=over>=innerHeight-under
    y=above?over-6:under+6
   }else{
    above=top>=innerHeight-bottom
    y=above?top-6:bottom+6
   }
   height=Math.max(40,Math.min(cap,(above?y:innerHeight-y)-8))
  }
  tip.querySelector('strong').textContent=name
  const lines=(data.signature||data.code||'').split('\n'),snippet=lines.slice(0,4).join('\n')
  const code=tip.querySelector('code')
  code.hidden=!snippet
  code.textContent=snippet.slice(0,255)+(lines.length>4||snippet.length>255?' …':'')
  tip.querySelector('p').textContent=data.hint||''
  const source=tip.querySelector('small')
  source.hidden=!loc
  source.textContent=!loc?'':loc.owner+' · '+loc.lines+' · '+(data.external?'Preview here':'Opens here')+' · '+modifier+'-click for GitHub'
  tip.style.maxHeight=height+'px'
  tip.style.width=width+'px'
  tip.style.left=left+'px'
  tip.hidden=false
  tip.scrollTop=0
  a.setAttribute('aria-describedby',tip.id)
  const h=tip.offsetHeight
  tip.style.top=Math.max(8,Math.min(side?y-h/2:above?y-h:y,innerHeight-h-8))+'px'
 }
 function schedule(el){
  if(el===selected){hide();return}
  clearTimeout(closeTimer)
  cancelOpen()
  if(el===hot)return
  pending=el
  openTimer=setTimeout(()=>preview(el),hot?60:100)
 }
 function enter(e){
  if(e.pointerType!=='touch')schedule(e.currentTarget)
 }
 // The pointer can stay on the same name across a tab switch or lazy redraw.
 // In those cases the browser need not issue a second pointerenter.
 function resumeHover(){
  if(drawer.hidden||hot||pending||!document.hasFocus()||!matchMedia('(any-hover:hover)').matches)return
  const el=view.querySelector(':is(a,.lean-type,.lean-keyword):hover')
  if(el&&previews.has(el))schedule(el)
 }
 function delayedHide(e){
  if(e&&e.currentTarget!==tip&&e.currentTarget!==hot&&e.currentTarget!==pending)return
  cancelOpen()
  clearTimeout(closeTimer)
  closeTimer=setTimeout(hide,260)
 }
 function bindPreview(el,name,data){
  previews.set(el,{name,data})
  el.addEventListener('pointerenter',enter)
  el.addEventListener('pointerleave',delayedHide)
  el.addEventListener('focus',()=>{if(el.matches(':focus-visible'))preview(el)})
  el.addEventListener('blur',()=>{if(el===hot)hide()})
 }
 tip.addEventListener('pointerenter',()=>{cancelOpen();clearTimeout(closeTimer)})
 tip.addEventListener('pointerleave',delayedHide)
 document.addEventListener('pointerdown',e=>{
  if(!tip.contains(e.target)&&!hot?.contains(e.target))hide()
 },{passive:true})
 reader.addEventListener('scroll',hide,{passive:true})
 frame.addEventListener('scroll',hide,{passive:true})
 frame.addEventListener('pointermove',e=>{
  if(!hot&&!pending&&e.pointerType==='mouse'&&e.target!==selected&&previews.has(e.target))schedule(e.target)
 },{passive:true})
 window.addEventListener('focus',()=>requestAnimationFrame(resumeHover))
 window.addEventListener('resize',hide)
 window.addEventListener('blur',hide)
 // Short editorial notes for the syntax used in the checked passages.
 const notes={
  theorem:'The name and statement come first. The expression after := proves the statement.',
  lemma:'This introduces a named result with its proof, just like theorem.',
  by:'Start a proof in steps. Lean gives the tactics that follow a goal to prove.',
  rw:'Use the equalities in brackets to rewrite the goal in order. Lean then tries to finish by reflexivity.',
  exact:'Give Lean a proof of the current goal.',
  have:'Introduce a fact or a local definition for the rest of the proof.',
  simp:'Apply simplification rules to the goal.',
  simpa:'Simplify the goal and try to finish it. With using, Lean also simplifies the proposed proof’s type.',
  using:'Supply the expression that should prove the simplified goal.',
  only:'Limit the simplifier to the listed rules and its built-in reductions.',
  ext:'Apply an extensionality lemma. For example, two subgroups are equal if they have the same elements.',
  cases:'Split the proof according to the possible forms of the chosen term.',
  with:'Introduce the branches of the case split.',
  'convert!':'Use a proof of a related statement and leave the necessary equalities as new goals.',
  rwa:'Rewrite, then look for a hypothesis that proves the result.',
  at:'Specify which hypothesis or goal the tactic should change.',
  refine:'Give a partial proof. The holes in it become new goals.',
  simp_rw:'Rewrite repeatedly with the given rules in order, including under binders.',
  classical:'Allow classical reasoning when Lean needs to decide whether a proposition holds.',
  def:'Give a name to a mathematical object or construction.',
  abbrev:'Define a shorthand that Lean can unfold readily.',
  fun:'Define a function by giving its arguments and the value it returns.',
  instance:'Provide a value that Lean can find automatically when it needs an instance of this class.',
  priority:'Set the order in which Lean should try this instance.',
  class:'Define a type whose instances Lean can search for automatically.',
  structure:'Define a type of records by listing their fields.',
  extends:'Inherit the fields of another structure.',
  where:'Introduce the fields or definitions that follow.',
  variable:'Declare parameters that later definitions and theorems can use.',
  protected:'Keep this name qualified when its namespace is opened.',
  section:'Begin a local scope for variables and other settings.',
  noncomputable:'Allow a definition to depend on objects that have no executable implementation.',
  to_additive:'Ask Lean to generate the corresponding additive declaration from a multiplicative one.',
  let:'Bind a name to a value within this expression.',
  intro:'Introduce a variable or assumption from the goal.',
  apply:'Use a theorem whose conclusion matches the goal and prove the remaining premises.',
  obtain:'Give names to the parts of a fact or witness.',
  induction:'Prove the result by induction on the specified object.',
  rcases:'Break a hypothesis into its constituent cases or witnesses.',
  match:'Choose a result according to the form of a value.',
  rfl:'Close a goal by reflexivity when the expressions agree by computation.',
  show:'Restate the target in a definitionally equal form.',
  inferInstance:'Ask Lean to supply the instance required by the expected type.'
 }
 function noteFor(token,keyword=false){
  if(Object.hasOwn(notes,token))return {keyword:true,hint:notes[token]}
  if(Object.hasOwn(syntax,token))return {keyword:true,hint:syntax[token]}
  return {keyword}
 }
 function resolve(token){
  const key=Object.hasOwn(aliases,token)?aliases[token]:token
  return Object.hasOwn(symbols,key)?[key,symbols[key]]:null
 }

 function externalSource(text,source,name,data){
  const el=document.createElement('a')
  el.href=source
  el.target='_blank'
  el.rel='noopener'
  el.className='lean-external'
  el.textContent=text
  el.dataset.destination=data.local?'binder':'definition'
  el.setAttribute('aria-label',text+' · preview '+(data.local?'binder':'definition')+' here')
  el.setAttribute('aria-controls','lean-inspect')
  el.setAttribute('aria-expanded','false')
  if(data.keyword)el.classList.add('lean-keyword')
  if(data.signature)el.classList.add('lean-type')
  bindPreview(el,name,{...data,source,external:true})
  el.addEventListener('click',e=>{
   e.stopPropagation()
   if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return
   e.preventDefault()
   const pair=el.closest('[data-word]')
   if(!current&&pair)phrase(base.item,Number(pair.dataset.word))
   inspectName(el)
  })
  return el
 }

 // Tokenize the complete passage *before* splitting it into highlighted phrases.
 // Every coordinate, including SubVerso's, is a UTF-16 offset in this same string.
 const lex=/\/--?[\s\S]*?-\/|--[^\n]*|"(?:\\.|[^"\\])*"|\.?[\p{L}_][\p{L}\p{M}\p{N}_']*(?:\.[\p{L}_][\p{L}\p{M}\p{N}_']*)*|→ₙ\*|≃[g*]?|∃!?|⁻¹|[∀∧∨↔≠¬∈≤⊥⊤∣≥→]|(?<![:<>=])=(?![=>])|(?<!<)<(?![=>;])|(?<=\s)[*+^](?=\s)/gu
 function layout(code,tokens){
  const parts=[]
  let pos=0
  function fill(end){
   for(const m of code.slice(pos,end).matchAll(lex)){
    if(/^(?:--|\/-|")/.test(m[0]))continue
    const i=pos+m.index
    parts.push([i,i+m[0].length,'manual',m[0],''])
   }
  }
  for(const token of tokens||[]){
   if(token[0]<pos)continue
   fill(token[0])
   parts.push(token)
   pos=token[1]
  }
  fill(code.length)
  return parts
 }
 function drawPassage(code,tokens){
  const {url}=currentPassage()
  // A pasted excerpt has no compiler identities or upstream location.
  if(url.startsWith('local:'))return (text,box)=>box.append(text)
  const [file,range]=url.split('#L')
  const line=i=>file+'#L'+(parseInt(range,10)+code.slice(0,i).split('\n').length-1)
  const runs=layout(code,tokens)
  const bindings=new Map(),locals=new Map(),binderLines=new Map(),lines=code.split('\n')
  const baseLine=parseInt(range,10)
  for(const [since,at,terms,line] of scope[file]||[]){
   if(line)binderLines.set(at,line)
   if(since<=baseLine)for(const t of terms.split(' '))locals.set(t,at)
  }
  // SubVerso records a binder per variable identity. For source-only
  // passages, track explicit introductions and the pinned section context.
  const intro=/(?:[({[∀∃]|\b(?:intro|intros|ext|by_contra|by_cases|let|have|suffices|induction)\s+)([\p{L}\p{N}_' ]+?)(?=\s*(?:[:,∈|]|$))|\bfun\s+([^=↦\n]+?)(?=\s*(?:=>|↦))|(?:\bwith\s+|\| (?:_|succ) )([\p{L}\p{N}_' |]+?)(?=\s*(?:=>|$))|(?:obtain\s+|^\s*|\bwith\s+|\|\s*)⟨([\p{L}\p{N}_', -]+)⟩(?=\s*(?::|\||$))/gu
  const introductions=new Map()
  for(const [i,str] of lines.entries()){
   const names=new Set()
   for(const match of str.matchAll(intro)){
    const group=match.slice(1).find(Boolean)
    for(const name of group.match(/_?[\p{L}][\p{L}\p{N}_']*/gu)||[])names.add(name)
   }
   if(/\bhave\s*:=/.test(str))names.add('this')
   const branch=/^\s*\| (?:\.\w+ )?([a-z]\w*)\s*(?:_ |\+\s*\d+\s*)?=>/.exec(str)
   if(branch)names.add(branch[1])
   for(const group of str.matchAll(/\{([a-z](?: [a-z])*)\}/g))if(/_mem'/.test(str))for(const t of group[1].split(' '))names.add(t)
   introductions.set(i+baseLine,names)
  }
  let row=baseLine
  for(const [start,end,kind,full] of runs){
   const token=code.slice(start,end),n=baseLine+code.slice(0,start).split('\n').length-1
   while(row<=n){
    for(const t of introductions.get(row)||[])locals.set(t,row)
    row++
   }
   if(kind==='var'&&full!==''){
    bindings.set(start,baseLine+code.slice(0,Number(full)).split('\n').length-1)
   }else if((kind==='manual'||kind==='var')&&locals.has(token)&&!overrides[url]?.[token]&&!overrides[file]?.[token]&&!resolve(token)&&!sources[token]&&!spellings[token]){
    bindings.set(start,locals.get(token))
   }
  }
  function makeLink(run,text){
   const [start,end,kind,full,sig]=run
   const token=code.slice(start,end)
   if(/^_+$/.test(token))return document.createTextNode(text)
   const local=kind==='var'||bindings.has(start)
   const keyword=kind==='keyword'||kind==='sort'
   const original=kind==='const'?full.replace(/^(MulAction\.)?Reading\./,'$1'):token
   const short=original.replace(/^\./,'')
   // Authored disambiguations are scoped to the excerpt or file. A
   // compiler-resolved constant always takes precedence over those hints.
   let canonical=original
   if(!local&&kind!=='const'){
    const specific=overrides[url]?.[original]??overrides[file]?.[original]
    const owner=/^(?:class inductive|inductive|structure|class) (\w+)\b/.exec(code)?.[1]
    if(typeof specific==='string')canonical=specific
    else if(owner&&sources[owner+'.'+short])canonical=owner+'.'+short
    else if(keyword&&sources[full])canonical=full
    else if(!resolve(original)&&spellings[original])canonical=spellings[original]
   }
   const found=local?null:resolve(canonical)
   const name=found?found[0]:keyword||canonical.startsWith('Lean.Parser.')?token:canonical
   const data=found?{...found[1]}:noteFor(token,keyword)
   const binder=bindings.get(start)
   const isHead=kind==='const'&&full.includes('Reading.')||
    kind==='manual'&&/(?:^|\s)(?:theorem|def|lemma|inductive|abbrev|structure|class)\s+$/.test(code.slice(0,start))
   const indexed=found&&found[0]!==current&&found[1].source!==url
   const target=found?data.source:local?(binder!=null?file+'#L'+binder:null):
    isHead?line(start):sources[canonical]
   if(sig)data.signature=local?token+' : '+sig:sig.replace(/\bReading\./g,'')
   if(target&&!found&&!data.signature&&!local){
    data.code=signatures[canonical]||(isHead?lines[code.slice(0,start).split('\n').length-1].trim():'')
   }
   if(local&&binder!=null&&!data.signature)data.signature=lines[binder-baseLine]?.trim()||binderLines.get(binder)||'Declared on line '+binder+'.'
   data.local=local
   if(!target){
    // The optional index may still be in flight. Keep the text readable
    // without making a false promise about an unknown destination.
    if(!data.signature&&!data.hint)return document.createTextNode(text)
    const label=document.createElement('span')
    label.className=data.keyword?'lean-keyword':'lean-type'
    label.textContent=text
    label.tabIndex=0
    bindPreview(label,name,data)
    return label
   }
   if(!indexed)return externalSource(text,target,name,data)
   const el=document.createElement('a')
   el.textContent=text
   el.className='lean-name'
   el.href=target
   el.target='_blank'
   el.rel='noopener'
   el.dataset.symbol=name
   bindPreview(el,name,data)
   el.addEventListener('click',e=>{
    e.stopPropagation()
    hide()
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return
    e.preventDefault()
    const pair=el.closest('[data-word]')
    if(!current&&pair)phrase(base.item,Number(pair.dataset.word))
    stack.push({current,modified:currentPassage().modified,frame:frame.scrollTop,
     reader:reader.scrollTop,position:[...view.querySelectorAll('a')].indexOf(el)})
    show(name)
    back.focus({preventScroll:true})
   })
   return el
  }
  return function draw(text,box,offset){
   let cursor=offset
   const limit=offset+text.length
   for(const run of runs){
    const start=Math.max(offset,run[0]),end=Math.min(limit,run[1])
    if(start>=end)continue
    if(start>cursor)box.append(code.slice(cursor,start))
    box.append(makeLink(run,code.slice(start,end)))
    cursor=end
   }
   if(cursor<limit)box.append(code.slice(cursor,limit))
  }
 }
 function open(item,at){
  hide()
  base={item,at}
  stack=[]
  current=null
  buttons.hidden=hint.hidden=false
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
  buttons.hidden=true
  back.hidden=false
  back.textContent='← Back to '+(stack.at(-1).current||(base.item.backTitle||base.item.title))
  loadRecord(entry.source,entry.code)
  guide.hidden=!view.querySelector('a')
  reader.scrollTop=frame.scrollTop=0
 }
 function restore(){
  hide()
  const last=stack.pop()
  if(!last)return
  if(last.current)show(last.current)
  else section(base.item,base.at)
  currentPassage().modified=last.modified
  updateReading()
  const target=view.querySelectorAll('a')[last.position]||frame
  target.focus({preventScroll:true})
  reader.scrollTop=last.reader
  frame.scrollTop=last.frame
  hide()
 }
 back.onclick=restore
 document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||get('live-lean').hasAttribute('open')||drawer.hidden||drawer.querySelector('.margin-reference:not([hidden])')||document.querySelector('dialog[open]'))return
  if(!tip.hidden||pending){hide();e.preventDefault();e.stopImmediatePropagation()}
  else if(selected){clearSelection(true);e.preventDefault();e.stopImmediatePropagation()}
  else if(stack.length){restore();e.preventDefault();e.stopImmediatePropagation()}
 },true)
 return {drawPassage,open,hide,clearSelection,resumeHover,modifier,sourceLink,sources,signatures,spellings,scope,overrides}
}
