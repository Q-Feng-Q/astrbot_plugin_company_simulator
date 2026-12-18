const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {join}=require("node:path");
const {test}=require("node:test");

// Run the renderer's real event binding without requiring browser/GPU support
// in this regression test. Navigation integration also runs in Chromium.
const source=readFileSync(join(__dirname,"../views/office/office-3d.js"),"utf8");
const bind=source.slice(source.indexOf("    bind() {"),source.indexOf("    setView(view)"));
function makeRenderer(){
  const window=new EventTarget(),document=new EventTarget(),cancelled=[];
  const renderer={canvas:new EventTarget(),abort:new AbortController(),raf:17,
    chairmanInput:[1,0],chairmanStep:[0,-1],pointers:new Map([[2,{}]]),drag:{},
    rememberChairmanPosition(){this.remembers=(this.remembers||0)+1;},
    dispose(){this.disposed=true;this.abort.abort();},
    cancelDrag(){this.drag=null;},
    request(){this.requests=(this.requests||0)+1;},
  };
  const Prototype=new Function("window","document","cancelAnimationFrame","return class{"+bind+"};")(window,document,id=>cancelled.push(id));
  Prototype.prototype.bind.call(renderer);
  const dispatch=(name,persisted)=>window.dispatchEvent(Object.assign(new Event(name),{persisted}));
  return {renderer,cancelled,dispatch};
}
test("persisted pagehide suspends rather than destroying the WebGL renderer",()=>{
  const {renderer:r,cancelled,dispatch}=makeRenderer();
  dispatch("pagehide",true);
  assert.equal(r.disposed,undefined,"cached document retains renderer resources");
  assert.equal(r.suspended,true);
  assert.deepEqual(cancelled,[17]);
  assert.equal(r.raf,null);
  assert.equal(r.remembers,1);
  assert.deepEqual(r.chairmanInput,[0,0]);
  assert.equal(r.chairmanStep,null);
  assert.equal(r.pointers.size,0);
  assert.equal(r.drag,null);
  dispatch("pageshow",true);
  assert.equal(r.suspended,false);
  assert.equal(r.requests,1);
  assert.equal(r.lastFrame,0);
  dispatch("pagehide",false);
  assert.equal(r.disposed,true,"discarded documents still clean up");
});
