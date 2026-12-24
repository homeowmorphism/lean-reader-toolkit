const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const {validate, attach, revise, article} = require('./core.js')

const html = fs.readFileSync(path.resolve(__dirname, '../write.html'), 'utf8')
const payload = (page, id) => JSON.parse(page.split('id="'+id+'">')[1].split('</script>')[0])
const resources = payload(html, 'resources')
const {library} = resources
const [proof] = library
function scripts(page){
 const scripts = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)]
 for(const [,code] of scripts)new vm.Script(code)
 return scripts.length
}
function example(){
 const text='A cyclic group of prime order is simple.'
 const links=['prime order','simple'].map((words,i)=>{
  const {quote,note}=proof.options[i]
  return {start:text.indexOf(words),words,source:proof.url,offset:proof.code.indexOf(quote),quote,note}
 })
 return {format:1,title:'Why seven?',text,snippets:[],links}
}

test('the built writer and exported reader both contain executable scripts',()=>{
 assert.equal(scripts(html),2)
 assert.equal(library.length,2)
 assert.match(proof.status,/Checked/)
 assert.equal(scripts(article(example(),resources)),2)
})
test('a plain draft round trips with both halves of the sentence pointing into one proof',()=>{
 const draft=example()
 const saved=validate(JSON.parse(JSON.stringify(draft)),library)
 assert.deepEqual(saved,draft)
 const page=article(saved,resources)
 const {folios,extracts}=payload(page,'article-data')
 assert.deepEqual(Object.values(folios).map(f=>f.gloss[0][0]),['p.Prime','IsSimpleGroup'])
 assert.deepEqual(extracts,{})
 for(const f of Object.values(folios))assert.equal(f.sections[0][1],proof.url)
 assert.equal(page.match(/class="claim"/g).length,2)
})
test('a selection can be updated or removed without overlapping its neighbor',()=>{
 const {links}=example()
 const [a,b]=links
 assert.throws(()=>attach(links,{...a,start:a.start+1}),/already has a link/)
 assert.deepEqual(attach([b],a),links)
 const update={...a,note:'Edited'}
 assert.deepEqual(attach(links,update,a),[update,b])
})
test('editing around links shifts them and editing a phrase drops only that link',()=>{
 const {text,links}=example()
 const prefix='𝔾\n\n'
 assert.deepEqual(revise(text,prefix+text,links,[0,0]),links.map(l=>({...l,start:l.start+prefix.length})))
 assert.deepEqual(revise(text,text+' More.',links),links)
 assert.deepEqual(revise(text,text.replace('simple','finite'),links),[links[0]])
 const start=links[0].start
 assert.deepEqual(revise(text,text.replace('prime order','odd order'),links,[start,start+11]),
   [{...links[1],start:links[1].start-2}])
})
test('deletion and insertion disambiguate repeated text',()=>{
 const link={start:1,words:'a'}
 assert.deepEqual(revise('aa','a',[link],[1,1,'deleteContentBackward']),[{...link,start:0}])
 assert.deepEqual(revise('aa','a',[link],[1,1,'deleteContentForward']),[])
 assert.deepEqual(revise('aa','aaa',[link],[1,1,'insertText']),[{...link,start:2}])
})
test('pasted code uses its exact occurrence and cannot supply a source link or a check',()=>{
 const code='example (n : Nat) : n + 0 = n := by rfl'
 const snippets=[{title:'A sum',code,status:'Checked',url:proof.url},{title:'Unused',code:'private scratch note'}]
 const link={start:0,words:'result',quote:'n',offset:code.lastIndexOf('n'),note:'',source:'local:0'}
 const draft={format:1,title:'Zero',text:'result',snippets,links:[link]}
 const saved=validate(draft,library)
 assert.deepEqual(saved.snippets[0],{title:'A sum',code})
 const page=article(draft,resources)
 assert.doesNotMatch(page,/private scratch note/)
 const {folios,extracts}=payload(page,'article-data')
 assert.deepEqual(extracts,{'local:0':code})
 assert.deepEqual(folios['phrase-0'].glossOffsets,[code.lastIndexOf('n')])
 assert.equal(folios['phrase-0'].sections[0][1],'local:0')
})
test('stale selections, unknown proofs and ambiguous ranges fail before export',()=>{
 for(const change of [{start:1},{offset:0},{quote:'not the proof'},{source:'local:99'},{source:'https://example.org'},{source:'__proto__'}]){
  const draft=example()
  Object.assign(draft.links[0],change)
  assert.throws(()=>article(draft,resources),/source has changed/)
 }
 const draft=example()
 draft.links.reverse()
 assert.throws(()=>validate(draft,library))
})
test('text, titles, pasted code and notes cannot end a script or create HTML',()=>{
 const unsafe='</script><script>alert(42)</script><b>&'
 const link={words:unsafe,start:0,offset:0,note:unsafe,quote:unsafe,source:'local:0'}
 const draft={format:1,title:unsafe,text:unsafe,links:[link],snippets:[{title:unsafe,code:unsafe}]}
 const page=article(draft,resources)
 assert.equal(scripts(page),2)
 assert.ok(!page.includes(unsafe))
 assert.equal(payload(page,'article-data').extracts['local:0'],unsafe)
 assert.match(page,/&lt;b&gt;&amp;/)
 const plain=article({...draft,links:[]},resources)
 assert.doesNotMatch(plain,/<script/)
})
test('search lists a declaration ahead of references, and finds pasted code',()=>{
 const {rank}=require('./core.js')
 const rows=[{title:'Use',url:'a',code:'example : ClassificationStatement := proof'},
             {title:'The classification',url:'b',code:'def ClassificationStatement : Prop := ...'}]
 assert.deepEqual(rank(rows,[],'classificationstatement').map(r=>r.key),['b','a'])
 assert.equal(rank(rows,[{title:'My lemma',code:'example : True := by trivial'}],'trivial')[0].key,'local:0')
 assert.equal(rank(rows,[],'unknown').length,0)
})
test('the writer starts without a passage and opens code only by explicit choice',()=>{
 assert.doesNotMatch(html, /<select\b/i)
 assert.match(html, /id="passage-view" hidden/)
 assert.match(html, /id="explanation" hidden/)
 assert.match(html, /id="results"><\/div>/)
 assert.doesNotMatch(html, /<body data-example/)
})
