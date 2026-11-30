/*
 * dc-lite.js — a small standalone runtime for the demo pages.
 *
 * Each page holds its markup in <script type="text/x-dc-template"> and its
 * logic in <script type="text/x-dc" data-dc-script> (a `class Component
 * extends DCLogic` with renderVals()). This file turns them into a live page:
 *   {{ path }}            dotted lookups into renderVals() (text and attributes)
 *   <sc-for list as>      repeats, with {{ item.x }} and {{ $index }} in scope
 *   <sc-if value>         conditionals
 *   onClick / onChange…   event handlers returned from renderVals()
 *   <helmet>              its <style> goes into <head>
 * State changes re-render by patching the existing DOM in place, so focus and
 * typing in inputs are preserved.
 */
(function () {
  'use strict';

  var VOID = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/i;
  var RAW = /^(style|script|textarea|title)$/i;
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var HOLE = /\{\{([^}]*)\}\}/g;
  var WHOLE = /^\s*\{\{([^}]*)\}\}\s*$/;

  // ---------- entity decoding ----------
  var decoder = document.createElement('textarea');
  function decode(s) {
    if (s.indexOf('&') < 0) return s;
    decoder.innerHTML = s;
    return decoder.value;
  }

  // ---------- template parser (well-formed HTML subset) ----------
  function parseAttrs(src) {
    var out = [], re = /([^\s=\/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g, m;
    while ((m = re.exec(src))) {
      var v = m[2] != null ? m[2] : m[3] != null ? m[3] : m[4] != null ? m[4] : '';
      out.push([m[1], decode(v)]);
    }
    return out;
  }

  function parse(src) {
    var root = { tag: '#root', attrs: [], children: [] };
    var stack = [root];
    var re = /<!--[\s\S]*?-->|<\/([a-zA-Z][\w:-]*)\s*>|<([a-zA-Z][\w:-]*)((?:\s+[^\s=>\/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>/g;
    var last = 0, m;
    function text(t) { if (t) stack[stack.length - 1].children.push(decode(t)); }
    while ((m = re.exec(src))) {
      text(src.slice(last, m.index));
      last = re.lastIndex;
      if (m[0].charAt(1) === '!') continue;
      if (m[1]) {
        var close = m[1].toLowerCase();
        for (var k = stack.length - 1; k > 0; k--) {
          if (stack[k].tag.toLowerCase() === close) { stack.length = k; break; }
        }
        continue;
      }
      var node = { tag: m[2], attrs: parseAttrs(m[3] || ''), children: [] };
      stack[stack.length - 1].children.push(node);
      if (VOID.test(node.tag) || m[4]) continue;
      if (RAW.test(node.tag)) {
        var end = src.toLowerCase().indexOf('</' + node.tag.toLowerCase(), last);
        if (end < 0) end = src.length;
        var body = src.slice(last, end);
        if (body) node.children.push(node.tag.toLowerCase() === 'style' ? body : decode(body));
        var gt = src.indexOf('>', end);
        last = gt < 0 ? src.length : gt + 1;
        re.lastIndex = last;
        continue;
      }
      stack.push(node);
    }
    text(src.slice(last));
    return root;
  }

  // ---------- hole resolution ----------
  function lookup(path, scope) {
    path = path.trim();
    if (path === 'true') return true;
    if (path === 'false') return false;
    if (path === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(path)) return Number(path);
    if (/^(['"]).*\1$/.test(path)) return path.slice(1, -1);
    var parts = path.split('.'), v, found = false;
    for (var s = scope; s; s = s.parent) {
      if (Object.prototype.hasOwnProperty.call(s.vars, parts[0])) { v = s.vars[parts[0]]; found = true; break; }
    }
    if (!found) return undefined;
    for (var i = 1; i < parts.length; i++) {
      if (v == null) return undefined;
      v = v[parts[i]];
    }
    return v;
  }
  function str(v) { return v == null || v === false || v === true ? '' : String(v); }
  function interp(s, scope) {
    return s.indexOf('{{') < 0 ? s : s.replace(HOLE, function (_, p) { return str(lookup(p, scope)); });
  }
  function attrVal(s, scope) {
    var m = WHOLE.exec(s);
    return m ? lookup(m[1], scope) : interp(s, scope);
  }
  function getAttr(node, name) {
    for (var i = 0; i < node.attrs.length; i++) if (node.attrs[i][0] === name) return node.attrs[i][1];
    return null;
  }

  // ---------- expand template -> resolved virtual nodes ----------
  function expandAll(children, scope, svg, out) {
    for (var i = 0; i < children.length; i++) expand(children[i], scope, svg, out);
    return out;
  }
  function expand(node, scope, svg, out) {
    if (typeof node === 'string') { out.push(interp(node, scope)); return; }
    var tag = node.tag.toLowerCase();
    if (tag === 'helmet') return;
    if (tag === 'sc-for') {
      var list = attrVal(getAttr(node, 'list') || '', scope);
      var as = getAttr(node, 'as') || 'item';
      if (list && typeof list.length === 'number') {
        for (var i = 0; i < list.length; i++) {
          var vars = { $index: i }; vars[as] = list[i];
          expandAll(node.children, { vars: vars, parent: scope }, svg, out);
        }
      }
      return;
    }
    if (tag === 'sc-if') {
      if (attrVal(getAttr(node, 'value') || '', scope)) expandAll(node.children, scope, svg, out);
      return;
    }
    var isSvg = svg || tag === 'svg';
    var props = [];
    for (var a = 0; a < node.attrs.length; a++) {
      var name = node.attrs[a][0];
      if (/^hint-/.test(name)) continue;
      props.push([name, attrVal(node.attrs[a][1], scope)]);
    }
    out.push({ tag: node.tag, svg: isSvg, props: props, children: expandAll(node.children, scope, isSvg, []) });
  }

  // ---------- DOM patching ----------
  function eventType(el, name) {
    var t = name.slice(2).toLowerCase();
    if (t === 'doubleclick') return 'dblclick';
    if (t === 'change') {
      var tag = el.nodeName.toLowerCase(), type = (el.getAttribute('type') || '').toLowerCase();
      if (tag === 'textarea' || (tag === 'input' && !/^(checkbox|radio|file)$/.test(type))) return 'input';
    }
    return t;
  }
  function setProps(el, v) {
    var seen = {}, deferredValue, hasValue = false;
    el.__h = el.__h || {};
    var handlers = {};
    for (var i = 0; i < v.props.length; i++) {
      var name = v.props[i][0], val = v.props[i][1];
      if (/^on[A-Z]/.test(name)) { handlers[eventType(el, name)] = typeof val === 'function' ? val : null; continue; }
      if (name === 'value' && /^(input|select|textarea)$/i.test(el.nodeName)) { deferredValue = val; hasValue = true; continue; }
      if (name === 'checked') { el.checked = !!val; continue; }
      if (name === 'className') name = 'class';
      if (name === 'htmlFor') name = 'for';
      if (typeof val === 'function') continue;
      seen[name] = true;
      if (val == null || val === false) { if (el.hasAttribute(name)) el.removeAttribute(name); }
      else {
        var s = val === true ? '' : String(val);
        if (el.getAttribute(name) !== s) el.setAttribute(name, s);
      }
    }
    // remove attributes that are no longer present
    var prev = el.__attrs || {};
    for (var k in prev) if (!seen[k] && el.hasAttribute(k)) el.removeAttribute(k);
    el.__attrs = seen;
    // events
    for (var t in el.__h) if (!(t in handlers)) el.__h[t] = null;
    Object.keys(handlers).forEach(function (type) {
      if (!(type in el.__h)) {
        el.addEventListener(type, function (e) { var f = el.__h[type]; if (f) f(e); });
      }
      el.__h[type] = handlers[type];
    });
    if (hasValue) {
      var sv = deferredValue == null ? '' : String(deferredValue);
      if (el.value !== sv) el.value = sv;
    }
  }
  function same(node, v) {
    if (typeof v === 'string') return node.nodeType === 3;
    return node.nodeType === 1 && node.nodeName.toLowerCase() === v.tag.toLowerCase();
  }
  function create(v) {
    if (typeof v === 'string') return document.createTextNode(v);
    var el = v.svg ? document.createElementNS(SVG_NS, v.tag) : document.createElement(v.tag);
    update(el, v);
    return el;
  }
  function update(node, v) {
    if (typeof v === 'string') { if (node.nodeValue !== v) node.nodeValue = v; return; }
    if (node.nodeName.toLowerCase() === 'textarea') {
      // a textarea's value comes from its value prop
    } else {
      patchChildren(node, v.children);
    }
    setProps(node, v);
  }
  function patchChildren(parent, kids) {
    var i = 0;
    for (; i < kids.length; i++) {
      var cur = parent.childNodes[i], v = kids[i];
      if (cur && same(cur, v)) update(cur, v);
      else if (cur) parent.replaceChild(create(v), cur);
      else parent.appendChild(create(v));
    }
    while (parent.childNodes.length > i) parent.removeChild(parent.lastChild);
  }

  // ---------- component base class ----------
  var queued = false, renderFn = null;
  function schedule() {
    if (queued || !renderFn) return;
    queued = true;
    Promise.resolve().then(function () { queued = false; renderFn(); });
  }
  function DCLogic(props) { this.props = props || {}; this.state = {}; }
  DCLogic.prototype.setState = function (patch, cb) {
    if (typeof patch === 'function') patch = patch(this.state, this.props);
    if (patch) this.state = Object.assign({}, this.state, patch);
    schedule();
    if (cb) Promise.resolve().then(cb);
  };
  DCLogic.prototype.forceUpdate = function () { schedule(); };
  DCLogic.prototype.renderVals = function () { return {}; };
  window.DCLogic = DCLogic;

  // ---------- boot ----------
  function boot() {
    var tplEl = document.querySelector('script[type="text/x-dc-template"]');
    if (!tplEl) return;
    var tree = parse(tplEl.textContent);

    // helmet styles -> <head>
    (function findHelmet(n) {
      if (typeof n === 'string') return;
      if (n.tag.toLowerCase() === 'helmet') {
        n.children.forEach(function (c) {
          if (typeof c !== 'string' && c.tag.toLowerCase() === 'style') {
            var st = document.createElement('style');
            st.textContent = c.children.join('');
            document.head.appendChild(st);
          }
        });
        return;
      }
      n.children.forEach(findHelmet);
    })(tree);

    var logicEl = document.querySelector('script[data-dc-script]');
    var props = {};
    var Component = DCLogic;
    if (logicEl) {
      try {
        var decl = JSON.parse(logicEl.getAttribute('data-props') || '{}');
        Object.keys(decl).forEach(function (k) {
          if (k.charAt(0) !== '$' && decl[k] && 'default' in decl[k]) props[k] = decl[k]['default'];
        });
      } catch (e) { /* ignore bad data-props */ }
      Component = new Function('DCLogic', logicEl.textContent + '\n;return Component;')(DCLogic);
    }
    var inst = new Component(props);

    var root = document.createElement('div');
    root.id = 'dc-root';
    tplEl.parentNode.insertBefore(root, tplEl);

    renderFn = function () {
      try {
        var vals = inst.renderVals() || {};
        patchChildren(root, expandAll(tree.children, { vars: vals, parent: null }, false, []));
      } catch (e) {
        console.error('[dc-lite] render failed', e);
      }
    };
    renderFn();
    if (typeof inst.componentDidMount === 'function') inst.componentDidMount();
    if (location.hash) {
      var target = document.getElementById(location.hash.slice(1));
      if (target) target.scrollIntoView();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
