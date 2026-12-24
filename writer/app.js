;(()=>{
'use strict'
const $=id=>document.getElementById(id)
const {find}=WriterCore
const md=WriterMarkdown
const resources=JSON.parse($('resources').textContent),library=resources.library
const author=LeanAuthor.toolkit(resources)
const search=$('search')
const prose=$('prose'),title=$('title'),source=$('source'),note=$('note')
const blank=md.blank
const fonts=document.createElement('style')
fonts.textContent=resources.mathStyle.slice(7,-8)
document.head.append(fonts)
const issue=message=>{$('issue').hidden=!message;$('issue').textContent=message||''}
let links=[]
let draft=blank(),passageId=null
let range=null,term=null,editing=null,dirty=false,viewing=false
const feedback=msg=>{$('feedback').textContent=msg}
const proof=()=>find(library,draft.snippets,passageId)
function fit(el){el.style.height='auto';el.style.height=(el.scrollHeight+2)+'px'}
function layout(){
 if(viewing)document.body.style.setProperty('--bar',document.querySelector('header').offsetHeight+'px')
 else {fit(title);editor.refresh()}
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
function drawLinks(){
 const list=$('linked')
 list.replaceChildren()
 $('links').hidden=!links.length
 for(const l of links){
  const row=document.createElement('div');row.className='linkrow'
  const edit=button(l.words,()=>editLink(l)),code=document.createElement('code')
  code.textContent=l.error?'Relink':l.quote
  if(l.error)row.classList.add('bad-link')
  edit.append(' → ',code)
  edit.title='Edit this link'
  const remove=button('Unlink',()=>{
   editor.replace(l.from,l.to,l.words)
   clearSelection();feedback('Link removed. Your sentence is unchanged.')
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
 range=editing=null;setPassage(null)
}
function editLink(l){
 editing=l;range={start:l.start,words:l.words}
 setPassage(l.source||null)
 if(!l.error){term={offset:l.offset,quote:l.quote};note.value=l.note}
 feedback('');drawCode();update()
 if(matchMedia('(max-width:850px)').matches)$('annotate').scrollIntoView({block:'start'})
}
function choose(offset,quote){
 if(term?.offset===offset&&term.quote===quote)return
 term={offset,quote}
 const saved=proof().options?.find(o=>o.quote===quote)
 note.value=saved?.note||''
 feedback('');drawCode();update()
}
function selection(from,to){
 const raw=draft.text.slice(from,to),words=raw.trim()
 if(!words)return
 const start=from+raw.indexOf(words)
 if(range?.start===start&&range.words===words)return
 if(words.includes('\n')){clearSelection();feedback('Select a phrase within one paragraph.');return}
 const existing=links.find(l=>(l.words===words&&l.start===start)||(l.from===from&&l.to===to))
 if(existing){editLink(existing);return}
 if(links.some(l=>l.from<to&&l.to>from)){clearSelection();feedback('Select one phrase outside the existing links.');return}
 if(editing)setPassage(null)
 else if(range){term=null;note.value=''}
 editing=null;range={start,words}
 drawCode();feedback('');update()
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
source.addEventListener('mouseup',codeSelection)
source.addEventListener('keyup',codeSelection)
source.addEventListener('touchend',()=>requestAnimationFrame(codeSelection))
function changed(text,tree){
 draft.text=text;dirty=true
 if(range||editing)clearSelection()
 const prev=links
 links=author.inspect(draft,tree)
 if(links.length||prev.length)drawLinks()
 issue(links.find(l=>l.error)?.error)
}
const editor=createArticleEditor(prose,changed,selection,pos=>{
 const item=links.find(l=>pos>=l.start&&pos<=l.end)
 if(item)editLink(item)
})
function rawMode(show){
 $('raw').setAttribute('aria-pressed',String(show))
 $('raw').title=show?'Return to formatted writing':'Show Markdown source'
 $('raw').textContent=show?'Write':'Markdown'
 prose.classList.toggle('raw',show);editor.source(show)
}
$('raw').onclick=()=>rawMode(!prose.classList.contains('raw'))
for(const button of document.querySelectorAll('[data-format]')){
 button.onmousedown=e=>e.preventDefault()
 button.onclick=()=>editor.format(button.dataset.format)
}
title.oninput=()=>{draft.title=title.value;dirty=true;fit(title)}
search.oninput=()=>{
 const filter=search.value.trim(),results=$('results')
 results.replaceChildren();feedback('')
 if(!filter)return
 const matches=author.search(filter,draft.snippets)
 if(!matches.length){feedback('No matches. Try another name or paste Lean.');return}
 for(const {source:key,title} of matches){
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
 const words=range.words
 const text=note.value.trim()
 const saved=proof().options?.find(o=>o.quote===term.quote)?.note
 const credit=saved?.match(/ — .+? \(agent\)$/)?.[0]
 const explanation=credit&&text!==saved&&text.endsWith(credit)?text.slice(0,-credit.length):text
 try{
  const change=author.insert(draft,range,term,passageId,explanation,editing)
  draft.refs=change.refs
  editor.replace(change.from,change.to,change.insert)
 }catch(e){feedback(e.message);return}
 clearSelection()
 feedback('Linked “'+words+'”.')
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
 draft=data;title.value=draft.title;issue('')
 if(prose.classList.contains('raw'))rawMode(false)
 editor.load(draft.text);links=author.inspect(draft,editor.tree())
 clearSelection();drawLinks();layout();dirty=false
}
function discard(){return !dirty||confirm('Discard unsaved changes to the current draft?')}
$('save').onclick=()=>{
 try{
  download('article.md',author.save(draft),'text/markdown;charset=utf-8')
  dirty=false;issue('');feedback('Markdown draft saved.')
 }catch(e){issue(e.message)}
}
$('open').onclick=()=>$('file').click()
$('file').onchange=async e=>{
 const file=e.target.files[0];e.target.value=''
 if(!file)return
 try{const next=author.read(await file.text(),/\.json$/i.test(file.name));if(discard())load(next)}
 catch(e){issue(e.message)}
}
$('clear').onclick=()=>{
 if(discard()){load(blank());title.focus()}
}
$('export').onclick=()=>{
 try{download('article.html',author.render(draft),'text/html;charset=utf-8');issue('')}
 catch(e){issue(e.message)}
}
$('preview').onclick=()=>{
 if(!viewing){
  try{$('reading').srcdoc=author.render(draft);issue('')}
  catch(e){issue(e.message);return}
 }
 viewing=!viewing
 document.body.classList.toggle('previewing',viewing)
 $('editor').hidden=viewing;$('reading').hidden=!viewing
 $('open').hidden=$('save').hidden=viewing
 $('preview').textContent=viewing?'Back to writing':'Preview'
 if(viewing)window.scrollTo(0,0)
 else $('reading').removeAttribute('srcdoc')
 layout()
}
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true}})
const demo=resources.sample&&(document.body.hasAttribute('data-example')||location.hash==='#example')
load(demo?author.read(resources.sample):draft)
if(demo){
 $('preview').click()
 $('preview').textContent='Edit this example'
}
})()
