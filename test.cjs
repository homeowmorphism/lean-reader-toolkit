const {test} = require('node:test')
const assert = require('node:assert/strict')
const {editorURL} = require('./lean-live.js')
test('preserves Unicode, exact spaces, directives and Lean operators', () => {
  const code = 'import Mathlib\n\n#check (fun (a : ℕ) => a + 1)\n-- &=#% ∀ ↔'
  const u = new URL(editorURL(code))
  assert.equal(u.origin,'https://live.lean-lang.org')
  assert.equal(u.searchParams.get('mobile'),'true')
  assert.equal(u.hash.split('&')[0],'#project=mathlib-stable')
  assert.equal(decodeURIComponent(u.hash.split('&code=')[1]),code)
  assert.ok(!u.hash.includes('+'))
})
test('custom project, deployment path and loopback', () => {
  const u = new URL(editorURL('example : True := trivial','MyProject','http://localhost:8080/lean/'))
  assert.equal(u.pathname,'/lean/')
  assert.ok(u.hash.startsWith('#project=MyProject&code='))
})
test('rejects non-web servers, remote plaintext, credentials and injected project fields', () => {
  for(const server of ['javascript:alert(1)','http://example.org','https://a:b@example.org/'])
    assert.throws(()=>editorURL('','myProject',server))
  assert.throws(()=>editorURL('','demo&code=bad'))
})
