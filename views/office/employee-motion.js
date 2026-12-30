import { FLOOR_Y, seatFacing, seatScene } from "./office-layout.js";
import { interactions } from "./office-actions.js";

const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const clamp=value=>Math.min(1,Math.max(0,value));
const at=(floor,x,z,room,yaw=0,seatDrop=0)=>({position:[x,FLOOR_Y[floor],z],room,yaw,seatDrop});
const nearby=(a,b)=>distance(a,b)<.035;

// Seats and shared props match the furniture in office-layout.js. The destination
// may be inside a chair. Only the short sit/stand segment may cross its footprint.
export function workstation(view, person) {
  const [x,,z]=view.seatPosition(person.seat_id), sign=seatFacing(person.seat_id);
  return at(1,x,z+.79*sign,seatScene(person.seat_id),sign<0?Math.PI:0,.085);
}

function activityPlace(view, person, key, index, count) {
  const room=interactions[key]?.room, sign=index%2===0?1:-1;
  if(!room)return workstation(view,person);
  switch(key) {
    case "lunch": {
      const i=index%24, x=41+Math.floor(i/6)*3.1+((i%3)-1)*.7, side=i%6<3?-1:1;
      return at(0,x,14.8+side*.79,room,side<0?Math.PI:0,.218);
    }
    case "coffee": case "water": case "snack": return at(0,5.1+index%6*.77,25.03,room);
    case "print": return at(1,45+index%3*1.35,36.52,room,Math.PI);
    case "parcel": return at(0,5.7+index%4*.9,4.03,room);
    case "archive": return at(2,40.5+index%6*.92,36.35,room,Math.PI);
    case "walk": return at(0,23+index%7,17.3,room,1.3);
    case "garden": return at(2,12.3+index%10*1.08,38.3,room,Math.PI);
    case "plant": return at(0,index%2?32.7:19.3,index%4<2?13.98:25.42,room,index%4<2?0:Math.PI);
    case "wash": case "restroom": return at(1,41.5+index%4,24.5,room);
    case "arrive": case "leave": return at(0,21.2+index%3*.8,35.85,room,Math.PI);
    case "nap": return at(1,3.1+index%4*.95,11.67,room,0,.18);
    case "chat": return at(0,8.2-sign*.56,26.65,room,-sign*Math.PI/2);
    case "handover": return at(1,32-sign*.42,34.55,room,-sign*Math.PI/2);
    case "highfive": return at(1,8.8-sign*.4,11.15,room,-sign*Math.PI/2);
    case "brainstorm": {
      const side=index<4?1:-1;
      return at(1,32+((index%4)-1.5)*1.2375,36.7+side*1.26,room,side<0?Math.PI:0,.218);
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
  if(view.walkable(x,z,y))return point;
  // The nearest aisle can be beside or behind a seat depending on the user's layout.
  for(const step of [.55,.66,.8,.98,1.15]){
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
      if(view.walkable(x+dx*step,z+dz*step,y))return [x+dx*step,y,z+dz*step];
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
  }
  reset() { this.paths.clear();this.staff.clear(); }
  sync(people) {
    const ids=new Set(people.filter(e=>!["off","away"].includes(e.status)).map(e=>e.id));
    for(const id of this.staff.keys())if(!ids.has(id))this.staff.delete(id);
  }
  path(from,to) {
    if(nearby(from,to))return track([to]);
    const cacheKey=from.join(",")+"→"+to.join(",");
    if(this.paths.has(cacheKey))return this.paths.get(cacheKey);
    const a=accessPoint(this.view,from),b=accessPoint(this.view,to);
    const points=a&&b&&this.view.chairmanTravelPath(a,b);
    if(!points)return null;
    const path=track([...(a===from?[]:[from]),...points,...(b===to?[]:[to])]);
    if(this.paths.size>200)this.paths.clear();
    this.paths.set(cacheKey,path);
    return path;
  }
  start(key,people) {
    const action=interactions[key], tracks=new Map();
    let outbound=0,inbound=0;
    for(const [i,p] of people.entries()){
      const home=workstation(this.view,p), place=activityPlace(this.view,p,key,i,people.length);
      const origin=this.view.positions[p.id]||home.position;
      const out=this.path(origin,place.position);
      if(!out)return null;
      const back=nearby(origin,home.position)?track([...out.points].reverse()):this.path(place.position,home.position);
      if(!back)return null;
      const going=duration(out,3.95), returning=duration(back,3.95);
      tracks.set(p.id,{out,back,place,home,going,returning,index:i});
      outbound=Math.max(outbound,going);inbound=Math.max(inbound,returning);
    }
    const durationMs=action.duration;
    const started=performance.now();
    return {key,ids:people.map(p=>p.id),tracks,started,duration:durationMs,travelDuration:outbound,returnDuration:inbound,
      arrive:started+outbound,leave:started+outbound+durationMs,ends:started+outbound+durationMs+inbound};
  }
  manual(person,action,now) {
    const {key}=action,{out,back,place,home,going,returning,index}=action.tracks.get(person.id);
    const performing=now>=action.arrive && now<action.leave, returningHome=now>=action.leave;
    const path=returningHome?back:out, target=returningHome?home:place;
    const duration=returningHome?returning:going, elapsed=now-(returningHome?action.leave:action.started);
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
    return {room,position:view.roomSpot(room,0),yaw:0,seatDrop:0};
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
      const target=patrol?this.patrol(person,record,now):activityPlace(view,person,key,side,view.state.employees.length);
      const signature=target.position.join("/");
      if(record.trip?.signature!==signature) {
        const path=view.motion?this.path(current,target.position):track([target.position]);
        const speed=person.persona_id==="practical"?3.8:person.persona_id==="focused"?3.05:3.35;
        record.trip={signature,path,started:now,duration:path?duration(path,speed):0};
      }
      const trip=record.trip, fraction=trip.duration&&view.motion?clamp((now-trip.started)/trip.duration):1;
      const walking=fraction<1, position=trip.path?.sample(fraction)||current;
      if(patrol&&!walking&&!record.depart)record.depart=now+1800;
      let title=person.current_task, line=routine?.line||"";
      if(!trip.path){key="";line="";title="通道受阻，等待通行";}
      else if(walking){
        title=target.room===home.room?"正在返回工位":routine?.partner_id?"前往"+roomName(target.room)+" · "+routine.title:
          "正在前往"+roomName(target.room);
        line="";key="";
      }
      if(routine?.partner_id && !walking){
        const partner=this.staff.get(routine.partner_id)?.frame;
        if(!partner||partner.walking||partner.manual||partner.room!==target.room){
          title="等待同事碰面";key="";line="";
        }
      }
      const progress=view.motion?((now-trip.started-trip.duration)%7000)/7000:0;
      frame={...target,key,side,position,walking,title,line,progress,manual:false};
    }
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
