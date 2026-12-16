// Generic DOM-stub harness for talatlim-adventure node QA.
// Loads tl63.js then game6.js (same order as index.html) with Proxy DOM stubs.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const REPO = path.resolve(__dirname, '..');

function makeCtx2d() {
  const grad = { addColorStop() {} };
  const handler = {
    get(t, k) {
      if (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern') return () => grad;
      if (k === 'measureText') return () => ({ width: 10 });
      if (k === 'getImageData') return () => ({ data: new Uint8ClampedArray(4) });
      if (k === 'canvas') return t.__canvas;
      if (typeof k === 'string' && !(k in t)) { t[k] = (...a) => undefined; return t[k]; }
      return t[k];
    },
    set(t, k, v) { t[k] = v; return true; }
  };
  return new Proxy({ __canvas: null }, handler);
}

let elCount = 0;
function makeEl(tag) {
  const el = {
    __tag: tag || 'div', __id: '', __children: [], style: {}, dataset: {},
    innerHTML: '', textContent: '', value: '', disabled: false, hidden: false,
    className: '', width: 300, height: 150, __listeners: {},
    classList: {
      __s: new Set(),
      add(...c) { c.forEach(x => this.__s.add(x)); },
      remove(...c) { c.forEach(x => this.__s.delete(x)); },
      toggle(c, f) { if (f === undefined) { this.__s.has(c) ? this.__s.delete(c) : this.__s.add(c); } else if (f) this.__s.add(c); else this.__s.delete(c); },
      contains(c) { return this.__s.has(c); }
    },
    setAttribute(k, v) { el['__attr_' + k] = v; },
    getAttribute(k) { return el['__attr_' + k]; },
    removeAttribute(k) { delete el['__attr_' + k]; },
    appendChild(c) { el.__children.push(c); return c; },
    insertBefore(c, ref) { const i = ref ? el.__children.indexOf(ref) : -1; if (i >= 0) el.__children.splice(i, 0, c); else el.__children.push(c); return c; },
    prepend(...cs) { cs.forEach(c => el.__children.unshift(typeof c === 'string' ? makeEl('span') : c)); },
    append(...cs) { cs.forEach(c => el.__children.push(typeof c === 'string' ? makeEl('span') : c)); },
    replaceChildren(...cs) { el.__children.length = 0; cs.forEach(c => el.__children.push(typeof c === 'string' ? makeEl('span') : c)); },
    before() {}, after() {}, replaceWith() {},
    removeChild(c) { const i = el.__children.indexOf(c); if (i >= 0) el.__children.splice(i, 1); return c; },
    remove() {},
    querySelector(sel) { if (!this.__qs) this.__qs = {}; if (!this.__qs[sel]) { const e2 = makeEl('div'); e2.__id = sel; this.__qs[sel] = e2; } return this.__qs[sel]; },
    querySelectorAll(sel) { return []; },
    getContext(kind) { const c = makeCtx2d(); c.__canvas = el; return c; },
    addEventListener(t, f) { (el.__listeners[t] = el.__listeners[t] || []).push(f); },
    removeEventListener() {},
    dispatch(t, ev) { (el.__listeners[t] || []).forEach(f => f(ev || { preventDefault() {}, target: el })); },
    focus() {}, blur() {}, click() { el.dispatch('click'); },
    getBoundingClientRect() { return { x: 0, y: 0, width: 300, height: 150, top: 0, left: 0, right: 300, bottom: 150 }; },
    closest() { return null; },
    insertAdjacentHTML() {},
    animate() { return { finished: Promise.resolve(), cancel() {} }; },
    play() { return Promise.resolve(); }, pause() {}, load() {},
    cloneNode() { return makeEl(tag); },
    contains() { return false; },
  };
  el.parentNode = { insertBefore(c) { return c; }, appendChild(c) { return c; }, removeChild(c) { return c; }, replaceChildren() {}, querySelector() { return makeEl('div'); } };
  return el;
}

function makeStorage() {
  const m = new Map();
  return {
    getItem(k) { return m.has(k) ? m.get(k) : null; },
    setItem(k, v) { m.set(k, String(v)); },
    removeItem(k) { m.delete(k); },
    clear() { m.clear(); },
    key(i) { return [...m.keys()][i]; },
    get length() { return m.size; },
    __map: m
  };
}

function build() {
  const byId = new Map();
  const document = {
    __byId: byId,
    getElementById(id) { if (!byId.has(id)) { const e = makeEl('div'); e.__id = id; byId.set(id, e); } return byId.get(id); },
    createElement(tag) { return makeEl(tag); },
    createElementNS(ns, tag) { return makeEl(tag); },
    querySelector(sel) { if (!this.__qs) this.__qs = {}; if (!this.__qs[sel]) { const e2 = makeEl('div'); e2.__id = sel; this.__qs[sel] = e2; } return this.__qs[sel]; },
    querySelectorAll(sel) { return []; },
    addEventListener() {}, removeEventListener() {},
    body: makeEl('body'), head: makeEl('head'), documentElement: makeEl('html'),
    hidden: false, visibilityState: 'visible', readyState: 'complete',
    fonts: { add() {}, load() { return Promise.resolve(); } },
  };
  const storage = makeStorage();
  const rafQ = [];
  const sandbox = {
    console, require, process, Buffer, URL, URLSearchParams, Intl,
    setTimeout, clearTimeout, setInterval, clearInterval, queueMicrotask,
    Promise, Math, JSON, Date, Array, Object, Map, Set, WeakMap, WeakSet,
    Uint8Array, Uint8ClampedArray, Int16Array, Float32Array, Float64Array,
    ArrayBuffer, DataView, TextDecoder, TextEncoder, RegExp, Error, TypeError, RangeError,
    Number, String, Boolean, Symbol, BigInt, Proxy, Reflect, isNaN, isFinite,
    parseInt, parseFloat, NaN, Infinity, undefined, escape, unescape,
    encodeURIComponent, decodeURIComponent, encodeURI, decodeURI,
    document,
    localStorage: storage,
    navigator: { userAgent: 'node-qa', language: 'he', onLine: true, serviceWorker: { register: () => Promise.resolve({ addEventListener() {}, installing: null, update() {}, unregister: () => Promise.resolve(true) }), controller: null, addEventListener() {}, getRegistration: () => Promise.resolve(undefined) }, vibrate() {} },
    location: { href: 'https://hagibernstein-commits.github.io/talatlim-adventure/', origin: 'https://hagibernstein-commits.github.io', protocol: 'https:', host: 'hagibernstein-commits.github.io', pathname: '/talatlim-adventure/', search: '', hash: '', reload() {}, assign() {} },
    history: { pushState() {}, replaceState() {}, back() {} },
    requestAnimationFrame(f) { rafQ.push(f); return rafQ.length; },
    cancelAnimationFrame() {},
    performance: { now: () => Date.now() },
    fetch: () => Promise.reject(new Error('no net in harness')),
    Image: class { constructor() { this.width = 16; this.height = 16; } set src(v) { if (this.onload) setTimeout(this.onload, 0); } },
    Audio: class { constructor() {} play() { return Promise.resolve(); } pause() {} load() {} set src(v) {} },
    AudioContext: undefined, webkitAudioContext: undefined,
    alert: (m) => { sandbox.__alerts.push(String(m)); },
    confirm: () => true,
    prompt: () => '',
    matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }),
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    MutationObserver: class { constructor(cb) { this.cb = cb; } observe() {} disconnect() {} takeRecords() { return []; } },
    IntersectionObserver: class { constructor(cb) { this.cb = cb; } observe() {} unobserve() {} disconnect() {} },
    ResizeObserver: class { constructor(cb) { this.cb = cb; } observe() {} unobserve() {} disconnect() {} },
    Event: class { constructor(type, opts) { this.type = type; Object.assign(this, opts || {}); } preventDefault() {} stopPropagation() {} },
    CustomEvent: class { constructor(type, opts) { this.type = type; Object.assign(this, opts || {}); } preventDefault() {} stopPropagation() {} },
    KeyboardEvent: class { constructor(type, opts) { this.type = type; Object.assign(this, opts || {}); } preventDefault() {} stopPropagation() {} },
    PointerEvent: class { constructor(type, opts) { this.type = type; Object.assign(this, opts || {}); } preventDefault() {} stopPropagation() {} },
    TouchEvent: class { constructor(type, opts) { this.type = type; Object.assign(this, opts || {}); } preventDefault() {} stopPropagation() {} },
    __alerts: [], __rafQ: rafQ,
    addEventListener() {}, removeEventListener() {},
    dispatchEvent() {},
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;
  vm.createContext(sandbox);
  for (const f of ['tl63.js', 'game6.js']) {
    const code = fs.readFileSync(path.join(REPO, f), 'utf8');
    vm.runInContext(code, sandbox, { filename: f });
  }
  return sandbox;
}

function tick(w, ms, steps) {
  // advance raf queue
  const n = steps || 1;
  for (let i = 0; i < n; i++) {
    const q = w.__rafQ.splice(0);
    q.forEach(f => { try { f((ms || 0) + i * 16); } catch (e) { console.error('raf err', e); } });
  }
}

module.exports = { build, tick, REPO };
