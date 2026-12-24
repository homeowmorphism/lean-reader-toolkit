// The document always contains Markdown. Decorations affect the editor's view only.
function createArticleEditor(parent,onText,onSelect,onFollow){
 const {EditorState,StateField,StateEffect,EditorView,Decoration,WidgetType,
        keymap,placeholder,defaultKeymap,history,historyKeymap}=WriterView
 const {walk,bounds,display,formula,parse}=WriterMarkdown
 const mode=StateEffect.define(),focus=StateEffect.define()
 class Equation extends WidgetType{
  constructor(tex,block,from,to,editing){
   super();Object.assign(this,{tex,block,from,to,editing})
  }
  eq(w){return this.tex===w.tex&&this.block===w.block&&this.from===w.from&&this.to===w.to&&this.editing===w.editing}
  toDOM(view){
   const span=document.createElement('span')
   span.className='equation'+(this.block?' display':'')+(this.editing?' editing':'')
   span.innerHTML=formula(this.tex,this.block)
   if(!this.editing){
    span.title='Click to edit LaTeX'
    span.onmousedown=e=>e.preventDefault()
    span.onclick=e=>{
     e.preventDefault()
     const raw=view.state.doc.sliceString(this.from,this.to)
     const left=raw.match(/^\$+\s*/)[0].length,right=raw.match(/\s*\$+$/)?.[0].length||0
     view.focus()
     view.dispatch({selection:{anchor:this.from+left,head:Math.max(this.from+left,this.to-right)}})
    }
   }
   return span
  }
 }
 function paint(state,tree,raw,focused){
  if(raw)return {marks:Decoration.none,atoms:Decoration.none}
  const doc=state.doc,sel=state.selection.main,marks=[],atoms=[]
  const mark=(from,to,cls)=>{if(from<to)marks.push(Decoration.mark({class:cls}).range(from,to))}
  const hide=(from,to,widget)=>{
   if(to<=from)return
   const r=Decoration.replace(widget?{widget}:{}).range(from,to)
   marks.push(r)
   if(!widget)atoms.push(r)
  }
  function lines(from,to,cls){
   const last=doc.lineAt(to).number
   for(let i=doc.lineAt(from).number;i<=last;i++)
    marks.push(Decoration.line({class:cls}).range(doc.line(i).from))
  }
  walk(tree,n=>{
   const [a,b]=bounds(n),type=n.type
   const editing=focused&&sel.empty&&sel.from>a&&sel.from<b
   if(type==='heading'){
    lines(a,b,'md-heading md-h'+n.depth)
    const start=n.children[0]?.position.start.offset
    if(start&&!editing)hide(a,start)
   }else if(type==='strong'||type==='emphasis'||type==='inlineCode'){
    const delimiter=type==='strong'?2:type==='inlineCode'?doc.sliceString(a,b).match(/^`+/)?.[0].length||1:1
    mark(a,b,'md-'+type)
    if(!editing){hide(a,a+delimiter);hide(b-delimiter,b)}
   }else if(type==='link'&&n.children.length){
    const lean=/^lean:/i.test(n.url),start=n.children[0].position.start.offset,end=n.children.at(-1).position.end.offset
    if(lean||!editing){hide(a,start);hide(end,b)}
    mark(start,end,lean?'md-lean':'md-link')
   }else if(type==='inlineMath'||type==='math'){
    const block=display(n),isEditing=editing||(focused&&sel.from>a&&sel.to<b)
    if(isEditing){
     mark(a,b,'md-tex')
     if(n.value.trim())marks.push(Decoration.widget({widget:new Equation(n.value,block,a,b,true),side:1}).range(b))
    }else hide(a,b,new Equation(n.value,block,a,b,false))
   }else if(type==='code'){
    lines(a,b,'md-code')
   }else if(type==='listItem'){
    const prefix=doc.sliceString(a,Math.min(b,a+3))
    if(/^[-*+]\s/.test(prefix))mark(a,a+1,'md-bullet')
   }else if(type==='blockquote'){
    lines(a,b,'md-quote')
    if(!editing){
     for(let i=doc.lineAt(a).number;i<=doc.lineAt(b).number;i++){
      const row=doc.line(i),prefix=row.text.match(/^> ?/)
      if(prefix&&row.from>=a)hide(row.from,row.from+prefix[0].length)
     }
    }
   }else if(type==='thematicBreak')lines(a,b,'md-rule')
  })
  return {marks:Decoration.set(marks,true),atoms:Decoration.set(atoms,true)}
 }
 const layout=StateField.define({
  create(state){
   const tree=parse(state.doc.toString())
   return {tree,raw:false,focused:false,...paint(state,tree,false,false)}
  },
  update(prev,tr){
   let {tree,raw,focused}=prev
   for(const e of tr.effects){
    if(e.is(mode))raw=e.value
    if(e.is(focus))focused=e.value
   }
   if(!tr.docChanged&&!tr.selection&&raw===prev.raw&&focused===prev.focused)return prev
   if(tr.docChanged)tree=parse(tr.newDoc.toString())
   return {tree,raw,focused,...paint(tr.state,tree,raw,focused)}
  },
  provide:f=>[EditorView.decorations.from(f,v=>v.marks),EditorView.atomicRanges.of(view=>view.state.field(f).atoms)]
 })
 function selection(){
  const {from,to}=view.state.selection.main
  if(from===to)return
  let first=from,last=to
  // A selected equation is one unit even when its editable interior is highlighted.
  walk(view.state.field(layout).tree,n=>{
   if(n.type!=='inlineMath'&&n.type!=='math')return
   const [a,b]=bounds(n)
   if(a<to&&b>from){first=Math.min(first,a);last=Math.max(last,b)}
  })
  onSelect(first,last)
 }
 function replace(from,to,insert,selection){
  view.dispatch({changes:{from,to,insert},selection:selection||{anchor:from+insert.length},scrollIntoView:true})
 }
 function format(kind){
  const {from,to}=view.state.selection.main,doc=view.state.doc
  const delimiters={strong:'**',emphasis:'*',math:'$',code:'`'}
  view.focus()
  if(kind==='heading'||kind==='list'){
   const line=doc.lineAt(from),prefix=kind==='heading'?'## ':'- '
   const size=line.text.startsWith(prefix)?prefix.length:0
   view.dispatch({changes:{from:line.from,to:line.from+size,insert:size?'':prefix},scrollIntoView:true})
   return true
  }
  const d=delimiters[kind],sample=doc.sliceString(from,to)||(kind==='math'?'x':'')
  if(from>=d.length&&doc.sliceString(from-d.length,from)===d&&doc.sliceString(to,to+d.length)===d){
   replace(from-d.length,to+d.length,sample)
  }else{
   const start=from+d.length
   replace(from,to,d+sample+d,{anchor:start,head:start+sample.length})
  }
  return true
 }
 function state(text){
  return EditorState.create({doc:text,extensions:[
   layout,history(),EditorView.lineWrapping,EditorView.focusChangeEffect.of((_,v)=>focus.of(v)),
   EditorView.contentAttributes.of({'aria-label':'Article text',spellcheck:'true'}),
   placeholder('Write here. Select a phrase to link it to Lean.'),
   keymap.of([{key:'Mod-b',run:()=>format('strong')},{key:'Mod-i',run:()=>format('emphasis')},
    {key:'Mod-m',run:()=>format('math')},...defaultKeymap,...historyKeymap]),
   EditorView.domEventHandlers({
    click(e,v){
     if(e.target.closest('.md-lean')&&v.state.selection.main.empty)onFollow(v.posAtDOM(e.target.closest('.md-lean')))
    }
   }),
   EditorView.updateListener.of(update=>{
    if(update.docChanged)onText(update.state.doc.toString(),update.state.field(layout).tree)
    if(update.selectionSet&&!update.docChanged)selection()
   })
  ]})
 }
 const view=new EditorView({parent,state:state('')})
 return {
  load(text){view.setState(state(text))},
  source(raw){view.dispatch({effects:mode.of(raw)});view.focus()},
  format,replace,
  refresh(){view.requestMeasure()},
  tree:()=>view.state.field(layout).tree
 }
}
