// Geometry here is in the actor's local frame: the face and keyboard are along -Z.
const clamp=v=>Math.min(1,Math.max(0,v));
const blend=(a,b,t)=>a.map((n,i)=>n+(b[i]-n)*t);
const white=[.95,.935,.85], ink=[.09,.16,.22], mint=[.41,.75,.67], cardboard=[.71,.48,.29];
const idleHand=(side,stride,drop)=>drop>0?[side*.2,1.125+drop,-.41]:[side*.244,.786,-.021-stride*side*.65];

export function headMotion(key,t,index,onFoot,greeting,speaking) {
  if(!t)return [0,0,0];
  const u=t+index*1.71;
  let pitch=.022*Math.sin(u*1.7),turn=.052*Math.sin(u*.74);
  const time=(t+index*.8)%(3.5+(index%4)*.58);
  let blink=clamp(1-Math.abs(time-.085)/.085);
  if(onFoot){pitch+=.04;turn+=.08*Math.sin(u*1.53);}
  else if(["note","sketch","read","type","phone","check_time","tidy","lunch"].includes(key)){
    pitch-=key==="type"?.08:.29;
    turn+=.06*Math.sin(u*2.4);
  }else if(key==="think"||key==="garden"){
    pitch+=.11;turn+=.25*Math.sin(u*.9);
  }else if(key==="nap"||key==="eyes"){
    pitch-=key==="nap"?.36:.09;blink=1;
  }else if(key==="nod"||key==="wave_phone"||key==="chat"||speaking){
    pitch-=.075+.12*Math.sin(u*5.2);
  }else if(["yawn","stretch","coffee","water"].includes(key)){
    pitch+=.075+.08*Math.sin(u*2);
    if(key==="yawn")blink=.85;
  }
  if(greeting)turn+=greeting*.48;
  return [pitch,turn,blink];
}

function gesture(key,side,pose,rest) {
  const {t,index,progress,drop,speaking,actorSide}=pose;
  const u=t+index*.8, wave=Math.sin(u*4.5), quick=Math.sin(u*9), right=side>0;
  const top=1.14+drop, sip=clamp((Math.sin(u*2.2)+.26)*1.1);
  switch(key) {
    case "type":return [side*.131+.024*Math.sin(u*3+side),top+.015*Math.sin(t*20+side*1.4),-.53+.04*Math.sin(u*6+side)];
    case "sit":return [side*.18,top+.012*wave,-.44];
    case "note":case "sketch":return right?[.054+.082*Math.sin(u*(key==="sketch"?4:7)),top+.075+.015*quick,-.48+.052*Math.cos(u*4)]:[-.17,top+.018,-.52];
    case "tidy":return [side*(.24+.105*Math.sin(u*4)),top+.014*wave,-.5+.084*Math.cos(u*4)];
    case "read":return [side*.174,1.258+.019*wave,-.35];
    case "check_time":return right?[.072,1.249,-.335]:[-.018,1.214,-.34];
    case "glasses":return right?[.04,1.506+.018*wave,-.19]:rest;
    case "eyes":return [side*.09,1.505+.013*wave,-.192];
    case "think":return right?[.095,1.382,-.176]:rest;
    case "yawn":return right?[.035,1.437+.015*wave,-.209]:[-.18,top,-.38];
    case "stretch":return [side*(.205+.102*wave),1.759+.041*quick,.02];
    case "phone":return right?[.13,1.277+.022*wave,-.354]:[-.03,1.257+.022*wave,-.34];
    case "wave_phone":return right?[.208,1.468+.012*wave,-.083]:rest;
    case "coffee":case "water":return right?[.206-.12*sip,1.038+.303*sip,-.296+.049*sip]:rest;
    case "lunch":case "snack":return right?[.112-.069*sip,1.15+.267*sip,-.398+.166*sip]:[-.124,1.145,-.384];
    case "nap":return [side*.083,.93,-.34];
    case "wash":return [side*.065+.047*wave,1.04+.043*Math.sin(u*6+side),-.31];
    case "restroom":return [side*.17,1.06+.03*wave,-.25];
    case "plant":return right?[.19,.986+.05*wave,-.36]:rest;
    case "parcel":return [side*.255,1.039,-.34];
    case "archive":return [side*.17,1.22+.197*wave,-.32-.052*wave];
    case "print":return [side*.18,1.097+.06*wave,-.36];
    case "arrive":case "leave":case "photo":case "wave":
      return right?[.31+.116*quick,1.49+.054*wave,-.14]:rest;
    case "chat":return right && speaking?[.265+.06*wave,1.17+.088*wave,-.31]:[side*.21,.97,-.19];
    case "clap":return [side*(.049+.106*(1+quick)),1.318,-.325];
    case "celebrate":return [side*.34,1.61+Math.sin(u*7+side)*.125,-.1];
    case "highfive":return (actorSide===0)===right?[side*.15,1.45+.08*Math.sin(progress*6.28),-.24-.164*Math.sin(progress*Math.PI)]:rest;
    case "handover":return (actorSide===0)===right?[side*.105,1.103,-.242-.17*Math.sin(progress*Math.PI)]:rest;
    case "brainstorm":return right?[.268,1.43+.077*wave,-.22]:[-.18,1.173,-.38];
    case "garden":return right?[.085,1.61,-.214]:rest;
    case "walk":return [side*.31,.878+.125*wave,-.1];
    default:return rest;
  }
}

function props(view,out,pose,hands) {
  const {key,progress,actorSide,t,index,drop}=pose;
  const [left,right]=hands,[x,y,z]=right,[lx,ly,lz]=left;
  const box=(...args)=>view.box(out,...args);
  const rod=(a,b,r,c)=>view.cylinder(out,a,b,r,c,8);
  const page=(x,y,z,w,h,depth)=>{
    box(x,y,z,w,h,depth,white);
    for(let j=0;j<3;j++)box(x-.023,y+.045-j*.037,z+.009,w*(.56+.09*(j%2)),.008,.004,ink);
  };
  switch(key) {
    case "coffee":case "water":
      rod([x-.045,y-.03,z-.024],[x-.045,y+.105,z-.024],.059,key==="water"?[.55,.81,.85]:white);
      rod([x-.045,y+.105,z-.024],[x-.045,y+.109,z-.024],.049,key==="water"?[.28,.62,.75]:[.26,.14,.07]);
      break;
    case "phone":case "wave_phone":
      box(x-.035,y+.032,z-.02,.089,.155,.024,ink);
      box(x-.035,y+.035,z-.005,.075,.133,.009,mint);
      break;
    case "read":case "print":case "archive":
      page(0,y+.03,z,.348,.224,.013); break;
    case "handover":
      if((actorSide===0)===(progress<.5)){
        const hand=actorSide===0?right:left;
        box(hand[0],hand[1]+.025,hand[2]-.045,.23,.025,.18,white);
      }
      break;
    case "check_time":
      box(lx-.049,ly,lz,.077,.076,.04,ink);box(lx-.049,ly+.026,lz+.009,.045,.014,.034,mint);break;
    case "note":case "sketch":case "tidy":
      box(0,1.125+drop,-.50,.375,.021,.245,white);
      if(key!=="tidy"){
        rod([x+.065,y+.118,z-.012],[x-.03,1.14+drop,z],.011,ink);
        for(let j=0;j<4;j++)box(-.035,1.138+drop,-.566+j*.034,.17+(j%3)*.032,.004,.009,ink);
      }
      break;
    case "snack":case "lunch":
      box(lx+.055,ly-.015,lz,.31,.034,.202,white);
      for(const [dx,c] of [[-.03,mint],[.06,cardboard],[.14,[.8,.35,.18]]])box(lx+dx,ly+.014,lz,.068,.033,.095,c);
      if(key==="lunch")rod([x+.045,y+.003,z+.04],[x-.06,y+.026,z-.053],.011,ink);
      view.sphere(out,x-.038,y+.035,z-.037,.044,.023,.033,cardboard,7,4);
      break;
    case "parcel":
      box(0,y,z,.44,.28,.32,cardboard);box(0,y+.005,z,.066,.285,.326,white);break;
    case "plant":
      rod([x,y-.102,z],[x,y+.051,z],.105,mint);
      rod([x,y,z],[x-.104,y-.01,z-.24],.028,mint);
      for(let j=0;j<3;j++)view.sphere(out,x-.104,y-.046-((t+index+j*.13)%.38),z-.25,.012,.021,.012,[.3,.75,.98],5,3);
      break;
  }
}

export function poseArms(view,out,pose) {
  const {key,onFoot,stride,skin,jacket,chairman,t,index,greeting,drop}=pose;
  const hands=[];
  for(const side of [-1,1]){
    const shoulder=[side*.207,1.225,0],rest=idleHand(side,stride,onFoot?0:drop);
    let hand=onFoot?rest:gesture(key,side,pose,rest);
    if(greeting && side>0)hand=[.31+.092*Math.sin(t*10+index),1.43,-.13];
    if(chairman&&!onFoot&&pose.speaking&&side>0)hand=[.278,1.133+.065*Math.sin(t*4),-.264];
    hands.push(hand);
    // A bent elbow follows the wrist through both overhead and tabletop movements.
    const reach=Math.hypot(...shoulder.map((n,j)=>n-hand[j]));
    const elbow=blend(shoulder,hand,.49);
    const bend=Math.sqrt(Math.max(.005,.308**2-(reach*.49)**2));
    elbow[0]+=side*bend*(.47+Math.max(0,hand[1]-1.24));
    elbow[1]-=bend*(hand[1]>1.025?.79:.26);
    elbow[2]+=bend*(hand[1]>1.35?-.33:.55);
    const wrist=blend(elbow,hand,.86);
    view.material("fabric",()=>{
      view.cylinder(out,shoulder,elbow,.055,jacket,8);
      view.cylinder(out,elbow,wrist,.043,jacket,8);
    });
    view.material("skin",()=>{
      view.cylinder(out,wrist,hand,.032,chairman?white:skin,7);
      view.sphere(out,...hand,.041,.048,.04,skin,8,5);
    });
  }
  if(!onFoot&&key)props(view,out,pose,hands);
}
