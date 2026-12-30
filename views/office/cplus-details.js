/** Non-obstructing C+ visual dressing. Keep physical room bounds and routes in office-layout.js. */
import { FLOOR_Y } from "./office-layout.js";

function painter(r,a,y) {
  return {
    mat:(kind,fn)=>r.material?r.material(kind,fn):fn(),
    lens(x,h,z,w,ht,d){
      const on=r.state?.lights_on!==false;
      // Milky diffusers stay pale when lit rather than becoming yellow blocks.
      this.mat(on?"screen":"glass",()=>this.box(x,h,z,w,ht,d,on?amber:opal));
    },
    box:(x,h,z,w,ht,d,c)=>r.box(a,x,y+h,z,w,ht,d,c),
    sphere:(x,h,z,w,ht,d,c)=>r.sphere(a,x,y+h,z,w,ht,d,c,8,5),
    post:(x,h,z,toX,toH,toZ,rad,color)=>r.cylinder(a,[x,y+h,z],[toX,y+toH,toZ],rad,color,8)
  };
}
const graphite=[.17,.20,.205], mortar=[.56,.57,.53], concrete=[.66,.66,.61], ivory=[.82,.81,.72];
const bronze=[.47,.36,.235], amber=[.98,.93,.80], opal=[.72,.74,.71], soil=[.245,.205,.157];
const glass=[.48,.61,.67], clerestory=[.66,.76,.79], plaster=[.79,.77,.71];
const leaves=[[.19,.29,.17],[.26,.37,.205],[.33,.435,.255],[.385,.48,.30]];
const blend=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);

function paving(o,x0,x1,z0,z1,step=2.2,color=mortar,y=.049){
  o.mat("concrete",()=>{
    // Narrow, matte grout reads as a recessed joint against the paving atlas.
    const grout=blend(color,[.29,.32,.30],.26);
    for(let x=x0+step;x<x1-.1;x+=step)o.box(x,y,(z0+z1)/2,.012,.006,z1-z0,grout);
    for(let z=z0+step;z<z1-.1;z+=step)o.box((x0+x1)/2,y,z,x1-x0,.006,.012,grout);
  });
}
function foliage(o,x,z,scale){
  const seed=Math.abs(Math.sin(x*3.71+z*5.13)),bark=blend([.25,.205,.153],[.35,.30,.23],seed);
  o.mat("wood",()=>{o.post(x,0,z,x,.95*scale,z,.071*scale,bark);
    for(let i=0;i<3;i++){const w=i*2.09+seed;o.post(x,.61*scale,z,x+Math.cos(w)*scale*.27,scale*1.19,z+Math.sin(w)*scale*.27,.029*scale,blend(bark,soil,i*.065));}
  });
  o.mat("foliage",()=>{for(let i=0;i<8;i++){const w=i*2.399+seed,spread=i>5?.24:.38;
    const tint=blend(leaves[i%leaves.length],leaves[0],i<3?.28:.06);
    // Vary crown width and the sun-facing tips without adding leaf meshes.
    o.sphere(x+Math.cos(w)*scale*spread,scale*(1.17+i*.061),z+Math.sin(w)*scale*spread,scale*(.30+i%3*.048),scale*(.27+seed*.035),scale*(.29+seed*.035),tint);}});
}
function bollard(o,x,z){
  o.mat("metal",()=>{o.post(x,.045,z,x,.35,z,.093,graphite);o.post(x,.40,z,x,.43,z,.093,graphite);});
  o.lens(x,.375,z,.13,.05,.13);
}
function stepLights(o,x0,x1,z){
  for(let x=x0;x<x1;x+=4.2){
    o.mat("metal",()=>o.box(x,.103,z,.21,.093,.106,graphite));
    // Expose the diffuser on the path side without intersecting the housing top.
    o.lens(x,.11,z-.056,.145,.043,.012);
  }
}
// A full-height back window wall gives room views a believable envelope. Only
// the existing north boundary is treated this way; camera-side cutaway walls stay low.
function northGlazing(o,x0,x1) {
  o.mat("stone",()=>{
    o.box((x0+x1)/2,2.97,.12,x1-x0,.24,.16,plaster);
    o.box((x0+x1)/2,1.19,.15,x1-x0,.093,.31,ivory);
  });
  for(let x=x0+.13;x<x1-.18;x+=2.20){
    // Reuse the old highlight strip for a lighter sky-facing transom.
    const w=Math.min(2.20,x1-x),mid=x+w/2;
    o.mat("glass",()=>{
      o.box(mid,1.845,.075,w,1.25,.05,glass);
      o.box(mid,2.66,.075,w,.38,.05,clerestory);
    });
    o.mat("metal",()=>{
      o.box(x,2.045,.128,.065,1.71,.089,graphite);
      o.box(mid,2.47,.129,w,.039,.075,graphite);
    });
  }
}
export function buildDetails(r,a,f){
  const o=painter(r,a,FLOOR_Y[f]);
  if(f===0){
    paving(o,17,35,11,28,2.12,[.56,.62,.56],.057);
    // Small brass path inlays by the edge of the atrium, without a new obstacle.
    for(const x of [17.2,34.8]){
      o.mat("metal",()=>o.box(x,.055,19.5,.045,.015,16.8,bronze));
      for(const z of [12,16.85,22.0,27.1])o.box(x,.064,z,.13,.02,.15,ivory);
    }
    paving(o,.15,24.7,40.05,41.95,1.54,[.53,.56,.52],.066);
    // Parking numbers are deliberately omitted at miniature scale; lane dashes,
    // wheel stops and the zebra crossing by the canopy actually read from above.
    for(let z=26.7;z<41.65;z+=2.0){
      o.mat("concrete",()=>o.box(-5.9,.112,z,.074,.013,.68,blend(ivory,mortar,(Math.floor(z)%3)*.035)));
      if(Math.abs(z-30)>1.5)o.mat("concrete",()=>o.box(-12.02,.142,z,.19,.12,1.18,[.31,.33,.31]));
    }
    for(let x=-3.38;x<-.2;x+=.49)o.box(x,.144,30,.21,.017,1.68,ivory);
    for(const x of [20.03,24.23])bollard(o,x,41.5);
  }
  if(f===1||f===2){
    northGlazing(o,.45,f===1?32.75:35.70);
    // Steel inset handrail caps and posts stay precisely above the current railing.
    for(let x=17.1;x<35;x+=1.65)for(const z of [11,28]){
      o.mat("metal",()=>o.box(x,.997,z,.15,.05,.13,bronze));
    }
    for(let z=11.05;z<28;z+=1.65) for(const x of [17,35]){
      o.mat("metal",()=>o.box(x,.997,z,.13,.05,.15,bronze));
    }
  }
  if(f===2){
    paving(o,.3,32.7,34.85,37.15,1.34,[.58,.6,.53],.117);
    o.mat("stone",()=>{
      o.box(16.5,.10,37.27,32.65,.04,.098,concrete);
      o.box(16.5,.10,34.78,32.65,.04,.098,concrete);
    });
    stepLights(o,1.2,33,39.76);
  }
  if(f===3){
    paving(o,.35,51.65,28.4,31.76,1.76,[.56,.58,.55],.036);
    paving(o,35.3,40.5,8.35,28.35,1.76,[.58,.60,.56],.034);
    // A second timber layer reads as a real pergola rather than loose sticks.
    o.mat("canopy",()=>{
      const cedar=[.40,.305,.21],light=[.54,.415,.29];
      for(const x of [41.5,50.8])o.box(x,2.98,29.15,.19,.21,4.48,cedar);
      for(const z of [27.1,29.15,31.12])o.box(46.15,3.13,z,9.55,.132,.16,light);
      for(let x=41.7;x<50.65;x+=.55)o.box(x,3.22,29.12,.12,.096,4.2,blend(cedar,light,.12+.16*Math.abs(Math.sin(x*4.3))));
    });
    o.mat("metal",()=>{for(const x of [41.5,50.8])for(const z of [27,31.3]){
      o.box(x,.084,z,.27,.105,.26,graphite);o.box(x,1.75,z,.16,.04,.16,bronze);
    }});
    stepLights(o,.8,51.4,31.8);
  }
}
export function buildExteriorDetails(r,a){
  const o=painter(r,a,FLOOR_Y[0]);
  // Ground context is below the walk surface, so the block does not float in the background.
  o.mat("concrete",()=>{o.box(18,-.27,22,70,.085,56,[.455,.50,.395]);
    o.box(18,-.167,47.15,69,.06,5.65,[.27,.295,.29]);
    o.box(18,-.134,43.94,69,.034,.96,[.68,.67,.61]);
    for(let x=-12;x<51;x+=4.4)o.box(x,-.125,47.1,2.06,.009,.045,blend(ivory,mortar,.12));
    for(let x=20;x<=24;x+=.72)o.box(x,-.12,45.12,.38,.011,2.36,ivory);
  });
  // Landscaping is outside both the parking lot and approved drivable/walkable floor rectangles.
  o.mat("concrete",()=>{o.box(-14.72,-.14,33.6,1.2,.23,16.3,concrete);o.box(9.3,-.14,43.18,24.6,.23,1.64,concrete);o.box(37.7,-.14,43.18,24.6,.23,1.64,concrete);});
  o.mat("concrete",()=>{o.box(-14.74,-.01,33.6,.70,.12,15.84,soil);o.box(9.3,-.01,43.28,24.15,.12,1.09,soil);o.box(37.7,-.01,43.28,24.15,.12,1.09,soil);});
  for (const z of [26.4,31.4,37.5,40.7])foliage(o,-14.74,z,1.46);
  for (const x of [-.4,4.5,10.2,15.6,28.4,35.1,42.3,47.5])foliage(o,x,43.28,x%2>1?1.25:1.15);
  for (const x of [16.1,26.65,37.2,47.8])bollard(o,x,42.55);
}
