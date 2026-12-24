// Exercise the same renderer across every declaration, including entries reached only by following other names.
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm'),path=require('node:path')
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8')
const html=require('node:child_process').execFileSync(process.env.PYTHON || 'python3',
  ['-B', path.join(__dirname,'build.py'), '--stdout'], {encoding:'utf8'})
const load=key=>JSON.parse(html.split('const '+key+'=')[1].split(';\n')[0])
const passages=load('extracts')
const annotations=load('inlineReadings')
const index=load('declarations')
const {symbols}=index
function node(tag=''){
 return {tag,dataset:{},addEventListener(){},setAttribute(){},classList:{add(){}}}
}
const document={getElementById:node,createTextNode:t=>({textContent:t}),createElement:node,addEventListener(){}}
const window=node()
const context=vm.createContext({document,window,declarations:index})
const make=vm.runInContext(read('lean_reader/browse.js')+'\n;declarationReader',context)
let current
const reader=make({reader:node(),frame:node(),currentPassage:()=>current})
const inert=new Set(),counts={}
function verify(url,body,record,breaks=[]){
 current={url,body}
 const nodes=[],box={append:n=>nodes.push(typeof n==='string'?{textContent:n}:n)}
 const draw=reader.drawPassage(body,record?.tokens)
 let start=0
 for(const end of [...breaks,body.length]){
  draw(body.slice(start,end),box,start)
  start=end
 }
 assert.equal(nodes.map(x=>x.textContent).join(''),body)
 for(const n of nodes){
  if(n.tag!=='a'){
   if(/^(?=.*[\p{L}])[.\p{L}_][\p{L}\p{M}\p{N}_'.]*$/u.test(n.textContent)){inert.add(n.textContent)}
   continue
  }
  const dest=n.dataset.destination||'inline'
  counts[dest]=(counts[dest]||0)+1
  assert.equal(n.target,'_blank')
  assert(['definition','binder','inline'].includes(dest),'Unknown kind of link for '+n.textContent)
  assert.match(n.href,/^https:\/\/github\.com\/.+\/blob\/(?:[a-f0-9]{40}|v[\d.]+)\/.+\.lean#L\d+(-L\d+)?$/)
  if(n.dataset.symbol)assert.equal(n.href,symbols[n.dataset.symbol].source)
  if(dest==='binder')assert.equal(n.href.split('#')[0],url.split('#')[0])
 }
 return nodes
}
for(const [url,text] of Object.entries(passages))verify(url,text,annotations[url])
for(const {source,code} of Object.values(symbols))verify(source,code,annotations[source])
const topics=load('folios')
const cyclic=topics.cyclic.sections[0][1]
const text=passages[cyclic]
const start=text.indexOf('p.Prime')
const nodes=verify(cyclic,text,annotations[cyclic],[start,start+7])
assert.equal(nodes.find(n=>n.dataset?.symbol==='Nat.Prime').href,symbols['Nat.Prime'].source)
const changed=text.replace('[Fact p.Prime]','[NeZero p]')
verify(cyclic,changed,annotations.nonzero)
assert.equal(inert.size,0,'Names without navigation: '+[...inert].join(', '))
console.log('Checked inline and external destinations',counts)
