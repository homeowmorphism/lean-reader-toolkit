// One syntax tree drives in-place styling, article export and the headless agent tool.
const WriterMarkdown=(()=>{
 const node=typeof module==='object'
 const {fromMarkdown,math,mathFromMarkdown,typeset}=node?require('./vendor/math.cjs'):WriterMath
 const core=node?require('./core.js'):WriterCore
 const syntax={extensions:[math()],mdastExtensions:[mathFromMarkdown()]}
 const parse=text=>fromMarkdown(text,syntax)
 const escape=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))
 const bounds=n=>[n.position.start.offset,n.position.end.offset]
 const display=n=>n.type==='math'||(n.type==='inlineMath'&&n.position.end.offset-n.position.start.offset>=n.value.length+4)
 const mathCache=new Map()
 function formula(tex,block){
  const key=String(block)+tex
  if(mathCache.has(key))return mathCache.get(key)
  let html
  try{
   if(tex.length>6000)throw Error('Expression too long')
   html=typeset(tex,{displayMode:block,throwOnError:true,trust:()=>{throw Error('Unsupported LaTeX command')},strict:'ignore',
    maxSize:15,maxExpand:600,output:'htmlAndMathml'})
  }catch{
   html='<code class="tex-error" title="Check the LaTeX expression">'+escape(tex)+'</code>'
  }
  if(mathCache.size>=120)mathCache.delete(mathCache.keys().next().value)
  mathCache.set(key,html)
  return html
 }
 function walk(n,fn){
  fn(n)
  if(n.children)for(const child of n.children)walk(child,fn)
 }
 function blank(){return {format:2,title:'',text:'',snippets:[],refs:{}}}
 function resolve(target,words,draft,library,note){
  if(Object.hasOwn(draft.refs,target)){
   const ref=draft.refs[target]
   if(!ref||ref.words!==words)throw Error('The linked words changed. Relink them or remove this link.')
   return ref
  }
  const match=/^([a-z0-9-]+)#(.+)$/i.exec(target)
  if(!match)throw Error('Unknown Lean reference “'+target+'”.')
  const p=library.find(p=>p.key===match[1])
  if(!p)throw Error('Unknown Lean passage “'+match[1]+'”.')
  const quote=decodeURIComponent(match[2]),offset=p.code.indexOf(quote)
  if(offset<0||!quote.trim())throw Error('Expression missing from '+p.title+'.')
  if(p.code.indexOf(quote,offset+1)!==-1)throw Error('Ambiguous expression in '+p.title+'. Select a longer expression.')
  return {words,source:p.url,quote,offset,note:note??p.options.find(o=>o.quote===quote)?.note??''}
 }
 function inspect(draft,library,tree=parse(draft.text)){
  const links=[]
  walk(tree,n=>{
   if(n.type!=='link'||!/^lean:/i.test(n.url))return
   const [from,to]=bounds(n),target=n.url.slice(5)
   const start=from+1,end=n.children.at(-1)?.position.end.offset??start
   const words=draft.text.slice(start,end)
   const link={from,to,start,end,words,target}
   try{
    if(!words.trim()||words.includes('\n')||draft.text.slice(end,end+2)!=='](')
     throw Error('Link one inline phrase at a time.')
    const item=resolve(target,words,draft,library,n.title)
    const p=core.find(library,draft.snippets,item.source)
    if(!p||typeof item.quote!=='string'||!item.quote.trim()||typeof item.note!=='string'||
       !Number.isInteger(item.offset)||item.offset<0||!p.code.startsWith(item.quote,item.offset))
     throw Error('The linked Lean expression or source changed. Choose it again.')
    Object.assign(link,{quote:item.quote,source:item.source,offset:item.offset,note:item.note})
   }catch(e){link.error='Line '+(n.position.start.line+(draft.title?2:0))+'. '+e.message}
   links.push(link)
  })
  return links
 }
 function checked(draft,library,tree=parse(draft.text)){
  const links=inspect(draft,library,tree)
  const bad=links.find(l=>l.error)
  if(bad)throw Error(bad.error)
  // CommonMark treats a broken destination as plain text. A draft may use
  // literal examples in code spans or fences, but a prose link must resolve.
  walk(tree,n=>{
   if(n.type==='text'&&/\]\(lean:/i.test(n.value)){
    const line=n.position.start.line+(draft.title?2:0)+n.value.split(/\]\(lean:/i)[0].split('\n').length-1
    throw Error('Line '+line+'. Incomplete Lean link. Check the closing parenthesis and encode spaces as %20.')
   }
  })
  return links
 }
 const marker='\n\n<!-- lean-reader-v2\n'
 function save(draft,library){
  const links=checked(draft,library),refs=Object.create(null)
  for(const l of links)if(Object.hasOwn(draft.refs,l.target))refs[l.target]=draft.refs[l.target]
  const meta={refs,snippets:draft.snippets}
  const title=draft.title.replace(/[\r\n]+/g,' ').trim()
  const head=title?'# '+title+'\n\n':''
  const needMeta=Object.keys(refs).length||draft.snippets.length||(!title&&/^# /.test(draft.text))
  if(!title)meta.noTitle=true
  const suffix=needMeta?marker+JSON.stringify(meta,null,2).replaceAll('<','\\u003c').replaceAll('--','\\u002d\\u002d')+'\n-->\n':''
  return head+draft.text+suffix
 }
 function migrate(input,library){
  const old=core.validate(input,library),doc=blank()
  doc.title=old.title;doc.snippets=old.snippets
  let last=0
  for(const [i,l] of old.links.entries()){
   const key='ref-'+(i+1)
   doc.refs[key]={words:l.words,source:l.source,offset:l.offset,quote:l.quote,note:l.note}
   doc.text+=old.text.slice(last,l.start)+'['+l.words+'](lean:'+key+')'
   last=l.start+l.words.length
  }
  doc.text+=old.text.slice(last)
  if(checked(doc,library).length!==old.links.length)throw Error('The old links cross Markdown formatting. Check the JSON draft.')
  return doc
 }
 function read(raw,library,json=false){
  if(json)return migrate(JSON.parse(raw),library)
  let text=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n'),doc=blank(),noTitle=false
  const at=text.lastIndexOf(marker)
  if(at!==-1&&text.trimEnd().endsWith('\n-->')){
   const data=JSON.parse(text.slice(at+marker.length,text.trimEnd().length-3))
   if(!data.refs||typeof data.refs!=='object'||Array.isArray(data.refs))throw Error('Invalid Lean references.')
   doc.refs=data.refs;noTitle=!!data.noTitle
   doc.snippets=core.validate({format:1,title:'',text:'',links:[],snippets:data.snippets},library).snippets
   text=text.slice(0,at)
  }
  const header=/^# ([^\n]+)(?:\n\n?|$)/.exec(text)
  if(!noTitle&&header&&!header[1].includes('](lean:')){
   doc.title=header[1];text=text.slice(header[0].length)
  }
  doc.text=text
  checked(doc,library)
  return doc
 }
 function html(tree,claims,report){
  function children(n){return (n.children||[]).map(draw).join('')}
  function draw(n){
   const wrap=tag=>'<'+tag+'>'+children(n)+'</'+tag+'>'
   switch(n.type){
    case 'root':return children(n)
    case 'text':case 'html':return escape(n.value)
    case 'heading':return wrap('h'+n.depth)
    case 'paragraph':return wrap('p')
    case 'strong':return wrap('strong')
    case 'emphasis':return wrap('em')
    case 'blockquote':return wrap('blockquote')
    case 'list':return n.ordered?'<ol start="'+(n.start??1)+'">'+children(n)+'</ol>':wrap('ul')
    case 'listItem':return wrap('li')
    case 'thematicBreak':return '<hr>'
    case 'break':return '<br>'
    case 'inlineCode':return '<code>'+escape(n.value)+'</code>'
    case 'code':return '<pre><code>'+escape(n.value)+'</code></pre>'
    case 'image':case 'imageReference':return escape(n.alt||'')
    case 'link':case 'linkReference':{
     const claim=claims.get(n.position.start.offset)
     if(claim)return claim(children(n))
     const url=n.url||''
     return /^(?:https?:\/\/|mailto:|#)/i.test(url)?'<a href="'+escape(url)+'" rel="noopener noreferrer">'+children(n)+'</a>':children(n)
    }
    case 'inlineMath':case 'math':{
     const out=formula(n.value,display(n))
     report(n,out)
     return out
    }
    default:return children(n)
   }
  }
  return draw(tree)
 }
 function render(doc,resources){
  const tree=parse(doc.text),links=checked(doc,resources.library,tree)
  const body={format:1,text:doc.text,links,snippets:doc.snippets,title:doc.title}
  const errors=[]
  const result=core.article(body,resources,claim=>{
   const claims=new Map(links.map((l,i)=>[l.from,inner=>claim(i,inner)]))
   return html(tree,claims,(n,out)=>{
    if(out.startsWith('<code class="tex-error"'))errors.push(n.position.start.line+(doc.title?2:0))
   })
  })
  if(errors.length)throw Error('Check the LaTeX on line '+errors.join(', ')+'.')
  return result
 }
 return {parse,walk,bounds,display,formula,blank,inspect,checked,read,save,render}
})()
if(typeof module==='object')module.exports=WriterMarkdown
