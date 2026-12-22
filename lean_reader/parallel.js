document.querySelectorAll('[data-lean-parallel]').forEach(panel=>{
 function select(term){
  const key=Number(term.dataset.pair)
  for(const other of panel.querySelectorAll('.term'))other.setAttribute('aria-pressed',Number(other.dataset.pair)===key)
  panel.querySelectorAll('.gloss span').forEach((node,i)=>node.hidden=i!==key)
 }
 panel.querySelectorAll('.term').forEach(term=>{
  term.addEventListener('click',()=>select(term))
  term.addEventListener('focus',()=>select(term))
 })
})
