// Run with "node writer/measure.cjs [writer.html]" to check a new catalog.
const {resolve}=require('node:path')
const {performance}=require('node:perf_hooks')
const {load}=require('./agent.cjs')
const {toolkit}=require('./author.js')
const {blank}=require('./markdown.js')
const resources=load(process.argv[2]||resolve(__dirname,'../write.html'))
const author=toolkit(resources)
const statuses={}
for(const p of resources.library){
  const d=blank()
  d.text='test'
  const change=author.insert(d,{start:0,words:d.text},{quote:p.code,offset:0},p.url,'')
  d.refs=change.refs
  d.text=change.insert
  const draft=author.read(author.save(d))
  const {status,source,quote}=author.report(draft).links[0]
  if(source!==p.url||quote!==p.code||!author.render(draft).includes('class="claim"'))
    throw Error('Round trip failed for '+p.key)
  statuses[status]=(statuses[status]||0)+1
}
const sample=resources.sample
const inspectTimes=[]
if(sample){
  for(const count of [1,5,20,40]){
    const draft=blank()
    draft.text=(sample+'\n').repeat(count)
    const times=[]
    for(let i=0;i<15;i++){
      const start=performance.now()
      const links=author.inspect(draft)
      times.push(performance.now()-start)
      for(const l of links)if(l.error)throw Error(l.error)
    }
    times.sort((a,b)=>a-b)
    inspectTimes.push({characters:draft.text.length,medianMs:+times[7].toFixed(2),maxMs:+times.at(-1).toFixed(2)})
  }
}
console.log(JSON.stringify({node:process.version,statuses,inspectTimes},null,2))
