const {test}=require('node:test')
const assert=require('node:assert/strict')
const {permutationClasses}=require('./permutations.js')
test('S3 has two nonidentity conjugacy classes',()=>{
  const s3=permutationClasses([[1,0,2],[1,2,0]])
  assert.equal(s3.order,6)
  assert.deepEqual(s3.classes,[2,3])
  assert.deepEqual(s3.divisors,[1,3,6])
})
test('a cyclic group of order five has singleton classes',()=>{
  const c5=permutationClasses([[1,2,3,4,0]])
  assert.deepEqual(c5.classes,[1,1,1,1])
  assert.deepEqual(c5.divisors,[1,5])
})
test('the trivial group',()=>{
  assert.deepEqual(permutationClasses([[0]]),{order:1,classes:[],possibilities:1,sizes:1,divisors:[1]})
})
test('reject invalid images and enforce the size limit',()=>{
  for(const invalid of [[],[[]],[[0,0]],[[1]],[[1,0],[0]],[[0,1.1]]])
    assert.throws(()=>permutationClasses(invalid),TypeError)
  assert.throws(()=>permutationClasses([[1,2,0]],{maxOrder:2}),RangeError)
})
