// SPDX-License-Identifier: Apache-2.0
// A single-file component. All Lean evaluation is performed by the selected Lean Web server.
;(function () {
  'use strict'
  function editorURL(code, project = 'mathlib-stable', server = 'https://live.lean-lang.org/') {
    const url = new URL(server)
    const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    if ((url.protocol !== 'https:' && !(loopback && url.protocol === 'http:')) ||
        url.username || url.password) throw new TypeError('Use a trusted HTTPS Lean Web server')
    if (!/^[\w.-]+$/.test(project)) throw new TypeError('Invalid Lean Web project name')
    url.search = '?mobile=true&wordWrap=true&theme=light'
    url.hash = 'project=' + encodeURIComponent(project) + '&code=' + encodeURIComponent(code)
    return url.href
  }
  if (typeof module === 'object' && module.exports) {
    module.exports = {editorURL}
    return
  }
  if (customElements.get('lean-live')) return
  class LeanLive extends HTMLElement {
    static editorURL = editorURL
    constructor() {
      super()
      const root = this.attachShadow({mode:'open'})
      root.innerHTML = `
        <style>
          :host{position:relative;--accent:var(--lean-ink,#164661);--line:var(--lean-line,#a2b2b7);--paper:var(--lean-paper,#fcfaf1);display:block;min-width:0;color:var(--accent);font:15px/1.36 system-ui,sans-serif}
          :host([hidden]),[hidden]{display:none!important}
          *{box-sizing:border-box}
          .surface{height:var(--lean-height,min(82dvh,760px));min-height:260px;background:var(--paper);display:flex;flex-direction:column}
          .surface[inert]{visibility:hidden;pointer-events:none;position:absolute;inset:0 auto auto 0;width:100%;overflow:hidden}
          :host([expanded]) .surface{position:fixed;inset:0;height:100dvh;z-index:9999}
          :host([expanded]) iframe{width:min(100%,1000px);margin-inline:auto}
          .bar{display:flex;align-items:center;gap:12px;min-height:46px;padding:4px 14px;border-bottom:1px solid var(--line)}
          button,a{background:transparent;color:inherit;font:inherit;font-size:14px;font-weight:600;cursor:pointer;padding:6px 2px;border:0;white-space:nowrap;text-decoration:none}
          button:hover,a:hover{text-decoration:underline;text-underline-offset:4px}
          :focus-visible{outline:2px solid currentColor;outline-offset:2px}
          .back{margin-right:auto}.start{border:1px solid var(--line);padding:7px 12px}
          .note{padding:10px 16px 11px;font-size:14px;color:#344950;line-height:1.38;overflow-wrap:anywhere}
          .note:empty{display:none}
          .status{padding:6px 16px;font-size:13px}
          .preview{margin:0;padding:14px;max-height:45%;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;font:13px/1.5 ui-monospace,monospace}
          .surface:has(.preview:not([hidden])) iframe{position:absolute;inset:0;height:100%;visibility:hidden}
          iframe{display:block;flex:1;width:100%;min-height:0;border:0;border-top:1px solid var(--line);background:white}
          @media(max-width:380px){.bar{gap:8px;padding-inline:9px}button,a{font-size:13px}.note{padding:7px 10px}}
          @media print{:host{display:none!important}}
        </style>
        <button type="button" class="start">▷ Try in Live Lean</button>
        <section class="surface" aria-label="Live Lean" hidden>
          <div class="bar" part="toolbar">
            <button type="button" class="back">← Back</button>
            <button type="button" class="expand" aria-pressed="false">Expand</button>
            <a target="_blank" rel="noopener noreferrer" title="Open the original passage in Live Lean in a new tab">New tab ↗</a>
          </div>
          <div class="note" part="note"></div>
          <pre class="preview" part="preview" hidden></pre>
          <div class="status" part="status" role="status">Connecting to Lean…</div>
        </section>`
      this.partEl = s => root.querySelector(s)
      this.partEl('.start').onclick = () => this.open()
      this.partEl('.back').onclick = () => this.close()
      this.partEl('.expand').onclick = () => this.expand(!this.hasAttribute('expanded'))
      root.addEventListener('keydown', e => {
        if (e.key === 'Escape' && this.hasAttribute('open')) {
          e.stopPropagation()
          if (this.hasAttribute('expanded')) this.expand(false)
          else this.close()
        }
      })
    }
    connectedCallback() { this.partEl('.start').hidden = this.hasAttribute('external') || this.hasAttribute('open') }
    disconnectedCallback() { this.dispose() }
    open(options = {}) {
      const from = attr => this.getAttribute(attr) || undefined
      const code = options.code ?? this.textContent.trim()
      const src = editorURL(code,options.project || from('project'),options.server || from('server'))
      this.partEl('.note').textContent = options.note ?? from('note') ?? ''
      this.partEl('.back').textContent = '← ' + (options.back || from('back') || 'Back')
      this.partEl('a').href = src
      this.partEl('.surface').hidden = false
      this.partEl('.surface').inert = false
      this.partEl('.start').hidden = true
      this.setAttribute('open','')
      if (!this.frame || this.source !== src) {
        this.destroyFrame()
        const frame = document.createElement('iframe')
        frame.title = options.title || from('label') || 'Lean 4 editor and InfoView'
        frame.referrerPolicy = 'no-referrer'
        frame.src = src
        const status = this.partEl('.status')
        const preview = this.partEl('.preview')
        preview.textContent = options.preview || ''
        preview.hidden = !options.preview
        status.textContent = 'Connecting to Lean…'
        status.hidden = false
        this.timeout = setTimeout(() => {
          status.textContent = 'Still connecting. Read the source here or open Live Lean in a new tab.'
        },12000)
        frame.addEventListener('load',() => {
          if (this.frame !== frame) return
          clearTimeout(this.timeout)
          preview.hidden = true
          status.hidden = true // Document loaded. This does not establish a proof result.
        })
        this.source = src
        this.frame = frame
        this.partEl('.surface').append(frame)
      }
      this.partEl('.back').focus({preventScroll:true})
      this.signal('open')
    }
    signal(action) {this.dispatchEvent(new CustomEvent('lean-'+action,{bubbles:true}))}
    expand(on=true) {
      this.toggleAttribute('expanded',on)
      this.partEl('.expand').setAttribute('aria-pressed',String(on))
      this.partEl('.expand').textContent = on ? 'Shrink' : 'Expand'
      this.signal('resize')
    }
    close() {
      if(!this.hasAttribute('open')) return
      this.expand(false)
      this.removeAttribute('open')
      // Keep a mounted editor measurable when returning to the article.
      // A zero-size viewport makes Monaco mismeasure the editor on resume.
      this.partEl('.surface').inert = true
      this.partEl('.start').hidden = this.hasAttribute('external')
      this.signal('close')
      if (!this.hasAttribute('external')) this.partEl('.start').focus({preventScroll:true})
    }
    destroyFrame() {
      clearTimeout(this.timeout)
      this.frame?.remove()
      this.frame = null
      this.source = null
    }
    dispose() {this.close();this.destroyFrame();this.partEl('.surface').hidden=true}
  }
  customElements.define('lean-live',LeanLive)
})()
