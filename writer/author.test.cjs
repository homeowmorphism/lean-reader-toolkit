const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {spawnSync}=require('node:child_process')
const {load,main}=require('./agent.cjs')
const {toolkit}=require('./author.js')
const md=require('./markdown.js')
const resources=load(path.join(__dirname,'../write.html'))
const editor=toolkit(resources)
const sample=fs.readFileSync(path.join(__dirname,'../example/seven.md'),'utf8')
test('the browser and CLI render the same annotated article, byte for byte',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'lean-author-'))
 const output=path.join(dir,'seven.html')
 const doc=editor.read(sample)
 const record=main(['render',path.join(__dirname,'../example/seven.md'),output])
 assert.deepEqual(record,editor.report(doc))
 assert.deepEqual(record.links.map(l=>l.quote),['p.Prime','IsSimpleGroup'])
 const page=fs.readFileSync(output,'utf8')
 assert.equal(page,editor.render(doc))
 assert.match(page,/<strong>everywhere<\/strong>/)
 assert.match(page,/class="katex-display"/)
 assert.match(page,/data:font\/woff2;base64/)
 assert.equal((page.match(/class="claim"/g)||[]).length,2)
 assert.equal(editor.save(doc),sample)
})
test('a selected expression, repeated quote, note and pasted Lean survive an agent edit',()=>{
 const doc=editor.read('## First\n\nA **number** is $n$.')
 doc.snippets=[{title:'Identity',code:'example (n : Nat) : n = n := rfl'}]
 const quote='n',offset=doc.snippets[0].code.lastIndexOf('n')
 const pos=doc.text.indexOf('$n$')
 const change=editor.insert(doc,{start:pos,words:'$n$'},{quote,offset},'local:0','n < 3 --> proof')
 doc.text=doc.text.slice(0,pos)+change.insert+doc.text.slice(change.to)
 doc.refs=change.refs
 const saved=editor.save(doc)
 assert.doesNotMatch(saved,/--> proof/)
 const edited=editor.read(saved.replace('**number**','**natural number**'))
 assert.equal(editor.inspect(edited)[0].offset,offset)
 assert.equal(editor.inspect(edited)[0].note,'n < 3 --> proof')
 assert.equal(editor.report(edited).links[0].status,'Unchecked')
 assert.match(editor.render(edited),/data-word="0"><span class="katex"/)
 assert.throws(()=>editor.read(saved.replace('[$n$]','[$m$]')),/linked words changed/)
})
test('changing the source, crossing formatting, ambiguous and missing targets fail visibly',()=>{
 assert.throws(()=>editor.read('[x](lean:missing#word)'),/Unknown Lean passage/)
 assert.throws(()=>editor.read('[x](lean:cyclic#ZMod)'),/Ambiguous/)
 assert.throws(()=>editor.read('[x](lean:cyclic#NoSuchTerm)'),/Expression missing/)
 assert.throws(()=>editor.render(editor.read('$\\nosuchoperation{x}$')),/LaTeX/)
 const doc=editor.read('`literal code`')
 assert.throws(()=>editor.insert(doc,{words:'code',start:9},{quote:'n',offset:2},'local:0',''),/complete inline/)
})
test('untrusted HTML, links and math cannot become active script or remote image tags',()=>{
 const doc=editor.read('<img src=x onerror=alert(1)>\n\n[x](javascript:alert%281%29) ![alt](https://example.com/test.png)\n\n`[x](lean:bad#bad)`')
 assert.doesNotMatch(editor.render(doc),/<img |href="javascript:|<script[ >]/)
 assert.throws(()=>editor.render(editor.read('$\\href{javascript:alert(1)}{x}$')),/LaTeX/)
})
test('legacy draft imports retain proof, selection and note',()=>{
 const p=resources.library[0]
 const doc=editor.read(JSON.stringify({format:1,title:'Seven',text:'Prime.',snippets:[],links:[
  {start:0,words:'Prime',source:p.url,quote:'p.Prime',offset:p.code.indexOf('p.Prime'),note:'A prime.'}
 ]}),true)
 assert.equal(editor.inspect(editor.read(editor.save(doc)))[0].note,'A prime.')
})
test('search returns short records and show yields executable link examples',()=>{
 assert.equal(main(['list','Cyclic groups of prime order']).passages[0].key,'cyclic')
 assert.ok(!('code' in main(['list']).passages[0]))
 for(const p of resources.library){
  for(const {target} of editor.describe(p.key).examples){
   assert.equal(editor.report(editor.read('[example]('+target+')')).links[0].source,p.url)
  }
 }
})
test('CLI reports an invalid reference and leaves an existing artifact unchanged',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'lean-author-'))
 const input=path.join(dir,'bad.md'),output=path.join(dir,'prev.html')
 fs.writeFileSync(input,'[one](lean:unknown#something)')
 fs.writeFileSync(output,'retained')
 const r=spawnSync(process.execPath,[path.join(__dirname,'agent.cjs'),'render',input,output],{encoding:'utf8'})
 assert.equal(r.status,1);assert.equal(fs.readFileSync(output,'utf8'),'retained')
 const error=JSON.parse(r.stderr)
 assert.match(error.error,/Line 1/);assert.ok(error.next)
})
test('one unrelated passage works without any CFSG terms or saved checks',()=>{
 const math={key:'identity',title:'Identity',url:'example',code:'example : True := trivial',options:[],status:'Source excerpt'}
 const tools=toolkit({...resources,library:[math]})
 assert.equal(tools.report(tools.read('[true](lean:identity#True)')).links[0].status,'Source excerpt')
})
test('agents can create an exact target without a hand-written suggestion',()=>{
 const {examples}=main(['show','cyclic','Finite (Multiplicative (ZMod p))'])
 assert.equal(examples.length,1)
 const {quote,target}=examples[0]
 assert.equal(editor.report(editor.read('[term]('+target+')')).links[0].quote,quote)
 assert.throws(()=>main(['show','cyclic','ZMod']),/Ambiguous/)
})
test('a broken Markdown destination cannot silently lose an annotation',()=>{
 assert.throws(()=>editor.read('A [group](lean:cyclic#IsSimpleGroup'),/Incomplete Lean link/)
 assert.doesNotThrow(()=>editor.read('`[group](lean:cyclic#IsSimpleGroup`'))
})
