;(()=>{
'use strict'
const $=id=>document.getElementById(id)
const {find,validate,attach,revise,article,rangeEnd,rank}=WriterCore
const resources=JSON.parse($('resources').textContent),library=resources.library
const search=$('search')
const prose=$('prose'),title=$('title'),source=$('source'),note=$('note')
const blank=()=>({format:1,title:'',text:'',snippets:[],links:[]})
let draft=blank(),passageId=null
let range=null,term=null,editing=null,before=null,dirty=false,viewing=false
const feedback=msg=>{$('feedback').textContent=msg}
const proof=()=>find(library,draft.snippets,passageId)
function fit(el){el.style.height='auto';el.style.height=(el.scrollHeight+2)+'px'}
function layout(){
 if(viewing)document.body.style.setProperty('--bar',document.querySelector('header').offsetHeight+'px')
 else {fit(title);fit(prose)}
}
window.addEventListener('resize',layout)
function mark(text,active=false){
 const m=document.createElement('mark')
 m.textContent=text;m.classList.toggle('current',active)
 return m
}
function button(txt,fn){
 const b=document.createElement('button')
 b.type='button';b.textContent=txt;b.onclick=fn
 return b
}
function drawProse(){
 const layer=$('underlay')
 layer.replaceChildren()
 let from=0
 for(const item of draft.links){
  layer.append(draft.text.slice(from,item.start),mark(item.words,item===editing))
  from=rangeEnd(item)
 }
 layer.append(draft.text.slice(from))
}
function drawLinks(){
 drawProse()
 const list=$('linked')
 list.replaceChildren()
 $('links').hidden=!draft.links.length
 for(const l of draft.links){
  const row=document.createElement('div');row.className='linkrow'
  const edit=button(l.words,()=>editLink(l)),code=document.createElement('code')
  code.textContent=l.quote
  edit.append(' → ',code)
  edit.title='Edit this link'
  const remove=button('Unlink',()=>{
   draft.links=draft.links.filter(link=>link!==l)
   dirty=true;clearSelection();drawLinks();feedback('Link removed. Your sentence is unchanged.')
  })
  remove.setAttribute('aria-label','Unlink '+l.words)
  row.append(edit,remove);list.append(row)
 }
}
function drawCode(){
 const p=proof(),options=p?.options||[]
 $('lookup').hidden=!!p
 $('passage-view').hidden=!p
 $('proof-title').textContent=p?.title||''
 $('status').textContent=p?(p.status||'Unchecked'):''
 if(!p){source.textContent='';$('choices').replaceChildren();return}
 const parts=term?[{...term,active:true}]:[]
 for(const o of options){
  const offset=p.code.indexOf(o.quote)
  if(offset>=0&&!parts.some(t=>offset<t.offset+t.quote.length&&t.offset<offset+o.quote.length))
   parts.push({offset,quote:o.quote})
 }
 const scroll=source.scrollTop
 source.replaceChildren()
 let from=0
 for(const part of parts.sort((a,b)=>a.offset-b.offset)){
  const m=mark(part.quote,part.active)
  m.onclick=()=>{if(getSelection().isCollapsed)choose(part.offset,part.quote)}
  source.append(p.code.slice(from,part.offset),m)
  from=part.offset+part.quote.length
 }
 source.append(p.code.slice(from))
 source.scrollTop=scroll
 $('choices').replaceChildren()
 for(const opt of options){
  const b=button(opt.quote,()=>choose(p.code.indexOf(opt.quote),opt.quote))
  b.setAttribute('aria-pressed',String(term?.quote===opt.quote))
  $('choices').append(b)
 }
 if(!options.length){
  const full=button('Use whole passage',()=>choose(0,p.code))
  full.setAttribute('aria-pressed',String(term?.quote===p.code))
  $('choices').append(full)
 }
}
function update(){
 const ready=!!(range&&term&&passageId)
 $('words').hidden=!range
 $('words').textContent=range?'“'+range.words+'”':''
 $('jump').hidden=!range
 $('attach').hidden=!ready
 $('attach').textContent=editing?'Update link':'Link phrase'
 $('explanation').hidden=!ready
 $('actions').hidden=!range&&!passageId
 $('instruction').textContent=!range?'Select a phrase in your article.':
  !term?'Select the matching expression in the code.':''
}
function setPassage(id){
 passageId=id
 term=null;note.value='';source.scrollTop=0
 search.value='';$('results').replaceChildren()
 feedback('');drawCode();update()
}
function clearSelection(){
 range=editing=null;setPassage(null);drawProse()
}
function editLink(l){
 editing=l;range={start:l.start,words:l.words}
 setPassage(l.source);term={offset:l.offset,quote:l.quote};note.value=l.note
 feedback('');drawProse();drawCode();update()
 if(matchMedia('(max-width:850px)').matches)$('annotate').scrollIntoView({block:'start'})
}
function choose(offset,quote){
 if(term?.offset===offset&&term.quote===quote)return
 term={offset,quote}
 const saved=proof().options?.find(o=>o.quote===quote)
 note.value=saved?.note||''
 feedback('');drawCode();update()
}
function selection(){
 const raw=prose.value.slice(prose.selectionStart,prose.selectionEnd),words=raw.trim()
 if(!words)return
 const start=prose.selectionStart+raw.indexOf(words)
 if(range?.start===start&&range.words===words)return
 if(words.includes('\n')){clearSelection();feedback('Select a phrase within one paragraph.');return}
 const existing=draft.links.find(l=>l.words===words&&l.start===start)
 if(existing){editLink(existing);return}
 if(editing)setPassage(null)
 else if(range){term=null;note.value=''}
 editing=null;range={start,words}
 drawProse();drawCode();feedback('');update()
}
function codeSelection(){
 const sel=getSelection()
 if(!sel.rangeCount||sel.isCollapsed||!source.contains(sel.anchorNode)||!source.contains(sel.focusNode))return
 const r=sel.getRangeAt(0),quote=r.toString().trim()
 if(!quote)return
 const prefix=r.cloneRange();prefix.selectNodeContents(source);prefix.setEnd(r.startContainer,r.startOffset)
 const at=prefix.toString().length+r.toString().indexOf(quote)
 if(proof().code.startsWith(quote,at))choose(at,quote)
}
prose.addEventListener('select',selection)
prose.addEventListener('pointerup',selection)
prose.addEventListener('keyup',selection)
source.addEventListener('mouseup',codeSelection)
source.addEventListener('keyup',codeSelection)
source.addEventListener('touchend',()=>requestAnimationFrame(codeSelection))
prose.addEventListener('beforeinput',e=>{before=[prose.selectionStart,prose.selectionEnd,e.inputType]})
prose.oninput=()=>{
 const old=draft.links.length
 draft.links=revise(draft.text,prose.value,draft.links,before)
 draft.text=prose.value;before=null;dirty=true
 if(range||editing)clearSelection()
 drawLinks();fit(prose);update()
 if(draft.links.length<old)feedback('Editing a linked phrase removed its link. Select the new wording to reconnect it.')
}
title.oninput=()=>{draft.title=title.value;dirty=true;fit(title)}
search.oninput=()=>{
 const filter=search.value.trim(),results=$('results')
 results.replaceChildren();feedback('')
 if(!filter)return
 const matches=rank(library,draft.snippets,filter)
 if(!matches.length){feedback('No matches. Try another name or paste Lean.');return}
 for(const {key,title} of matches){
  results.append(button(title,()=>{
   setPassage(key)
   source.focus({preventScroll:true})
  }))
 }
}
$('change').onclick=()=>{setPassage(null);search.focus()}
$('jump').onclick=()=>{
 $('annotate').scrollIntoView({block:'start'})
 const target=passageId?source:search
 target.focus({preventScroll:true})
}
$('attach').onclick=()=>{
 if(!range||!term||!proof())return
 const text=note.value.trim()
 const saved=proof().options?.find(o=>o.quote===term.quote)?.note
 const credit=saved?.match(/ — .+? \(agent\)$/)?.[0]
 const explanation=credit&&text!==saved&&text.endsWith(credit)?text.slice(0,-credit.length):text
 const link={...range,...term,source:passageId,note:explanation}
 try{
  const links=attach(draft.links,link,editing)
  validate({...draft,links},library)
  draft.links=links;dirty=true;clearSelection();drawLinks()
  feedback('Linked “'+link.words+'”. Choose Preview to try it.')
 }catch(e){feedback(e.message)}
}
$('cancel').onclick=clearSelection
$('paste').onclick=()=>{$('pasted').showModal();$('passage').focus()}
$('dismiss').onclick=()=>$('pasted').close()
$('import').onsubmit=e=>{
 e.preventDefault()
 const code=$('snippet').value
 if(!code.trim())return
 const title=$('passage').value.trim()||code.trim().split('\n')[0].slice(0,60)
 draft.snippets.push({title,code});dirty=true
 $('pasted').close();e.target.reset()
 setPassage('local:'+(draft.snippets.length-1))
 choose(0,code)
 if(range)feedback('The full passage is selected. Select a smaller part if you wish.')
}
function download(name,body,type){
 const a=document.createElement('a')
 const url=URL.createObjectURL(new Blob([body],{type}))
 a.href=url;a.download=name;document.body.append(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(url),60000)
}
function load(data){
 draft=validate(data,library);prose.value=draft.text;title.value=draft.title
 clearSelection();drawLinks();layout();dirty=false
}
function discard(){return !dirty||confirm('Discard unsaved changes to the current draft?')}
$('save').onclick=()=>{
 download('lean-draft.json',JSON.stringify(draft,null,2),'application/json')
 dirty=false;feedback('Draft saved. Use Open draft to continue writing.')
}
$('open').onclick=()=>$('file').click()
$('file').onchange=async e=>{
 const file=e.target.files[0];e.target.value=''
 if(!file)return
 try{const next=validate(JSON.parse(await file.text()),library);if(discard())load(next)}
 catch{feedback('Cannot open that draft. Check the file and proof versions.')}
}
$('clear').onclick=()=>{
 if(discard()){load(blank());title.focus()}
}
$('export').onclick=()=>download('article.html',article(draft,resources),'text/html;charset=utf-8')
$('preview').onclick=()=>{
 viewing=!viewing
 $('editor').hidden=viewing;$('reading').hidden=!viewing
 $('open').hidden=$('save').hidden=viewing
 $('preview').textContent=viewing?'Back to writing':'Preview'
 if(viewing){$('reading').srcdoc=article(draft,resources);window.scrollTo(0,0)}
 else $('reading').removeAttribute('srcdoc')
 layout()
}
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true}})
load(draft)
})()
