'use strict';

// Minimal DOM/storage doubles for module integration tests; not a browser renderer.
const vm = require('node:vm');
const { URL: NodeURL, URLSearchParams } = require('node:url');

/* `URL` del navegador para el banco de pruebas: la de Node más los dos
   métodos de objeto que usa la app (`createObjectURL`). Antes sólo había un
   objeto con esos métodos, así que `new URLSearchParams(location.search)`
   —que usa el cargador de ejemplo de `js/editor/main.js`— reventaba la
   suite con «URLSearchParams is not defined». */
class BrowserURL extends NodeURL {}
BrowserURL.createObjectURL = () => 'blob:mock';
BrowserURL.revokeObjectURL = () => {};

/* Temporizadores. Antes eran `()=>1`: el callback NUNCA se ejecutaba. Con eso,
   cualquier trozo de la app que espere un fotograma (`requestAnimationFrame`)
   o un `setTimeout` se quedaba esperando para siempre y la suite se colgaba
   sin decir por qué (pasaba en `modules.test.js` al quitar los rieles).
   Ahora se apoyan en los temporizadores reales de Node, que es lo que hace un
   navegador: el callback llega en el siguiente turno, no en el mismo.
   `BW_STUB_TIMERS=0` devuelve el comportamiento mudo de antes. */
const REAL_TIMERS = process.env.BW_STUB_TIMERS !== '0';
const later = (fn, ms) => (REAL_TIMERS ? setTimeout(fn, ms || 0) : 1);
const cancel = id => { if (REAL_TIMERS) clearTimeout(id); };

function environment() {
  const elements = new Map(), storage = new Map(), events = [];
  class Element {
    constructor(id) {
      this.id = id; this.innerHTML = ''; this.textContent = ''; this.value = '';
      this.checked = false; this.hidden = false; this.disabled = false;
      this.style = {}; this.dataset = {}; this.attributes = {};
      this.clientWidth = 960; this.clientHeight = 640;
      this.scrollLeft = 0; this.scrollTop = 0;
      this.viewBox = {baseVal:{x:0,y:0,width:960,height:640}};
      const classes = new Set();
      this.classList = {
        add: (...names) => names.forEach(n=>classes.add(n)),
        remove: (...names) => names.forEach(n=>classes.delete(n)),
        contains: n=>classes.has(n),
        toggle: (n,on) => { const next=on ?? !classes.has(n); if(next) classes.add(n);else classes.delete(n);return next; }
      };
      this.listeners = [];
    }
    addEventListener(type, fn, options) { this.listeners.push({type,fn});events.push([this.id,type,options]); }
    setAttribute(k,v) { this.attributes[k] = String(v); if(k==='viewBox') { const [x,y,width,height]=String(v).split(' ').map(Number);this.viewBox.baseVal={x,y,width,height}; } }
    getAttribute(k) { return this.attributes[k] ?? null; }
    querySelectorAll() { return []; }
    querySelector() { return null; }
    closest() { return null; }
    appendChild() {}
    /* El DOM del navegador tiene `append(...nodos)` además de
       `appendChild`; este doble no lo tenía y cualquier módulo que lo
       usara (js/ask.js) reventaba en las suites lentas, no en las rápidas. */
    append(...nodos) { for (const n of nodos) this.appendChild(n); }
    removeChild() {}
    remove() {}
    click() { this.fire('click'); }
    /* Foco y selección: el navegador los tiene y `js/ask.js` los usa al
       abrir un diálogo. Sin ellos, la suite lenta moría al importar un
       esquemático con trabajo pendiente. */
    focus() { this.focused = true; }
    blur() { this.focused = false; }
    select() {}
    fire(type, extra={}) { for(const l of this.listeners) if(l.type===type) l.fn({target:this,preventDefault(){},stopPropagation(){},...extra}); }
    getBoundingClientRect() { return { left:0, top:0, width:960, height:640 }; }
    getScreenCTM() { return { inverse(){return this;} }; }
    createSVGPoint() { return { x:0,y:0,matrixTransform(){return {x:this.x,y:this.y};} }; }
  }
  const get = id => { if(!elements.has(id)) elements.set(id,new Element(id));return elements.get(id); };
  const sandbox = {
    console,
    setTimeout: (fn, ms, ...args) => later(() => fn(...args), ms),
    clearTimeout: cancel,
    setInterval: (fn, ms, ...args) => (REAL_TIMERS ? setInterval(fn, ms, ...args) : 1),
    clearInterval: id => { if (REAL_TIMERS) clearInterval(id); },
    requestAnimationFrame: fn => later(() => fn(Date.now())),
    cancelAnimationFrame: cancel,
    document: { getElementById:get, querySelector:s=>get(s), querySelectorAll:()=>[],createElement:n=>get(n),createElementNS:(_,n)=>get(n),body:get('body'),documentElement:get('html') },
    localStorage: {getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)},
    getComputedStyle:()=>({paddingLeft:'0',paddingTop:'0'}),
    navigator: { clipboard: {writeText:()=>Promise.resolve()} },
    confirm:()=>true, Blob, URL: BrowserURL, URLSearchParams,
    location: { search: '', hash: '', href: 'http://localhost/', pathname: '/', replace() {}, assign() {} },
    history: { replaceState() {}, pushState() {} },
    FileReader: class { readAsText(file) { this.onload({target:{result:file}}); } },
    addEventListener:(...args)=>get('window').addEventListener(...args)
  };
  sandbox.window = sandbox;
  return {context:vm.createContext(sandbox), elements,storage,events,get};
}

module.exports = environment;
