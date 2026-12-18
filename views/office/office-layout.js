/* Campus plan for the cutaway WebGL office. Coordinates are in world units. */
export const FLOOR_Y = [.02, 3.42, 6.82];
export const ROOM_PLAN = {
  "f1-open":           { floor: 0, rect: [-16,-6.5,-12, -1.6], door: [-11,-1.6], point: [-11,-2.5] },
  "f1-team-b":         { floor: 0, rect: [-6.5, 3, -12, -1.6], door: [-2, -1.6], point: [-2, -2.5] },
  "f1-meeting":        { floor: 0, rect: [  3, 10, -12, -1.6], door: [ 6, -1.6], point: [6, -2.45] },
  "f1-bathroom":       { floor: 0, rect: [ 10, 16, -12, -1.6], door: [12, -1.6], point: [12, -2.45] },
  "f1-lounge":         { floor: 0, rect: [-16, -8,  1.6, 10], door: [-12, 1.6], point: [-12, 2.45] },
  "f1-cafeteria":      { floor: 0, rect: [ -8, 16,  1.6, 10], door: [ 2,  1.6], point: [2, 2.45] },
  "f2-manager-a":      { floor: 1, rect: [-16,  0, -10, -1.6], door: [-8, -1.6], point: [-8, -2.45] },
  "f2-manager-b":      { floor: 1, rect: [  0, 16, -10, -1.6], door: [ 8, -1.6], point: [8, -2.45] },
  "f2-manager-lounge": { floor: 1, rect: [-16, -1,  1.6, 10], door: [-7,  1.6], point: [-7, 2.45] },
  "f2-team-c":         { floor: 1, rect: [ -1, 16,  1.6, 10], door: [ 7,  1.6], point: [7, 2.45] },
  "f3-chairman":       { floor: 2, rect: [-16, 16, -10, -1.6], door: [ 0, -1.6], point: [0, -2.45] },
  "f3-team-d":         { floor: 2, rect: [-16, -5,  1.6, 10], door: [-11, 1.6], point: [-11, 2.45] },
  "f3-executive-lounge":{floor: 2, rect: [ -5,  5,  1.6, 10], door: [0,  1.6], point: [0, 2.45] },
  "f3-archive-room":   { floor: 2, rect: [  5, 16,  1.6, 10], door: [10,  1.6], point: [10, 2.45] },
  "outdoor-parking":   { floor: 0, rect: [-30,-16, -9, 9], point: [-25, 0] },
};
const DOOR = 1.95;
const TEAM_PARTITION_X = [-6.5,-1,-5];
const PARTITIONS = [
  [[-6.5,-12,-1.6],[3,-12,-1.6],[10,-12,-1.6],[-8,1.6,10]],
  [[0,-10,-1.6],[-1,1.6,10]],
  [[-5,1.6,10],[5,1.6,10]]
];
export function floorIndex(y) {
  return Math.max(0, Math.min(2, Math.round((y - FLOOR_Y[0]) / 3.4)));
}
export function scenePoint(id) {
  const room=ROOM_PLAN[id];
  return [room.point[0], FLOOR_Y[room.floor], room.point[1]];
}
export function sceneCenter(id) {
  const {rect:[x0,x1,z0,z1],floor}=ROOM_PLAN[id];
  return [(x0+x1)*.5, FLOOR_Y[floor]+.78, (z0+z1)*.5];
}
function walls(index) {
  const segments=[];
  const line=(x0,z0,x1,z1,facade=false)=>segments.push({x0,z0,x1,z1,facade});
  const north=index===0?-12:-10;
  line(-16,north,16,north,true);
  line(-16,10,16,10,true);
  line(16,north,16,10,true);
  line(-16,north,-16,index===0?-1.24:10,true);
  if(index===0)line(-16,1.24,-16,10,true);
  for (const {rect:[x0,x1],floor,door} of Object.values(ROOM_PLAN)){
    if(floor!==index || !door)continue;
    const [x,z]=door;
    line(x0,z,x-DOOR*.5,z);line(x+DOOR*.5,z,x1,z);
  }
  for (const [x,z0,z1] of PARTITIONS[index])line(x,z0,x,z1);
  return segments;
}
const WALLS=FLOOR_Y.map((_,i)=>walls(i));
export const TEAM_SCENES = ["f1-open","f1-team-b","f2-team-c","f3-team-d"];
const seatIndex = seat => +(seat?.split("-")[1]||1)-1;
export const seatScene = seat => TEAM_SCENES[Math.floor(seatIndex(seat)/7)]||TEAM_SCENES[0];
export const seatFacing = seat => seatIndex(seat)%7<4 ? 1 : -1;
export const seatMap = seat => {
  const {rect:[x0,x1,z0,z1],floor}=ROOM_PLAN[seatScene(seat)];
  return {x:x0+1.15,z:z0+1.4,sx:(x1-x0-2.3)/78,sz:(z1-z0-2.8)/65,floor};
};
export const seatWorld = ({x,y},seat) => {
  const map=seatMap(seat);
  return [map.x+x*map.sx,FLOOR_Y[map.floor],map.z+y*map.sz];
};

export function campusWalkable(x,z,y,layout={}) {
  if(![x,z,y].every(Number.isFinite))return false;
  const f=floorIndex(y), radius=.24;
  if(f===0&&x<-16.18)return x>-29.65&&Math.abs(z)<8.65 &&
    ![-5.6,-2.56,2.56,5.6].some(cz=>Math.abs(z-cz)<1.12&&Math.abs(x+25.6)<2.55);
  if(x<-16.18||x>15.75||z<(f===0?-11.76:-9.76)||z>9.76)return false;
  for(const {x0,z0,x1,z1} of WALLS[f]){
    if(x >= Math.min(x0,x1)-radius && x <= Math.max(x0,x1)+radius &&
       z >= Math.min(z0,z1)-radius && z <= Math.max(z0,z1)+radius)return false;
  }
  const solid=(cx,cz,w,d)=>Math.abs(x-cx)<w*.5+radius&&Math.abs(z-cz)<d*.5+radius;
  for(const [id,seat] of Object.entries(layout)){
    const [sx,sy,sz]=seatWorld(seat,id);
    if(sy!==FLOOR_Y[f])continue;
    if(solid(sx,sz,1.48,.87)||solid(sx,sz+.85*seatFacing(id),.57,.54))return false;
  }
  if(f===0){
    if(solid(6.5,-6.3,4.8,1.45)||solid(-12,8.7,6.3,.9)||solid(12,8.7,6.5,1))return false;
    for (const cx of [-4,.5,5,9.5]) if(solid(cx,5.7,2.5,2.32))return false;
  }
  if(f===1&&([-8,8].some(cx=>solid(cx,-6.8,3.2,1.55))||solid(-7.7,6.3,4,2.1)))return false;
  if(f===2&&(solid(7.5,-6.9,4.6,1.8)||solid(-8,-6,5.8,2.8)||solid(0,6.2,6.2,2.6)))return false;
  return true;
}

/* Draw only the active cutaway floor so the slab above cannot obscure its occupants. */
export function buildCampusFloor(r,a,f) {
  const p=r.palette,y=FLOOR_Y[f], G=r.box.bind(r,a), S=r.sphere.bind(r,a), C=r.cylinder.bind(r,a);
  const m=(a,b,t)=>a.map((v,i)=>v*(1-t)+b[i]*t);
  const dark=m(p.edge,[.11,.13,.16],.64), wall=m(p.wall,[.88,.88,.85],.3);
  const wood=m(p.desk,[.51,.33,.23],.44), stone=m(p.surface,[.74,.75,.73],.35);
  const brass=[.79,.62,.36], steel=[.43,.49,.51], white=[.96,.95,.92], glass=m(p.window,[.45,.62,.7],.55);
  const B=(x,h,z,w,ht,d,col)=>G(x,y+h,z,w,ht,d,col);
  const H=(x,h,z,rx,ry,rz,c,seg=10,rings=5)=>S(x,y+h,z,rx,ry,rz,c,seg,rings);
  const cyl=(x,h,z,xx,hh,zz,rad,col,seg=8)=>C([x,y+h,z],[xx,y+hh,zz],rad,col,seg);
  const plant=(x,z,s=1)=>{cyl(x,.025,z,x,.46*s,z,.24*s,stone,10);cyl(x,.4*s,z,x,1.19*s,z,.038*s,wood);
    for(let i=0;i<7;i++){const t=i*2.39;H(x+Math.sin(t)*.22*s,(.75+i*.088)*s,z+Math.cos(t)*.22*s,.21*s,.089*s,.14*s,m(p.plant,dark,i%3*.12),8,4);}};
  const feet=(x,z,w,d,h)=>{for(const dx of [-w,w])for(const dz of [-d,d])B(x+dx,h*.5,z+dz,.07,h,.07,dark);};
  const chair=(x,z,side=1,col=m(p.plant,dark,.28))=>{
    feet(x,z,.17,.16,.46);B(x,.49,z,.48,.12,.47,col);B(x,.79,z+side*.205,.49,.62,.11,col);
  };
  const table=(x,z,w,d,top=wood)=>{feet(x,z,w*.41,d*.35,.76);B(x,.82,z,w,.12,d,top);};
  const couch=(x,z,w,side=1,col=m(p.plant,stone,.65))=>{
    B(x,.24,z,w,.36,.96,wood);B(x,.46,z,w-.16,.23,.86,col);B(x,.77,z+.45*side,w,.68,.2,col);
    for(const dx of [-1,1])B(x+dx*(w*.5-.1),.64,z,.19,.38,.95,col);
    for(let i=0,n=Math.max(2,Math.round(w/.8));i<n;i++)B(x+(i-(n-1)*.5)*(w-.38)/n,.61,z-.04*side,(w-.38)/n-.02,.09,.67,col);
  };
  const cabinet=(x,z,w,h,finish=wood)=>{
    B(x,h*.5,z,w,h,.65,finish);
    for(let i=0,n=Math.ceil(w/.72);i<n;i++){
      const cx=x+(i+.5)*w/n-w/2;
      B(cx,h*.5,z+.34,w/n-.04,h-.13,.045,finish);
      B(cx+w/n*.31,h*.57,z+.37,.032,.18,.045,steel);
    }
  };
  const lamp=(x,z)=>{cyl(x,.05,z,x,1.78,z,.028,brass);cyl(x,1.45,z,x,1.81,z,.23,white,12);};
  const art=(x,z,w,withGold=false)=>{
    B(x,1.95,z,w,1.13,.075,withGold?brass:dark);B(x,1.95,z+.055,w-.1,1.03,.038,stone);
    for(let i=0;i<6;i++)B(x+(i-2.5)*w*.13,1.87+(i%3)*.1,z+.084,w*.106,.38+(i%3)*.14,.02,[glass,brass,p.plant,wood,glass,dark][i]);
  };

  const slabZ=f===0?-1:0,slabD=f===0?22:20;
  B(0,-.17,slabZ,32,.34,slabD,m(p.edge,stone,.55));
  B(0,.004,slabZ,31.95,.015,slabD-.05,p.floor);
  // Large-format corridor tiles and room-specific finishes keep the room volumes readable.
  for(let i=0;i<16;i++)for(let j=0;j<2;j++)
    B(-15+i*2,.018,-.8+1.6*j,1.975,.018,1.575,m(stone,p.floor,((i+j*7)%5)*.07));
  for(const [id,{floor,rect:[x0,x1,z0,z1],door}] of Object.entries(ROOM_PLAN)){
    if(floor!==f||!door)continue;
    const x=(x0+x1)/2,z=(z0+z1)/2,w=x1-x0-.14,d=z1-z0-.14;
    const team=TEAM_SCENES.indexOf(id),hard=/bathroom|cafeteria|lounge/.test(id);
    const carpet=team<0?m(p.floor,p.plant,f===2?.22:.10):
      m(p.floor,[[.60,.66,.62],[.57,.66,.75],[.74,.63,.53],[.67,.62,.72]][team],.43);
    B(x,.018,z,w,.018,d,hard?stone:carpet);
    if(hard){for(let tx=x0+.9;tx<x1-.3;tx+=1.4)B(tx,.031,z,.015,.007,d,m(stone,dark,.14));for(let tz=z0+1;tz<z1-.25;tz+=1.4)B(x,.031,tz,w,.007,.014,m(stone,dark,.14));}
    else {for(let i=0;i<Math.floor(d/.55);i++)B(x,.028,z0+.37+i*.55,w,.01,.014,m(carpet,wood,.16));}
    const [dx,dz]=door;
    B(dx,.043,dz,DOOR,.045,.28,brass);
    for(const side of [-1,1])B(dx+side*(DOOR*.5+.035),1.17,dz,.095,2.35,.17,dark);
    B(dx,2.36,dz,DOOR+.18,.13,.18,dark);
  }
  for(const {x0,z0,x1,z1,facade} of WALLS[f]){
    const along=x0!==x1,len=Math.hypot(x1-x0,z1-z0),x=(x0+x1)*.5,z=(z0+z1)*.5;
    // Front rails stay low in the cutaway. The north facade has full-height windows.
    const wallH=facade&&z<=-10?2.95:facade?.52:1.02;
    const dim=(h,w,col)=>B(x,h*.5,z,along?len:w,h,along?w:len,col);
    dim(wallH,.14,wall);B(x,wallH+.04,z,along?len:.22,.09,along?.22:len,dark);
    if(!facade&&!along&&x===TEAM_PARTITION_X[f]){
      // Frosted waist panels and a slim open upper framework distinguish office
      // boundaries without blocking the director's cutaway view.
      B(x,1.28,z,.08,.43,len-.1,m(glass,stone,.64));
      B(x,2.31,z,.072,.08,len,dark);
      const posts=Math.ceil(len/1.88);
      for(let i=0;i<=posts;i++)B(x,1.66,z+(i/posts-.5)*(len-.12),.085,1.31,.065,dark);
    }
    if(facade&&z<=-10){
      for(let wx=x0+.9;wx<x1-.52;wx+=2.02){
        B(wx,1.75,z+.095,1.9,1.92,.11,dark);B(wx,1.75,z+.16,1.78,1.78,.04,glass);
        B(wx-.24,1.8,z+.186,.038,1.63,.019,m(glass,white,.57));
        B(wx,1.45,z+.19,1.81,.045,.035,dark);
      }
    }
  }
  // Each team office has its own pinboard, mobile pedestal and plants.
  for(const [i,id] of TEAM_SCENES.entries()){
    const {floor,rect:[x0,x1,z0,z1]}=ROOM_PLAN[id];
    if(floor!==f)continue;
    const north=z0<0,end=north?z0+.55:z1-.48,x=(x0+x1)*.5;
    const finish=[glass,m(p.accent,stone,.38),m(p.plant,stone,.25),m(wood,stone,.48)][i];
    B(x,1.84,end,2.7,1.17,.115,dark);
    for(const side of [-1,1]){
      B(x,1.84,end+.067*side,2.55,1.03,.03,white);
      for(let n=0;n<4;n++)B(x-.85+n*.53,1.74+((n+i)%3)*.18,end+.09*side,.25,.3,.019,finish);
    }
    for(const side of [-1,1]){
      B(x+side*1.3,.87,end,.075,1.8,.08,steel);
      B(x+side*1.3,.08,end,.11,.12,.55,dark);
    }
    cabinet(x1-.56,(z0+z1)*.5,.64,.82,finish);
    plant(x0+.53,end+.38*(north?1:-1),.86);
    plant(x1-.54,end+.38*(north?1:-1),1.15);
  }
  // Passenger elevator doors and arrival control are identical on each floor.
  B(15.82,1.36,0,.27,2.7,2.3,dark);B(15.65,1.16,0,.17,2.15,1.89,steel);
  B(15.55,1.15,0,.016,2.13,.027,dark);B(15.53,1.28,1.15,.07,.29,.17,steel);H(15.49,1.32,1.15,.023,.044,.045,p.lamp);
  B(14.25,.035,0,1.9,.025,2.12,m(dark,steel,.5));

  if(f===0){
    for(const [x,z] of [[-15.5,-11.25],[2.4,-11.3],[-15.1,2.4],[15,8.9]])plant(x,z);
    // 12 individual conference chairs, presentation wall, trays and cable ports.
    table(6.5,-6.3,4.8,1.45,m(wood,stone,.18));
    for(let i=0;i<6;i++)for(const side of [-1,1]){
      const x=4.62+i*.75;chair(x,-6.3+side*1.15,side);
      B(x,.895,-6.3+side*.47,.24,.021,.32,white);B(x+.12,.919,-6.3+side*.47,.017,.023,.29,dark);
    }
    B(6.5,2.01,-11.83,5.22,1.35,.19,dark);B(6.5,2.01,-11.71,5.02,1.15,.042,glass);
    for(let i=0;i<4;i++)B(5+i,.2+i*.12+1.45,-11.68,.44,.3+i*.24,.019,[p.accent,steel,p.plant,brass][i]);
    // Restroom: screened stalls, visible ceramic fixtures, sinks and mirrors.
    for(let i=0;i<3;i++){
      const x=11.1+i*1.7;
      B(x-.78,1,-8.25,.105,1.9,2.65,m(stone,steel,.3));B(x,.94,-7.01,1.36,1.69,.09,stone);
      B(x,.46,-9.3,.57,.67,.35,white);H(x,.29,-8.9,.36,.29,.48,white);H(x,.53,-8.78,.24,.025,.28,steel);
    }
    B(14.75,.9,-4.1,.87,.14,3.25,stone);
    for(const z of [-3.4,-4.68]){
      H(14.65,.99,z,.32,.07,.36,white);H(14.65,1.016,z,.23,.016,.24,steel);
      cyl(14.98,.98,z,14.98,1.24,z,.025,steel);B(15.15,1.79,z,.07,1.13,1.05,glass);
    }
    // Pantry cabinetry, coffee equipment, sink, and four casual seats.
    cabinet(-12,8.7,6.3,.84);B(-12,.94,8.7,6.4,.15,.92,stone);
    B(-14.3,1.27,8.65,.65,.62,.56,dark);B(-14.3,1.24,8.34,.39,.33,.055,steel);
    cyl(-14.32,1.04,8.31,-14.32,1.25,8.31,.082,white);
    B(-11.8,1.015,8.68,.73,.02,.52,steel);cyl(-11.76,1.02,8.94,-11.76,1.34,8.94,.025,steel);
    cabinet(-9.05,8.8,.91,2.18,steel);
    table(-12,5.5,2.72,.9);for(const x of [-12.66,-11.34])for(const side of [-1,1])chair(x,5.5+side*.88,side);
    // Café with hot-service counter, trays, pendants and four dining tables.
    cabinet(12,8.7,6.5,.87);B(12,.98,8.7,6.72,.15,.97,stone);
    for(let i=0;i<5;i++){const x=9.7+1.14*i;B(x,1.1,8.7,.9,.09,.61,steel);B(x,1.29,8.96,.75,.22,.024,glass);}
    for(const x of [-4,.5,5,9.5]){
      table(x,5.7,2.5,1.01);for(const dx of [-.79,0,.79])for(const side of [-1,1]){
        chair(x+dx,5.7+side*.91,side,m(p.plant,dark,.14));H(x+dx,.9,5.7+side*.34,.13,.019,.14,white,10,3);
      }
      cyl(x,2.52,5.7,x,3.16,5.7,.022,dark);H(x,2.47,5.7,.32,.13,.32,brass);H(x,2.37,5.7,.23,.035,.23,white);
    }
  }
  if(f===1){
    for(const x of [-8,8]){
      B(x,.043,-6.36,8.6,.019,5.2,m(p.plant,stone,.62));table(x,-6.8,3.2,1.55);
      chair(x,-8.02,-1,dark);for(const dx of [-.76,.76])chair(x+dx,-5.56,1);
      B(x,1.21,-7.13,.86,.53,.11,dark);B(x,1.22,-7.065,.78,.43,.019,glass);
      cabinet(x-4.4,-9,.74,2.28);cabinet(x+4.15,-9,1.9,1.16);plant(x+5.75,-8.8,1.27);
      art(x,-9.77,3.2);lamp(x+3.42,-6.8);
    }
    couch(-7.7,7.35,4,-1);table(-7.7,5.36,2.6,1.15,stone);
    cabinet(-3.6,8.8,3.6,.95);plant(-12,6.85);plant(-2.25,2.92);
  }
  if(f===2){
    // Chairman suite: broad walnut desk, brass inlays, bookcases, ivory stone
    // conversation area and a sculptural chandelier, each separated by a wide aisle.
    const carpet=m(p.plant,[.40,.23,.20],.58), leather=[.26,.17,.13];
    for(const [x,z,w,d] of [[7.5,-7.05,10,4.25],[-8,-6.15,10,5.25]]){
      B(x,.043,z,w,.029,d,carpet);
      for(const side of [-1,1]){
        B(x,.062,z+side*(d*.5-.15),w-.3,.01,.03,brass);
        B(x+side*(w*.5-.15),.062,z,.03,.01,d-.3,brass);
      }
    }
    B(7.5,.9,-6.9,4.6,.21,1.8,wood);B(7.5,.48,-7.3,4.35,.82,.97,leather);
    B(7.5,.91,-5.987,4.47,.027,.05,brass);
    for(const x of [5.48,9.52])B(x,.51,-6.65,.28,.85,1.1,wood);
    B(7.5,1.04,-6.75,1.17,.045,.62,leather);B(7.8,1.25,-7.24,.82,.45,.065,steel);
    chair(7.5,-8.29,-1,leather);for(const x of [6.8,8.2])chair(x,-5.49,1,m(leather,wood,.48));
    cabinet(12.9,-9.45,4.7,1.1);art(7.5,-9.72,4.7,true);plant(14.8,-3.25,1.45);plant(-14.1,-2.5,1.36);
    couch(-8,-8,5.8,-1,leather);couch(-8,-4.13,4,1,m(leather,stone,.62));
    table(-8,-6.1,3.35,1.25,stone);B(-8,.86,-6.1,3.4,.04,1.28,brass);B(-8,.89,-6.1,3.33,.035,1.22,stone);
    for(let i=0;i<6;i++)B(-9.45+i*.55,.914,-6.16+(i%2)*.14,.24,.012,.025,m(stone,dark,.4));
    for(let i=0;i<9;i++){
      const t=i*Math.PI*2/9,x=-8+Math.cos(t)*1.6,z=-6.1+Math.sin(t)*.7;
      cyl(-8,3.25,-6.1,x,2.72,z,.028,brass);H(x,2.59,z,.14,.225,.14,white,10,6);
    }
    for(const x of [-13.2,-2.6]){lamp(x,-7.4);art(x,-9.72,2.03,true);}
    couch(0,7.07,6.15,-1,m(wood,stone,.48));table(0,5.6,3.1,1.2,stone);
    chair(-2,4.5,1);chair(2,4.5,1);plant(-4.2,8.45,1.15);plant(4.2,8.45,1.15);
    for(const x of [6.1,8.35,10.65,12.95,15.15]){
      cabinet(x,8.95,1.46,2.48);
      for(let row=0;row<4;row++)for(let i=0;i<4;i++)B(x-.49+i*.32,.46+row*.55,9.31,.19,.33,.045,[glass,brass,p.accent,p.plant][(row+i)%4]);
    }
    table(10.8,5.55,2.44,.95);
  }
  if(f===0){
    // Continuous pedestrian route from car park to the ground-floor lift lobby.
    const asphalt=[.28,.31,.34], verge=m(p.plant,[.38,.45,.31],.48);
    B(-23,-.075,0,14,.17,18,verge);B(-24,.018,0,10.9,.035,16.7,asphalt);
    B(-23,.061,0,14,.08,2.4,stone);B(-16.03,.039,0,.14,.038,2.43,brass);
    for(const side of [-1,1]){
      B(-22.9,.045,side*8.48,14,.1,.2,stone);
      for(const x of [-27,-22,-18.6]){cyl(x,.09,side*7.75,x,3.05,side*7.75,.065,dark);B(x,3.06,side*7.42,.31,.15,.74,steel);B(x,2.97,side*7.42,.24,.03,.54,white);}
      for(let i=0;i<=4;i++){
        const z=side*(1.8+1.52*i);
        B(-25.6,.043,z,5.14,.021,.055,white);
        if(i<4)B(-28.19,.049,z+side*.76,.18,.06,1.16,steel);
      }
      // A wider vehicle aisle, not another strip of undersized stalls.
      for(let i=0;i<4;i++)B(-20.7,.045,side*(2.16+i*1.51),.059,.02,.78,white);
    }
    const vehicle=(z,body)=>{
      B(-25.6,.38,z,4.42,.54,1.06,body);
      B(-25.79,.86,z,2.25,.44,.93,m(body,glass,.74));
      B(-25.79,1.08,z,1.61,.055,.86,body);
      for(const dx of [-1.42,1.42])for(const side of [-1,1]){
        cyl(-25.6+dx,.32,z+side*.44,-25.6+dx,.32,z+side*.62,.31,dark,14);
        cyl(-25.6+dx,.32,z+side*.622,-25.6+dx,.32,z+side*.634,.17,steel,12);
      }
      for(const side of [-1,1]){B(-23.365,.49,z+side*.34,.045,.15,.23,white);B(-27.83,.51,z+side*.34,.045,.13,.24,[.66,.12,.13]);}
    };
    vehicle(-5.6,[.51,.58,.64]);vehicle(-2.56,[.79,.80,.78]);vehicle(2.56,[.33,.38,.47]);vehicle(5.6,[.55,.24,.24]);
    for(const z of [-7.9,7.9]){plant(-29.05,z,1.65);plant(-17.05,z,1.75);}
  }
}
