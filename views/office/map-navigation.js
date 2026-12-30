import { ROOM_PLAN, FLOOR_Y, floorIndex } from "./office-layout.js";

const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const tan=Math.tan(21*Math.PI/180);
const limits=(v)=>v.followId?[3.55,32]:v.focusScene==="overview"?[20,Math.max(260,v.fittedRange||0)]:[3.6,Math.max(197,v.fittedRange||0)];
const floorKey=(floor)=>["floor-1F","floor-2F","floor-3F","floor-roof"][floor];
const rooms=Object.entries(ROOM_PLAN);
export const onLevel = (p,floor) => Math.abs(p[1]-FLOOR_Y[floor]) < .03;

// The route overlay and the inset use the same floor clipping. Never draw a
// diagonal line through a ceiling when the path changes levels.
export function routeOnFloor(points,floor,project) {
  let path = "", drawing = false;
  for (const point of points) {
    const p = onLevel(point,floor) && project(point);
    if (!p) { drawing = false; continue; }
    path += (drawing ? "L" : "M") + p.x.toFixed(2) + " " + p.y.toFixed(2);
    drawing = true;
  }
  return path;
}


export function roomAt(floor,x,z) {
  return rooms.find(([,r])=>r.floor===floor&&r.rect[0]<=x&&r.rect[1]>=x&&r.rect[2]<=z&&r.rect[3]>=z)?.[0]||"";
}

// Chromium can suppress the first synthetic click after a fast drag or pinch.
// Handle a stationary finger release once, keeping mouse and keyboard clicks native.
export function bindMapTaps(panel,signal) {
  if(!panel)return;
  let tap=null;
  const selector="#directorBar button,#openLocator,#focusMode,.map-zoom button,.camera-tools button,#floorInset button";
  panel.addEventListener("touchstart",e=>{
    tap=null;
    const button=e.target.closest(selector);
    if(!button||button.disabled||e.touches.length!==1)return;
    const {identifier,clientX,clientY}=e.touches[0];
    tap={button,identifier,clientX,clientY,started:e.timeStamp};
  },{passive:true,signal});
  const moved=t=>!tap||!t||t.identifier!==tap.identifier||Math.hypot(t.clientX-tap.clientX,t.clientY-tap.clientY)>9;
  panel.addEventListener("touchmove",e=>{if(tap&&moved(e.touches[0]))tap=null;},{passive:true,signal});
  panel.addEventListener("touchcancel",()=>{tap=null;},{passive:true,signal});
  panel.addEventListener("touchend",e=>{
    if(!tap)return;
    const button=tap.button;
    const activate=e.cancelable&&!e.touches.length&&!moved(e.changedTouches[0])&&e.timeStamp-tap.started<650;
    tap=null;
    if(activate&&button.isConnected&&!button.disabled){
      e.preventDefault();
      button.click();
    }
  },{passive:false,signal});
}

// Fit the nearest corners as well as the far ones. Oblique views need extra
// distance on the camera side, especially on a portrait display.
export function fitBounds(v,bounds,minY,maxY,target,fullFloor) {
  const [left,right,top,bottom]=bounds,[cx,cy,cz]=target;
  const sn=Math.sin(v.theta),cs=Math.cos(v.theta),pitch=Math.sin(v.phi),flat=Math.cos(v.phi);
  const halfW=Math.max(1,v.width*.5),halfH=Math.max(1,v.height*.5);
  const gutter=fullFloor?Math.min(halfW*.125,v.width>720?58:28):Math.min(halfW*.06,26);
  const pad=fullFloor?Math.min(halfH*.33,57):Math.min(halfH*.22,44);
  const fx=halfH/((halfW-gutter)*tan),fy=halfH/((halfH-pad)*tan);
  const corners=[];
  let horizontal=0,upper=0,lower=0;
  for(const x of [left-cx,right-cx])for(const z of [top-cz,bottom-cz])for(const y of [minY-cy,maxY-cy]){
    const along=x*sn+z*cs,near=along*flat+y*pitch,up=y*flat-along*pitch;
    horizontal=Math.max(horizontal,near+Math.abs(x*cs-z*sn)*fx);
    upper=Math.max(upper,near+up*fy);
    lower=Math.max(lower,near-up*fy);
    corners.push([near,up]);
  }
  if(!fullFloor)return {target,radius:Math.max(12,horizontal,upper,lower)};
  // A tilted floor projects below the centre of its footprint. Slide the focus
  // towards the camera until the top and bottom margins balance, keeping the
  // point of rotation on the floor and all eight corners inside the viewport.
  const distance=Math.max(20,horizontal,(upper+lower)/2);
  let lo=(lower-distance)/(pitch*fy),hi=(distance-upper)/(pitch*fy);
  for(let i=0;i<7&&hi-lo>.02;i++){
    const mid=(lo+hi)/2;
    let low=Infinity,high=-Infinity;
    for(const [near,up] of corners){
      const y=(up+mid*pitch)/(distance-near);
      low=Math.min(low,y);high=Math.max(high,y);
    }
    if(low+high>0)hi=mid;else lo=mid;
  }
  const shift=(lo+hi)/2;
  return {target:[cx+sn*shift,cy,cz+cs*shift],radius:Math.max(20,distance-flat*shift)};
}

// Orbit around a world point. A gesture freezes the fitted radius so turning
// around a long room doesn't make the lens pump in and out.
export class OfficeMap {
  constructor(view) {
    this.v=view;
    this.clear();
  }
  clear() {
    this.center=null;
    this.radius=0;
    this.pinch=null;
    this.area=null;
  }
  // The original destination remains the target of Fit. While browsing, labels,
  // object shortcuts and the mini-map describe the area under the lens.
  reportArea() {
    const v=this.v;
    const browsing=this.center&&!v.followId&&!v.editing&&v.focusScene!=="overview";
    const f=browsing?v.activeFloor():-1;
    const room=browsing&&v.radius<42?roomAt(f,this.center[0],this.center[2]):"";
    const floor=browsing?(room==="outdoor-parking"||f===0&&this.center[0]<0?"室外":["1F","2F","3F","屋顶"][f]):"";
    const key=floor+room;
    if(key===this.lastArea&&(!key||this.area))return;
    this.lastArea=key;
    this.area=browsing?{floor,room}:null;
    v.callbacks.onMapBrowse?.(this.area);
  }
  snapshot() {
    const v=this.v;
    const look=v.firstPerson?[v.firstPersonYaw,v.firstPersonPitch,v.firstPersonFov]:null;
    return {center:this.center?.slice()||null,radius:this.radius,theta:v.theta,phi:v.phi,look};
  }
  restore(saved) {
    if(!saved)return;
    this.clear();
    this.center=saved.center?.slice()||null;
    this.radius=saved.radius;
    this.v.theta=saved.theta;this.v.phi=saved.phi;
    if(saved.look&&this.v.firstPerson)[this.v.firstPersonYaw,this.v.firstPersonPitch,this.v.firstPersonFov]=saved.look;
    this.v.request();
  }
  get plane() {
    const v=this.v;
    return v.focusScene==="overview"&&!v.followId?v.target[1]:FLOOR_Y[v.activeFloor()];
  }
  get point() {return this.center||this.v.target;}
  get range() {return this.radius||this.v.radius||20;}
  // Ground intersection relative to the look-at point, in CSS pixels.
  offset(x,y,range=this.range) {
    const v=this.v,h=Math.max(1,v.height),sn=Math.sin(v.theta),cs=Math.cos(v.theta);
    const pitch=Math.sin(v.phi),flat=Math.cos(v.phi),height=this.point[1]-this.plane;
    const u=(2*x-v.width)*tan/h, w=(2*y-h)*tan/h;
    const dist=(range*pitch+height)/Math.max(.16,pitch+w*flat);
    const across=u*dist,depth=range*flat-(flat-pitch*w)*dist;
    return [cs*across+sn*depth,-sn*across+cs*depth];
  }
  world(x,y) {
    const d=this.offset(x,y), p=this.point;
    return [p[0]+d[0],p[2]+d[1]];
  }
  local(event) {
    const rect=this.v.canvas.getBoundingClientRect();
    return [event.clientX-rect.left,event.clientY-rect.top];
  }
  freeze() {
    if(!this.radius)this.radius=this.v.radius||20;
    if(!this.v.followId&&!this.center)this.center=this.v.target.slice();
  }
  free() {
    const v=this.v;
    if(v.firstPerson||v.chairmanDriving)return false;
    this.freeze();
    if(v.followId) {
      const f=v.activeFloor(),target=v.target.slice();
      const camera=this.snapshot();
      v.followId="";v.followScene="";v.focusScene=floorKey(f);
      this.center=[target[0],FLOOR_Y[f]+.8,target[2]];
      v.callbacks.onFreeMap?.(f,camera);
    }
    return true;
  }
  centerOn(x,z) {
    const v=this.v, f=v.activeFloor();
    if(!this.free())return;
    const exterior=f===0||v.focusScene==="overview";
    this.center[0]=clamp(x,exterior?-14:0,52);
    this.center[2]=clamp(z,exterior?-4:0,exterior?42:f===3?32:40);
    v.request();
  }
  anchor(world,x,y) {
    if(!world||!this.free())return;
    const d=this.offset(x,y);
    this.centerOn(world[0]-d[0],world[1]-d[1]);
  }
  zoom(factor,x,y) {
    const v=this.v;
    if(v.firstPerson){
      v.firstPersonFov=clamp(v.firstPersonFov*factor,54,82);
    }else{
      this.freeze();
      const world=!v.followId&&Number.isFinite(x)?this.world(x,y):null;
      this.radius=clamp(this.range*factor,...limits(v));
      if(world)this.anchor(world,x,y);
    }
    v.request();
  }
  pan(dx,dy) {
    const v=this.v;
    if(!this.free())return;
    const w=v.width/2,h=v.height/2;
    this.anchor(this.world(w,h),w+dx,h+dy);
  }
  rotate(theta,phi,fit=false) {
    // A view preset should finish fitting the selected floor even during a transition.
    if(!fit||this.center||this.radius)this.freeze();
    this.v.theta=theta;
    this.v.phi=clamp(phi,.36,1.546);
    this.v.request();
  }
  fingers() {
    const [a,b]=this.v.pointers.values(),r=this.v.canvas.getBoundingClientRect();
    return {distance:Math.max(18,Math.hypot(b.x-a.x,b.y-a.y)),angle:Math.atan2(b.y-a.y,b.x-a.x),
      x:(a.x+b.x)/2-r.left,y:(a.y+b.y)/2-r.top};
  }
  startPinch() {
    const v=this.v,p=this.fingers();
    this.freeze();
    this.pinch={...p,theta:v.theta,phi:v.phi,range:this.range,world:this.world(p.x,p.y)};
  }
  movePinch() {
    const v=this.v,a=this.pinch;
    if(!a)return;
    const b=this.fingers();
    const twist=Math.atan2(Math.sin(b.angle-a.angle),Math.cos(b.angle-a.angle));
    v.theta=a.theta+(Math.abs(twist)>.035?twist:0);
    const tilt=Math.abs(b.distance/a.distance-1)<.07 && Math.abs(twist)<.085 && Math.abs(b.y-a.y)>12;
    v.phi=clamp(a.phi+(tilt?(b.y-a.y)*.005:0),.36,1.546);
    this.radius=clamp(a.range*a.distance/b.distance,...limits(v));
    if(!v.followId)this.anchor(a.world,b.x,tilt?a.y:b.y);
    v.request();
  }
  doubleClick(e) {
    const v=this.v;
    if(v.editing||v.firstPerson||v.chairmanDriving||v.followId||v.waypoint?.picking||e.button!==0)return;
    const [x,y]=this.local(e);
    const [wx,wz]=this.world(x,y),f=v.activeFloor();
    if(v.focusScene.startsWith("floor-")||this.range>40){
      const room=roomAt(f,wx,wz);
      if(room&&room!==v.focusScene)return v.callbacks.onMapRoom?.(room);
    }
    this.centerOn(wx,wz);
    this.zoom(.55);
  }
}

const svgNS="http://www.w3.org/2000/svg";
function svgItem(type,attrs){
  const node=document.createElementNS(svgNS,type);
  for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
  return node;
}
export class FloorInset {
  constructor(view,catalog){
    this.v=view;
    this.catalog=new Map(catalog);
    this.host=view.root.querySelector("#floorInset");
    if(!this.host)return;
    this.svg=this.host.querySelector("svg");
    this.button=this.host.querySelector("button");
    this.button.onclick=()=>{this.preference=this.expanded=!this.expanded;this.sync();view.request();};
    this.bindSurface();
    this.compass=view.root.querySelector("#northNeedle");
    this.dots=new Map();
  }
  bindSurface(){
    const svg=this.svg,v=this.v;
    // SVG viewBox includes the car park on 1F. Respect its letterboxing and scale.
    const point=event=>{
      const matrix=svg.getScreenCTM();
      if(!matrix)return null;
      const p=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
      return [p.x,FLOOR_Y[this.floor],p.y];
    };
    let drag=null;
    svg.onpointerdown=e=>{
      if(e.button!==0||!e.isPrimary||v.chairmanDriving)return;
      e.preventDefault();
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,floor:this.floor,room:e.target.closest("[data-room]")?.dataset.room};
      svg.setPointerCapture(e.pointerId);
    };
    svg.onpointermove=e=>{
      if(!drag||drag.id!==e.pointerId||drag.floor!==this.floor)return;
      if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return;
      drag.moved=true;
      const p=point(e);
      if(p)v.map.centerOn(p[0],p[2]);
    };
    svg.onpointerup=e=>{
      const d=drag;
      if(!d||d.id!==e.pointerId)return;
      drag=null;
      if(d.floor!==this.floor||d.moved||Math.hypot(e.clientX-d.x,e.clientY-d.y)>5)return;
      if(d.room){v.callbacks.onMapRoom?.(d.room);return;}
      const p=point(e);
      if(!p)return;
      if(v.waypoint?.picking)v.waypoint.pick(p);
      else v.map.centerOn(p[0],p[2]);
    };
    svg.onpointercancel=svg.onlostpointercapture=()=>{drag=null;};
  }
  sync(){
    this.svg.style.display=this.expanded?"block":"none";
    this.button.setAttribute("aria-expanded",String(this.expanded));
    this.button.textContent=(this.floor===3?"天台":(this.floor+1)+"F")+" 小地图  "+(this.expanded?"−":"＋");
  }
  rebuild(floor) {
    this.floor=floor;
    this.svg.setAttribute("viewBox",floor===0?"-15 -1 68 44":floor===3?"-1 -1 54 34":"-1 -1 54 42");
    this.svg.replaceChildren();
    this.dots.clear();
    for(const [id,{rect:[x,right,z,bottom],floor:f}] of Object.entries(ROOM_PLAN)){
      if(floor!==f)continue;
      const room=svgItem("rect",{x,y:z,width:right-x,height:bottom-z,rx:.75,"data-room":id});
      const title=svgItem("title",{});
      const name=(this.catalog.get(id)||id).split("/").pop().trim();
      title.textContent="前往"+name;room.append(title);this.svg.append(room);
      if(right-x>=10&&bottom-z>4){
        const label=svgItem("text",{x:(x+right)/2,y:(z+bottom)/2+.61,"text-anchor":"middle"});
        label.textContent=name.replace("团队办公室 ","团队 ").replace("主管办公室 ","主管 ").replace("董事长办公室","董事长").slice(0,4);
        this.svg.append(label);
      }
    }
    this.bounds=svgItem("polygon",{class:"inset-viewport"});
    this.center=svgItem("path",{d:"M 0 -2 L 1.35 1.4 L 0 .8 L -1.35 1.4 Z",class:"inset-arrow"});
    this.route=svgItem("path",{class:"inset-route"});
    this.goal=svgItem("circle",{r:"1.05",fill:"#c24e2b"});
    this.svg.append(this.bounds,this.route,this.center,this.goal);
    this.sync();
  }
  update(now) {
    if(!this.host)return;
    const v=this.v;
    if(this.compass)this.compass.style.transform="rotate("+v.theta+"rad)";
    const hidden=v.firstPerson||v.editing||(v.focusScene==="overview"&&!v.followId);
    if(this.host.hidden!==hidden)this.host.hidden=hidden;
    if(hidden)return;
    const floor=v.activeFloor();
    const wide=v.width>=790&&v.height>=470;
    const expanded=this.preference??(wide&&(!v.focusScene.startsWith("floor-")||v.map.radius>0));
    const changed=this.expanded!==expanded||floor!==this.floor;
    this.expanded=expanded;
    if(floor!==this.floor)this.rebuild(floor);
    else if(changed)this.sync();
    if(!this.expanded)return;
    if(!changed&&v.motion&&now-this.last<80)return;
    this.last=now;
    const {width:w,height:h}=v;
    const corners=[[0,0],[w,0],[w,h],[0,h]].map(([x,y])=>v.map.world(x,y).join(",")).join(" ");
    this.bounds.setAttribute("points",corners);
    this.center.setAttribute("transform","translate("+v.target[0]+" "+v.target[2]+") rotate("+(-v.theta*180/Math.PI)+")");
    const room=v.followId&&v.positions[v.followId]?roomAt(floor,v.positions[v.followId][0],v.positions[v.followId][2]):v.map.area?.room??v.focusScene;
    if(this.highlight!==room||changed){
      this.highlight=room;
      for(const rect of this.svg.querySelectorAll("[data-room]"))rect.classList.toggle("here",rect.dataset.room===room);
    }
    const points=v.waypoint?.points||[],goal=points.at(-1);
    this.route.setAttribute("d",routeOnFloor(points,floor,p=>({x:p[0],y:p[2]})));
    this.goal.style.display=goal&&onLevel(goal,floor)?"":"none";
    if(goal){this.goal.setAttribute("cx",goal[0]);this.goal.setAttribute("cy",goal[2]);}
    const shown=new Set();
    const actors=v.state.chairman?[...v.state.employees,{id:"chairman"}]:v.state.employees;
    for(const p of actors){
      const point=v.positions[p.id];
      if(!point||(v.stairFloor(point)??floorIndex(point[1]))!==floor||["off","away"].includes(p.status))continue;
      shown.add(p.id);
      let dot=this.dots.get(p.id);
      if(!dot){
        dot=svgItem("circle",{r:p.id==="chairman"?".94":".71"});
        this.svg.append(dot);this.dots.set(p.id,dot);
      }
      dot.setAttribute("cx",point[0]);dot.setAttribute("cy",point[2]);
      dot.setAttribute("fill",v.followId===p.id?"#ed6d47":p.id==="chairman"?"#ab651b":"#337266");
    }
    for(const [id,dot] of this.dots)if(!shown.has(id)){dot.remove();this.dots.delete(id);}
  }
}
