/*
 * TZI SME page player
 * Renders each page's template (<template id="dc-tpl">) with the page's own
 * logic class (<script type="text/x-dc-logic">), so the static site keeps the
 * same behaviour as the design prototype. No dependencies.
 *
 * Template syntax supported:
 *   {{ path.to.value }} in text and attributes, <sc-if value="{{ x }}">,
 *   <sc-for list="{{ items }}" as="item">, on<Event>="{{ handler }}",
 *   ref="{{ fn }}", style-hover="css", <dc-import name="X" prop-name="…">.
 */
(function () {
  'use strict';

  /* ---------- logic base class ---------- */
  function DCLogic(props) {
    this.props = props || {};
    this.state = {};
  }
  DCLogic.prototype.setState = function (update, cb) {
    var next = typeof update === 'function' ? update(this.state, this.props) : update;
    if (next) this.state = Object.assign({}, this.state, next);
    if (cb) (this.__cbs || (this.__cbs = [])).push(cb);
    if (this.__host) this.__host.schedule();
  };
  DCLogic.prototype.forceUpdate = function (cb) { this.setState(null, cb); };
  DCLogic.prototype.renderVals = function () { return {}; };
  window.DCLogic = DCLogic;

  /* ---------- hover styles ---------- */
  var hoverSheet = null, hoverRules = {}, hoverCount = 0;
  function hoverClass(css) {
    if (hoverRules[css]) return hoverRules[css];
    if (!hoverSheet) {
      var st = document.createElement('style');
      st.setAttribute('data-tzi', 'hover');
      document.head.appendChild(st);
      hoverSheet = st.sheet;
    }
    var cls = 'tzh' + (++hoverCount);
    var decl = css.split(';').map(function (d) { d = d.trim(); return d ? d.replace(/\s*!important\s*$/i, '') + ' !important' : ''; }).filter(Boolean).join(';');
    try { hoverSheet.insertRule('.' + cls + ':hover{' + decl + '}', hoverSheet.cssRules.length); } catch (e) { /* ignore bad css */ }
    hoverRules[css] = cls;
    return cls;
  }

  /* ---------- value lookup ---------- */
  var WHOLE = /^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/;
  var ANY = /\{\{\s*([^}]+?)\s*\}\}/g;
  function lookup(path, scope) {
    if (path === 'true') return true;
    if (path === 'false') return false;
    if (path === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(path)) return Number(path);
    var parts = path.split('.');
    var v = scope;
    for (var i = 0; i < parts.length; i++) {
      if (v == null) return undefined;
      v = v[parts[i]];
    }
    return v;
  }
  function raw(str, scope) {
    var m = WHOLE.exec(str);
    if (m) return { whole: true, value: lookup(m[1], scope) };
    return { whole: false, value: str.replace(ANY, function (_, p) { var v = lookup(p, scope); return v == null ? '' : String(v); }) };
  }
  function truthy(v) { return !!v && v !== 'false' && v !== '0'; }

  var EVENTS = {
    onclick: 'click', oninput: 'input', onchange: 'change', onsubmit: 'submit', onmouseenter: 'mouseenter',
    onmouseleave: 'mouseleave', onmousemove: 'mousemove', onmousedown: 'mousedown', onmouseup: 'mouseup', onfocus: 'focus',
    onblur: 'blur', onkeydown: 'keydown', onkeyup: 'keyup', onended: 'ended', onpause: 'pause', onplay: 'play',
    ontimeupdate: 'timeupdate', onloadedmetadata: 'loadedmetadata', onscroll: 'scroll', onpointerdown: 'pointerdown',
    onpointerup: 'pointerup', onpointermove: 'pointermove', ontouchstart: 'touchstart', ontouchend: 'touchend', onload: 'load', onerror: 'error'
  };

  /* ---------- build a fresh DOM tree from the template ---------- */
  function build(tplNode, scope, out, host) {
    for (var c = tplNode.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3) {
        var txt = c.data;
        out.push(document.createTextNode(txt.indexOf('{{') < 0 ? txt : raw(txt, scope).value == null ? '' : String(raw(txt, scope).value)));
        continue;
      }
      if (c.nodeType !== 1) continue;
      var tag = c.localName;
      if (tag === 'sc-if') {
        if (truthy(raw(c.getAttribute('value') || '', scope).value)) build(c.content || c, scope, out, host);
        continue;
      }
      if (tag === 'sc-for') {
        var list = raw(c.getAttribute('list') || '', scope).value;
        var as = c.getAttribute('as') || 'item';
        if (list && list.length) {
          for (var i = 0; i < list.length; i++) {
            var sc = Object.create(scope);
            sc[as] = list[i];
            sc.$index = i;
            build(c, sc, out, host);
          }
        }
        continue;
      }
      if (tag === 'dc-import') {
        var ph = document.createElement('div');
        ph.setAttribute('data-dc-import', c.getAttribute('name') || '');
        ph.style.display = 'contents';
        ph.__import = c;
        out.push(ph);
        continue;
      }
      if (tag === 'helmet') continue;
      var el = c.namespaceURI && c.namespaceURI !== 'http://www.w3.org/1999/xhtml'
        ? document.createElementNS(c.namespaceURI, c.tagName)
        : document.createElement(c.tagName);
      var attrs = c.attributes;
      for (var a = 0; a < attrs.length; a++) {
        var name = attrs[a].name, val = attrs[a].value, lname = name.toLowerCase();
        if (lname.indexOf('hint-') === 0) continue;
        if (EVENTS[lname]) {
          var h = raw(val, scope).value;
          if (typeof h === 'function') (el.__h || (el.__h = {}))[EVENTS[lname]] = h;
          continue;
        }
        if (lname === 'ref') {
          var r = raw(val, scope).value;
          if (typeof r === 'function') el.__ref = r;
          continue;
        }
        if (lname === 'style-hover') {
          var hv = raw(val, scope).value;
          if (hv) el.setAttribute('class', ((el.getAttribute('class') || '') + ' ' + hoverClass(String(hv))).trim());
          continue;
        }
        var res = val.indexOf('{{') < 0 ? { whole: false, value: val } : raw(val, scope);
        var v = res.value;
        if (v === undefined || v === null || (res.whole && v === false && lname.indexOf('aria-') !== 0 && lname.indexOf('data-') !== 0)) continue;
        if (res.whole && v === true && lname.indexOf('aria-') !== 0 && lname.indexOf('data-') !== 0) v = '';
        if (lname === 'class') { el.setAttribute('class', ((el.getAttribute('class') || '') + ' ' + v).trim()); continue; }
        try { el.setAttribute(name, String(v)); } catch (e) { /* invalid attribute name */ }
        if (lname === 'value' && ('value' in el)) el.__value = String(v);
      }
      if (tag === 'template') { out.push(el); continue; }
      var kids = [];
      build(c, scope, kids, host);
      for (var k = 0; k < kids.length; k++) el.appendChild(kids[k]);
      if (el.__value !== undefined && tag === 'select') el.value = el.__value;
      out.push(el);
    }
    return out;
  }

  /* ---------- patch the live DOM to match a freshly built tree ---------- */
  function syncHandlers(live, fresh) {
    live.__h = fresh.__h || null;
    if (fresh.__h) {
      live.__hl = live.__hl || {};
      for (var type in fresh.__h) {
        if (!live.__hl[type]) {
          live.__hl[type] = true;
          (function (node, t) {
            node.addEventListener(t, function (ev) { var f = node.__h && node.__h[t]; if (f) return f(ev); });
          })(live, type);
        }
      }
    }
  }
  function adopt(node, refs) {
    // a node inserted fresh: wire its handlers (and its subtree's), collect refs
    if (node.nodeType !== 1) return node;
    if (node.__h) { var h = node.__h; node.__h = null; node.__hl = null; syncHandlers(node, { __h: h }); }
    if (node.__ref) refs.push([node.__ref, node]);
    for (var c = node.firstChild; c; c = c.nextSibling) adopt(c, refs);
    return node;
  }
  function patchAttrs(live, fresh) {
    var la = live.attributes, fa = fresh.attributes, i;
    for (i = la.length - 1; i >= 0; i--) {
      var n = la[i].name;
      if (!fresh.hasAttribute(n)) live.removeAttribute(n);
    }
    for (i = 0; i < fa.length; i++) {
      var nm = fa[i].name, v = fa[i].value;
      if (live.getAttribute(nm) !== v) live.setAttribute(nm, v);
    }
    if (fresh.__value !== undefined && live.value !== fresh.__value && document.activeElement !== live) live.value = fresh.__value;
  }
  function morph(live, fresh, refs) {
    var lc = live.childNodes, fc = [];
    for (var c = fresh.firstChild; c; c = c.nextSibling) fc.push(c);
    var i = 0;
    for (; i < fc.length; i++) {
      var f = fc[i], l = lc[i];
      if (!l) { live.appendChild(adopt(f, refs)); continue; }
      if (l.nodeType === 3 && f.nodeType === 3) { if (l.data !== f.data) l.data = f.data; continue; }
      if (l.nodeType === 1 && f.nodeType === 1 && l.tagName === f.tagName && l.namespaceURI === f.namespaceURI) {
        if (l.hasAttribute('data-dc-import') && f.hasAttribute('data-dc-import')) continue; // child component owns its subtree
        patchAttrs(l, f);
        syncHandlers(l, f);
        if (f.__ref && l.__refFn !== f.__ref) refs.push([f.__ref, l]);
        morph(l, f, refs);
        if (f.tagName === 'SELECT' && f.__value !== undefined && l.value !== f.__value) l.value = f.__value;
        continue;
      }
      live.replaceChild(adopt(f, refs), l);
      if (f.__import) f.__importPending = true;
    }
    while (lc.length > fc.length) live.removeChild(lc[lc.length - 1]);
  }

  /* ---------- component host ---------- */
  function Host(def, props, mountEl) {
    this.def = def;
    this.mountEl = mountEl;
    this.pending = false;
    this.mounted = false;
    var C = def.Component;
    this.inst = new C(props);
    if (!this.inst.props) this.inst.props = props;
    if (!this.inst.state) this.inst.state = {};
    this.inst.__host = this;
    this.children = [];
  }
  Host.prototype.schedule = function () {
    if (this.pending || !this.mounted) return;
    this.pending = true;
    var self = this;
    Promise.resolve().then(function () { self.pending = false; self.render(); });
  };
  Host.prototype.render = function () {
    var inst = this.inst, prevState = this.prevState;
    var vals;
    try { vals = inst.renderVals() || {}; } catch (e) { console.error('[tzi] renderVals failed', e); return; }
    var holder = document.createElement('div');
    var nodes = build(this.def.tpl.content, vals, [], this);
    for (var i = 0; i < nodes.length; i++) holder.appendChild(nodes[i]);
    var refs = [];
    morph(this.mountEl, holder, refs);
    for (var r = 0; r < refs.length; r++) { refs[r][1].__refFn = refs[r][0]; try { refs[r][0](refs[r][1]); } catch (e) { console.error(e); } }
    this.mountImports();
    var first = !this.mounted;
    this.mounted = true;
    this.prevState = inst.state;
    if (first) { if (inst.componentDidMount) try { inst.componentDidMount(); } catch (e) { console.error('[tzi] componentDidMount', e); } }
    else if (inst.componentDidUpdate) try { inst.componentDidUpdate(inst.props, prevState || {}); } catch (e) { console.error('[tzi] componentDidUpdate', e); }
    var cbs = inst.__cbs; inst.__cbs = null;
    if (cbs) for (var k = 0; k < cbs.length; k++) try { cbs[k].call(inst); } catch (e) { console.error(e); }
  };
  Host.prototype.mountImports = function () {
    var phs = this.mountEl.querySelectorAll('[data-dc-import]');
    for (var i = 0; i < phs.length; i++) {
      var ph = phs[i];
      if (ph.__host) continue;
      var name = ph.getAttribute('data-dc-import');
      var def = DEFS[name];
      if (!def) continue;
      var props = Object.assign({}, def.defaults);
      var src = ph.__import;
      if (src) for (var a = 0; a < src.attributes.length; a++) {
        var an = src.attributes[a].name;
        if (an === 'name' || an.indexOf('hint-') === 0) continue;
        props[an.replace(/-([a-z])/g, function (_, ch) { return ch.toUpperCase(); })] = src.attributes[a].value;
      }
      var h = new Host(def, props, ph);
      ph.__host = h;
      h.render();
      this.children.push(h);
    }
  };

  /* ---------- page start-up ---------- */
  var DEFS = {};
  function readDef(name, tplEl, logicEl) {
    var props = {};
    try {
      var spec = JSON.parse(logicEl.getAttribute('data-props') || '{}');
      for (var k in spec) if (k.charAt(0) !== '$' && spec[k] && typeof spec[k] === 'object' && 'default' in spec[k]) props[k] = spec[k]['default'];
    } catch (e) { /* no props */ }
    var Component;
    try { Component = new Function('DCLogic', logicEl.textContent + '\n;return Component;')(DCLogic); }
    catch (e) { console.error('[tzi] logic failed for ' + name, e); Component = DCLogic; }
    DEFS[name] = { tpl: tplEl, Component: Component, defaults: props };
  }
  function start() {
    var comps = document.querySelectorAll('template[data-dc-component]');
    for (var i = 0; i < comps.length; i++) {
      var n = comps[i].getAttribute('data-dc-component');
      readDef(n, comps[i], document.querySelector('script[data-dc-logic="' + n + '"]'));
    }
    var root = document.getElementById('dc-root');
    var main = DEFS.__page;
    if (!root || !main) return;
    var host = new Host(main, Object.assign({}, main.defaults), root);
    host.render();
    document.documentElement.setAttribute('data-tzi-ready', '1');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
