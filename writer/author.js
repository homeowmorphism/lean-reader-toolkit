// No DOM or filesystem. Both the browser and the CLI use the same catalog and validation.
const LeanAuthor=(()=>{
 const node=typeof module==='object'
 const md=node?require('./markdown.js'):WriterMarkdown
 const core=node?require('./core.js'):WriterCore
 function toolkit(resources){
  const library=resources.library
  if(!Array.isArray(library)||library.some(p=>!p.key)||new Set(library.map(p=>p.key)).size!==library.length)
   throw Error('Supply a writer with unique passage keys.')
  function search(term='',snippets=[]){
   return core.rank(library,snippets,term).map(({key,title})=>{
    const p=core.find(library,snippets,key)
    return {key:p.key||key,title,source:key,status:p.status||'Unchecked'}
   })
  }
  function describe(key,expression){
   const p=library.find(row=>row.key===key)
   if(!p)throw Error('Unknown passage. Use list with a word from its name or code.')
   const examples=[]
   const options=expression===undefined?p.options||[]:[{quote:expression}]
   for(const {quote} of options){
    const target='lean:'+key+'#'+encodeURIComponent(quote).replaceAll('(','%28').replaceAll(')','%29')
    try{
     // Use the Markdown resolver so a returned target can be pasted as-is.
     md.read('[phrase]('+target+')',library)
     examples.push({quote,target})
    }catch(e){if(expression!==undefined)throw e}
   }
   return {key,title:p.title,source:p.url,status:p.status,code:p.code,examples}
  }
  function insert(doc,range,term,source,note,editing){
   const from=editing?.from??range.start,to=editing?.to??range.start+range.words.length
   if(doc.text.slice(range.start,range.start+range.words.length)!==range.words)
    throw Error('Select the words again before attaching the link.')
   const before=md.inspect(doc,library)
   let key,i=1
   do{key='ref-'+i++}while(Object.hasOwn(doc.refs,key)||doc.text.includes('](lean:'+key+')'))
   const link={words:range.words,quote:term.quote,offset:term.offset,source,note}
   const insert='['+link.words+'](lean:'+key+')'
   const text=doc.text.slice(0,from)+insert+doc.text.slice(to)
   const refs={...doc.refs,[key]:link}
   const parsed=md.inspect({...doc,text,refs},library)
   if(parsed.length!==before.length+(editing?0:1)||!parsed.some(l=>l.from===from&&l.to===from+insert.length&&!l.error))
    throw Error('Select a phrase within one paragraph or a complete inline formula.')
   return {from,to,insert,refs}
  }
  function report(doc){
   const links=md.checked(doc,library).map(l=>({
    words:l.words,quote:l.quote,source:l.source,
    status:core.find(library,doc.snippets,l.source)?.status||'Unchecked'
   }))
   return {ok:true,title:doc.title,links}
  }
  return {search,describe,insert,report,
   read:(source,json=false)=>md.read(source,library,json),
   save:doc=>md.save(doc,library),
   inspect:(doc,tree)=>md.inspect(doc,library,tree),
   render:doc=>md.render(doc,resources)}
 }
 return {toolkit}
})()
if(typeof module==='object')module.exports=LeanAuthor
