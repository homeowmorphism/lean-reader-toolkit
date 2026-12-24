// SPDX-License-Identifier: Apache-2.0
// Exact enumeration for small finite permutation groups. Images are zero-based.
// The sizes omit the identity class. A possible order need not occur as a subgroup.
function permutationClasses(images,{maxOrder=10000}={}){
 if(!Array.isArray(images)||!images.length||!Array.isArray(images[0])||!images[0].length)
  throw new TypeError('Supply at least one nonempty permutation')
 const degree=images[0].length
 if(degree>65536||!Number.isSafeInteger(maxOrder)||maxOrder<1)
  throw new RangeError('Check the encoding limit and maxOrder')
 for(const g of images){
  if(!Array.isArray(g)||g.length!==degree||new Set(g).size!==degree||
     Array.from(g).some(x=>!Number.isInteger(x)||x<0||x>=degree))
   throw new TypeError('Expected permutations of the same zero-based set')
 }
 // One UTF-16 code unit per image gives a stable key for a permutation.
 const all=n=>Array.from({length:n},(_,i)=>i)
 const make=a=>String.fromCharCode(...a)
 const generators=images.map(make)
 const points=all(generators[0].length),identity=make(points)
 const product=(g,h)=>make(points.map(i=>g.charCodeAt(h.charCodeAt(i))))
 const inverse=g=>make(points.map(i=>g.indexOf(String.fromCharCode(i))))
 const inv=generators.map(inverse)
 const members=new Set([identity])
 for(const g of members)for(const a of generators){
  members.add(product(g,a))
  if(members.size>maxOrder)throw new RangeError('Group exceeds maxOrder')
 }
 const order=members.size,classes=[]
 members.delete(identity)
 while(members.size){
  const orbit=new Set([members.values().next().value])
  for(const g of orbit){
   members.delete(g)
   generators.forEach((a,i)=>orbit.add(product(product(a,g),inv[i])))
  }
  classes.push(orbit.size)
 }
 classes.sort((x,y)=>x-y)
 const sums=new Set([1])
 for(const size of classes)for(const n of [...sums])sums.add(n+size)
 return {order,classes,possibilities:classes.length<1024?2**classes.length:1n<<BigInt(classes.length),sizes:sums.size,divisors:[...sums].filter(n=>order%n===0)}
}

if(typeof module==='object'&&module.exports)module.exports={permutationClasses}
