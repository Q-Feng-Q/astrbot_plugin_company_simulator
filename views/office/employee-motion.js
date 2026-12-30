import { FLOOR_Y, seatFacing, seatScene, clearSegment, floorIndex } from "./office-layout.js";
import { scheduleGroup, scheduleTrip } from "./group-walk.js";
import { interactions } from "./office-actions.js";

const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const clamp=value=>Math.min(1,Math.max(0,value));
const at=(floor,x,z,room,yaw=0,seatDrop=0)=>({position:[x,FLOOR_Y[floor],z],room,yaw,seatDrop});
const nearby=(a,b)=>distance(a,b)<.035;

// Seats and shared props match the furniture in office-layout.js. The destination
// may be inside a chair. Only the short sit/stand segment may cross its footprint.
export function workstation(view, person) {
  const [x,,z]=view.seatPosition(person.seat_id,view.state.layout), sign=seatFacing(person.seat_id);
  return at(1,x,z+.79*sign,seatScene(person.seat_id),sign<0?Math.PI:0,view.pixelArt ? .115 : .058);
}

function activityPlace(view, person, key, index, count) {
  const room=interactions[key]?.room, sign=index%2===0?1:-1;
  if(!room)return workstation(view,person);
  switch(key) {
    case "lunch": {
      const i=index%24, x=41+Math.floor(i/6)*3.1+((i%3)-1)*.7, side=i%6<3?-1:1;
      return at(0,x,14.8+side*.79,room,side<0?Math.PI:0,view.pixelArt ? .255 : .2);
    }
    case "coffee": case "water": case "snack": return at(0,5.1+index%6*.77,25.03,room);
    case "print": return at(1,45+index%3*1.35,36.52,room,Math.PI);
    case "parcel": return at(0,5.7+index%4*.9,4.03,room);
    case "archive": return at(2,40.5+index%6*.92,36.35,room,Math.PI);
    case "walk": return at(0,23+index%7,17.3,room,1.3);
    case "garden": return at(2,12.3+index%10*1.08,37.23,room,Math.PI);
    case "plant": return at(0,index%2?32.7:19.3,index%4<2?13.98:25.42,room,index%4<2?0:Math.PI);
    case "wash": case "restroom": return at(1,41.6+index%4*.8,25.86,room,Math.PI);
    case "arrive": case "leave": return at(0,21.2+index%3*.8,35.85,room,Math.PI);
    case "nap": return at(1,3.1+index%4*.95,11.67,room,0,view.pixelArt ? .21 : .155);
    case "chat": return at(0,8.2-sign*.56,26.65,room,-sign*Math.PI/2);
    case "handover": return at(1,32-sign*.42,34.55,room,-sign*Math.PI/2);
    case "highfive": return at(1,8.8-sign*.4,11.15,room,-sign*Math.PI/2);
    case "brainstorm": {
      const side=index<4?1:-1;
      return at(1,32+((index%4)-1.5)*1.2375,36.7+side*1.26,room,side<0?Math.PI:0,view.pixelArt ? .255 : .2);
    }
    case "photo": case "celebrate": {
      const width=Math.min(6,count), row=Math.floor(index/width);
      return at(0,26+(index%width-(width-1)/2)*.98,20.6-row*1.08,room,Math.PI);
    }
    default: return {position:view.roomSpot(room,index),room,yaw:0,seatDrop:0};
  }
}

function accessPoint(view,point) {
  const [x,y,z]=point;
  if(view.walkable(x,z,y)||view.stairFloor(point)!==null)return point;
  // Leave chairs towards the aisle, never diagonally through the table or wall.
  let directions=[[1,0],[-1,0],[0,1],[0,-1]];
  if(y===FLOOR_Y[0]&&x>39&&Math.abs(z-14.8)<1.3)directions=[[0,Math.sign(z-14.8)]];
  if(y===FLOOR_Y[1]&&x>=29&&x<=35&&Math.abs(z-36.7)<1.9)directions=[[0,Math.sign(z-36.7)]];
  if(y===FLOOR_Y[1]&&x<7&&Math.abs(z-11.7)<.6)directions=[[0,-1]];
  for(const step of [.3,.46,.58,.66,.73,.83,.94]){
    for(const [dx,dz] of directions){
      const nx=x+dx*step,nz=z+dz*step;
      if(view.walkable(nx,nz,y)&&view.sceneForPosition([nx,y,nz])===view.sceneForPosition(point))return [nx,y,nz];
    }
  }
  return null;
}

function track(points) {
  const stops=[0];
  for(let i=1;i<points.length;i++)stops.push(stops[i-1]+distance(points[i-1],points[i]));
  const length=stops.at(-1);
  return {
    length, points,
    sample(fraction) {
      if(fraction<=0)return points[0];
      if(fraction>=1)return points.at(-1);
      const travel=length*fraction;
      for(let i=1;i<points.length;i++){
        if(stops[i]<travel)continue;
        const a=points[i-1],b=points[i],t=(travel-stops[i-1])/(stops[i]-stops[i-1]||1);
        return a.map((v,j)=>v+(b[j]-v)*t);
      }
      return points.at(-1);
    }
  };
}

function duration(path, speed=3.35) {
  return path.length<.035?0:Math.max(560,Math.round(path.length*1000/speed));
}

export class EmployeeMotion {
  constructor(view) {
    this.view=view;
    this.paths=new Map();
    this.staff=new Map();
    this.destinations=new Map();
  }
  reset() { this.paths.clear();this.staff.clear(); }
  sync(people) {
    const ids=new Set(people.filter(e=>!["off","away"].includes(e.status)).map(e=>e.id));
    for(const id of this.staff.keys())if(!ids.has(id))this.staff.delete(id);
    this.present=ids;
    this.assignPlaces(people);
  }
  assignPlaces(people) {
    const view=this.view, occupied=[], previous=this.destinations;
    this.destinations=new Map();
    if(view.action)for(const track of view.action.tracks.values())occupied.push(track.place.position);
    const priority=p=>p.status==="meeting"?0:p.routine?.partner_id?1:2;
    const ordered=[...people].sort((a,b)=>priority(a)-priority(b));
    for(const p of ordered){
      if(!this.present.has(p.id)||view.action?.tracks.has(p.id))continue;
      const key=p.status==="meeting"?"brainstorm":p.routine?.key;
      if(!interactions[key]?.room)continue;
      const first=p.routine?.side??(previous.get(p.id)?.key===key?previous.get(p.id).slot:0);
      // Several activities share a counter. Reserve actual points, not just action names.
      const options=p.routine?.partner_id?[first]:[first,...Array.from({length:24},(_,i)=>i)];
      for(const slot of options){
        const spot=activityPlace(view,p,key,slot,people.length);
        if(occupied.some(point=>distance(point,spot.position)<.66))continue;
        if(!spot.seatDrop&&!view.walkable(spot.position[0],spot.position[2],spot.position[1]))continue;
        this.destinations.set(p.id,{spot,slot,key});
        occupied.push(spot.position);break;
      }
    }
  }
  // Keep the route as the reference. Only sidestep onto contiguous free floor,
  // easing the actor back into their lane once the other colleague has passed.
  avoidPeople(id,record,frame,now) {
    const view=this.view, pos=frame.position, prev=record.base;
    const dt=Math.min(.12,(now-(record.lastUpdate||now))/1000);
    record.lastUpdate=now;record.base=pos;
    if(!frame.walking||!prev||view.stairFloor(pos)!==null||!view.walkable(pos[0],pos[2],pos[1])){
      record.offset=[0,0];return;
    }
    const dx=pos[0]-prev[0],dz=pos[2]-prev[2],len=Math.hypot(dx,dz);
    if(len<.001)return;
    const peers=[];
    for(const other of this.present){
      const p=view.positions[other];
      if(other!==id&&p&&Math.abs(p[1]-pos[1])<.6&&Math.hypot(pos[0]-p[0],pos[2]-p[2])<1.55)peers.push(p);
    }
    const boss=id!=="chairman"&&view.positions.chairman;
    if(boss&&Math.abs(pos[1]-boss[1])<.6&&Math.hypot(pos[0]-boss[0],pos[2]-boss[2])<1.55)peers.push(boss);
    const offset=record.offset||[0,0];
    if(!peers.length&&Math.hypot(...offset)<.02)return;
    const safe=(a,b)=>{
      const next=[pos[0]+a,pos[1],pos[2]+b], blockers=view.barriers[floorIndex(pos[1])];
      if(!view.walkable(next[0],next[2],pos[1])||!clearSegment(pos,next,blockers))return false;
      const current=view.positions[id];
      // A sidestep around a person must not cut through the corner behind them.
      return !current||current[1]!==pos[1]||clearSegment(current,next,blockers);
    };
    let best=[0,0],cost=Infinity;
    for(const step of [0,.32,-.32,.64,-.64,.89,-.89]){
      const a=-dz/len*step,b=dx/len*step;
      let penalty=Math.abs(step)*.27+Math.hypot(a-offset[0],b-offset[1])*.34;
      for(const p of peers){
        const d=Math.hypot(pos[0]+a-p[0],pos[2]+b-p[2]);
        penalty+=Math.max(0,.9-d)**2*9;
      }
      if(penalty<cost&&(!step||safe(a,b))){best=[a,b];cost=penalty;}
    }
    const smooth=1-Math.exp(-dt*13);
    const [sx,sz]=offset.map((value,i)=>value+(best[i]-value)*smooth);
    if(!safe(sx,sz)){record.offset=[0,0];return;}
    record.offset=[sx,sz];
    frame.position=[pos[0]+sx,pos[1],pos[2]+sz];
    frame.heading=Math.atan2(-dx,-dz);
  }
  path(from,to) {
    if(nearby(from,to))return track([to]);
    const cacheKey=from.join(",")+"→"+to.join(",");
    if(this.paths.has(cacheKey))return this.paths.get(cacheKey);
    const a=accessPoint(this.view,from),b=accessPoint(this.view,to);
    const points=a&&b&&this.view.chairmanTravelPath(a,b,.44);
    if(!points)return null;
    const path=track([...(a===from?[]:[from]),...points,...(b===to?[]:[to])]);
    if(this.paths.size>200)this.paths.clear();
    this.paths.set(cacheKey,path);
    return path;
  }
  formation(people) {
    // Approach the atrium from the side of the actual staircase/lift exit.
    // Colleagues stand in the same row in the order they can enter it.
    const slots=new Map();
    for(let i=0;i<people.length;i+=6){
      const row=people.slice(i,i+6).map(p=>{
        const origin=this.view.positions[p.id]||workstation(this.view,p).position;
        const target=[26,FLOOR_Y[0],19];
        const approach=this.path(origin,target);
        const entry=approach?.points.findLast(point=>point[1]===target[1]&&Math.abs(point[0]-26)>=4)||origin;
        const side=entry[0]<26?-1:1;
        return {id:p.id,side,distance:approach?.length||0};
      });
      row.sort((a,b)=>a.side-b.side || a.side*(a.distance-b.distance));
      row.forEach(({id,side},j)=>slots.set(id,{side,slot:i+j}));
    }
    return slots;
  }
  start(key,people) {
    const action=interactions[key], tracks=new Map();
    let outbound=0,inbound=0;
    const formation=["photo","celebrate"].includes(key)&&people.length>2?this.formation(people):null;
    for(const [i,p] of people.entries()){
      const slot=formation?.get(p.id);
      const home=workstation(this.view,p), place=activityPlace(this.view,p,key,slot?.slot??i,people.length);
      const origin=this.view.positions[p.id]||home.position;
      // Turn into the row outside the formation. The strip across the atrium
      // between these two aisle points contains no tables or planters.
      const entry=slot?[26+slot.side*4.3,place.position[1],place.position[2]]:place.position;
      const approach=this.path(origin,entry);
      if(!approach)return null;
      const out=slot?track([...approach.points,place.position]):approach;
      let back;
      if(nearby(origin,home.position))back=track([...out.points].reverse());
      else{
        back=this.path(entry,home.position);
        if(slot&&back)back=track([place.position,...back.points]);
      }
      if(!back)return null;
      const going=duration(out,3.95), returning=duration(back,3.95);
      tracks.set(p.id,{out,back,place,home,going,returning,index:i,stagger:0,returnStagger:0});
    }
    if(tracks.size>1&&action.room){
      scheduleGroup(tracks,false);
      scheduleGroup(tracks,true);
    }
    for(const t of tracks.values()){
      outbound=Math.max(outbound,t.going+t.stagger);
      inbound=Math.max(inbound,t.returning+t.returnStagger);
    }
    const durationMs=action.duration;
    const started=performance.now();
    return {key,ids:people.map(p=>p.id),tracks,started,duration:durationMs,travelDuration:outbound,returnDuration:inbound,
      arrive:started+outbound,leave:started+outbound+durationMs,ends:started+outbound+durationMs+inbound};
  }
  manual(person,action,now) {
    const {key}=action,{out,back,place,home,going,returning,index,stagger,returnStagger}=action.tracks.get(person.id);
    const performing=now>=action.arrive && now<action.leave, returningHome=now>=action.leave;
    const path=returningHome?back:out, target=returningHome?home:place;
    const duration=returningHome?returning:going, elapsed=now-(returningHome?action.leave+returnStagger:action.started+stagger);
    if(elapsed<0)return {...(returningHome?place:home),position:path.points[0],key:"",side:index,
      walking:false,manual:true,progress:0,title:returningHome?"准备返回":"准备出发",line:""};
    const progress=duration?clamp(elapsed/duration):1, walking=progress<1;
    const pair=interactions[key].group==="pair";
    const profile=this.view.state.personas?.[person.persona_id];
    const line=key==="chat"?[profile?.greeting||"嗨，一起聊聊？","好呀，你说。"][index]:
      key==="highfive"?["干得漂亮！","合作愉快！"][index]:key==="handover"?["资料都在这儿。","收到，谢谢！"][index]:"";
    const partner=pair&&this.view.state.employees.find(p=>p.id===action.ids[1-index]);
    return {...target,position:path.sample(progress),key:performing?key:"",side:index,
      walking,manual:true,progress:clamp((now-action.arrive)/action.duration),
      title:walking?(returningHome?"正在返回工位":"正在前往"+roomName(target.room)):performing?
        (partner?"和"+partner.name+" · ":"")+interactions[key].title:
        returningHome?"已回到工位":"等同事到齐",line:performing?line:""};
  }
  patrol(person,record,now){
    const view=this.view,route=person.scene_route;
    if(record.patrolStart!==person.route_started_at) {
      record.patrolStart=person.route_started_at;record.stop=0;record.depart=0;
    }
    if(record.depart && now>=record.depart){
      record.stop=(record.stop+1)%route.length;
      if(record.stop===0&&route[0]===route.at(-1)&&route.length>1)record.stop=1;
      record.depart=0;
    }
    const room=route[record.stop];
    const order=view.state.employees.filter(p=>p.status==="patrol").findIndex(p=>p.id===person.id);
    return {room,position:view.roomSpot(room,Math.max(0,order)),yaw:0,seatDrop:0};
  }
  frame(person,index,action,now) {
    const id=person.id, view=this.view, home=workstation(view,person), routine=person.routine;
    let record=this.staff.get(id);
    if(!record){record={};this.staff.set(id,record);}
    const current=view.positions[id]||home.position;
    let frame;
    if(action?.tracks.has(id)) {
      frame=this.manual(person,action,now);
      record.trip=null;
    }else{
      const patrol=person.status==="patrol"&&person.scene_route?.length;
      if(!patrol)record.patrolStart=null;
      const meeting=person.status==="meeting", typing=person.status==="thinking";
      let key=meeting?"brainstorm":typing?"type":routine?.key||"";
      let side=routine?.side??index;
      if(meeting)side=view.state.employees.filter(p=>p.status==="meeting").findIndex(p=>p.id===id);
      const reservation=this.destinations.get(id);
      const waiting=interactions[key]?.room&&!reservation;
      if(waiting)key="read";
      const target=patrol?this.patrol(person,record,now):reservation?.spot||home;
      const signature=target.position.join("/");
      if(record.trip?.signature!==signature) {
        const path=view.motion?this.path(current,target.position):track([target.position]);
        const speed=person.persona_id==="practical"?3.8:person.persona_id==="focused"?3.05:3.35;
        const trip={signature,path,started:now,duration:path?duration(path,speed):0};
        scheduleTrip(trip,record,this.staff,now);
        record.trip=trip;
      }
      const trip=record.trip, fraction=trip.duration&&view.motion?clamp((now-trip.started)/trip.duration):1;
      const queued=view.motion&&now<trip.started;
      const walking=!queued&&fraction<1, position=trip.path?.sample(fraction)||current;
      if(patrol&&!queued&&!walking&&!record.depart)record.depart=now+1800;
      let title=waiting?"在工位看资料，等待空位":person.current_task, line=waiting?"":routine?.line||"";
      if(queued){key="";line="";title="让同事先过，稍后出发";}
      else if(!trip.path){key="";line="";title="通道受阻，等待通行";}
      else if(walking){
        title=target.room===home.room?"正在返回工位":routine?.partner_id?"前往"+roomName(target.room)+" · "+routine.title:
          "正在前往"+roomName(target.room);
        line="";key="";
      }
      if(routine?.partner_id && !queued && !walking && !waiting && trip.path){
        const partner=this.staff.get(routine.partner_id)?.frame;
        if(!partner||partner.walking||partner.manual||partner.room!==target.room||distance(partner.position,position)>1.4){
          title="等待同事碰面";key="";line="";
        }
      }
      const progress=view.motion?((now-trip.started-trip.duration)%7000)/7000:0;
      const pose=queued?(record.frame||home):target;
      frame={...target,seatDrop:pose.seatDrop,yaw:pose.yaw,key,side,position,walking,title,line,progress,manual:false};
    }
    this.avoidPeople(id,record,frame,now);
    const before=record.frame;
    if(!before||frame.key!==before.key||frame.title!==before.title||frame.walking!==before.walking){
      record.began=now;
      view.activityChanged=true;
    }
    record.frame=frame;
    frame.age=now-record.began;
    return frame;
  }
}

const rooms={
  "f1-lounge":"茶水间","f1-atrium":"中庭","f1-reception":"前台","f1-cafeteria":"食堂","f1-delivery":"收发区",
  "f2-open":"办公室 A","f2-team-b":"办公室 B","f2-team-c":"办公室 C","f2-team-d":"办公室 D",
  "f2-manager-a":"主管办公室","f2-manager-lounge":"员工休息区","f2-bathroom":"洗手间","f2-utility":"设备间",
  "f2-internal-meeting":"小会议室","f3-archive-room":"档案室","f3-terrace":"露台"
};
const roomName=room=>rooms[room]||"目的地";
