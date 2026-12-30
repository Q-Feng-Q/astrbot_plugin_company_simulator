/* C+ campus. Rectangles are [west,east,north,south] in world metres. */
export const FLOOR_Y=[.02,3.82,7.62,11.42], ATRIUM=[17,35,11,28], LIFT=[49,20], STAIRS=[3,20.38], STAIR_TOP=14.2;
export const BUILDING_BOUNDS=[0,52,0,40], ROOF_BOUNDS=[0,52,0,32], PARKING_BOUNDS=[-14,0,25,42];
// Test the entire roof screen against the sightline. Cutting a round hole in
// individual slats made them look like broken fragments during a rooftop tour.
export function canopyBlocks(eye,person) {
  const [x,y,z]=person, top=FLOOR_Y[3]+3.1;
  if(eye[1]<=top||y<FLOOR_Y[3]-.02)return false;
  const t=(top-y-1.36)/(eye[1]-y-1.36);
  const sx=x+(eye[0]-x)*t,sz=z+(eye[2]-z)*t;
  return sx>=40.9&&sx<=51.4&&sz>=26.2&&sz<=32;
}
const room=(floor,rect,door,edge,point)=>({floor,rect,door,edge,point:point||[door[0]+(edge==="w"?.75:edge==="e"?-.75:0),door[1]+(edge==="n"?.75:edge==="s"?-.75:0)]});
export const ROOM_PLAN={
  "f1-delivery":room(0,[0,17,0,8],[8,8],"s"),
  "f1-lounge":room(0,[0,13.5,21,28.7],[13.5,26.5],"e"),
  "f1-cafeteria":room(0,[38.5,52,8,17],[38.5,13],"w"),
  "f1-bathroom":room(0,[38.5,52,22,28],[38.5,25],"w"),
  "f1-security":room(0,[0,11,33.6,40],[4,33.6],"n"),
  "f1-atrium":{floor:0,rect:ATRIUM,point:[26,20]},
  "f1-reception":room(0,[11,32,33.6,40],[22,33.6],"n"),
  "f1-meeting":room(0,[32,52,33.6,40],[41,33.6],"n"),
  "outdoor-parking":{floor:0,rect:PARKING_BOUNDS,point:[-3,30]},
  "f2-open":room(1,[0,16,0,8],[8,8],"s"),
  "f2-team-b":room(1,[16,33,0,8],[24,8],"s"),
  "f2-team-c":room(1,[0,13.5,21,33],[13.5,26],"e"),
  "f2-team-d":room(1,[38.5,52,8,17],[38.5,13],"w"),
  "f2-hr":room(1,[33,52,0,6.7],[43,6.7],"s"),
  "f2-manager-a":room(1,[0,13,34.4,40],[6,34.4],"n"),
  "f2-manager-b":room(1,[13,26,34.4,40],[20,34.4],"n"),
  "f2-bathroom":room(1,[38.5,52,22,28],[38.5,25],"w"),
  "f2-manager-lounge":room(1,[0,11,9.45,12.9],[11,11.3],"e"),
  "f2-internal-meeting":room(1,[26,39,32,40],[32,32],"n"),
  "f2-utility":room(1,[39,52,32,40],[46,32],"n"),
  "f3-chairman":room(2,[0,36,0,8],[21,8],"s"),
  "f3-secretary":room(2,[36,52,0,6.7],[44,6.7],"s"),
  "f3-executive-lounge":room(2,[0,13.5,21.5,32],[13.5,26],"e"),
  "f3-executive-meeting":room(2,[38.5,52,8,17],[38.5,13],"w"),
  "f3-bathroom":room(2,[38.5,52,22,28],[38.5,25],"w"),
  "f3-terrace":{floor:2,rect:[0,33,32,40],point:[17,36]},
  "f3-archive-room":room(2,[33,52,32,40],[43,32],"n"),
  "roof-garden":{floor:3,rect:[0,52,8,32],point:[45,28]},
};
export const TEAM_SCENES=["f2-open","f2-team-b","f2-team-c","f2-team-d"];
const iSeat=id=>+(id?.split("-")[1]||1)-1;
export const seatScene=id=>TEAM_SCENES[Math.floor(iSeat(id)/7)]||TEAM_SCENES[0];
export const seatFacing=id=>iSeat(id)%7<4?1:-1;
export function seatMap(id){
  const {rect:[x0,x1,z0,z1],floor}=ROOM_PLAN[seatScene(id)];
  return {x:x0+1.15,z:z0+1.4,sx:(x1-x0-2.3)/78,sz:(z1-z0-2.8)/65,floor};
}
export function seatWorld({x,y},id){const p=seatMap(id);return [p.x+x*p.sx,FLOOR_Y[p.floor],p.z+y*p.sz];}
export const floorIndex=y=>Math.max(0,Math.min(3,Math.round((y-FLOOR_Y[0])/3.8)));
export function scenePoint(id){const {floor,point:[x,z]}=ROOM_PLAN[id];return [x,FLOOR_Y[floor],z];}
export function sceneCenter(id){
  const {floor,rect:[x0,x1,z0,z1]}=ROOM_PLAN[id];return [(x0+x1)*.5,FLOOR_Y[floor]+.8,(z0+z1)*.5];
}
const inside=(x,z,[a,b,c,d],p=0)=>x>=a-p&&x<=b+p&&z>=c-p&&z<=d+p;
const WALLS=FLOOR_Y.map((_,f)=>{
  const result=[], line=(a,b,c,d)=>{if(Math.hypot(a-c,b-d)>.02)result.push([a,b,c,d]);};
  for(const {floor,rect:[a,b,c,d],door,edge} of Object.values(ROOM_PLAN)){
    if(floor!==f||!door)continue;
    for(const [name,lo,hi,level,vertical] of [["w",c,d,a,true],["e",c,d,b,true],["n",a,b,c,false],["s",a,b,d,false]]){
      const draw=(u,v)=>vertical?line(level,u,level,v):line(u,level,v,level);
      const t=door[vertical?1:0];
      if(name===edge){draw(lo,t-1.15);draw(t+1.15,hi);}else if(f===0&&edge==="n"&&a===11&&name==="s"){draw(lo,20.7);draw(23.3,hi);}else if(f===0&&edge==="s"&&a===0&&c===0&&name==="n"){draw(lo,6.75);draw(9.25,hi);}else if(!(f===0&&(a===0&&(name==="w")&&(d===32))))draw(lo,hi);
    }
  }
  // Outdoor parking crosses directly into the west visitor corridor; the pantry
  // stays an independent room. Northeast prep has its own rear apron and door.
  if(f===0){
    line(0,28.7,0,28.85);line(0,31.15,0,33.6);
    line(34,0,42.75,0);line(45.25,0,52,0);line(34,0,34,6.7);
    line(52,0,52,6.7);line(34,6.7,42.75,6.7);line(45.25,6.7,52,6.7);
  }
  return result;
});
export const campusWallSegments=floor=>WALLS[floor]||[];
const mechanical=[.4,52,.4,8];
// A room with a west entrance needs its whiteboard on the east wall.
const boardX=({rect,edge})=>edge==="w"?rect[1]-.15:rect[0]+.15;
const FIXTURES=[
  [[7,3,4,1],[7,24,5,1],[46,10,10,1],[4,37.5,4.3,1],[22,37.8,6.25,1.48],[42,36.6,6,3.56],[38.5,2.2,6,1],[48.4,2.2,4.5,1],
   [22,14.45,3,.62],[30,25.25,3,.62],[13,38.7,.85,.85],[30,38.7,.85,.85],
   ...[19.3,32.7].flatMap(x=>[[x,12.8,1.34,1.34],[x,26.6,1.34,1.34]])],
  [[6,37,4,1.4],[20,37,4,1.4],[32,36.7,5.3,3.06],[43,2.8,5,1.4],[47,37.6,5,1.1],
   [4.5,11.75,4.05,.62],[43,3.96,.5,.5],...[6,20].flatMap(x=>[[x,38.15,.5,.5],[x,35.82,.5,.5]]),
   ...TEAM_SCENES.flatMap(id=>{const [,x1,z0,z1]=ROOM_PLAN[id].rect;return [[x1-.65,z1-.69,.85,.85],[boardX(ROOM_PLAN[id]),(z0+z1)/2,.12,2.45]];})],
  [[27,3.4,6,1.6],[9,3.7,7.35,2.5],[45,3.6,5,1.4],[45,12,5.5,3.43],[7.2,29,6,1.3],[7.2,27.7,3.4,1.05],[43,37.4,9,1.15],
   [15,.88,8,.83],[45,4.76,.5,.5],[27,4.76,.65,.65],[25.9,2.02,.5,.5],[28.1,2.02,.5,.5],
   ...[2.4,9.3,16.5,23.6,30.5].flatMap(x=>[[x,33.65,3.28,.62],[x,38.5,1.2,1.2]])],
  [[45,30.6,6,1.05],...[3.5,9.2,14.1,37.7,42.6,48.2].map(x=>[x,29.2,1.05,1.05]),
   ...[41.5,50.8].flatMap(x=>[[x,27,.16,.16],[x,31.3,.16,.16]]),...[1.46,4.54].map(x=>[x,15.96,.16,3.9])],
];
// Furniture, stair flights and landings are solid for normal floor paths.
// Only the explicit stair connector is allowed to enter the stair volume.
for(const fixtures of FIXTURES)fixtures.push([51.65,20,.65,4.65]);
for(let f=0;f<3;f++)FIXTURES[f].push([3,17.3,3.16,5.4],[42.8,26.8,3.3,.83],[50.6,25.4,1.82,3.3]);
const SOLIDS=FIXTURES.map((fixtures,f)=>[
  ...fixtures.map(([x,z,w,d])=>[x-w/2,x+w/2,z-d/2,z+d/2]),
  ...WALLS[f].map(([a,b,c,d])=>[Math.min(a,c)-.06,Math.max(a,c)+.06,Math.min(b,d)-.06,Math.max(b,d)+.06]),
]);
const parkingRows=[26.4,28.35,32.25,34.2,36.15,38.1,40.05,42];
const parked=[26.4,32.25,36.15,40.05];
// Route searches sample the same immutable layout many times per path.
export function seatObstacles(layout) {
  return Object.entries(layout).map(([id,pos])=>{
    const [x,,z]=seatWorld(pos,id);
    return [x,z,z+.85*seatFacing(id)];
  });
}
// Expand once for an actor's body. Route simplification checks the entire
// segment against these rectangles, including corners between two grid samples.
const padded = ([left,right,top,bottom],r) => [left-r,right+r,top-r,bottom+r];
const collisionBox = (x,z,w,d) => padded([x-w/2,x+w/2,z-d/2,z+d/2],.31-1e-8);
const fixedBarriers=SOLIDS.map((rects,floor)=>[
  ...rects.map(rect=>padded(rect,.31)),
  ...(floor ? [padded(ATRIUM,.4)] : [
    ...[41,44.1,47.2,50.3].map(x=>collisionBox(x,14.8,2.12,2.05)),
    ...parked.map(z=>collisionBox(-10,z,4.6,1.47))
  ]),
  ...(floor===3 ? [padded(mechanical,.4)] : [])
]);
export function floorBarriers(seats) {
  const barriers=fixedBarriers.slice();
  barriers[1]=[...barriers[1],...seats.flatMap(([x,z,chair])=>[
    collisionBox(x,z,1.48,.87),collisionBox(x,chair,.57,.54)
  ])];
  return barriers;
}

export function clearSegment(a,b,barriers) {
  const x=a[0],z=a[2],dx=b[0]-x,dz=b[2]-z;
  const west=Math.min(x,b[0]),east=Math.max(x,b[0]),north=Math.min(z,b[2]),south=Math.max(z,b[2]);
  for(const box of barriers){
    if(east<box[0]||west>box[1]||south<box[2]||north>box[3])continue;
    // Intersect the two time intervals in which the segment is inside each slab.
    const enterX=dx?(box[dx>0?0:1]-x)/dx:0, leaveX=dx?(box[dx>0?1:0]-x)/dx:1;
    const enterZ=dz?(box[dz>0?2:3]-z)/dz:0, leaveZ=dz?(box[dz>0?3:2]-z)/dz:1;
    if(Math.max(0,enterX,enterZ)<=Math.min(1,leaveX,leaveZ))return false;
  }
  return true;
}

// Use the same local rectangles as core.seat_footprints. The backend supplies
// each room's fixed clearance zones and validates the final save as well.
export function placementConflict(seat,pos,layout,clearances={}) {
  const map=seatMap(seat);
  const footprints=(id,p)=>{
    const x=p.x*map.sx,z=p.y*map.sz;
    return [[x,z,1.48,.87],[x,z+.85*seatFacing(id),.57,.54]];
  };
  const moving=footprints(seat,pos);
  const blocked=([x,z,w,d])=>moving.some(([a,b,c,h])=>Math.abs(x-a)<(w+c)/2+.025&&Math.abs(z-b)<(d+h)/2+.025);
  for(const [name,rect] of Object.entries(clearances))if(blocked(rect))return name;
  for(const [id,other] of Object.entries(layout)){
    if(id!==seat&&seatScene(id)===seatScene(seat)&&footprints(id,other).some(blocked))return "工位 "+id.slice(5);
  }
  return "";
}
export function campusWalkable(x,z,y,layout={},obstacles){
  if(![x,z,y].every(Number.isFinite))return false;
  const f=floorIndex(y),r=.31,solid=(cx,cz,w,d)=>Math.abs(x-cx)<w/2+r&&Math.abs(z-cz)<d/2+r;
  if(f===0&&x<0)return (inside(x,z,PARKING_BOUNDS,-.18)||(x>=-.18&&((z>29.05&&z<30.95)||(z>40.18&&z<41.7))))&&!parked.some(row=>solid(-10,row,4.6,1.47));
  if(!inside(x,z,f===3?ROOF_BOUNDS:BUILDING_BOUNDS,-.18)&&!(f===0&&((x>=0&&x<.3&&z>29.05&&z<30.95)||(x>20.95&&x<23.05&&z>=39.76&&z<40.6)||(x>=0&&x<24.75&&z>=40.18&&z<41.7)||(x>7.05&&x<8.95&&z>=-.4&&z<.24)||(x>=2.2&&x<=13.8&&z>=-3.8&&z<=-.18)||(x>43.05&&x<44.95&&z>=-.4&&z<.24)||(x>=37.2&&x<=50.8&&z>=-3.8&&z<=-.18))))return false;
  if(f>0&&(!inside(x,z,f===3?ROOF_BOUNDS:BUILDING_BOUNDS,-.39)||inside(x,z,ATRIUM,.4))||f===3&&inside(x,z,mechanical,.4))return false;
  for(const rect of SOLIDS[f])if(inside(x,z,rect,r))return false;
  if(f===1)for(const [sx,sz,chairZ] of obstacles||seatObstacles(layout)){
    if(solid(sx,sz,1.48,.87)||solid(sx,chairZ,.57,.54))return false;
  }
  if(f===0&&[41,44.1,47.2,50.3].some(x0=>solid(x0,14.8,2.12,2.05)))return false;
  return true;
}

export function buildCampusFloor(r,a,f){
  const p=r.palette,y=FLOOR_Y[f];
  const blend=(a,b,t)=>a.map((v,i)=>v*(1-t)+b[i]*t);
  const stone=blend(p.surface,[.72,.75,.7],.48),dark=[.19,.23,.24],grass=[.39,.49,.3],white=[.93,.92,.86],brass=[.73,.55,.29],glass=[.51,.69,.73],wood=blend(p.desk,[.45,.28,.16],.4),leather=[.35,.22,.16];
  const material=(c,fn,kind)=>r.material?r.material(kind||(c===wood?"wood":c===glass?"glass":c===stone?"stone":c===brass?"metal":c===leather?"leather":c===grass?"foliage":"auto"),fn):fn();
  const B=(x,h,z,w,ht,d,c,kind)=>material(c,()=>r.box(a,x,y+h,z,w,ht,d,c),kind);
  const S=(x,h,z,w,ht,d,c,kind)=>material(c,()=>r.sphere(a,x,y+h,z,w,ht,d,c,8,5),kind);
  const C=(x,h,z,xx,hh,zz,rad,c,kind)=>material(c,()=>r.cylinder(a,[x,y+h,z],[xx,y+hh,zz],rad,c,8),kind);
  const tile=([x0,x1,z0,z1],col=p.floor,h=.014,depth=.024,kind)=>B((x0+x1)/2,h,(z0+z1)/2,x1-x0,depth,z1-z0,col,kind);
  const bar=(x0,z0,x1,z1,h,w,col,base=0,kind)=>B((x0+x1)/2,base+h/2,(z0+z1)/2,Math.abs(x1-x0)||w,h,Math.abs(z1-z0)||w,col,kind);
  const bench=(x,z,w,c)=>{
    const kind=c===leather?"leather":"wood";
    B(x,.48,z,w,.15,.62,c,kind);B(x,.81,z+.25,w,.58,.12,blend(c,dark,.045),kind);
    for(const s of [-1,1]) B(x+s*w*.4,.23,z,.095,.47,.49,dark,"metal");
  };
  const plant=(x,z,k=1)=>{C(x,.03,z,x,.42*k,z,.38*k,stone);C(x,.33*k,z,x,.95*k,z,.06*k,wood);
    for(let i=0;i<6;i++){const q=i*2.4;S(x+Math.cos(q)*.35*k,(.7+i*.09)*k,z+Math.sin(q)*.3*k,.34*k,.23*k,.31*k,blend(grass,p.plant,i/8),"foliage");}};
  const chair=(x,z,s,c=p.plant)=>{
    const kind=c===wood?"wood":c===leather||c===dark?"leather":"fabric";
    B(x,.45,z,.47,.12,.45,c,kind);B(x,.78,z+s*.2,.48,.63,.1,blend(c,white,.045),kind);
    for(const dx of [-.17,.17])for(const dz of [-.15,.15])B(x+dx,.23,z+dz,.056,.44,.056,dark,"metal");
  };
  const table=(x,z,w,d,c=wood)=>{
    const kind=c===stone?"stone":"wood";
    // Thin inset top catches a softer edge highlight while preserving the original envelope.
    B(x,.828,z,w,.106,d,blend(c,dark,.12),kind);
    B(x,.8905,z,w-.025,.029,d-.025,c,kind);
    for(const dx of [-w*.39,w*.39])for(const dz of [-d*.32,d*.32])B(x+dx,.41,z+dz,.085,.8,.085,dark,"metal");
  };
  const cabinets=(x,z,w,c=wood)=>{
    B(x,.47,z,w,.9,.83,blend(c,dark,.075),"wood");B(x,.96,z,w+.05,.08,.9,stone);
    for(let i=0,n=Math.ceil(w/.78);i<n;i++){
      const dx=(i+.5)*w/n-w*.5;
      B(x+dx,.48,z+.43,w/n-.045,.71,.025,blend(c,white,(i%3)*.016),"wood");
      B(x+dx+.12,.62,z+.47,.2,.033,.045,brass);
    }
  };
  const meeting=(x,z,n,w,d)=>{table(x,z,w,d);for(const s of [-1,1])for(let i=0;i<n/2;i++){let xx=x+((i+.5)/(n/2)-.5)*(w-.35);chair(xx,z+s*(d*.5+.51),s);B(xx,.92,z+s*(d*.5-.24),.23,.021,.32,white);}};
  const deck=f===3?ROOF_BOUNDS:BUILDING_BOUNDS;
  const end=deck[3];
  const sections=f===0?[deck]:[[0,52,0,11],[0,17,11,28],[35,52,11,28],[0,52,28,end]];
  for(const q of sections){tile(q,blend(stone,dark,.29),-.17,.34,"concrete");tile(q,f===3?stone:blend(p.floor,stone,.31),.014,.024,f===0||f===3?"pavers":"concrete");}
  for(const [id,{floor,rect,door,edge}] of Object.entries(ROOM_PLAN)){
    if(floor!==f||!door)continue;
    const team=TEAM_SCENES.includes(id),[l,h,n,s]=rect;
    const suite=id==="f3-chairman"||id==="f3-executive-lounge";
    const floorColor=team?blend(blend(p.floor,stone,.44),dark,.13):suite?blend(wood,p.floor,.28):blend(stone,wood,f===2?.14:.08);
    tile([l+.06,h-.06,n+.06,s-.06],floorColor,.029,.013,team?"carpet":suite?"planks":"pavers");
    const [x,z]=door,along=edge==="n"||edge==="s";
    B(x,.058,z,along?2.28:.32,.041,along?.32:2.28,brass);
    for(const side of [-1,1])B(x+(along?side*1.18:0),1.18,z+(along?0:side*1.18),.105,2.35,.105,dark);
    if(team){
      const bx=boardX(ROOM_PLAN[id]),bz=(n+s)*.5;
      for(const sign of [-1,1])B(bx,1.09,bz+sign*.92,.065,.32,.08,dark);
      B(bx,1.78,bz,.09,1.2,2.45,white);
      B(bx+(edge==="w"?-.06:.06),1.83,bz,.04,.055,2.1,grass);
      plant(h-.65,s-.69);
    }
  }
  const panel=f===2?blend(wood,leather,.23):blend(p.wall,stone,.48);
  const trim=f===2?blend(brass,dark,.39):blend(dark,stone,.23);
  for(const [x0,z0,x1,z1] of WALLS[f]){
    bar(x0,z0,x1,z1,1.05,.12,panel,0,f===2?"veneer":"wainscot");
    bar(x0,z0,x1,z1,.12,.15,dark,0,"metal");
    bar(x0,z0,x1,z1,.044,.16,trim,1.05,"metal");
  }
  const railing=(x0,z0,x1,z1)=>{bar(x0,z0,x1,z1,.09,.15,dark,1.02);
    const n=Math.ceil(Math.hypot(x1-x0,z1-z0)/1.65);
    for(let i=0;i<=n;i++) B(x0+(x1-x0)*i/n,.52,z0+(z1-z0)*i/n,.065,1.02,.065,dark);};
  if(f>0){for(const [x0,z0,x1,z1] of [[17,11,35,11],[35,11,35,28],[17,28,35,28],[17,11,17,28]])railing(x0,z0,x1,z1);}
  if(f>0){railing(0,0,52,0);railing(52,0,52,end);railing(0,end,52,end);railing(0,0,0,end);}
  // Lift doors face the public hall, stairs are separately identified to the west.
  B(51.7,1.5,20,.32,3,4.65,dark);B(51.48,1.27,20,.16,2.46,3.3,glass);
  B(51.36,1.28,20,.038,2.48,.045,dark);B(51.33,1.46,22.03,.06,.36,.17,brass);
  tile([47.9,51.25,18.2,21.8],blend(stone,glass,.35),.043,.021);
  // West stair flight: the first tread joins the public landing, upper travel is
  // animated by the navigation layer, not via an invisible extra office floor.
  if(f<3){
    for(let i=0;i<12;i++)B(3,(i+1)*.158,19.77-i*.45,2.8,(i+1)*.316,.46,blend(stone,p.edge,.18));
    C(1.48,.88,19.97,1.48,4.7,14.6,.055,dark);C(4.53,.88,19.97,4.53,4.7,14.6,.055,dark);
    for(let i=0;i<5;i++)for(const x of [1.48,4.53])C(x,i*.58,19.8-i*1.26,x,.98+i*.58,19.8-i*1.26,.047,dark);
  }else{
    // The roof is the top landing. Open frame and canopy rather than
    // another ascending staircase or a notional fourth-floor room.
    tile([1.35,4.65,13.8,18.6],blend(stone,glass,.31),.057,.031);
    for(const x of [1.46,4.54]){
      for(const z of [14.08,17.85])B(x,1.39,z,.14,2.74,.15,dark);
      B(x,1.16,15.93,.08,.84,3.82,glass);
    }
    B(3,2.82,15.96,3.65,.24,4.28,blend(stone,dark,.29));
    B(3,2.68,16.02,3.46,.048,4.13,stone);
  }
  if(f===0){
    tile(ATRIUM,blend(stone,grass,.22),.035,.023,"stone");
    for(let i=0;i<7;i++){
      const x=17.2+i*2.85;
      bar(x,11,x,28,.012,.035,blend(stone,dark,.19),.048);
    }
    for(const [x,z] of [[19.3,12.8],[32.7,12.8],[19.3,26.6],[32.7,26.6]])plant(x,z,1.65);
    bench(22,14.45,3,wood);bench(30,25.25,3,wood);
    tile([2,14,-4,0],[.37,.39,.4],.01,.17);
    for(const x of [6.6,9.4])B(x,1.52,-.28,.16,2.94,.15,dark);
    B(8,3.01,-.53,3.15,.17,1.25,glass);
    for(const x of [3,4.3,5.6,10.4,11.7,13])B(x,.106,-2.78,.53,.014,.05,white);
    tile([34.08,51.92,.07,6.62],blend(stone,glass,.32),.032,.021);
    tile([37,51,-4,0],[.37,.39,.4],.01,.17);
    tile([42.82,45.18,-.29,.29],brass,.056,.038);
    tile([42.82,45.18,6.43,6.99],brass,.056,.038);
    for(const x of [42.65,45.35])B(x,1.53,-.22,.13,3,.13,dark);
    B(44,3.01,-.59,3.21,.15,1.21,glass);
    cabinets(38.5,2.2,6,dark);cabinets(48.4,2.2,4.5,dark);
    for(let i=0;i<4;i++)B(36.85+i*1.1,1.1,2.2,.74,.155,.55,glass);
    B(51.38,1.23,4.67,.76,2.38,1.02,glass);
    cabinets(7,3,4);cabinets(7,24,5);cabinets(46,10,10);cabinets(4,37.5,4.3);
    for(let i=0;i<5;i++)B(5.3+i*.84,1.3,3,.56,.52,.69,i%2?brass:wood);
    for(let i=0;i<3;i++)B(5.5+i*1.3,1.2,24,.25,.39,.25,i%2?dark:white);
    B(22,.57,37.8,6,1.1,1.25,wood);B(22,1.15,37.8,6.25,.12,1.42,stone);
    B(22,1.37,37.43,.72,.39,.075,dark);plant(13,38.7);plant(30,38.7);
    // Reception: stacked stone reveals, vertical timber, service counter fittings.
    B(22,.21,37.12,5.92,.12,.061,brass);
    B(22,1.09,37.1,6.02,.075,.095,stone);
    for(let i=0;i<28;i++){
      const x=19.15+i*.21;
      B(x,.64,37.115,.104,.83,.055,blend(wood,leather,(i%4)*.065),"wood");
    }
    B(22,1.205,37.22,6.22,.019,1.01,white);
    B(22,1.295,37.49,.095,.22,.08,dark);
    B(22,1.222,37.25,.4,.024,.15,dark);
    B(23.42,1.225,37.57,.39,.03,.30,brass);
    for(const x of [21,23]){
      C(x,2.67,37.6,x,3.42,37.6,.018,dark);
      C(x,2.58,37.6,x,2.65,37.6,.24,brass);
      C(x,2.56,37.6,x,2.58,37.6,.221,white);
    }
    meeting(42,36.6,12,6,2);
    // Real conference equipment and carefully spaced floor finish.
    tile([38.75,45.25,34.45,38.65],blend(stone,dark,.36),.042,.015);
    B(42,.928,36.6,4.54,.021,.047,brass);
    for(const x of [39.84,41.31,42.78,44.25]){
      B(x,.936,36.6,.28,.026,.15,dark);
      for(const side of [-1,1]){
        B(x,.92,36.6+side*.38,.21,.014,.31,white);
        C(x+.22,.917,36.6+side*.47,x+.22,1.05,36.6+side*.47,.052,glass);
      }
    }
    B(45.1,1.87,39.72,3.5,1.54,.12,wood);
    B(45.1,1.92,39.64,3.22,1.32,.043,dark,"metal");
    B(45.1,1.92,39.612,3.09,1.18,.018,blend(glass,dark,.66),"screen");
    B(45.1,1.31,39.587,.61,.04,.018,brass);
    for(let i=0;i<10;i++)B(42.5+i*.52,2.92,36.6,.04,.055,1.24,wood);
    B(42,2.84,36.6,5.82,.079,.079,white);

    // Cafeteria counter has a real tiled kick plate and three service wells.
    B(46,.18,10.451,9.96,.14,.07,dark);
    B(46,.97,10.484,10,.054,.075,brass);
    for(let i=0;i<12;i++)B(41.43+i*.83,.57,10.451,.785,.48,.021,blend(stone,white,i%3*.11));
    for(const x of [42.9,45.9,48.9]){
      B(x,1.03,10,.96,.06,.58,dark);
      for(const dx of [-.31,0,.31]){
        B(x+dx,1.073,10,.26,.034,.46,glass);
        B(x+dx,1.094,10,.1,.026,.062,white);
      }
      B(x,1.32,9.7,1.21,.37,.031,glass);
      for(const j of [-.59,.59]) B(x+j,1.22,9.7,.027,.40,.063,dark);
    }
    for(const x of [41,44.1,47.2,50.3]){
      table(x,14.8,2.12,.93);
      B(x,.879,14.33,2.13,.048,.035,brass);
      B(x,.879,15.27,2.13,.048,.035,brass);
      C(x,2.68,14.8,x,3.36,14.8,.023,dark);
      S(x,2.59,14.8,.27,.107,.27,brass);
      S(x,2.525,14.8,.215,.047,.215,white);
      for(const s of [-1,1])for(const j of [-.7,0,.7]){
        chair(x+j,14.8+s*.82,s,wood);S(x+j,.93,14.8+s*.29,.12,.012,.12,white);
      }
    }
    tile([0,25,40,42],stone,.025,.06);
    for(const x of [20.6,23.4])B(x,1.47,41.04,.12,2.91,.12,dark);
    B(22,2.96,41.08,3.3,.15,1.35,glass);
    tile(PARKING_BOUNDS,[.3,.33,.34],.01,.17);
    tile([-4.4,0,28.85,31.15],stone,.108,.045);
    for(const z of parkingRows){B(-10,.107,z-.76,5,.021,.042,white);}
    B(-10,.107,41.78,5,.021,.042,white);
    for(const [i,z] of parked.entries()){
      const paint=[[.67,.42,.34],[.38,.47,.54],[.72,.72,.66],[.31,.39,.46]][i];
      B(-10,.48,z,4.5,.56,1.42,paint);B(-10.24,.94,z,2.12,.43,1.24,blend(paint,glass,.7));
      B(-10.19,1.17,z,1.53,.052,1.13,paint);
      for(const x of [-11.46,-8.54])for(const q of [-1,1])C(x,.31,z+q*.59,x,.31,z+q*.76,.32,dark);
    }
    for(const z of [25.5,40.85]){C(-3.1,.05,z,-3.1,3.15,z,.051,dark); B(-3.1,3.15,z,.36,.14,.85,white);}
  }
  if(f===1){
    for(const x of [6,20]){table(x,37,4,1.4);chair(x,38.15,1,dark);chair(x,35.82,-1);}
    meeting(32,36.7,8,5.3,1.55);
    table(43,2.8,5,1.4);chair(43,3.96,1,dark);cabinets(47,37.6,5);bench(4.5,11.75,4.05,wood);
    for(let i=0;i<3;i++) B(45+i*1.35,1.24,37.5,.89,.43,.83,dark);
  }
  if(f===2){
    tile([0,33,32,40],grass,.043,.064);
    tile([0,33,34.8,37.2],stone,.086,.05);
    for(const x of [2.4,9.3,16.5,23.6,30.5]){plant(x,38.5,1.45);bench(x,33.65,3.28,wood);}
    B(27,.91,3.4,6,.21,1.6,wood);B(27,.47,3.74,5.65,.83,.91,blend(wood,leather,.7),"wood");
    B(27,.88,2.58,5.87,.028,.044,brass);chair(27,4.76,1,leather);
    // Executive desk joinery, credenza and brushed-metal hardware.
    B(27,1.015,3.35,5.72,.025,1.28,blend(wood,leather,.48),"wood");
    // Recessed walnut panels and a satin edge on the working side of the desk.
    for(const x of [25,29]){
      for(const h of [.25,.59]){
        B(x,h,4.205,1.33,.323,.027,blend(wood,leather,.43),"wood");
        B(x,h+.08,4.238,.34,.018,.038,brass);
      }
    }
    B(27,.83,4.204,5.68,.014,.018,brass);
    S(27,.54,4.76,.266,.072,.246,leather);
    S(27,.88,4.96,.288,.42,.092,leather);
    for(const x of [26.71,27.29]){
      B(x,.62,4.76,.034,.26,.06,brass);
      B(x,.76,4.76,.068,.045,.36,leather);
    }
    B(27,1.034,3.35,2.72,.026,.84,leather);
    B(27,1.055,3.24,.35,.039,.41,white);
    B(27.38,1.058,3.2,.041,.027,.36,brass);
    B(28.28,1.076,3.04,.64,.081,.46,stone);
    B(28.28,1.29,3.03,.73,.36,.043,dark);
    B(28.28,1.3,3.055,.665,.302,.014,blend(glass,dark,.38),"glass");
    C(25.18,1.04,3.08,25.18,1.59,3.08,.026,brass);
    S(25.18,1.58,3.08,.18,.07,.18,white);
    for(const x of [24.7,29.3])for(let i=0;i<6;i++)B(x+(i-2.5)*.155,.52,2.91,.083,.69,.04,blend(wood,stone,(i%3)*.07),"wood");
    B(27,.20,2.91,4.72,.048,.041,brass);
    for(const x of [25.2,27,28.8]){
      B(x,1.58,.16,1.06,2.63,.11,wood);
      B(x,1.65,.232,.96,2.11,.025,blend(stone,white,.23),"stone");
      for(const q of [-.45,.45])B(x+q,1.67,.255,.024,2.10,.03,brass);
    }
    for(const x of [25.9,28.1])chair(x,2.02,-1,leather);
    for(const x of [4.5,9,13.5])B(x,.045,3.7,4.4,.028,5.6,blend(wood,p.plant,.42),"fabric");
    bench(9,4.66,7,leather);table(9,3.32,4.2,1.08,stone);cabinets(15,.88,8);
    for(let i=0;i<7;i++){
      const x=6+i;
      S(x,.594,4.57,.457,.12,.27,blend(leather,wood,i%2?.27:.17),"leather");
      S(x,.846,4.89,.46,.25,.13,blend(leather,wood,.17),"leather");
      B(x,.55,4.29,.81,.032,.049,blend(leather,stone,.34),"leather");
    }
    for(const x of [5.64,12.36])S(x,.7,4.58,.164,.133,.325,leather);
    B(9,.924,3.32,3.9,.024,.96,blend(stone,white,.42),"stone");
    B(9,.945,3.32,3.82,.016,.021,brass);
    B(8.16,.963,3.32,.52,.036,.38,wood);
    B(8.16,1.015,3.32,.49,.072,.35,white);
    C(10.1,.943,3.31,10.1,1.26,3.31,.126,glass);
    for(let i=0;i<7;i++){
      const x=12.15+i*.93;
      B(x,1.7,.19,.84,2.91,.067,blend(wood,dark,(i%3)*.1),"wood");
      B(x,1.71,.23,.034,2.85,.043,brass);
    }
    for(const x of [5,9,13]){C(x,2.76,3.7,x,3.6,3.7,.037,brass);S(x,2.65,3.7,.53,.18,.53,white);}
    table(45,3.6,5,1.4);chair(45,4.76,1,wood);
    meeting(45,12,10,5.5,1.9);bench(7.2,29,6,wood);table(7.2,27.7,3.4,1.05,stone);cabinets(43,37.4,9);
  }
  if(f<3){
    for(const z of [24.2,25.4,26.6]){
      B(50.7,.49,z,1.39,.91,.1,stone);S(50.1,.44,z,.37,.39,.4,white);S(50.03,.7,z,.24,.025,.25,glass);
    }
    cabinets(42.8,26.8,3.3);B(42.8,1.86,27.81,3.23,.83,.04,glass);
  }
  if(f===3){
    // Restricted equipment is a separate service zone, never on garden paths.
    tile(mechanical,[.53,.55,.52],.043,.036);
    bar(.6,8,51.55,8,1.4,.12,dark);
    for(let x=1;x<52;x+=.46)B(x,1.7,8,.052,.64,.11,stone);
    for(let x=3;x<=48;x+=4.1){
      B(x,.91,4.1,2.9,1.76,3.3,[.49,.54,.54]);
      for(const dx of [-.73,.73])C(x+dx,1.83,4.1,x+dx,1.9,4.1,.55,dark);
    }
    // The skylight is a separate elevated glazed skin, never a floor panel.
    const ridge=1.9,eave=.26;
    for(const z of [11,13.85,16.65,19.5,22.35,25.15,28]){
      const h=eave+(ridge-eave)*(1-Math.abs(z-19.5)/8.5);
      C(17,h+.028,z,35,h+.028,z,z===19.5?.076:.041,dark);
    }
    for(const z of [10.89,28.11]){
      B(26,.115,z,18.38,.20,.25,stone);
      B(26,.229,z,18.42,.046,.27,brass);
    }
    for(const x of [17,20,23,26,29,32,35]){
      C(x,eave,11,x,ridge,19.5,.065,dark);C(x,ridge,19.5,x,eave,28,.065,dark);
    }
    for(const [z0,h0,z1,h1] of [[11,eave,19.5,ridge],[19.5,ridge,28,eave]]){
      for(let x=17;x<35;x+=3){
        const A=[x,y+h0,z0],B0=[x+3,y+h0,z0],D0=[x,y+h1,z1],C0=[x+3,y+h1,z1];
        const q=(h1-h0)/(z1-z0),len=Math.hypot(1,q);
        if(r.quad)material(glass,()=>r.quad(A,B0,C0,D0,glass,[0,1/len,-q/len],a));
      }
    }
    for(const x of [3.5,9.2,14.1,37.7,42.6,48.2]){
      tile([x-1.23,x+1.23,28.8,29.75],grass,.061,.08);plant(x,29.2,1.25);
    }
    bench(45,30.6,6,wood);
    for(const x of [41.5,50.8]){
      for(const z of [27,31.3])B(x,1.53,z,.145,3.05,.145,wood);
    }
    for(let x=41.5;x<=50.8;x+=.62)B(x,3.06,29.15,.16,.12,4.65,wood,"canopy");
  }
}

/* The massing skin is deliberately separate from room meshes and collision:
 * director/cutaway views remove it so doors, people and the atrium remain readable. */
export function buildCampusExterior(r,a){
  const p=r.palette;
  const blend=(c,d,t)=>c.map((v,i)=>v*(1-t)+d[i]*t);
  const limestone=blend(p.wall,[.78,.77,.70],.52), slab=blend(limestone,[.58,.59,.55],.36);
  const frame=[.22,.28,.29], window=blend(p.window,[.42,.57,.64],.56);
  const glint=blend(window,[.84,.9,.88],.39), recess=blend(window,[.22,.27,.29],.34);
  const box=(x,y,z,w,h,d,c)=>{
    const fn=()=>r.box(a,x,y,z,w,h,d,c);
    return r.material?r.material(c===limestone||c===slab?"stone":c===frame?"metal":c===recess||c===window||c===glint?"glass":"auto",fn):fn();
  };
  const face=(horizontal,line,start,end,facing,y,doorways=[])=>{
    const pane=(along,h,w,ht,d,c,offset=0)=>{
      if(horizontal)box(along,h,line+offset*facing,w,ht,d,c);
      else box(line+offset*facing,h,along,d,ht,w,c);
    };
    pane((start+end)/2,y+3.64,end-start+.16,.27,.42,slab);
    pane((start+end)/2,y+3.76,end-start+.18,.074,.47,limestone,.055);
    pane((start+end)/2,y+3.481,end-start+.08,.036,.12,frame,.241);
    pane((start+end)/2,y+.125,end-start+.16,.25,.31,slab);
    const n=Math.ceil((end-start)/3.25),pitch=(end-start)/n;
    for(let i=0;i<=n;i++){
      const u=start+i*pitch;
      if(doorways.some(v=>Math.abs(v-u)<1.27))continue;
      pane(u,y+1.82,.32,3.64,.35,limestone);
      pane(u,y+1.84,.13,3.18,.047,blend(limestone,slab,.4),.19);
      pane(u,y+.24,.41,.28,.39,slab,.022);
      pane(u,y+3.4,.40,.15,.36,slab,.018);
    }
    for(let i=0;i<n;i++){
      const lo=start+i*pitch+.16,hi=start+(i+1)*pitch-.16;
      const spans=[[lo,hi]];
      for(const v of doorways){
        for(let j=spans.length-1;j>=0;j--){
          const [l,h]=spans[j];
          if(l<v+1.3&&h>v-1.3)spans.splice(j,1,...[[l,Math.min(h,v-1.3)],[Math.max(l,v+1.3),h]].filter(([a,b])=>b-a>.25));
        }
      }
      for(const [l,h] of spans){
        const u=(l+h)/2,w=h-l;
        pane(u,y+.69,w,.91,.21,limestone);
        pane(u,y+2.1,w,2.18,.15,recess);
        pane(u,y+2.08,w-.10,2.03,.045,blend(window,glint,(i%4)*.08),.10);
        pane(u,y+2.55,w-.12,.035,.028,glint,.13);
        pane(u-w*.22,y+2.1,.043,2.14,.041,frame,.135);
        if(w>1.25)pane(u+w*.24,y+2.1,.043,2.14,.041,frame,.135);
        pane(u,y+1.08,w,.067,.12,frame,.11);
        pane(u,y+3.13,w,.062,.103,frame,.11);
        for(const q of [-1,1])pane(u+q*(w*.5-.049),y+2.1,.062,2.09,.106,frame,.115);
        pane(u,y+2.42,w-.1,.038,.065,frame,.132);
        pane(u,y+1.253,w-.13,.135,.018,blend(window,frame,.34),.119);
        pane(u,y+1.15,w+.025,.047,.173,limestone,.137);
      }
    }
    for(const v of doorways){
      for(const q of [-1,1])pane(v+q*1.3,y+1.55,.15,2.83,.20,frame,.13);
      pane(v,y+2.98,2.72,.14,.20,frame,.13);
      pane(v,y+3.3,2.52,.42,.085,window,.09);
    }
  };
  for(let f=0;f<3;f++){
    const y=FLOOR_Y[f];
    face(true,0,0,52,-1,y,f===0?[8,44]:[]);
    face(false,0,0,f===2?32:40,-1,y,f===0?[30]:[]);
    face(false,52,0,40,1,y);
    if(f===2){
      face(true,32,0,33,1,y,[17]);
      face(true,40,33,52,1,y);
      face(false,33,32,40,-1,y);
    }else face(true,40,0,52,1,y,f===0?[22]:[]);
  }
  const roof=FLOOR_Y[3];
  for(const [x,z,w,d] of [[26,0,52,.26],[26,32,52,.26],[0,16,.26,32],[52,16,.26,32]]){
    box(x,roof+.27,z,w,.54,d,limestone);
    box(x,roof+.57,z,w+.08,.09,d+.08,frame);
  }
  // South entry canopy and recessed center panel mark the formal entrance from the car park.
  box(22,3.34,41.12,4.1,.23,2.5,slab);
  box(22,3.20,41.32,3.82,.075,2.16,frame);
  box(22,3.48,41.02,3.77,.063,2.25,blend(window,glint,.37));
  box(22,3.255,42.38,4.25,.125,.107,frame);
  for(let i=0;i<7;i++){
    const x=20.24+i*.586;
    box(x,3.31,41.2,.048,.08,2.32,frame);
    box(x,3.155,41.74,.21,.011,.042,[.96,.86,.65]);
  }
  for(const x of [20.2,23.8]){
    box(x,1.61,41.69,.153,3.17,.153,frame);
    box(x,.14,41.69,.38,.28,.42,slab);
  }
  box(22,3.5,40.21,2.85,.16,.2,blend(frame,[.32,.53,.38],.47));
  return a;
}
