#!/usr/bin/env node
// Use only trusted local toolkit builds. No server, npm install or Lean process.
const fs=require('node:fs'),path=require('node:path')
const {toolkit}=require('./author.js')
function load(file){
 const html=fs.readFileSync(file,'utf8')
 const raw=html.match(/<script type="application\/json" id="resources">([\s\S]*?)<\/script>/)
 if(!raw)throw Error('Expected a bundled writer file.')
 return JSON.parse(raw[1])
}
const help={
 usage:'node writer/agent.cjs <command> [--writer path/to/writer.html]',
 commands:{'list [query]':'Find passage keys by title or code.','show <key> [expression]':'Get one source and usable Lean targets. Quote a unique substring to build its link.',
 'check <file.md>':'Validate math and references against the saved library. No Lean process runs.',
 'render <file.md> <out.html>':'Validate and write a standalone article.'},
 example:'A cyclic group of [prime order](lean:cyclic#p.Prime) is [simple](lean:cyclic#IsSimpleGroup).'
}
function main(args){
 const at=args.indexOf('--writer')
 const file=at<0?path.resolve(__dirname,'../write.html'):args.splice(at,2)[1]
 const [action,input,output]=args
 if(!action||action==='--help')return help
 const author=toolkit(load(file))
 if(action==='list'){
  const matches=author.search(input||'')
  return {count:matches.length,passages:matches.map(({key,title,status})=>({key,title,status}))}
 }
 if(action==='show')return author.describe(input,output)
 if(!input||!['check','render'].includes(action))throw Error(help.usage)
 const draft=author.read(fs.readFileSync(input,'utf8'),/\.json$/i.test(input))
 const html=author.render(draft)
 if(action==='render'){
  if(!output||!output.endsWith('.html')||path.resolve(output)===path.resolve(input)||path.resolve(output)===path.resolve(file))
   throw Error('Choose a distinct .html output file.')
  fs.writeFileSync(output,html)
 }
 return author.report(draft)
}
if(require.main===module){
 try{console.log(JSON.stringify(main(process.argv.slice(2)),null,2))}
 catch(error){
  console.error(JSON.stringify({ok:false,error:error.message,
    next:/LaTeX/.test(error.message)?'Check the equation delimiters and KaTeX syntax.':
     'Use list with a search term, then show <key> for exact targets. Use --help for syntax.'}))
  process.exitCode=1
 }
}
module.exports={load,main}
