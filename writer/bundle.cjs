// Run npm ci and npm run bundle only when changing the pinned browser libraries.
const fs=require('node:fs'),path=require('node:path'),esbuild=require('esbuild')
const out='writer/vendor/'
fs.mkdirSync(out,{recursive:true})
const notices=new Set()
function vendor(file,name,contents){
 const result=esbuild.buildSync({stdin:{contents,resolveDir:process.cwd()},bundle:true,
  platform:'neutral',mainFields:['module','main'],target:'es2021',format:'iife',
  globalName:name,minify:true,metafile:true,write:false,legalComments:'inline'})
 for(const input of Object.keys(result.metafile.inputs)){
  if(!input.startsWith('node_modules/'))continue
  let root=path.dirname(input)
  while(!fs.existsSync(path.join(root,'package.json'))&&root!=='.')root=path.dirname(root)
  const license=fs.readdirSync(root).find(f=>/^licen[cs]e(?:\.|$)/i.test(f))
  if(!license)throw Error('Missing license for '+root)
  notices.add(root+'/'+license)
 }
 const source=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
 fs.writeFileSync(out+file,source+(file.endsWith('.cjs')?"if(typeof module==='object')module.exports="+name+";\n":""))
}
vendor('math.cjs','WriterMath',`
 export {fromMarkdown} from 'mdast-util-from-markdown'
 export {math} from 'micromark-extension-math'
 export {mathFromMarkdown} from 'mdast-util-math'
 import katex from 'katex'
 export const typeset=katex.renderToString
`)
vendor('view.js','WriterView',`
 export {EditorState,StateField,StateEffect,EditorSelection,Prec} from '@codemirror/state'
 export {EditorView,Decoration,WidgetType,keymap,placeholder} from '@codemirror/view'
 export {defaultKeymap,history,historyKeymap} from '@codemirror/commands'
`)
const css=fs.readFileSync('node_modules/katex/dist/katex.min.css','utf8').replace(
 /src:url\((fonts\/[\w-]+\.woff2)\)[^}]+/g,(_,font)=>
  'src:url(data:font/woff2;base64,'+fs.readFileSync('node_modules/katex/dist/'+font).toString('base64')+') format("woff2")')
if(css.includes('url(fonts/'))throw Error('Missing embedded font')
fs.writeFileSync(out+'math.css',css.trimEnd()+'\n')
fs.writeFileSync(out+'LICENSES.txt',[...notices].sort().map(f=>f+'\n'+
 fs.readFileSync(f,'utf8').trim().replace(/[ \t]+$/gm,'')).join('\n\n')+'\n')
