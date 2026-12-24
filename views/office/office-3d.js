/* Local WebGL miniature office. Geometry and themes do not require a CDN. */
import { ATRIUM, BUILDING_BOUNDS, FLOOR_Y, LIFT, PARKING_BOUNDS, ROOM_PLAN, ROOF_BOUNDS, STAIRS, buildCampusFloor, campusWalkable, floorIndex, sceneCenter, scenePoint, seatFacing, seatMap, seatScene, seatWorld } from "./office-layout.js";
import * as campus from "./office-layout.js";
import * as details from "./cplus-details.js";
import { ChairmanTour } from "./chairman-tour.js";
(() => {
  "use strict";
    const color=(hex,fallback="#ffffff")=>{const m=/^#([0-9a-f]{6})/i.exec(hex||fallback)||/^#([0-9a-f]{6})/i.exec(fallback);return [0,2,4].map(i=>parseInt(m[1].slice(i,i+2),16)/255);};
  const mix=(a,b,t)=>a.map((v,i)=>v*(1-t)+b[i]*t), add=(a,b)=>a.map((v,i)=>v+b[i]), mul=(a,s)=>a.map(v=>v*s), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], norm=a=>mul(a,1/(Math.hypot(...a)||1));
  function perspective(fov,aspect,near,far){const f=1/Math.tan(fov/2),nf=1/(near-far),o=new Float32Array(16);o[0]=f/aspect;o[5]=f;o[10]=(far+near)*nf;o[11]=-1;o[14]=2*far*near*nf;return o;}
  function lookAt(eye,center,up){const z=norm(sub(eye,center)),x=norm(cross(up,z)),y=cross(z,x),o=new Float32Array(16);o[0]=x[0];o[1]=y[0];o[2]=z[0];o[4]=x[1];o[5]=y[1];o[6]=z[1];o[8]=x[2];o[9]=y[2];o[10]=z[2];o[12]=-dot(x,eye);o[13]=-dot(y,eye);o[14]=-dot(z,eye);o[15]=1;return o;}
  function multiply(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o;}
  function project(p,m,w,h){const [x,y,z]=p,cx=m[0]*x+m[4]*y+m[8]*z+m[12],cy=m[1]*x+m[5]*y+m[9]*z+m[13],cw=m[3]*x+m[7]*y+m[11]*z+m[15];return cw>0?{x:(cx/cw+1)*w/2,y:(1-cy/cw)*h/2}:null;}


  const materialAtlasUrl=new URL("./materials/material-atlas.jpg",import.meta.url).href;
  const MATERIAL={auto:0,wood:1,stone:2,concrete:3,fabric:4,glass:5,metal:6,foliage:7,shadow:8,screen:9,
    planks:10,pavers:11,carpet:12,plaster:13,wainscot:14,veneer:15,acoustic:16,
    leather:17,skin:18,hair:19,sky:20};
  const empty = () => ({p:[], n:[], c:[]});
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const statuses = {idle:"在岗",thinking:"思考中",meeting:"会议中",break:"休息中",patrol:"巡查中"};
  // 场景目录与后端保持稳定的 scene id，旧版 open/meeting/lounge 仍然兼容。
  const sceneCatalog = [
    ["f2-open","2F / 团队办公室 A","open"], ["f2-team-b","2F / 团队办公室 B"], ["f1-meeting","1F / 会议室","meeting"],
    ["f1-lounge","1F / 茶水间","lounge"], ["f1-bathroom","1F / 卫生间","bathroom"],
    ["f1-cafeteria","1F / 食堂","cafeteria"], ["f2-manager-a","2F / 主管办公室 A","manager-a"],
    ["f2-manager-b","2F / 主管办公室 B","manager-b"], ["f2-team-c","2F / 团队办公室 C"], ["f2-manager-lounge","2F / 管理层休息区","manager-lounge"],
    ["f3-chairman","3F / 董事长办公室","chairman"], ["f2-team-d","2F / 团队办公室 D"], ["f3-executive-lounge","3F / 董事会客厅","executive-lounge"],
    ["f3-archive-room","3F / 公司档案室","archive-room"],
    ["outdoor-parking","室外 / 停车区","parking"],
    ["f1-reception","1F / 前台接待"],["f1-security","1F / 保安室"],["f1-delivery","1F / 快递收发"],
    ["f2-hr","2F / 人事财务"],["f2-internal-meeting","2F / 内部会议室"],["f2-utility","2F / 打印设备间"],
    ["f3-secretary","3F / 秘书等候"],["f3-executive-meeting","3F / 董事会议室"],["f3-terrace","3F / 退台花园"],
    ["f1-atrium","1F / 中庭"],["f2-bathroom","2F / 卫生间"],["f3-bathroom","3F / 卫生间"],["roof-garden","屋顶 / 天台花园"]
  ];
  const persistedSceneToView = {
    open:"f2-open", "public-office":"f2-open", "f2-open":"f2-open", "f1-open":"f2-open", "f1-team-b":"f2-team-b", "f3-team-d":"f2-team-d",
    "team-office-b":"f2-team-b", "f2-team-b":"f2-team-b",
    "team-office-c":"f2-team-c", "f2-team-c":"f2-team-c",
    "team-office-d":"f2-team-d", "f2-team-d":"f2-team-d",
    meeting:"f1-meeting", "meeting-room":"f1-meeting", "f1-meeting":"f1-meeting",
    lounge:"f1-lounge", "tea-room":"f1-lounge", "f1-lounge":"f1-lounge",
    bathroom:"f1-bathroom", restroom:"f1-bathroom", "f1-bathroom":"f1-bathroom",
    cafeteria:"f1-cafeteria", "f1-cafeteria":"f1-cafeteria",
    "manager-a":"f2-manager-a", "supervisor-office-a":"f2-manager-a", "f2-manager-a":"f2-manager-a",
    "manager-b":"f2-manager-b", "supervisor-office-b":"f2-manager-b", "f2-manager-b":"f2-manager-b",
    "manager-lounge":"f2-manager-lounge", "f2-manager-lounge":"f2-manager-lounge",
    "chairman-office":"f3-chairman", chairman:"f3-chairman", "f3-chairman":"f3-chairman",
    "executive-lounge":"f3-executive-lounge", "f3-executive-lounge":"f3-executive-lounge",
    "archive-room":"f3-archive-room", "f3-archive-room":"f3-archive-room",
    parking:"outdoor-parking", "outdoor-parking":"outdoor-parking",
    reception:"f1-reception",security:"f1-security",delivery:"f1-delivery",
    "hr-office":"f2-hr",hr:"f2-hr","internal-meeting":"f2-internal-meeting",utility:"f2-utility",
    "secretary-office":"f3-secretary",secretary:"f3-secretary","executive-meeting":"f3-executive-meeting",terrace:"f3-terrace",atrium:"f1-atrium","restroom-2":"f2-bathroom","restroom-3":"f3-bathroom","roof-garden":"roof-garden"
  };
  // Persisted coordinates are local to each room. The campus owns world coordinates.
  const chairmanAnchors = {
    "public-office":{view:"f2-open",logical:[0,0,0]},
    "team-office-b":{view:"f2-team-b",logical:[0,0,0]},
    "team-office-c":{view:"f2-team-c",logical:[0,1,0]},
    "team-office-d":{view:"f2-team-d",logical:[0,2,0]},
    "meeting-room":{view:"f1-meeting",logical:[3.5,0,-1.4]},
    "tea-room":{view:"f1-lounge",logical:[4.2,0,2.2]},
    restroom:{view:"f1-bathroom",logical:[-3.8,0,3.1]},
    cafeteria:{view:"f1-cafeteria",logical:[5,0,4]},
    "supervisor-office-a":{view:"f2-manager-a",logical:[-2.4,1,-1.2]},
    "supervisor-office-b":{view:"f2-manager-b",logical:[2.4,1,-1.2]},
    "manager-lounge":{view:"f2-manager-lounge",logical:[0,1,2.2]},
    "chairman-office":{view:"f3-chairman",logical:[0,2,-1]},
    "executive-lounge":{view:"f3-executive-lounge",logical:[2.8,2,2]},
    "archive-room":{view:"f3-archive-room",logical:[-2.8,2,2]},
    parking:{view:"outdoor-parking",logical:[0,-1,6]}
  };
  const chairmanWorldPosition = chairman => {
    const raw=chairman.scene||chairman.scene_id||"chairman-office";
    const view=persistedSceneToView[raw]||(ROOM_PLAN[raw]?raw:"f3-chairman");
    const anchor=chairmanAnchors[raw],point=scenePoint(view),logical=chairman.position;
    if(!anchor||!logical||![logical.x,logical.z].every(Number.isFinite))return point;
    const x=point[0]+clamp((logical.x-anchor.logical[0])*.35,-1.35,1.35);
    const z=point[2]+clamp((logical.z-anchor.logical[2])*.35,-1.35,1.35);
    return campusWalkable(x,z,point[1])?[x,point[1],z]:point;
  };
  const scenePoints=Object.fromEntries(Object.keys(ROOM_PLAN).map(id=>[id,scenePoint(id)]));
  const sceneTargets=Object.fromEntries(Object.keys(ROOM_PLAN).map(id=>[id,sceneCenter(id)]));
  const floorTargets={
    "floor-1F":{floor:0,bounds:BUILDING_BOUNDS,target:[26,FLOOR_Y[0]+.82,20],label:"1F 完整楼层"},
    "floor-2F":{floor:1,bounds:BUILDING_BOUNDS,target:[26,FLOOR_Y[1]+.82,20],label:"2F 完整楼层"},
    "floor-3F":{floor:2,bounds:BUILDING_BOUNDS,target:[26,FLOOR_Y[2]+.82,20],label:"3F 完整楼层"},
    "floor-roof":{floor:3,bounds:ROOF_BOUNDS,target:[26,FLOOR_Y[3]+.62,16],label:"屋顶完整视图"},
    "floor-outdoor":{floor:0,bounds:PARKING_BOUNDS,target:[-7,FLOOR_Y[0]+.55,33.5],label:"室外停车区"},
  };
  Object.assign(sceneTargets,{overview:[20,5.7,22],open:sceneTargets["f2-open"],meeting:sceneTargets["f1-meeting"],
    lounge:sceneTargets["f1-lounge"],parking:sceneTargets["outdoor-parking"]});
  for(const [id,view] of Object.entries(floorTargets))sceneTargets[id]=view.target;
  const objectHotspots={
    "object-meeting-table":{scene:"f1-meeting",text:"会议桌 · 发起辩论",position:[42,FLOOR_Y[0]+1.16,36.6]},
    "object-tea-cabinet":{scene:"f1-lounge",text:"茶水柜 · 安排咖啡",position:[7,FLOOR_Y[0]+1.18,24]},
    "object-chairman-board":{scene:"f3-chairman",text:"经营看板 · 查看待处理",position:[35.40,FLOOR_Y[2]+3.02,4.18]},
  };
  function inverse(m) {
    const rows = Array.from({length:4}, (_,r) => Array.from({length:8}, (_,c) => c<4?m[c*4+r]:Number(c-4===r)));
    for(let i=0;i<4;i++){
      let pivot=i;for(let r=i+1;r<4;r++)if(Math.abs(rows[r][i])>Math.abs(rows[pivot][i]))pivot=r;
      [rows[i],rows[pivot]]=[rows[pivot],rows[i]];
      const d=rows[i][i];if(Math.abs(d)<1e-10)return null;
      rows[i]=rows[i].map(v=>v/d);
      for(let r=0;r<4;r++)if(r!==i){const k=rows[r][i];rows[r]=rows[r].map((v,c)=>v-k*rows[i][c]);}
    }
    return new Float32Array(Array.from({length:16},(_,i)=>rows[i%4][4+Math.floor(i/4)]));
  }
  class Renderer {
    constructor(root, callbacks={}) {
      this.root=root;this.callbacks=callbacks;this.positions={};this.people=new Map();this.labels=new Map();this.meshes=[];this.pointers=new Map();this.pixelArt=true;
      this.theta=.48;this.phi=.58;this.zoom=1;this.firstPerson=false;this.firstPersonYaw=0;this.firstPersonPitch=0;this.firstPersonFov=66;this.target=sceneTargets.overview.slice();this.focusScene="overview";this.followId="";this.followScene="";this.visible=true;this.lastFrame=0;this.action=null;this.actorTrips=new Map();this.gaits=new Map();
      this.canvas=document.createElement("canvas");this.canvas.className="office-webgl";this.canvas.tabIndex=0;
      this.canvas.setAttribute("aria-label","3D 办公室。拖动旋转，滚轮或双指缩放；方向键旋转，Home 重置。装修时拖动工位。");
      this.canvas.setAttribute("role","img");
      this.labelLayer=document.createElement("div");this.labelLayer.className="world-labels";
      this.abort=new AbortController();
      root.prepend(this.canvas);root.append(this.labelLayer);
      try {
        // WebGL 1 is sufficient and keeps the shader dialect consistent on older clients.
        this.gl=this.canvas.getContext("webgl",{alpha:false,antialias:true,powerPreference:"low-power"});
        if(!this.gl)throw Error("WebGL unavailable");
        this.initGL();this.bind();
        this.resizeObserver=new ResizeObserver(()=>this.request());this.resizeObserver.observe(root);
        this.intersection=new IntersectionObserver(entries=>{this.visible=entries[0].isIntersecting;this.request();});this.intersection.observe(root);
        root.classList.add("has-webgl","pixel-art-scene");this.request();
      } catch(error) { this.dispose();throw error; }
    }
    setArtStyle(style) {
      this.pixelArt=style!=="realistic";
      this.root.classList.toggle("pixel-art-scene",this.pixelArt);
      if(this.state)this.update(this.state,this.theme);
      this.resize();this.request();
      return this.pixelArt?"pixel":"realistic";
    }
    initGL() {
      const gl=this.gl;
      const vertex=`
        attribute vec3 aP,aN;
        attribute vec4 aC;
        uniform mat4 uM;
        uniform vec3 uOffset;
        uniform float uYaw;
        varying vec4 vC;
        varying vec3 vN,vWorld,vLocal;
        vec3 rotateY(vec3 v){float c=cos(uYaw),s=sin(uYaw);return vec3(c*v.x+s*v.z,v.y,-s*v.x+c*v.z);}
        void main(){vLocal=aP;vWorld=rotateY(aP)+uOffset;vN=rotateY(aN);vC=aC;gl_Position=uM*vec4(vWorld,1.0);}
      `;
      const fragment=`
        #ifdef GL_FRAGMENT_PRECISION_HIGH
        precision highp float;
        #else
        precision mediump float;
        #endif
        varying vec4 vC;
        varying vec3 vN,vWorld,vLocal;
        uniform vec3 uEye;
        uniform float uLight;
        uniform bool uAtriumMask,uRoofGlass;
        uniform vec4 uAtrium;
        uniform sampler2D uMaterialAtlas;
        uniform bool uMaterialReady;
        uniform bool uPixelArt;
        vec2 materialUV(vec3 p,vec3 n,float wood,float stone,float fabric){
          vec3 d=abs(n);
          // A single world-aligned projection per face avoids three fetches.
          vec2 uv=d.y>=max(d.x,d.z)?p.xz:d.x>d.z?p.zy:p.xy;
          // Wood grain runs along the long face; fabric is finely woven.
          vec2 span=mix(vec2(2.4,2.4),vec2(4.4,.9),wood);
          span=mix(span,vec2(2.2,2.2),stone);
          span=mix(span,vec2(.58,.58),fabric);
          return 1.0-abs(mod(uv/span,2.0)-1.0);
        }
        void main(){
          bool within=vWorld.x>uAtrium.x&&vWorld.x<uAtrium.y&&vWorld.z>uAtrium.z&&vWorld.z<uAtrium.w;
          if(uAtriumMask&&!within)discard;
          float material=vC.a;
          if(material>19.5){
            vec3 ray=normalize(vLocal);
            float daylight=smoothstep(.67,1.,uLight);
            vec3 horizon=mix(vec3(.32,.35,.46),vec3(.94,.93,.87),daylight);
            vec3 zenith=mix(vec3(.055,.095,.18),vec3(.39,.65,.86),daylight);
            vec3 skyColor=mix(horizon,zenith,sqrt(max(0.,ray.y)));
            float sunGlow=max(0.,dot(ray,normalize(vec3(-.52,.65,.55))));
            skyColor+=vec3(.28,.21,.14)*pow(sunGlow,16.)*daylight;
            gl_FragColor=vec4(skyColor,1.);return;
          }
          if(material>7.5&&material<8.5){
            if(vC.r<0.008)discard;
            gl_FragColor=vec4(0.12,0.15,0.17,vC.r);return;
          }
          vec3 n=normalize(vN);
          vec3 eye=uEye-vWorld;
          vec3 viewDir=normalize(eye);
          vec3 sun=vec3(-0.43,0.80,0.415);
          float direct=max(dot(n,sun),0.0);
          float bounce=max(dot(n,vec3(.76,.23,-.61)),0.0);

          float sky=n.y*.5+.5;
          float edge=1.0-max(dot(n,viewDir),0.0);
          float spec=clamp(dot(n,normalize(sun+viewDir)),0.0,1.0);
          vec3 albedo=vC.rgb;
          float roofPane=float(uRoofGlass&&within&&
            (distance(albedo,vec3(0.51,0.69,0.73))<0.006||material>4.5&&material<5.5));
          if(!uPixelArt&&roofPane>0.5&&mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),2.0)<0.5)discard;
          float distanceToEye=length(eye);
          if(uPixelArt){
            // Block faces use local coordinates so their pattern moves with each model.
            vec3 axis=abs(n);
            vec2 face=axis.y>.7?vLocal.xz:(axis.x>.7?vLocal.zy:vLocal.xy);
            vec2 tile=face*2.;
            vec2 id=floor(tile);
            float seed=fract(sin(dot(mod(id,64.),vec2(17.13,43.71)))*437.21);
            float fleck=fract(sin(dot(mod(floor(tile*8.),64.),vec2(13.2,7.7)))*127.3);
            float surface=1.+(seed-.5)*.12+(fleck-.5)*.075;
            if(distanceToEye<40. && (material<3.5||material>9.5&&material<16.5)){
              vec2 seam=abs(fract(tile)-.5);
              surface*=1.-.14*smoothstep(.465,.5,max(seam.x,seam.y))*(1.-smoothstep(18.,40.,distanceToEye));
            }
            vec3 block=mix(vec3(dot(albedo,vec3(.3,.6,.1))),albedo,1.16);
            block*=surface*(.68+.25*sky+.21*direct+.09*bounce);
            if(material>4.5&&material<5.5)block=mix(block,vec3(.44,.78,.94),.37);
            gl_FragColor=vec4(block*uLight,1.);return;
          }
          float close=1.0-smoothstep(18.0,74.0,distanceToEye);
          // Reuse the atlas sample for local finish variation, fading with the grain.
          float grain=0.0;
          vec3 samplePoint=material>3.5&&material<4.5?vLocal:vWorld;
          // Sample wall finishes in world space, shared by cutaway and eye-level views.
          float textureGain=1.;
          if(material>16.5){
            // Leather reuses fine woven grain; skin and hair need no texture lookup.
            material=material<17.5?4.:0.;
            samplePoint=vLocal*1.8;
            textureGain=.36;
          }else if(material>12.5){
            bool panel=material>13.5&&material<15.5;
            bool veneer=panel&&material>14.5;
            bool ceiling=material>15.5;
            material=veneer?1.:3.;
            textureGain=veneer?.84:(panel?.29:.18);
            if(ceiling){
              samplePoint*=2.2;
            }else if(abs(n.y)<.5){
              float u=abs(n.x)>.5?vWorld.z:vWorld.x;
              float h=mod(vWorld.y-.02,3.8);
              float fade=close*smoothstep(.05,.32,abs(dot(n,viewDir)));
              // Darken the wall behind the skirting, cap and ceiling reveals.
              float shade=1.-smoothstep(.10,.31,h);
              shade+=1.-smoothstep(.0,.13,abs(h-1.08));
              shade+=smoothstep(2.58,2.94,h);
              albedo*=1.-shade*.16;
              if(panel){
                float bay=veneer?.76:1.18;
                float seam=abs(fract(u/bay+.5)-.5)*bay;
                float width=.006+distanceToEye*.0018;
                float joint=1.-smoothstep(.002,width,seam);
                float bevel=smoothstep(.002,width,seam)-smoothstep(width,width+.009,seam);
                float tone=fract(floor(u/bay)*.618)-.5;
                albedo*=1.+fade*(tone*(veneer?.13:.045)-joint*.35+bevel*.09);
                // Rotate the wood photograph to follow the vertical veneer.
                if(veneer)samplePoint=vec3(h*1.8,u+tone*.31,h*1.8);
              }else{
                samplePoint*=1.6;
                // Soft spill from the perimeter lighting, absent after closing.
                float wash=smoothstep(2.12,2.92,h)*smoothstep(.7,.98,uLight);
                albedo+=vec3(.095,.071,.038)*wash;
              }
            }
          }else if(material>9.5){
            bool plank=material<10.5, carpet=material>11.5;
            material=plank?1.0:(carpet?4.0:2.0);
            if(n.y>.95&&close>.005){
              vec2 size=plank?vec2(1.86,.19):vec2(carpet?.55:.92);
              vec2 grid=vWorld.xz/size;
              if(plank)grid.x+=fract(floor(grid.y)*.382);
              vec2 cell=floor(grid),local=fract(grid);
              float tint=fract(dot(cell,vec2(.317,.739)));
              float fade=close*smoothstep(.06,.38,abs(viewDir.y));
              if(plank)fade*=1.0-smoothstep(6.,16.,distanceToEye);
              vec2 gap=min(local,1.0-local)*size;
              float width=.003+.002*distanceToEye/max(.35,abs(viewDir.y));
              float joint=(1.0-smoothstep(.001,width,min(gap.x,gap.y)))*min(1.,.006/width);
              float variation=(tint-.5)*(plank?.145:.065);
              if(carpet){
                float alternate=mod(cell.x+cell.y,2.);
                variation+=(alternate-.5)*.042;
                samplePoint.xz=mix(vWorld.xz,vWorld.zx,alternate);
              }
              albedo*=1.0+fade*(variation-joint*(carpet?.065:.24));
            }
          }
          if(close>.005&&material>.5&&material<4.5){
            float wood=1.0-step(1.5,material), stone=step(1.5,material)*(1.0-step(2.5,material));
            float fabric=step(3.5,material);
            float angle=clamp(abs(dot(n,viewDir)),0.0,1.0);
            float detail=close*mix(.42,1.0,smoothstep(.08,.43,angle));
            if(uMaterialReady){
              vec2 tileOffset=vec2((stone+fabric)*.5,step(2.5,material)*.5);
              vec2 uv=materialUV(samplePoint,n,wood,stone,fabric);
              // Stay 12 pixels inside each 512px quadrant to avoid neighboring
              // tiles bleeding into the near-field mip levels.
              vec3 texel=texture2D(uMaterialAtlas,tileOffset+vec2(.01172)+uv*.47656).rgb;
              float luma=dot(texel,vec3(.2126,.7152,.0722));
              grain=clamp(luma-.54,-.36,.31)*detail*textureGain;
              float strength=.72+.47*wood+.16*stone+.18*fabric;
              // Grain also breaks up the reflection on polished surfaces.
              spec=clamp(spec+grain*(.038+.045*stone),0.,1.);
              albedo*=1.0+grain*strength;
              // Keep a little of the warm/cool variation in the wood photograph.
              albedo*=1.0+(texel-luma)*((.62*wood+.20*stone+.16*fabric)*detail*textureGain);
            }else{
              // Neutral, cheap texture-like grain if the offline photo fails.
              vec2 uv=materialUV(samplePoint,n,wood,stone,fabric);
              float fine=sin(uv.x*34.0+sin(uv.y*41.0))*sin(uv.y*71.0+uv.x*24.0);
              albedo*=1.0+fine*.032*detail*textureGain;
            }
          }
          // Keep dominant indirect sky light separate from the softer, warmer
          // window direction. Work in approximate linear light, then return
          // to display colour; this preserves contrast without chalky whites.
          float value=dot(albedo,vec3(.2126,.7152,.0722));
          albedo=mix(albedo,vec3(value),material<7.5?.13:.07);
          vec3 indirect=mix(vec3(.26,.24,.21),vec3(.42,.46,.50),sky);
          vec3 irradiance=indirect+direct*vec3(.71,.63,.52)+bounce*vec3(.105,.12,.14);
          vec3 lit=sqrt(max(vec3(0.),albedo*albedo*irradiance));
          if(material>4.5&&material<5.5||roofPane>.5){
            float reflected=clamp(.15+.62*edge+.18*sky,.12,.78);
            float horizon=smoothstep(-.6,.4,reflect(-viewDir,n).y);
            vec3 reflectedRay=reflect(-viewDir,n);
            float skyline=smoothstep(-.14,.06,reflectedRay.y)-smoothstep(.10,.34,reflectedRay.y);
            vec3 reflection=mix(vec3(.22,.28,.28),vec3(.69,.79,.84),horizon);
            reflection=mix(reflection,vec3(.46,.54,.55),skyline*.22);
            lit=mix(lit,reflection,reflected)+pow(spec,42.0)*.055;
          }else if(material>5.5&&material<6.5){
            // Satin metal picks up a soft band of window light above the horizon.
            float ry=reflect(-viewDir,n).y;
            vec3 room=mix(vec3(.22,.20,.18),vec3(.74,.81,.88),smoothstep(-.25,.35,ry));
            room+=vec3(.21,.22,.23)*(1.0-smoothstep(.02,.18,abs(ry-.24)));
            lit=mix(lit,room*mix(albedo,vec3(1.),.24+.58*edge*edge),.46+.28*edge);
            lit+=vec3(1.,.96,.9)*pow(spec,56.)*.22*direct;
          }else if(material>3.5&&material<4.5){
            // Fibres scatter most strongly at grazing angles, without a hard glint.
            lit+=mix(albedo,vec3(.94,.96,1.),.52)*edge*edge*(.045+.085*direct+.035*sky);
          }else{
            float gloss=material>3.5?.012:.033;
            float exponent=material>3.5?10.0:22.0;
            if(material>.5&&material<2.5){
              // Varnish and polished stone reflect more sky across shallow angles.
              float finish=clamp(.55+grain*1.3,0.,1.);
              float stone=step(1.5,material);
              exponent=24.+finish*34.+stone*14.;
              gloss=.037+.072*finish+.024*stone;
              lit=mix(lit,vec3(.74,.81,.88),sky*edge*edge*(.065+.12*finish));
            }else if(material>2.5&&material<3.5){
              gloss=.014;
              exponent=9.;
            }
            lit+=vec3(1.0,.94,.86)*pow(spec,exponent)*gloss*direct;
          }
          if(vC.a>18.5){
            float sheen=pow(max(0.,1.-abs(n.y-.48)),6.);
            lit+=vec3(.09,.074,.058)*sheen*(.25+.75*direct)+.025*edge*edge;
          }else if(vC.a>17.5){
            // Soft warm fill in shadow and a broad highlight on curved skin.
            lit=mix(lit,albedo*vec3(1.02,.94,.91),.22);
            lit+=vec3(.078,.049,.036)*pow(spec,12.)+.045*albedo*edge;
          }else if(vC.a>16.5){
            lit+=vec3(.12,.102,.085)*pow(spec,26.)*(.4+.6*direct);
          }else if(material>8.5)lit=mix(lit,albedo,.40);
          gl_FragColor=vec4(clamp(lit*uLight,0.,1.),1.);
        }
      `;
      const compile=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const message=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(message);}return s;};
      const shaders=[];
      try {
        shaders.push(compile(gl.VERTEX_SHADER,vertex),compile(gl.FRAGMENT_SHADER,fragment));
        this.program=gl.createProgram();shaders.forEach(s=>gl.attachShader(this.program,s));gl.linkProgram(this.program);
        if(!gl.getProgramParameter(this.program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(this.program));
      } finally {shaders.forEach(s=>gl.deleteShader(s));}
      this.loc={p:gl.getAttribLocation(this.program,"aP"),n:gl.getAttribLocation(this.program,"aN"),c:gl.getAttribLocation(this.program,"aC"),m:gl.getUniformLocation(this.program,"uM"),offset:gl.getUniformLocation(this.program,"uOffset"),yaw:gl.getUniformLocation(this.program,"uYaw"),light:gl.getUniformLocation(this.program,"uLight"),eye:gl.getUniformLocation(this.program,"uEye"),atrium:gl.getUniformLocation(this.program,"uAtriumMask"),atriumRect:gl.getUniformLocation(this.program,"uAtrium"),roofGlass:gl.getUniformLocation(this.program,"uRoofGlass"),atlas:gl.getUniformLocation(this.program,"uMaterialAtlas"),atlasReady:gl.getUniformLocation(this.program,"uMaterialReady"),pixelArt:gl.getUniformLocation(this.program,"uPixelArt")};
      gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
      this.meshes=[];this.people.clear();this.staticMeshes=[];this.firstPersonShells=[];this.exteriorMesh=null;this.armMesh=null;this.contactMesh=null;this.signature="";
      this.skyMesh=null;
      this.loadMaterialAtlas();
    }
    loadMaterialAtlas() {
      const gl=this.gl,texture=gl.createTexture();
      this.atlasTexture=texture;
      this.atlasReady=false;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,1,1,0,gl.RGB,gl.UNSIGNED_BYTE,new Uint8Array([138,138,138]));
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      const cached=this.atlasImage,image=cached||new Image();
      this.atlasImage=image;
      const upload=()=>{
        if(this.disposed||gl.isContextLost()||this.atlasTexture!==texture||!image.naturalWidth)return;
        try {
          const w=image.naturalWidth,h=image.naturalHeight;
          if(w!==1024||h!==1024||w>gl.getParameter(gl.MAX_TEXTURE_SIZE))return;
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D,texture);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,image);
          // This versioned atlas is POT; fallback remains complete without mips.
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
          this.atlasReady=true;
          this.request();
        } catch (_) { /* Missing/unreadable asset leaves the neutral fallback. */ }
      };
      if(image.complete&&image.naturalWidth)upload();
      else image.addEventListener("load",upload,{once:true,signal:this.abort.signal});
      if(!cached){
        image.crossOrigin="anonymous";
        image.src=materialAtlasUrl;
      }
    }
    upload(geometry, previous, dynamic=false) {
      const gl=this.gl,mesh=previous||{buffers:[gl.createBuffer(),gl.createBuffer(),gl.createBuffer()]};
      if(!previous)this.meshes.push(mesh);
      for(const [i,key] of ["p","n","c"].entries()){gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffers[i]);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(geometry[key]),dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);}
      mesh.count=geometry.p.length/3;return mesh;
    }
    material(id,fn) {
      const saved=this.materialId;this.materialId=MATERIAL[id]||0;
      try{return fn();}finally{this.materialId=saved;}
    }
    deleteMesh(mesh) {if(!mesh)return;mesh.buffers.forEach(b=>this.gl.deleteBuffer(b));this.meshes=this.meshes.filter(m=>m!==mesh);}
        quad(a,b,c,d,col,normal,arr){for(const p of [a,b,c,a,c,d]){arr.p.push(...p);arr.n.push(...normal);arr.c.push(...col,this.materialId||0);}}
    smoothQuad(a,b,c,d,col,arr){for(const v of [a,b,c,a,c,d]){arr.p.push(...v.p);arr.n.push(...v.n);arr.c.push(...col,this.materialId||0);}}
    box(arr,x,y,z,w,h,d,col){const x0=x-w/2,x1=x+w/2,y0=y-h/2,y1=y+h/2,z0=z-d/2,z1=z+d/2,q=(a,b,c,e,n)=>this.quad(a,b,c,e,col,n,arr);q([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],[0,0,1]);q([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],[0,0,-1]);q([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],[-1,0,0]);q([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[1,0,0]);q([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],[0,1,0]);q([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],[0,-1,0]);}
    sphere(arr,x,y,z,rx,ry,rz,col,seg=9,rings=6){
      if(this.pixelArt)return this.box(arr,x,y,z,rx*1.78,ry*1.85,rz*1.78,col);
      for(let j=0;j<rings;j++)for(let i=0;i<seg;i++){const at=(u,v)=>{const t=v*Math.PI,a=u*Math.PI*2,n=[Math.sin(t)*Math.cos(a),Math.cos(t),Math.sin(t)*Math.sin(a)];return{p:[x+n[0]*rx,y+n[1]*ry,z+n[2]*rz],n};};this.smoothQuad(at(i/seg,j/rings),at((i+1)/seg,j/rings),at((i+1)/seg,(j+1)/rings),at(i/seg,(j+1)/rings),col,arr);}}
    cylinder(arr,a,b,r,col,seg=8){
      if(this.pixelArt){
        const delta=sub(b,a),size=delta.map(Math.abs),major=size.indexOf(Math.max(...size));
        const steps=Math.min(12,Math.max(1,Math.ceil(Math.max(...size.filter((_,i)=>i!==major))/Math.max(.08,1.5*r))));
        const dims=size.map((v,i)=>i===major?v/steps:2*r);
        for(let i=0;i<steps;i++)this.box(arr,...add(a,mul(delta,(i+.5)/steps)),...dims,col);
        return;
      }
      const axis=norm(sub(b,a)),ref=Math.abs(axis[1])>.92?[1,0,0]:[0,1,0],u=norm(cross(axis,ref)),v=norm(cross(axis,u));for(let i=0;i<seg;i++){const at=t=>add(a,add(mul(u,Math.cos(t)*r),mul(v,Math.sin(t)*r))),p=at(i*2*Math.PI/seg),q=at((i+1)*2*Math.PI/seg),n=norm(add(norm(sub(p,a)),norm(sub(q,a))));this.quad(p,q,add(q,sub(b,a)),add(p,sub(b,a)),col,n,arr);this.quad(a,q,p,a,col,mul(axis,-1),arr);this.quad(b,add(p,sub(b,a)),add(q,sub(b,a)),b,col,axis,arr);}}

    seatPosition(seat, layout=this.previewLayout||this.state.layout) {
      return seatWorld(layout[seat],seat);
    }
    walkable(x,z,y) {return campusWalkable(x,z,y,this.previewLayout||this.state?.layout);}
    stairFloor([x,y,z]) {
      if(Math.abs(x-3)>.55||z<14.5||z>20.1)return null;
      for(let i=0;i<FLOOR_Y.length-1;i++)if(y>FLOOR_Y[i]+.06&&y<FLOOR_Y[i+1]-.06)return i;
      return null;
    }
    activeFloor() {
      const follow=this.followId&&this.positions[this.followId];
      if(this.followId==="chairman"&&follow){const flight=this.stairFloor(follow);if(flight!==null)return flight;}
      if(floorTargets[this.focusScene])return floorTargets[this.focusScene].floor;
      return follow?floorIndex(follow[1]):this.focusScene==="overview"?0:floorIndex((sceneTargets[this.focusScene]||sceneTargets.overview)[1]);
    }
    shadow(a,x,z,rx,rz,base=0,opacity=.24) {
      // A radial alpha fan, not an opaque painted patch or a shadow-map pass.
      this.material("shadow",()=>{
        for(let i=0;i<12;i++){
          const angle=i*Math.PI/6,next=(i+1)*Math.PI/6;
          for(const [vx,vz,alpha] of [[x,z,opacity],[x+Math.cos(angle)*rx,z+Math.sin(angle)*rz,0],[x+Math.cos(next)*rx,z+Math.sin(next)*rz,0]]){
            a.p.push(vx,base,vz);a.n.push(0,1,0);a.c.push(alpha,0,0,MATERIAL.shadow);
          }
        }
      });
    }
    plant(a,x,z,scale=1) {
      const p=this.palette;this.shadow(a,x,z,.34*scale,.30*scale,.055);
      this.cylinder(a,[x,.05,z],[x,.39*scale,z],.19*scale,p.surface,12);
      this.cylinder(a,[x,.38*scale,z],[x,.91*scale,z],.035*scale,p.edge,8);
      for(let i=0;i<6;i++){const t=i*2.4,y=(.65+i*.07)*scale;this.sphere(a,x+Math.cos(t)*.18*scale,y,z+Math.sin(t)*.17*scale,.2*scale,.11*scale,.16*scale,mix(p.plant,p.surface,(i%3)*.08),10,6);}
    }
    room(floor) {
      const a=empty(),p=this.palette,dark=mix(p.edge,[0,0,0],.45),wood=mix(p.desk,p.surface,.25);
      buildCampusFloor(this,a,floor);
      details.buildDetails?.(this,a,floor);
      if(floor===0)this.shadow(a,22,37.78,3.35,1.07,FLOOR_Y[floor]+.056,.20);
      if(floor===2){
        this.shadow(a,27,3.49,3.48,1.16,FLOOR_Y[floor]+.053,.27);
        this.shadow(a,9,4.58,3.87,.79,FLOOR_Y[floor]+.062,.17);
      }
      for(const seat of Object.keys(this.state.layout)){
        if(seatMap(seat).floor!==floor)continue;
        const [x,y,z]=this.seatPosition(seat);
        this.shadow(a,x+.18,z+.42*seatFacing(seat)-.1,1.12,1.12,y+.051,.27);
        const start=a.p.length;
        const powder=mix(dark,[.13,.15,.16],.48), chrome=[.34,.37,.38];
        // Workstation occupies the same collision envelope: lean hardwood
        // top, real monitor aspect ratio and adjustable seating hardware.
        this.material("wood",()=>{
          this.box(a,x,1.036,z,1.48,.085,.87,wood);
          this.box(a,x,1.0,z+.421,1.45,.035,.028,mix(wood,p.surface,.16));
        });
        this.material("metal",()=>{
          this.box(a,x,.916,z,1.35,.062,.72,powder);
          for(const dx of [-.61,.61])for(const dz of [-.29,.29]){
            this.box(a,x+dx,.474,z+dz,.058,.902,.058,powder);
            this.box(a,x+dx,.034,z+dz,.075,.049,.074,dark);
          }
        });
        this.box(a,x,.745,z-.386,1.09,.16,.027,mix(powder,wood,.18));
        const owner=this.state.employees.find(e=>e.seat_id===seat),on=owner&&!['off','break','away'].includes(owner.status)&&this.state.lights_on;
        this.box(a,x,1.431,z-.18,.675,.383,.06,powder);
        this.material(on?"screen":"glass",()=>this.box(a,x,1.443,z-.146,.625,.336,.014,on?mix(dark,p.window,.48):mix(dark,p.window,.075)));
        if(on){
          this.box(a,x-.139,1.493,z-.137,.22,.088,.006,mix(p.window,p.surface,.44));
          this.box(a,x+.148,1.476,z-.137,.22,.055,.006,mix(p.window,p.surface,.22));
          for(let j=0;j<4;j++)this.box(a,x-.10,1.409-j*.023,z-.137,.29-j*.033,.006,.006,mix(p.window,p.surface,.24));
        }
        this.box(a,x,1.233,z-.18,.06,.18,.084,powder);
        this.box(a,x,1.088,z-.145,.267,.022,.194,powder);
        this.box(a,x-.05,1.096,z+.24,.445,.025,.15,powder);
        const keys=mix(powder,p.surface,.19),keyY=1.114;
        for(let j=0;j<4;j++)for(let k=0;k<12;k++){
          const kx=x-.260+k*.035,kz=z+.1815+j*.029;
          this.quad([kx,keyY,kz+.021],[kx+.026,keyY,kz+.021],[kx+.026,keyY,kz],[kx,keyY,kz],keys,[0,1,0],a);
        }
        this.sphere(a,x+.35,1.106,z+.23,.052,.026,.075,powder,10,5);
        const cz=z+.85;
        const upholstery=mix(p.plant,[.22,.25,.23],.53);
        const cushion=(cy,centerZ,w,h,t,seat,col)=>{
          const outline=[[-.36,-.5],[.36,-.5],[.5,-.36],[.5,.36],[.36,.5],[-.36,.5],[-.5,.36],[-.5,-.36]];
          const edge=(i,depth)=>{const [u,v]=outline[i%8];return seat?[x+u*w,cy+depth*t,centerZ-v*h]:[x+u*w,cy+v*h,centerZ+depth*t];};
          const front=seat?[0,1,0]:[0,0,1],back=front.map(c=>-c);
          const center=d=>seat?[x,cy+d*t,centerZ]:[x,cy,centerZ+d*t];
          for(let i=0;i<8;i++){
            const l=edge(i,.5),r=edge(i+1,.5),lb=edge(i,-.5),rb=edge(i+1,-.5);
            for(const [normal,verts] of [[front,[center(.5),l,r]],[back,[center(-.5),rb,lb]]]){
              for(const v of verts){a.p.push(...v);a.n.push(...normal);a.c.push(...col,this.materialId||0);}
            }
            this.quad(l,lb,rb,r,mix(col,powder,.21),norm(cross(sub(lb,l),sub(r,l))),a);
          }
        };
        this.material("fabric",()=>{
          cushion(.594,cz,.55,.49,.116,true,upholstery);
          cushion(.835,cz+.235,.50,.47,.102,false,mix(upholstery,p.surface,.10));
        });
        this.material("metal",()=>{
          this.cylinder(a,[x,.50,cz],[x,.714,cz+.264],.045,powder,10);
          for(const edge of [-1,1]){
            const arm=x+.292*edge;
            this.box(a,arm,.645,cz+.05,.044,.187,.048,powder);
            this.box(a,arm,.746,cz+.02,.063,.047,.251,powder);
          }
          this.cylinder(a,[x,.13,cz],[x,.48,cz],.056,chrome,7);
          for(let k=0;k<5;k++){
            const t=k*Math.PI*2/5,wx=x+Math.cos(t)*.29,wz=cz+Math.sin(t)*.29;
            this.cylinder(a,[x,.132,cz],[wx,.095,wz],.032,powder,7);
            this.box(a,wx,.048,wz,.058,.084,.077,dark);
          }
        });
        const index=Number(seat.split("-").pop())||0;
        if(index%4===1){
          this.box(a,x-.55,1.097,z+.14,.22,.021,.27,p.surface);
          this.box(a,x-.56,1.111,z+.14,.10,.005,.006,p.edge);
        }else if(index%4===2){
          this.material("metal",()=>this.cylinder(a,[x-.58,1.08,z-.25],[x-.58,1.32,z-.25],.042,mix(p.accent,dark,.28),10));
        }else if(index%4===3){
          this.box(a,x-.51,1.098,z+.06,.22,.033,.15,dark);
          this.box(a,x-.51,1.116,z+.06,.19,.004,.122,mix(dark,p.window,.18));
        }
        this.box(a,x+.66,1.1,z-.22,.17,.04,.17,dark);this.cylinder(a,[x+.66,1.12,z-.22],[x+.66,1.39,z-.22],.02,dark,7);
        this.sphere(a,x+.66,1.42,z-.22,.12,.065,.12,on?p.lamp:p.edge);
        this.decoration(a,seat,this.state.decorations[seat]);
        const flipped=seatFacing(seat)<0;
        for(let i=start;i<a.p.length;i+=3){
          a.p[i+1]+=y;
          if(flipped){a.p[i]=2*x-a.p[i];a.p[i+2]=2*z-a.p[i+2];a.n[i]*=-1;a.n[i+2]*=-1;}
        }
      }
      if(floor===0&&this.theme.style==="festival")for(let i=0;i<8;i++){
        const x=-15+i*2.1;
        this.cylinder(a,[x,2.97,-11.4],[x,2.55,-11.4],.018,p.lamp,6);
        this.sphere(a,x,2.47,-11.4,.16,.22,.16,p.accent,10,7);
        this.box(a,x,2.23,-11.4,.018,.13,.018,p.lamp);
      }
      if(floor===0&&this.theme.style==="neon")this.box(a,-6.5,2.92,-11.83,18.5,.055,.055,p.accent);
      return a;
    }
    decoration(a,seat,key) {
      const [x,,z]=this.seatPosition(seat),y=1.11,p=this.palette,dx=x-.61;
      if(key==="plant"){this.cylinder(a,[dx,y,z+.15],[dx,y+.19,z+.15],.09,p.surface,10);this.sphere(a,dx-.06,y+.26,z+.15,.1,.1,.09,p.plant);this.sphere(a,dx+.055,y+.32,z+.15,.1,.11,.09,p.plant);}
      if(key==="coffee"){this.cylinder(a,[dx,y,z+.15],[dx,y+.17,z+.15],.08,p.surface,12);this.sphere(a,dx,y+.17,z+.15,.065,.009,.065,p.edge);this.cylinder(a,[dx+.08,y+.04,z+.15],[dx+.08,y+.13,z+.15],.035,p.surface);}
      if(key==="book"){this.box(a,dx,y+.055,z+.12,.31,.1,.25,p.accent);this.box(a,dx+.015,y+.12,z+.12,.28,.045,.23,p.surface);}
      if(key==="lantern"){this.sphere(a,dx,y+.2,z+.12,.14,.17,.14,p.accent,10,7);this.box(a,dx,y+.38,z+.12,.18,.035,.18,p.lamp);this.box(a,dx,y+.02,z+.12,.18,.035,.18,p.lamp);}
      if(key==="photo"){this.box(a,dx,y+.16,z+.05,.26,.31,.07,p.lamp);this.box(a,dx,y+.16,z+.091,.2,.24,.02,p.window);}
      if(key==="cake"){this.cylinder(a,[dx,y,z+.15],[dx,y+.16,z+.15],.14,p.surface,12);this.sphere(a,dx,y+.19,z+.15,.14,.05,.14,p.accent);}
      if(key==="robot"){this.box(a,dx,y+.13,z+.13,.25,.23,.2,p.window);this.sphere(a,dx,y+.34,z+.13,.17,.15,.16,p.surface,10,7);this.sphere(a,dx-.06,y+.35,z+.27,.025,.03,.018,p.accent,7,4);this.sphere(a,dx+.06,y+.35,z+.27,.025,.03,.018,p.accent,7,4);this.cylinder(a,[dx,y+.47,z+.13],[dx,y+.56,z+.13],.018,p.edge,6);this.sphere(a,dx,y+.58,z+.13,.04,.04,.04,p.lamp,7,4);}
      if(key==="plush"){this.sphere(a,dx,y+.15,z+.14,.15,.12,.13,p.accent,10,7);this.sphere(a,dx,y+.34,z+.14,.17,.16,.15,mix(p.accent,p.surface,.25),10,7);for(const side of [-1,1]){this.sphere(a,dx+side*.13,y+.47,z+.13,.065,.07,.065,p.accent,8,5);this.sphere(a,dx+side*.06,y+.36,z+.27,.018,.023,.015,p.edge,6,4);}}
      if(key==="pencil_cup"){this.cylinder(a,[dx,y,z+.14],[dx,y+.2,z+.14],.105,p.surface,10);for(let i=0;i<4;i++){const px=dx-.06+i*.04,pz=z+.14+(i%2)*.035;this.cylinder(a,[px,y+.16,pz],[px,y+.35+(i%3)*.035,pz],.012,[p.accent,p.lamp,p.plant,p.window][i],6);}}
      if(key==="clock"){this.box(a,dx,y+.05,z+.13,.24,.07,.12,p.edge);this.cylinder(a,[dx,y+.31,z+.09],[dx,y+.31,z+.14],.16,p.surface,12);this.cylinder(a,[dx,y+.31,z+.141],[dx,y+.31,z+.16],.12,p.lamp,12);this.box(a,dx,y+.34,z+.18,.014,.08,.012,p.edge);this.box(a,dx+.035,y+.31,z+.18,.07,.014,.012,p.edge);}
      if(key==="trophy"){this.box(a,dx,y+.035,z+.14,.24,.055,.19,p.edge);this.cylinder(a,[dx,y+.07,z+.14],[dx,y+.14,z+.14],.045,p.lamp,8);this.cylinder(a,[dx,y+.14,z+.14],[dx,y+.35,z+.14],.13,p.lamp,10);this.sphere(a,dx,y+.28,z+.14,.13,.1,.13,p.lamp,10,7);for(const side of [-1,1])this.cylinder(a,[dx+side*.1,y+.3,z+.14],[dx+side*.2,y+.23,z+.14],.025,p.lamp,7);}
      if(key==="snacks"){this.box(a,dx,y+.04,z+.14,.32,.08,.25,p.surface);this.box(a,dx,y+.09,z+.14,.27,.025,.2,p.accent);for(let i=0;i<3;i++)this.sphere(a,dx-.08+i*.08,y+.17,z+.13,.045,.045,.045,[p.lamp,p.plant,p.accent][i],7,4);}
    }
    wardrobe(person,index) {
      const chairman=person.id==="chairman";
      const skins=[[.91,.70,.55],[.68,.45,.33],[.83,.60,.43],[.57,.36,.28]];
      const hair=[[.12,.087,.073],[.18,.13,.09],[.09,.08,.08],[.23,.18,.14]];
      return {chairman, skin:skins[index%skins.length],hair:hair[index%hair.length],
        jacket:chairman?[.18,.22,.28]:mix(color(person.color,"#60758a"),[.42,.46,.5],.28),
        trousers:chairman?[.14,.17,.21]:[.24,.27,.30]};
    }
    personMesh(person,index) {
      const a=empty(),{chairman,skin,hair,jacket,trousers}=this.wardrobe(person,index);
      if(this.pixelArt){
        const cube=(x,y,z,w,h,d,c)=>this.box(a,x,y,z,w,h,d,c);
        const white=[.98,.96,.90],ink=[.09,.10,.15];
        cube(0,1.055,0,.39,.56,.26,jacket);
        cube(0,.81,0,.40,.09,.27,trousers);
        cube(0,1.26,-.134,.16,.15,.014,white);
        cube(0,1.17,-.146,.06,.25,.018,chairman?[.78,.19,.14]:trousers);
        cube(0,1.54,0,.44,.43,.44,skin);
        cube(0,1.76,0,.46,.12,.46,hair);
        cube(0,1.58,.20,.46,.30,.08,hair);
        cube(index%2?.115:-.115,1.68,-.215,.22,.085,.05,hair);
        for(const side of [-1,1]){
          cube(.208*side,1.64,.035,.05,.17,.34,hair);
          cube(.103*side,1.55,-.225,.085,.052,.016,white);
          cube(.087*side,1.55,-.238,.044,.055,.014,ink);
          cube(.103*side,1.616,-.227,.095,.022,.016,hair);
          cube(.23*side,1.52,0,.04,.095,.09,skin);
          if(chairman)cube(.105*side,1.59,-.25,.18,.018,.023,ink);
        }
        cube(0,1.424,-.224,.094,.023,.016,[.52,.24,.18]);
        return this.upload(a);
      }
      // Model faces -Z. Keep adult proportions instead of scaling up the head to identify roles.
      // Elliptical cross sections [height, width radius, depth radius, depth offset].
      // Derive the normals from adjacent rings so the jaw and shoulders taper smoothly.
      const profile=(rings,col)=>{
        const rows=rings.map(([y,w,d,z],i)=>{
          const lo=rings[Math.max(0,i-1)],hi=rings[Math.min(rings.length-1,i+1)];
          return Array.from({length:16},(_,k)=>{
            const angle=k*Math.PI/8,x=Math.sin(angle),f=-Math.cos(angle);
            const tangent=[-w*f,0,d*x],rise=[x*(hi[1]-lo[1]),hi[0]-lo[0],f*(hi[2]-lo[2])+hi[3]-lo[3]];
            return {p:[w*x,y,z+d*f],n:norm(cross(rise,tangent))};
          });
        });
        for(let i=1;i<rows.length;i++)for(let k=0;k<16;k++){
          const next=(k+1)%16;
          this.smoothQuad(rows[i-1][k],rows[i][k],rows[i][next],rows[i-1][next],col,a);
        }
      };
      this.material("fabric",()=>{
        this.sphere(a,0,.85,.015,.175,.14,.119,trousers,10,7);
        profile([[.825,.17,.113,.008],[.85,.181,.122,.006],[1.01,.158,.108,.005],
          [1.16,.193,.126,.003],[1.24,.222,.119,.009],[1.285,.208,.094,.013],
          [1.33,.084,.07,.006],[1.335,.05,.05,0]],jacket);
        for(const side of [-1,1]){
          this.sphere(a,side*.199,1.228,0,.066,.064,.076,jacket,10,6);
          this.quad([side*.04,1.267,-.123],[side*.083,1.317,-.069],[side*.05,1.355,-.043],
            [0,1.337,-.064],[.89,.88,.84],[side*.3,.42,-.86],a);
        }
      });
      this.material("skin",()=>{
        this.cylinder(a,[0,1.29,.003],[0,1.466,.003],.053,mix(skin,[.38,.18,.12],.14),10);
        profile([[1.406,.013,.023,-.067],[1.419,.044,.058,-.041],[1.449,.073,.082,-.017],
          [1.502,.092,.102,.002],[1.536,.091,.102,.005],[1.582,.092,.106,.004],
          [1.626,.082,.089,.012],[1.657,.045,.047,.014]],skin);
      });
      // Off-centre part and crown, with a longer cut for some employees.
      const part=index%2?-1:1;
      this.material("hair",()=>{
        this.sphere(a,0,1.606,.02,.101,.072,.111,hair,14,8);
        this.sphere(a,0,1.557,.071,.095,.105,.054,hair,12,8);
        this.sphere(a,part*.024,1.623,-.058,.08,.047,.057,mix(hair,[.49,.37,.27],.15),12,6);
        if(!chairman&&index%3===1)this.sphere(a,0,1.459,.092,.108,.158,.059,hair,10,7);
      });
      for(const side of [-1,1]){
        const x=side*.035;
        this.material("skin",()=>this.sphere(a,side*.091,1.501,.003,.015,.031,.019,mix(skin,[.72,.29,.21],.15),8,5));
        this.material("hair",()=>this.sphere(a,side*.087,1.567,.002,.014,.058,.052,hair,8,5));
        this.sphere(a,x,1.529,-.09,.018,.007,.008,[.82,.79,.74],8,5);
        this.sphere(a,x,1.529,-.097,.006,.006,.003,[.15,.12,.10],8,5);
        this.sphere(a,x-.002,1.531,-.1,.0015,.0015,.001,[.97,.95,.9],5,3);
        this.material("hair",()=>this.sphere(a,x,1.546,-.093,.019,.0035,.005,hair,8,4));
      }
      this.material("skin",()=>{
        this.sphere(a,0,1.508,-.098,.011,.028,.015,skin,8,6);
        this.sphere(a,0,1.491,-.107,.014,.011,.014,mix(skin,[.8,.4,.3],.14),8,5);
      });
      this.sphere(a,0,1.462,-.1,.022,.005,.006,mix(skin,[.45,.16,.15],.52),10,4);
      if(chairman){
        const shirt=[.85,.86,.83],lapel=mix(jacket,[.59,.61,.63],.15);
        this.material("fabric",()=>{
          for(const s of [-1,1]){
            const n=[s*.22,.16,-.96];
            this.quad([0,1.335,-.069],[s*.075,1.31,-.084],[s*.044,1.23,-.124],[0,1.225,-.13],shirt,n,a);
            this.quad([0,1.225,-.13],[s*.044,1.23,-.124],[s*.009,1.105,-.124],[0,1.1,-.126],shirt,n,a);
            this.quad([s*.08,1.318,-.075],[s*.126,1.265,-.096],[s*.084,1.246,-.115],[s*.045,1.245,-.125],lapel,n,a);
            this.quad([s*.045,1.245,-.125],[s*.11,1.246,-.108],[s*.012,1.085,-.123],[0,1.082,-.129],lapel,n,a);
          }
          const silk=[.49,.19,.18],front=[0,.14,-.99];
          this.quad([-.022,1.326,-.085],[.022,1.326,-.085],[.011,1.291,-.114],[-.011,1.291,-.114],silk,front,a);
          this.quad([-.011,1.291,-.114],[.011,1.291,-.114],[.016,1.215,-.135],[-.016,1.215,-.135],silk,front,a);
          this.quad([-.016,1.215,-.135],[.016,1.215,-.135],[.007,1.11,-.13],[-.007,1.11,-.13],silk,front,a);
        });
        this.box(a,-.145,1.224,-.10,.055,.012,.013,[.73,.65,.45]);
      }else this.box(a,-.103,1.224,-.113,.049,.021,.01,this.palette.surface);
      return this.upload(a);
    }
    actorList() {
      const actors=Array.isArray(this.state?.employees)?this.state.employees.slice():[];
      const chairman=this.state?.chairman;
      if(chairman&&typeof chairman==="object") {
        const rawScene=chairman.scene_id||chairman.scene||"chairman-office";
        const sceneId=scenePoints[rawScene]?rawScene:(persistedSceneToView[rawScene]||"f3-chairman");
        actors.push({id:"chairman",name:chairman.name||"虚拟董事长",title:chairman.title||"董事长",color:chairman.color||"#b8894e",status:chairman.status||"idle",current_task:chairman.current_task||"巡视公司",scene_id:sceneId,scene:chairman.scene||chairman.scene_id,position:chairman.position,floor:chairman.floor,scene_route:chairman.scene_route});
      }
      return actors;
    }
    sceneForPosition(pos) {
      const [x,y,z]=pos,floor=this.stairFloor(pos)??floorIndex(y);
      for(const [id,{floor:f,rect:[x0,x1,z0,z1]}] of Object.entries(ROOM_PLAN)){
        if(f===floor&&x>=x0&&x<=x1&&z>=z0&&z<=z1)return id;
      }
      let best="f2-open",distance=Infinity;
      for(const [scene,point] of Object.entries(scenePoints)){
        if(ROOM_PLAN[scene].floor!==floor)continue;
        const d=Math.hypot(x-point[0],z-point[2]);
        if(d<distance){distance=d;best=scene;}
      }
      return best;
    }
    destination(person,index) {
      if(Array.isArray(person.scene_route)&&person.scene_route.length){
        const route=person.scene_route.map(scene=>persistedSceneToView[scene]||scene).filter(scene=>scenePoints[scene]);
        if(route.length){
          const start=Date.parse(person.route_started_at)||Date.now(),duration=Math.max(12,Number(person.route_loop_seconds)||36),segments=Math.max(1,route.length-1);
          const progress=((Date.now()-start)/1000%duration+duration)%duration/duration*segments,segment=Math.min(segments-1,Math.floor(progress)),blend=progress-segment;
          const fromId=route[segment],toId=route[Math.min(segment+1,route.length-1)];
          const from=scenePoints[fromId],to=scenePoints[toId],key=fromId+"→"+toId;
          this.patrolPaths??=new Map();
          if(!this.patrolPaths.has(key))this.patrolPaths.set(key,this.chairmanTravelPath(from,to));
          const path=this.patrolPaths.get(key);
          if(!path)return from;
          const lengths=path.slice(1).map((p,i)=>Math.hypot(...sub(p,path[i])));
          let remaining=blend*lengths.reduce((a,b)=>a+b,0);
          for(const [i,len] of lengths.entries()){
            if(remaining<=len)return add(path[i],mul(sub(path[i+1],path[i]),len?remaining/len:1));
            remaining-=len;
          }
          return to;
        }
      }
      if(person.id==="chairman") {
        return chairmanWorldPosition(person);
      }
      if(person.status==="meeting"){
        const group=this.state.employees.filter(e=>e.status==="meeting"),i=group.findIndex(e=>e.id===person.id);
        return this.roomSpot("f2-internal-meeting",i);
      }
      if(person.status==="break")return this.roomSpot("f1-lounge",index);
      const pos=this.seatPosition(person.seat_id);return[pos[0],pos[1],pos[2]+.72*seatFacing(person.seat_id)];
    }
    rememberChairmanPosition() {
      if(!this.chairmanWalkPosition) return;
      try {
        const data=JSON.stringify({route:this.chairmanTravelKey,point:this.chairmanWalkPosition});
        if(data!==this.chairmanStoredPosition) {
          sessionStorage.setItem("astrbot-chairman-walk-v2:"+location.pathname,data);
          this.chairmanStoredPosition=data;
        }
      } catch (_) { /* Browser privacy settings may disable storage for this panel. */ }
    }
    restoreChairmanPosition() {
      try {
        const item=JSON.parse(sessionStorage.getItem("astrbot-chairman-walk-v2:"+location.pathname));
        const point=item?.point;
        if(item?.route===this.chairmanTravelKey&&Array.isArray(point)&&point.length===3&&
           point.every(Number.isFinite)&&FLOOR_Y.some(y=>Math.abs(point[1]-y)<.01)&&
           this.walkable(point[0],point[2],point[1])) this.chairmanWalkPosition=point;
      } catch (_) { /* Reloading still works without storage. */ }
    }
    updateCameraLabel() {
      const label=this.firstPerson?
        "董事长第一人称。拖动视角，Q/E 左右转，R/F 抬头低头；WASD 或方向键走动。":
        this.chairmanDriving?
        "正在操控董事长。WASD 或方向键走动，Enter 发言，Esc 退出。":
        "3D 办公室。拖动旋转，滚轮或双指缩放；方向键旋转，Home 重置。装修时拖动工位。";
      this.canvas.setAttribute("aria-label",label);
    }
    setFirstPerson(enabled) {
      enabled=Boolean(enabled);
      if(enabled&&(this.lost||this.editing||!this.state?.chairman))return false;
      if(this.firstPerson===enabled)return true;
      this.drag=null;this.pointers.clear();
      if(enabled){
        this.setFollow("chairman");
        const pose=this.gaits.get("chairman");
        this.firstPersonYaw=pose?.yaw??0;this.firstPersonPitch=0;this.firstPersonFov=66;
      }else if(this.positions.chairman){
        const [x,y,z]=this.positions.chairman;
        this.target=[x,y+.68,z];
      }
      this.firstPerson=enabled;
      this.root.classList.toggle("first-person-3d",enabled);
      if(enabled&&this.labels.has("chairman"))this.labels.get("chairman").hidden=true;
      this.updateCameraLabel();this.callbacks.onFirstPersonChange?.(enabled);this.request();return true;
    }
    setChairmanDriving(enabled) {
      if(!enabled) this.rememberChairmanPosition();
      if(enabled)this.stopChairmanTour();
      this.chairmanDriving=Boolean(enabled);
      this.chairmanInput=[0,0]; this.chairmanStep=null;
      this.updateCameraLabel();
      this.request();
    }
    setChairmanInput(x,z) {
      this.chairmanInput=this.chairmanDriving?[x,z]:[0,0];
      if(!x&&!z) this.rememberChairmanPosition();
      this.request();
    }
    stepChairman(x,z) {
      if(!this.chairmanDriving) return;
      this.chairmanStep=[x,z]; this.request();
    }
    applyChairmanInput(from,dt) {
      const input=this.chairmanStep||this.chairmanInput||[0,0], magnitude=Math.hypot(...input);
      const distance=this.chairmanStep ? .26 : dt*1.85;
      this.chairmanStep=null;
      if(!magnitude) return from;
      const heading=this.firstPerson?this.firstPersonYaw:this.theta;
      const [x,y,z]=from, cos=Math.cos(heading), sin=Math.sin(heading);
      const dx=(input[0]*cos+input[1]*sin)*distance/magnitude;
      const dz=(-input[0]*sin+input[1]*cos)*distance/magnitude;
      const here=floorIndex(y), oldFlight=this.manualStair;
      if(!oldFlight&&FLOOR_Y.some(level=>Math.abs(level-y)<.01)&&Math.abs(x-3)<.72){
        if(here<FLOOR_Y.length-1&&Math.abs(z-20)<.42&&dz<-.01)this.manualStair={floor:here,t:0};
        else if(here>0&&Math.abs(z-14.6)<.42&&dz>.01)this.manualStair={floor:here-1,t:1};
      }
      if(this.manualStair){
        const flight=this.manualStair,t=clamp(flight.t-dz/5.4,0,1),floor=flight.floor;
        flight.t=t;
        if(t<.0001||t>.9999)this.manualStair=null;
        return [3,FLOOR_Y[floor]+(FLOOR_Y[floor+1]-FLOOR_Y[floor])*t,20-5.4*t];
      }
      const walkable=(nextX,nextZ)=>typeof this.walkable==="function"&&this.walkable(nextX,nextZ,y);
      // Resolve diagonal contact axis by axis so the avatar can slide along walls.
      const nextX=walkable(x+dx,z)?x+dx:x;
      return [nextX,y,walkable(nextX,z+dz)?z+dz:z];
    }
    chairmanFloorPath(from,to) {
      const y=to[1];
      const clear=(a,b)=>{
        const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/.2));
        for(let i=1;i<=n;i++) if(!this.walkable(a[0]+(b[0]-a[0])*i/n,a[2]+(b[2]-a[2])*i/n,y)) return false;
        return true;
      };
      if(clear(from,to)) return [from,to];

      // Search a compact grid only when the direct segment meets a solid object.
      // Doorways are much wider than the grid spacing, and each step is checked.
      const spacing=.4, point=(x,z)=>[x*spacing,y,z*spacing];
      const candidates=origin=>{
        const x=Math.round(origin[0]/spacing),z=Math.round(origin[2]/spacing),result=[];
        for(let dx=-2;dx<=2;dx++) for(let dz=-2;dz<=2;dz++){
          const p=point(x+dx,z+dz);
          if(clear(origin,p)) result.push([x+dx,z+dz,Math.hypot(origin[0]-p[0],origin[2]-p[2])]);
        }
        return result;
      };
      if(!this.walkable(to[0],to[2],y)) return null;
      const starts=candidates(from), goals=new Set(candidates(to).map(([x,z])=>x+"/"+z));
      const open=[],nodes=new Map();
      const push=node=>{
        let i=open.length;open.push(node);
        while(i>0){const up=(i-1)>>1;if(open[up].score<=node.score)break;open[i]=open[up];i=up;}
        open[i]=node;
      };
      const pop=()=>{
        const root=open[0],last=open.pop();
        if(open.length){
          let i=0;
          for(;;){
            let child=i*2+1;if(child>=open.length)break;
            if(child+1<open.length&&open[child+1].score<open[child].score)child++;
            if(last.score<=open[child].score)break;open[i]=open[child];i=child;
          }
          open[i]=last;
        }
        return root;
      };
      const score=(x,z)=>Math.hypot(x*spacing-to[0],z*spacing-to[2]);
      const offer=(x,z,cost,parent)=>{
        const key=x+"/"+z;
        if((nodes.get(key)?.cost??Infinity)<=cost) return;
        const node={key,x,z,cost,parent,score:cost+score(x,z)};
        push(node);nodes.set(key,node);
      };
      for(const [x,z,cost] of starts) offer(x,z,cost,null);
      for(let visited=0;open.length&&visited<22000;visited++){
        const best=pop();
        if(nodes.get(best.key)!==best)continue;
        if(goals.has(best.key)){
          const route=[to]; for(let node=best;node;node=node.parent) route.unshift(point(node.x,node.z));
          route.unshift(from);
          const simplified=[from];
          for(let i=0;i<route.length-1;){
            let next=route.length-1; while(next>i+1&&!clear(route[i],route[next])) next--;
            simplified.push(route[next]);i=next;
          }
          return simplified;
        }
        const current=point(best.x,best.z);
        for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
          const x=best.x+dx,z=best.z+dz;
          if(clear(current,point(x,z))) offer(x,z,best.cost+spacing,best);
        }
      }
      return null;
    }
    chairmanTravelPath(from,to) {
      if(typeof this.walkable!=="function") return [from,to];
      const sourceFloor=floorIndex(from[1]),targetFloor=floorIndex(to[1]);
      const landed=[from[0],FLOOR_Y[sourceFloor],from[2]],prefix=Math.abs(from[1]-landed[1])>.01?[from]:[];
      if(sourceFloor===targetFloor){
        const path=this.chairmanFloorPath(landed,to);
        return path?[...prefix,...path]:null;
      }
      const via=(x,z,secondZ=z)=>{
        const entry=[x,landed[1],z],exit=[x,to[1],secondZ];
        const inbound=this.chairmanFloorPath(landed,entry),outbound=this.chairmanFloorPath(exit,to);
        return inbound&&outbound?[...prefix,...inbound,...outbound]:null;
      };
      const elevator=via(...LIFT);
      if(Math.abs(sourceFloor-targetFloor)!==1)return elevator;
      const stairs=sourceFloor<targetFloor?via(STAIRS[0],STAIRS[1],14.6):via(STAIRS[0],14.6,STAIRS[1]);
      if(!stairs||!elevator)return stairs||elevator;
      const length=points=>points.slice(1).reduce((n,p,i)=>n+Math.hypot(...sub(p,points[i])),0);
      return length(stairs)<=length(elevator)?stairs:elevator;
    }
    beginChairmanTour(preset) {
      const current=this.positions.chairman||this.chairmanWalkPosition;
      if(!current||this.editing||this.lost)return false;
      const [x,y,z]=current,from=[x,FLOOR_Y[floorIndex(y)],z];
      try{this.chairmanTour=new ChairmanTour(preset,from,(a,b)=>this.chairmanTravelPath(a,b));}
      catch(_){return false;}
      this.chairmanDriving=false;
      this.chairmanTripDone=true;this.actorTrips.delete("chairman");
      this.chairmanWalkPosition=from;
      this.reportChairmanTour();
      this.request();
      return true;
    }
    reportChairmanTour(result) {
      const tour=this.chairmanTour;
      const progress=result||String(tour.index)+":"+tour.arrived;
      if(progress===this.lastChairmanTourProgress)return;
      this.lastChairmanTourProgress=progress;
      this.callbacks.onChairmanTour?.({result:result||"running",index:Math.min(tour.index+1,tour.total),
        total:tour.total,scene:tour.stops[Math.min(tour.index,tour.total-1)],arrived:tour.arrived});
    }
    stopChairmanTour(result="stopped") {
      if(!this.chairmanTour)return;
      this.reportChairmanTour(result);
      if(this.chairmanWalkPosition){
        // An interrupted elevator ride leaves the actor on the nearest landing.
        const [x,y,z]=this.chairmanWalkPosition;
        this.chairmanWalkPosition=[x,FLOOR_Y[floorIndex(y)],z];
        this.positions.chairman=this.chairmanWalkPosition;
      }
      this.chairmanTour=null;
      this.lastChairmanTourProgress=null;
      this.rememberChairmanPosition();
    }
    chairmanTripPosition(person,from,target,now) {
      if(!this.motion){this.actorTrips.delete(person.id);return {position:target,walking:false};}
      const key=JSON.stringify([person.scene,person.scene_id,person.position||target]);
      let trip=this.actorTrips.get(person.id);
      if(trip&&trip.key!==key) { this.actorTrips.delete(person.id);trip=null; }
      const moving=person.status==="walking"||this.state.chairman?.move_until>Date.now()/1000;
      if(!trip&&!this.chairmanTripDone&&moving&&Math.hypot(target[0]-from[0],target[1]-from[1],target[2]-from[2])>.22) {
        const path=this.chairmanTravelPath(from,target);
        if(!path) {
          this.chairmanWalkPosition=from.slice();
          this.callbacks.onStatus?.("通道被挡住了，董事长无法到达目的地。请调整工位或选择其他地点。");
          return {position:from,walking:false};
        }
        const length=path.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p[0]-path[i][0],p[1]-path[i][1],p[2]-path[i][2]),0);
        trip={key,path,started:now,duration:Math.max(850,length/4.5*1000),length};this.actorTrips.set(person.id,trip);
      }
      if(!trip)return {position:target,walking:false};
      const progress=clamp((now-trip.started)/trip.duration,0,1);
      if(progress>=1){this.chairmanTripDone=true;this.actorTrips.delete(person.id);return {position:target,walking:false};}
      let remaining=trip.length*progress;
      for(let i=1;i<trip.path.length;i++){
        const a=trip.path[i-1],b=trip.path[i],segment=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
        if(remaining<=segment){const t=segment?remaining/segment:1;return {position:a.map((v,j)=>v+(b[j]-v)*t),walking:true};}
        remaining-=segment;
      }
      return {position:target,walking:false};
    }
    roomSpot(id,index=0) {
      this.roomSpots??=new Map();
      const key=id+"/"+index;
      if(this.roomSpots.has(key))return this.roomSpots.get(key);
      const origin=scenePoints[id]||scenePoints["f1-reception"];
      const spots=[];
      for(let radius=0;radius<=5;radius++){
        for(let i=-radius;i<=radius;i++)for(let j=-radius;j<=radius;j++){
          if(Math.max(Math.abs(i),Math.abs(j))!==radius)continue;
          const x=origin[0]+i*.63,z=origin[2]+j*.63;
          if(this.walkable(x,z,origin[1]))spots.push([x,origin[1],z]);
        }
        if(spots.length>index){this.roomSpots.set(key,spots[index]);return spots[index];}
      }
      return origin;
    }
    playAction(key) {
      if(!this.state||!this.motion||this.action)return false;
      const people=this.actorList().filter(e=>e.id!=="chairman"&&!["off","away"].includes(e.status));
      if(!people.length)return false;
      const pair=["chat","highfive","handover"].includes(key),solo=key==="coffee";
      if(pair&&people.length<2)return false;
      const definitions={wave:4200,chat:6500,highfive:5000,celebrate:5600,photo:5200,stretch:4300,coffee:5000,brainstorm:6800,handover:5200,sit:4800,lunch:7200,snack:6200,nod:3500,clap:4200,type:5200,phone:4200,wave_phone:5200,read:5600,water:5200,restroom:5000,arrive:5200,leave:5200,yawn:4000,nap:6200,wash:4400,think:4800,plant:5200,tidy:5200,walk:5200};
      if(!definitions[key])return false;
      const ids=(pair?people.slice(0,2):solo?[people[Math.floor(Math.random()*people.length)]]:people).map(e=>e.id),positions={};
      const room={chat:"f1-lounge",handover:"f1-lounge",coffee:"f1-lounge",water:"f1-lounge",snack:"f1-lounge",highfive:"f1-reception",
        brainstorm:"f2-internal-meeting",celebrate:"f1-reception",photo:"f1-reception",lunch:"f1-cafeteria",restroom:"f1-bathroom",nap:"f1-lounge",plant:"f1-atrium",walk:"f1-atrium",wash:"f1-bathroom",arrive:"f1-reception",leave:"f1-reception"}[key];
      if(room)ids.forEach((id,i)=>{positions[id]=this.roomSpot(room,i);});
      const origins=Object.fromEntries(ids.map(id=>[id,(this.positions[id]||this.destination(people.find(person=>person.id===id),people.findIndex(person=>person.id===id))).slice()]));
      const paths=Object.fromEntries(ids.map(id=>[id,this.chairmanTravelPath(origins[id],positions[id])]));
      if(ids.some(id=>!paths[id]))return false;
      const travelDuration=Math.min(2600,definitions[key]*.38);
      this.action={key,ids,positions,origins,paths,started:performance.now(),duration:definitions[key],travelDuration,returnStarted:0};
      this.request();return true;
    }
    update(state,theme={}) {
      // Free-walk coordinates are local to this view. A server room command,
      // including one from another window, takes precedence over that position.
      const chairman=state.chairman,firstChairmanUpdate=this.chairmanTravelKey===undefined;
      const travelKey=JSON.stringify([chairman?.scene,chairman?.scene_id,chairman?.position,chairman?.move_until]);
      if(this.chairmanTravelKey!==travelKey){
        this.stopChairmanTour();
        this.chairmanTravelKey=travelKey;this.chairmanWalkPosition=null;this.chairmanStep=null;this.manualStair=null;
        this.actorTrips.delete("chairman");this.chairmanTripDone=false;
      }
      const layoutKey=JSON.stringify(state.layout);
      if(this.patrolLayout!==layoutKey){this.patrolLayout=layoutKey;this.patrolPaths?.clear();this.roomSpots?.clear();}
      this.state=state;this.theme=theme;const p=theme.palette||{};this.palette={};
      if(firstChairmanUpdate&&chairman) this.restoreChairmanPosition();
      for(const [k,hex] of Object.entries({wall:"#fffaf0",floor:"#e7d8bd",edge:"#81543c",desk:"#b47b56",plant:"#669578",lamp:"#f5ca68",window:"#c9e5df",accent:"#df916b",surface:"#fffdfa"}))this.palette[k]=color(p[k==="edge"?"desk_edge":k],hex);
      this.motion=!state.reduced_motion&&!matchMedia("(prefers-reduced-motion: reduce)").matches;
      if(this.lost)return;
      this.rebuild();
      const actors=this.actorList();
      const ids=new Set(actors.map(e=>e.id));
      for(const [id,data] of this.people)if(!ids.has(id)){this.deleteMesh(data.mesh);this.people.delete(id);this.gaits.delete(id);delete this.positions[id];}
      actors.forEach((e,i)=>{const sig=this.pixelArt+"/"+e.color+"/"+i+"/"+theme.id+e.title+['idle','thinking'].includes(e.status),old=this.people.get(e.id);if(!old||old.sig!==sig){if(old)this.deleteMesh(old.mesh);this.people.set(e.id,{sig,mesh:this.personMesh(e,i)});}});
      this.syncLabels();this.request();
    }
    rebuild() {
      const appearance=JSON.stringify([this.pixelArt,this.palette,this.theme.style,this.state.lights_on]);
      if((campus.buildCampusExterior||details.buildExteriorDetails)&&(!this.exteriorMesh||this.exteriorSignature!==appearance)){
        const exterior=empty();campus.buildCampusExterior?.(this,exterior);details.buildExteriorDetails?.(this,exterior);
        this.exteriorMesh=this.upload(exterior,this.exteriorMesh);
        this.exteriorSignature=appearance;
      }
      const layout=this.previewLayout||this.state.layout;
      const owners=new Map(this.state.employees.map(e=>[e.seat_id,e.status]));
      this.staticMeshes ||= [];
      this.floorSignatures ||= [];
      for(let floor=0;floor<FLOOR_Y.length;floor++){
        const seats=Object.entries(layout).filter(([id])=>seatMap(id).floor===floor);
        const signature=JSON.stringify([appearance,seats,seats.map(([id])=>[this.state.decorations[id],owners.get(id)])]);
        if(signature===this.floorSignatures[floor]&&this.staticMeshes[floor])continue;
        this.floorSignatures[floor]=signature;
        this.staticMeshes[floor]=this.upload(this.room(floor),this.staticMeshes[floor]);
      }
    }
    syncLabels() {
      const wanted=new Set();
      const label=(key,text,kind,click)=>{wanted.add(key);let el=this.labels.get(key);if(!el){el=document.createElement(kind==="zone"?"span":"button");el.className="world-label "+kind;el.dataset.worldId=key;this.labelLayer.append(el);this.labels.set(key,el);}el.textContent=text;el.onclick=click;return el;};
      for(const [key,text] of sceneCatalog)label(key,text,"zone");
      if(this.editing){for(const seat of Object.keys(this.state.layout)){const el=label(seat,seat.replace("desk-","工位 "),"seat",()=>this.callbacks.onSeat?.(seat));el.onpointerdown=e=>this.pointerDown(e,seat);el.onkeydown=e=>this.nudge(e,seat);}}
      else for(const e of this.actorList()){if(["off","away"].includes(e.status))continue;const el=label(e.id,e.name+" · "+(statuses[e.status]||e.status),"person",()=>this.callbacks.onEmployee?.(e.id));el.dataset.status=e.status;el.title=e.current_task||e.title;}
      if(!this.editing)for(const [key,item] of Object.entries(objectHotspots)){const el=label(key,item.text,"object",()=>this.callbacks.onObject?.(key));el.title=item.text;el.setAttribute("aria-label",item.text);}
      for(const [key,el] of this.labels)if(!wanted.has(key)){el.remove();this.labels.delete(key);}
    }
    nudge(event,seat) {
      const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];if(!delta)return;event.preventDefault();
      const p=this.state.layout[seat];this.callbacks.onMove?.(seat,{x:clamp(p.x+delta[0],0,78),y:clamp(p.y+delta[1],0,65)});
    }
    setEditing(value){this.cancelDrag();if(value&&this.followId){this.focusZone(seatScene(this.state.employees.find(e=>e.id===this.followId)?.seat_id));}this.editing=value;this.root.classList.toggle("editing-3d",value);this.syncLabels();this.request();}
    firstPersonShell(floor) {
      if(floor>=3)return null; // Roof and terrace remain open to the sky.
      const palette=this.palette,key=JSON.stringify([palette.wall,palette.edge,palette.window,this.state.lights_on]);
      const old=this.firstPersonShells[floor];if(old?.key===key)return old.mesh;
      const g=empty(),y=FLOOR_Y[floor],wall=mix(palette.wall,[.93,.94,.92],.3);
      const frame=mix(palette.edge,[.29,.34,.36],.55);
      const used=new Set();
      for(const [x0,z0,x1,z1] of campus.campusWallSegments(floor)){
        const along=x0!==x1,length=Math.hypot(x1-x0,z1-z0);
        const key=[x0,z0,x1,z1].join(",");if(used.has(key))continue;used.add(key);
        const x=(x0+x1)*.5,z=(z0+z1)*.5;
        const bar=(center,h,w,col)=>this.box(g,x,y+center,z,along?length:w,h,along?w:length,col);
        const exterior=(along&&(z===0||z===40))||(!along&&(x===0||x===52));
        if(!exterior){
          // Continue the existing collision-aligned partition to full eye-height.
          this.material("plaster",()=>bar(1.99,1.90,.12,wall));
          continue;
        }
        this.material("metal",()=>bar(1.12,.10,.22,frame));
        this.material("plaster",()=>bar(2.71,.44,.13,wall));
        this.material("metal",()=>bar(2.49,.045,.15,frame));
        const panes=Math.max(1,Math.round(length/2.1));
        for(let i=0;i<=panes;i++){
          const t=i/panes,xx=x0+(x1-x0)*t,zz=z0+(z1-z0)*t;
          this.material("metal",()=>this.box(g,xx,y+1.82,zz,.075,1.43,.075,frame));
        }
        // Open panes reveal parking and sky instead of turning windows opaque.
      }
      // In an eye-level room the missing ceiling reads as open sky, unlike
      // cutaway mode. Cover enclosed rooms only; keep the atrium, stairs, and terrace exposed.
      const ceiling=mix(wall,[.91,.92,.90],.54),seam=mix(ceiling,frame,.39),recess=mix(ceiling,frame,.19);
      for(const [id,{floor:roomFloor,rect:[x0,x1,z0,z1],door}] of Object.entries(ROOM_PLAN)){
        if(roomFloor!==floor||!door)continue;
        const x=(x0+x1)*.5,z=(z0+z1)*.5,w=x1-x0,d=z1-z0;
        this.material("acoustic",()=>this.box(g,x,y+2.97,z,w+.01,.09,d+.01,ceiling));
        // Details visible from eye level only: ceiling joints, perimeter
        // shadow line, and different fixture proportions for civic rooms.
        const cutsX=Math.max(2,Math.round(w/2.6)),cutsZ=Math.max(2,Math.round(d/2.4));
        for(let i=0;i<=cutsX;i++)this.box(g,x0+w*i/cutsX,y+2.917,z,.022,.024,d,seam);
        for(let j=0;j<=cutsZ;j++)this.box(g,x,y+2.918,z0+d*j/cutsZ,w,.023,.022,seam);
        for(const side of [-1,1])this.box(g,x+side*(w*.5-.096),y+2.87,z,.20,.117,d-.02,recess);
        const suite=id==="f3-chairman",nx=Math.max(1,Math.floor(w/4)),nz=Math.max(1,Math.floor(d/3.7));
        for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
          const lx=x0+w*(i+.5)/nx,lz=z0+d*(j+.5)/nz;
          const length=suite?1.7:1.22,width=suite?.20:.39;
          this.box(g,lx,y+2.89,lz,length+.13,.072,width+.106,frame);
          this.material(this.state.lights_on?"screen":"auto",()=>this.box(g,lx,y+2.849,lz,length,.017,width,this.state.lights_on?[.98,.955,.88]:recess));
        }
      }
      if(floor===0){
        // Inside the street-facing reception: top/bottom channels and a
        // freestanding reveal between glazed bays, without closing the exit.
        this.material("metal",()=>{
          for(const [a,b] of [[11.08,20.70],[23.30,31.92]]){
            const w=b-a,x=(a+b)*.5;
            for(const yy of [1.18,2.47])this.box(g,x,y+yy,39.88,w,.061,.13,frame);
            this.box(g,x,y+1.46,39.89,w,.033,.10,mix(frame,palette.window,.31));
            for(let xx=a+.35;xx<b;xx+=1.95)this.box(g,xx,y+1.82,39.89,.049,1.25,.126,frame);
          }
        });
      }
      if(floor===2){
        // A continuous layered landscape across three recessed linen panels.
        const bronze=[.70,.51,.28],linen=[.96,.91,.79],ink=[.12,.29,.31];
        const ridge=(x,k)=>y+1.99-k*.151+.106*Math.sin(x*3.8+k*2)+
          .055*Math.sin(x*8.7-k)+.019*Math.sin(x*21+k);
        for(const center of [27.8,29,30.2]){
          this.material("wood",()=>this.box(g,center,y+1.98,7.90,1.11,1.19,.073,frame));
          this.material("metal",()=>{
            this.box(g,center,y+1.98,7.859,1.075,1.155,.014,bronze);
            this.box(g,center,y+2.649,7.85,.64,.035,.18,bronze);
          });
          this.box(g,center,y+2.626,7.81,.59,.013,.065,this.state.lights_on?palette.lamp:frame);
          this.material("fabric",()=>{
            this.box(g,center,y+1.98,7.845,1.046,1.125,.02,linen);
            if(center===29)this.sphere(g,center+.18,y+2.216,7.829,.14,.14,.006,[.86,.41,.22],24,6);
            for(let k=0;k<3;k++){
              const z=7.819-k*.008,tint=mix(linen,ink,.37+k*.28);
              for(let i=0;i<32;i++){
                const l=center-.523+i*1.046/32,r=l+1.046/32;
                this.quad([l,y+1.418,z],[l,ridge(l,k),z],[r,ridge(r,k),z],[r,y+1.418,z],tint,[0,0,-1],g);
              }
            }
          });
        }
        // Stacked textile folds frame the chairman's view rather than leaving
        // a flat blue stripe behind the desk.
        const textile=mix(palette.wall,[.57,.52,.45],.61);
        this.material("metal",()=>this.box(g,18,y+2.67,.24,35.3,.051,.061,frame));
        this.material("fabric",()=>{
          for(const x of [18.55,23.38,30.84,35.53]){
            for(let j=0;j<5;j++)this.box(g,x+(j-2)*.089,y+1.684,.233+(j%2)*.048,.093,1.93,.083,mix(textile,wall,j%2?.13:.03));
          }
        });
        // A physical management board sits on the east wall. The live numbers
        // are layered by the page UI when the chairman room is in close view.
        const boardFrame=mix(bronze,[.24,.15,.09],.28),boardSurface=[.055,.13,.12];
        this.material("wood",()=>{
          this.box(g,35.72,y+1.92,4.18,.13,2.22,5.22,boardFrame);
        });
        this.material("screen",()=>{
          this.box(g,35.64,y+1.92,4.18,.028,1.93,4.92,boardSurface);
          for(const z of [1.74,4.18,6.62])this.box(g,35.61,y+1.92,z,.034,1.90,.026,mix(boardSurface,linen,.18));
          for(const yy of [1.02,2.82])this.box(g,35.61,y+yy,4.18,.034,.026,4.92,mix(boardSurface,linen,.18));
        });
        this.material("metal",()=>{
          this.box(g,35.55,y+3.08,4.18,.08,.07,.48,bronze);
          this.box(g,35.55,y+.76,4.18,.08,.07,.48,bronze);
        });
      }
      const mesh=this.upload(g,old?.mesh);
      this.firstPersonShells[floor]={key,mesh};return mesh;
    }
    camera() {
      const aspect=this.canvas.width/this.canvas.height;
      if(this.firstPerson){
        const pos=this.positions.chairman||chairmanWorldPosition(this.state.chairman);
        const scene=this.sceneForPosition(pos);
        if(scene!==this.followScene){this.followScene=scene;this.callbacks.onFollowScene?.(scene,"chairman");}
        const [x,y,z]=pos,yaw=this.firstPersonYaw,pitch=this.firstPersonPitch,flat=Math.cos(pitch);
        this.cameraEye=[x,y+1.61,z];
        const forward=[-Math.sin(yaw)*flat,Math.sin(pitch),-Math.cos(yaw)*flat];
        return multiply(perspective(this.firstPersonFov*Math.PI/180,aspect,.065,160),lookAt(this.cameraEye,add(this.cameraEye,forward),[0,1,0]));
      }
      let focus=sceneTargets[this.focusScene]||sceneTargets.overview;
      if(this.followId){const pos=this.positions[this.followId];if(pos){focus=[pos[0],(pos[1]||0)+.68,pos[2]];const scene=this.sceneForPosition(pos);if(scene!==this.followScene){this.followScene=scene;this.callbacks.onFollowScene?.(scene,this.followId);}}}
      const ease=this.motion?1-Math.exp(-Math.max(.016,(performance.now()-(this.lastCameraAt||performance.now()))/1000)*5):1;this.lastCameraAt=performance.now();this.target=this.target.map((v,i)=>v+(focus[i]-v)*ease);
      const room=ROOM_PLAN[persistedSceneToView[this.focusScene]||this.focusScene],floorView=floorTargets[this.focusScene],tanHalfFov=Math.tan(21*Math.PI/180);
      // Leave room for the near corners of the campus in narrow viewports.
      let viewScale=Math.max(84,124/Math.max(.65,aspect));
      if(this.followId)viewScale=Math.max(7,9/Math.max(.7,aspect));
      else if(room){
        const [x0,x1,z0,z1]=room.rect,w=x1-x0,d=z1-z0;
        const cs=Math.abs(Math.cos(this.theta)),sn=Math.abs(Math.sin(this.theta));
        const horizontal=(w*cs+d*sn)/(2*tanHalfFov*aspect);
        const vertical=((w*sn+d*cs)*Math.sin(this.phi)+2.8)/(2*tanHalfFov);
        viewScale=Math.max(13,horizontal*1.24,vertical*1.24);
      }else if(floorView){
        const [x0,x1,z0,z1]=floorView.bounds,w=x1-x0,d=z1-z0;
        const cs=Math.abs(Math.cos(this.theta)),sn=Math.abs(Math.sin(this.theta));
        const horizontal=(w*cs+d*sn)/(2*tanHalfFov*aspect);
        const vertical=((w*sn+d*cs)*Math.sin(this.phi)+3.2)/(2*tanHalfFov);
        viewScale=Math.max(22,horizontal*1.15,vertical*1.15);
      }
      this.radius=viewScale*this.zoom;
      const r=this.radius,eye=[this.target[0]+r*Math.sin(this.theta)*Math.cos(this.phi),this.target[1]+r*Math.sin(this.phi),this.target[2]+r*Math.cos(this.theta)*Math.cos(this.phi)];
      this.cameraEye=eye;
      return multiply(perspective(42*Math.PI/180,aspect,.1,320),lookAt(eye,this.target,[0,1,0]));
    }
    resize() {
      const rect=this.root.getBoundingClientRect();this.width=rect.width;this.height=rect.height;
      const scale=Math.min(window.devicePixelRatio||1,1.75,Math.sqrt(1800000/Math.max(1,rect.width*rect.height)));
      const w=Math.max(1,Math.round(rect.width*scale)),h=Math.max(1,Math.round(rect.height*scale));if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;this.gl.viewport(0,0,w,h);}
    }
    project(pos){return this.mvp&&project(pos,this.mvp,this.width,this.height);}
    ground(clientX,clientY,y=1.02) {
      if(!this.mvp)return null;const inv=inverse(this.mvp);if(!inv)return null;const rect=this.canvas.getBoundingClientRect(),x=(clientX-rect.left)/rect.width*2-1,z=1-(clientY-rect.top)/rect.height*2;
      const at=depth=>{const v=[x,z,depth,1],p=Array.from({length:4},(_,r)=>v.reduce((sum,a,c)=>sum+inv[c*4+r]*a,0));return p.slice(0,3).map(a=>a/p[3]);};
      const a=at(-1),b=at(1),d=sub(b,a);if(Math.abs(d[1])<1e-7)return null;return add(a,mul(d,(y-a[1])/d[1]));
    }
    seatAt(x,y) {
      const floor=this.activeFloor(),hit=this.ground(x,y,FLOOR_Y[floor]+1.02);
      if(!hit)return null;
      return Object.keys(this.state.layout).find(seat=>{
        if(seatMap(seat).floor!==floor)return false;
        const p=this.seatPosition(seat);
        return Math.abs(hit[0]-p[0])<.76&&Math.abs(hit[2]-p[2])<.74;
      });
    }
    drawMesh(mesh,offset=[0,0,0],yaw=0) {
      const gl=this.gl;if(!mesh?.count)return;for(const [i,key] of ["p","n","c"].entries()){gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffers[i]);gl.vertexAttribPointer(this.loc[key],key==="c"?4:3,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(this.loc[key]);}gl.uniform3fv(this.loc.offset,offset);gl.uniform1f(this.loc.yaw,yaw);gl.drawArrays(gl.TRIANGLES,0,mesh.count);
    }
    render(now) {
      this.resize();const gl=this.gl,p=this.palette||{floor:[.9,.86,.8]};let action=this.action,actionProgress=0;
      if(action){
        const elapsed=now-action.started,travel=action.travelDuration,returnDuration=travel;
        if(elapsed>=action.duration&&!action.returnStarted)action.returnStarted=now;
        if(action.returnStarted&&now-action.returnStarted>=returnDuration){this.action=null;action=null;actionProgress=0;}
        else actionProgress=Math.min(1,elapsed/action.duration);
      }
      const flash=action?.key==="photo"&&actionProgress>.58&&actionProgress<.64,bg=flash?mix(p.floor,[1,1,1],.88):mix(p.floor,[.86,.90,.93],.68);
      gl.clearColor(...bg,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);if(!this.state)return;
      this.mvp=this.camera();gl.useProgram(this.program);gl.uniformMatrix4fv(this.loc.m,false,this.mvp);gl.uniform1f(this.loc.light,this.state.lights_on?1:.67);gl.uniform1i(this.loc.pixelArt,this.pixelArt?1:0);
      gl.uniform3fv(this.loc.eye,this.cameraEye);const visibleFloor=this.activeFloor();
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.atlasTexture);
      gl.uniform1i(this.loc.atlas,0);gl.uniform1i(this.loc.atlasReady,this.atlasReady?1:0);
      const wholeCampus=this.focusScene==="overview"&&!this.followId;
      gl.uniform4fv(this.loc.atriumRect,ATRIUM);
      gl.uniform1i(this.loc.roofGlass,0);
      if(!flash){
        if(!this.skyMesh){
          const sky=empty();
          this.material("sky",()=>this.box(sky,0,0,0,100,100,100,[1,1,1]));
          this.skyMesh=this.upload(sky);
        }
        gl.uniform1i(this.loc.atrium,0);
        gl.depthMask(false);
        this.drawMesh(this.skyMesh,this.cameraEye);
        gl.depthMask(true);
      }
      if(wholeCampus){
        gl.uniform1i(this.loc.atrium,0);
        for(let floor=0;floor<FLOOR_Y.length;floor++){
          gl.uniform1i(this.loc.roofGlass,floor===3?1:0);
          this.drawMesh(this.staticMeshes?.[floor]);
        }
        gl.uniform1i(this.loc.roofGlass,0);
        this.drawMesh(this.exteriorMesh);
      }else{
        if(visibleFloor>0){
          gl.uniform1i(this.loc.atrium,1);
          this.drawMesh(this.staticMeshes?.[0]);
        }
        gl.uniform1i(this.loc.atrium,0);
        gl.uniform1i(this.loc.roofGlass,visibleFloor===3?1:0);
        this.drawMesh(this.staticMeshes?.[visibleFloor]);
        if(this.firstPerson){gl.uniform1i(this.loc.roofGlass,0);this.drawMesh(this.firstPersonShell(visibleFloor));}
      }
      gl.uniform1i(this.loc.roofGlass,0);
      const dt=Math.min(.1,Math.max(.001,(now-(this.lastRender||now))/1000));this.lastRender=now;const arms=empty(),contacts=empty(),t=this.motion?now/1000:0;this.hits=[];
      this.actorList().forEach((e,i)=>{
        if(["off","away"].includes(e.status))return;const actionIndex=action?.ids.indexOf(e.id)??-1;let dest=this.destination(e,i);if(actionIndex>=0&&action.positions[e.id]){const outbound=action.paths[e.id]||[action.origins[e.id],action.positions[e.id]],returnPath=[...outbound].reverse(),returnProgress=action.returnStarted?clamp((now-action.returnStarted)/action.travelDuration,0,1):0,path=action.returnStarted?returnPath:outbound,progress=action.returnStarted?returnProgress:Math.min(1,Math.max(0,(now-action.started)/action.travelDuration)),lengths=path.slice(1).map((point,j)=>Math.hypot(...sub(point,path[j]))),total=lengths.reduce((sum,n)=>sum+n,0);let distance=total*progress;dest=path[path.length-1];for(let segment=0;segment<lengths.length;segment++){if(distance<=lengths[segment]){const ratio=lengths[segment]?distance/lengths[segment]:1;dest=add(path[segment],mul(sub(path[segment+1],path[segment]),ratio));break;}distance-=lengths[segment];}}const prev=this.positions[e.id]||(e.id==="chairman"?this.chairmanWalkPosition:null)||dest;
        const isChairman=e.id==="chairman";
        const tour=isChairman?this.chairmanTour:null;
        const trip=tour?tour.advance(dt,this.motion):isChairman?this.chairmanTripPosition(e,prev,this.chairmanWalkPosition||dest,now):{position:dest,walking:false};
        const manual=isChairman&&this.chairmanDriving&&!trip.walking;
        dest=trip.position;
        if(tour){
          this.chairmanWalkPosition=dest;
          this.reportChairmanTour();
          if(trip.done)this.stopChairmanTour("complete");
        }
        if(manual) {
          this.chairmanWalkPosition=this.applyChairmanInput(this.chairmanWalkPosition||dest,dt);
          dest=this.chairmanWalkPosition;
          if(!this.chairmanInput?.some(Boolean)) this.rememberChairmanPosition();
        }
        const k=tour||manual||!this.motion?1:1-Math.exp(-dt*4);
        const pos=prev.map((v,j)=>v+(dest[j]-v)*k),move=[dest[0]-prev[0],dest[2]-prev[2]],distance=Math.hypot(...move);
        const walking=this.motion&&(trip.walking||distance>(manual ? .002 : .12));
        this.positions[e.id]=pos;
        if(this.firstPerson&&isChairman){
          const pose=this.gaits.get(e.id)||{phase:0,yaw:0,weight:0};
          pose.yaw=this.firstPersonYaw;pose.weight=0;this.gaits.set(e.id,pose);
          return;
        }
        if((this.stairFloor(pos)??floorIndex(pos[1]))!==visibleFloor)return;
        const [x,floorY=0,z]=pos,armStart=arms.p.length,{chairman,skin,jacket,trousers}=this.wardrobe(e,i);
        const stepDistance=Math.hypot(pos[0]-prev[0],pos[2]-prev[2]),gait=this.gaits.get(e.id)||{phase:i*1.7,yaw:0,weight:0};
        this.gaits.set(e.id,gait);
        const onFoot=walking&&stepDistance>.002;
        if(onFoot){
          gait.phase=(gait.phase+stepDistance/(manual?1.33:.94)*2*Math.PI)%(2*Math.PI);
          const facing=Math.atan2(-move[0],-move[1]);
          gait.yaw+=Math.atan2(Math.sin(facing-gait.yaw),Math.cos(facing-gait.yaw))*Math.min(1,dt*12);
        }else if(manual&&stepDistance>.002)gait.yaw=Math.atan2(-move[0],-move[1]);
        else if(!chairman){
          const target=actionIndex<0&&!["meeting","break","patrol"].includes(e.status)&&seatFacing(e.seat_id)<0?Math.PI:0;
          gait.yaw+=Math.atan2(Math.sin(target-gait.yaw),Math.cos(target-gait.yaw))*(this.motion?Math.min(1,dt*8):1);
        }
        gait.weight=this.motion?gait.weight+((onFoot?1:0)-gait.weight)*Math.min(1,dt*12):0;
        const stride=Math.sin(gait.phase)*.24*gait.weight, bob=gait.weight*.026*(1-Math.cos(gait.phase*2))+
          (actionIndex>=0&&action?.key==="celebrate"?Math.abs(Math.sin(t*7+i))*.07:0);
        const yaw=gait.yaw, body=[x,floorY+bob,z];
        this.drawMesh(this.people.get(e.id)?.mesh,body,yaw);
        if(Math.abs(floorY-FLOOR_Y[visibleFloor])<.10)
          this.shadow(contacts,x+.065,z-.045,.38,.30,floorY+.054,.34);
        this.material("fabric",()=>{
          for(const side of [-1,1]){
            const step=stride*side,lift=Math.max(0,Math.cos(gait.phase)*side)*.093*gait.weight;
            const seated=actionIndex>=0&&["sit","lunch","snack","read","phone","type","think","nap"].includes(action?.key);
            const hip=[side*.09,seated?.55:.825,.005], knee=seated?[side*.097,.47,-.23]:[side*.097,.454,step*.46-.053-lift*.35], ankle=seated?[side*.103,.075,-.32]:[side*.103,.081+lift,step];
            this.cylinder(arms,hip,knee,.074,trousers,8);
            this.sphere(arms,...knee,.063,.063,.064,trousers,8,5);
            this.cylinder(arms,knee,ankle,.052,trousers,8);
          }
        });
        this.material("leather",()=>{
          for(const side of [-1,1]){
            const step=stride*side,lift=Math.max(0,Math.cos(gait.phase)*side)*.093*gait.weight;
            const ankle=[side*.103,.081+lift,step];
            this.sphere(arms,ankle[0],ankle[1]-.019,ankle[2]-.054,.061,.048,.126,[.095,.09,.085],9,5);
          }
        });
        const wave=Math.sin(t*3+i)*.045,typing=this.motion&&e.status==="thinking"?Math.sin(t*17+i)*.045:0;
        for(const side of [-1,1]){
          const shoulder=[side*.207,1.225,0], elbow=[side*.245,1.005,-stride*side*.32];
          let hand=[side*.244,.786,-.021-stride*side*.65];
          if(onFoot&&actionIndex>=0&&side===1&&Math.sin(t*7+i)>0.72)hand=[.34,1.38+Math.sin(t*6+i)*.06,-.10];
          if(!onFoot){
            if(e.status==="meeting"&&side===1)hand=[.32,1.24+wave*2,-.13];
            if(e.status==="thinking")hand=[side*.20,1.075+typing,-.31];
            if(e.status==="break"&&side===1)hand=[.24,1.13+wave,-.2];
            const seated=actionIndex>=0&&["sit","lunch","snack","read","phone","type","think","nap"].includes(action?.key);
            if(seated)hand=[side*.19,action?.key==="sit"?1.04:1.08+Math.sin(t*3+i)*.025,-.32];
            if(actionIndex>=0&&action?.key==="phone"&&side===1)hand=[.27,1.39+Math.sin(t*3+i)*.025,-.19];
            if(actionIndex>=0&&action?.key==="wave_phone"&&side===1)hand=[.29,1.42+Math.sin(t*4+i)*.025,-.17];
            if(actionIndex>=0&&action?.key==="read")hand=[side*.18,1.13+Math.sin(t*2+i)*.018,-.35];
            if(actionIndex>=0&&action?.key==="type")hand=[side*.20,1.07+Math.sin(t*18+i)*.025,-.34];
            if(actionIndex>=0&&action?.key==="think")hand=side===1?[.16,1.37,-.22]:[-.18,1.10,-.3];
            if(actionIndex>=0&&action?.key==="nap")hand=[side*.18,.98,-.28];
            if(actionIndex>=0&&action?.key==="water"&&side===1)hand=[.24,1.34+Math.sin(t*2+i)*.02,-.20];
            if(actionIndex>=0&&action?.key==="yawn"&&side===1)hand=[.17,1.44+Math.sin(t*3+i)*.04,-.12];
            if(actionIndex>=0&&action?.key==="plant"&&side===1)hand=[.34,.91+Math.sin(t*2+i)*.035,-.18];
            if(actionIndex>=0&&action?.key==="tidy")hand=[side*.25,1.02+Math.sin(t*4+i)*.035,-.30];
            if(actionIndex>=0&&action?.key==="wash")hand=[side*.17,1.07+Math.sin(t*5+i)*.035,-.29];
            if(actionIndex>=0&&action?.key==="arrive")hand=[side*.24,1.04+Math.sin(t*4+i)*.025,-.20];
            if(actionIndex>=0&&action?.key==="leave")hand=[side===1?.34:-.20,side===1?1.42:1.02,-.12];
            if(actionIndex>=0&&action?.key==="walk")hand=[side*.23,.91+Math.sin(t*4+i)*.045,-.12];
            if(actionIndex>=0&&action?.key==="yawn"&&side===-1)hand=[-.16,1.40+Math.sin(t*3+i)*.035,-.12];
            if(actionIndex>=0&&action?.key==="clap")hand=[side*(.28-.12*Math.max(0,Math.sin(t*9+i))),1.30,-.25];
            if(actionIndex>=0&&action?.key==="nod")hand=[side*.15,.99,-.12];
            if(e.status==="idle"&&!chairman)hand=[side*.20,1.038+wave*.2,-.29];
            if(chairman&&this.motion&&this.state.chairman?.speech&&side===1)hand=[.29,1.07+wave,-.26+.024*Math.sin(t*5)];
            if(actionIndex>=0){
              const pulse=Math.sin(t*9+i*1.7);
              if(action.key==="wave"&&side===1)hand=[.34,1.46+pulse*.10,-.10];
              if(action.key==="chat")hand=[side*.28,1.04+Math.sin(t*5+i*2)*.08,-.23];
              if(action.key==="highfive"&&actionProgress>.4&&actionProgress<.76)hand=[side*.43,1.36+pulse*.03,-.13];
              if(action.key==="handover"&&actionProgress>.28&&actionProgress<.82&&((actionIndex===0&&side===1)||(actionIndex===1&&side===-1)))hand=[side*.39,1.16,-.21];
              if(action.key==="brainstorm")hand=side===1?[.30,1.48+pulse*.06,-.14]:[-.24,1.03,-.20];
              if(action.key==="celebrate")hand=[side*.31,1.43+Math.sin(t*8+i+side)*.11,-.12];
              if(action.key==="photo"&&side===1&&actionProgress>.34)hand=[.34,1.38+pulse*.08,-.10];
              if(action.key==="stretch")hand=[side*.17,1.74,-.02];
              if(action.key==="coffee"&&side===1)hand=[.24,1.14,-.20];
            }
          }
          if(hand[1]>1.04){elbow[0]=side*.30;elbow[1]=1.055;elbow[2]=-.105;}
          const wrist=add(mul(elbow,.16),mul(hand,.84));
          this.material("fabric",()=>{
            this.cylinder(arms,shoulder,elbow,.053,jacket,8);
            this.cylinder(arms,elbow,wrist,.042,jacket,8);
          });
          if(chairman)this.cylinder(arms,wrist,hand,.035,[.83,.84,.8],8);
          this.material("skin",()=>this.sphere(arms,...hand,.037,.047,.035,skin,8,5));
          if(actionIndex>=0&&["lunch","snack"].includes(action?.key)){const dish=action.key==="lunch"?[.73,.28,.13]:[.91,.66,.32];this.box(arms,hand[0],hand[1]-.07,hand[2]-.09,.24,.045,.17,dish);this.box(arms,hand[0]+.055,hand[1]-.039,hand[2]-.09,.055,.016,.045,[.57,.72,.32]);}
          if(!onFoot&&side===1&&(e.status==="break"||(actionIndex>=0&&action?.key==="coffee")))this.cylinder(arms,[hand[0],hand[1]-.01,hand[2]-.03],[hand[0],hand[1]+.105,hand[2]-.03],.042,this.palette.surface,9);
        }
        const cy=Math.cos(yaw),sy=Math.sin(yaw);
        for(let vertex=armStart;vertex<arms.p.length;vertex+=3){
          const px=arms.p[vertex],pz=arms.p[vertex+2],nx=arms.n[vertex],nz=arms.n[vertex+2];
          arms.p[vertex]=x+cy*px+sy*pz;arms.p[vertex+1]+=body[1];arms.p[vertex+2]=z-sy*px+cy*pz;
          arms.n[vertex]=cy*nx+sy*nz;arms.n[vertex+2]=-sy*nx+cy*nz;
        }
        const hit=this.project([x,1.2+floorY,z]);if(hit)this.hits.push({...hit,id:e.id});
      });
      if(this.motion&&action&&["celebrate","photo","highfive","handover","brainstorm"].includes(action.key)){
        for(const [i,id] of action.ids.entries()){
          const pos=this.positions[id];
          if(!pos||floorIndex(pos[1])!==visibleFloor)continue;
          const pulse=t*5+i*2.4,size=.035+Math.max(0,Math.sin(pulse))*.035;
          this.sphere(arms,pos[0]+Math.sin(pulse)*.24,pos[1]+1.86+Math.cos(pulse*1.3)*.12,pos[2],size,size,size,this.palette.lamp,7,4);
        }
      }
      if(contacts.p.length){
        this.contactMesh=this.upload(contacts,this.contactMesh,true);
        gl.depthMask(false);this.drawMesh(this.contactMesh);gl.depthMask(true);
      }
      this.armMesh=this.upload(arms,this.armMesh,true);this.drawMesh(this.armMesh);
      const followedPosition=this.followId&&this.positions[this.followId];
      const activeRoom=followedPosition?this.sceneForPosition(followedPosition):persistedSceneToView[this.focusScene]||this.focusScene;
      for(const [key,el] of this.labels){let pos;
        if(this.firstPerson){el.hidden=true;continue;}
        const object=objectHotspots[key];
        if(sceneTargets[key]){const point=sceneTargets[key];pos=[point[0],point[1]+.1,point[2]];}
        else if(object)pos=object.position;
        else if(key==="office")pos=[-4.3,.08,3.7];else if(key==="meeting")pos=[4.75,.08,-.1];else if(key==="lounge")pos=[4.75,.08,4.7];
        else if(key.startsWith("desk-")){const p=this.seatPosition(key);pos=[p[0],p[1]+1.95,p[2]];}
        else{const p=this.positions[key];if(p)pos=[p[0],p[1]+1.82,p[2]];}
        const layer=sceneTargets[key]?floorIndex(sceneTargets[key][1]):key.startsWith("desk-")?seatMap(key).floor:this.positions[key]?(this.stairFloor(this.positions[key])??floorIndex(this.positions[key][1])):0;
        const labelOnView=object?!this.editing&&activeRoom===object.scene:wholeCampus?(key==="roof-garden"||key==="outdoor-parking"):layer===visibleFloor;
        const q=pos&&labelOnView&&this.project(pos),visible=q&&q.x>4&&q.x<this.width-4&&q.y>4&&q.y<this.height-30&&Math.cos(this.theta)>-.15;
        el.hidden=!visible;if(visible)el.style.transform="translate("+q.x.toFixed(1)+"px,"+q.y.toFixed(1)+"px) translate(-50%,-100%)";
      }
      if(this.state.chairman?.speech){
        const pos=this.positions.chairman;
        const point=!this.firstPerson&&pos&&this.project([pos[0],pos[1]+2.05,pos[2]]);
        const visible=point&&(this.stairFloor(pos)??floorIndex(pos[1]))===visibleFloor&&point.x>0&&point.x<this.width&&point.y>0&&point.y<this.height;
        this.callbacks.onChairmanSpeechAnchor?.(visible?point:null,this.width);
      }
      this.canvas.dataset.rendered="true";
    }
    request() {
      if(this.disposed||this.suspended||this.lost||document.hidden||!this.visible||this.raf)return;
      this.raf=requestAnimationFrame(now=>{this.raf=null;if(this.disposed||this.suspended||document.hidden||!this.visible||this.lost)return;
        if(now-this.lastFrame>=33){this.lastFrame=now;this.render(now);}
        else {this.request();return;}
        if((this.motion&&this.actorList().some(e=>!['off','away'].includes(e.status)))||
          this.chairmanTour||(this.chairmanDriving&&this.chairmanInput?.some(Boolean)))this.request();
      });
    }
    pointerDown(e,seat) {
      if(e.button!==0||!this.state)return;e.preventDefault();this.canvas.focus({preventScroll:true});this.canvas.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(this.firstPerson&&this.pointers.size>1)return;
      if(this.pointers.size===2){this.cancelDrag();this.pinchDistance=this.pointerDistance();this.pinchZoom=this.zoom;return;}
      const picked=seat||(this.editing&&this.seatAt(e.clientX,e.clientY));
      this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,theta:this.firstPerson?this.firstPersonYaw:this.theta,phi:this.firstPerson?this.firstPersonPitch:this.phi,seat:picked,origin:picked?this.ground(e.clientX,e.clientY,FLOOR_Y[seatMap(picked).floor]+1.02):null,moved:false};
    }
    pointerDistance(){const p=[...this.pointers.values()];return p.length===2?Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y):0;}
    pointerMove(e) {
      if(!this.pointers.has(e.pointerId))return;this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(!this.firstPerson&&this.pointers.size===2){this.zoom=clamp(this.pinchZoom*this.pinchDistance/Math.max(10,this.pointerDistance()),.67,1.65);this.request();return;}
      const d=this.drag;if(!d||d.id!==e.pointerId)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;
      if(Math.hypot(dx,dy)>5&&!d.moved){d.moved=true;if(d.seat)this.callbacks.onDrag?.(true);}
      if(!d.moved)return;
      if(d.seat&&d.origin){const map=seatMap(d.seat),p=this.ground(e.clientX,e.clientY,FLOOR_Y[map.floor]+1.02);if(!p)return;const old=this.state.layout[d.seat];this.previewLayout={...this.state.layout,[d.seat]:{x:clamp(Math.round(old.x+(p[0]-d.origin[0])/map.sx),0,78),y:clamp(Math.round(old.y+(p[2]-d.origin[2])/map.sz),0,65)}};this.rebuild();}
      else if(this.firstPerson){
        this.firstPersonYaw=d.theta-dx*.005;
        this.firstPersonPitch=clamp(d.phi-dy*.0045,-1.18,1.18);
      }else{this.theta=d.theta-dx*.007;this.phi=clamp(d.phi+dy*.005,.38,1.44);}
      this.request();
    }
    async pointerUp(e) {
      this.pointers.delete(e.pointerId);if(this.canvas.hasPointerCapture(e.pointerId))this.canvas.releasePointerCapture(e.pointerId);
      const d=this.drag;if(!d||d.id!==e.pointerId)return;this.drag=null;const next=this.previewLayout?.[d.seat];
      this.previewLayout=null;this.callbacks.onDrag?.(false);
      if(this.firstPerson){this.request();return;}
      if(d.seat&&d.moved&&next)await this.callbacks.onMove?.(d.seat,next);
      else if(!d.moved){if(d.seat)this.callbacks.onSeat?.(d.seat);else{const rect=this.canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;const person=this.hits?.map(p=>({...p,d:Math.hypot(p.x-x,p.y-y)})).sort((a,b)=>a.d-b.d)[0];if(person&&person.d<26)this.callbacks.onEmployee?.(person.id);else{const seat=this.seatAt(e.clientX,e.clientY);if(seat)this.callbacks.onSeat?.(seat);}}}
      if(this.state&&!this.lost){this.rebuild();this.request();}
    }
    cancelDrag() {this.drag=null;this.previewLayout=null;this.callbacks.onDrag?.(false);if(this.state&&!this.lost){this.rebuild();this.request();}}
    bind() {
      const c=this.canvas,on=(el,name,fn,options={})=>el.addEventListener(name,fn,{...options,signal:this.abort.signal});
      on(c,"pointerdown",e=>this.pointerDown(e));on(c,"pointermove",e=>this.pointerMove(e));on(c,"pointerup",e=>this.pointerUp(e));
      on(c,"pointercancel",e=>{this.pointers.delete(e.pointerId);this.cancelDrag();});
      on(c,"wheel",e=>{e.preventDefault();if(this.firstPerson){this.firstPersonFov=clamp(this.firstPersonFov+e.deltaY*.025,54,82);this.request();return;}this.zoom=clamp(this.zoom*Math.exp(e.deltaY*.001),.67,1.65);this.request();},{passive:false});
      on(c,"keydown",e=>{if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey)return;
        if(this.firstPerson){
          const viewKeys={q:()=>this.firstPersonYaw+=.10,e:()=>this.firstPersonYaw-=.10,r:()=>this.firstPersonPitch=clamp(this.firstPersonPitch+.08,-1.18,1.18),f:()=>this.firstPersonPitch=clamp(this.firstPersonPitch-.08,-1.18,1.18),home:()=>this.firstPersonPitch=0};
          const view=viewKeys[e.key.toLowerCase()];if(view){e.preventDefault();view();this.request();}
          return;
        }
        const actions={ArrowLeft:()=>this.theta-=.12,ArrowRight:()=>this.theta+=.12,ArrowUp:()=>this.phi=clamp(this.phi-.08,.38,1.44),ArrowDown:()=>this.phi=clamp(this.phi+.08,.38,1.44),"+":()=>this.zoom=clamp(this.zoom-.1,.67,1.65),"=":()=>this.zoom=clamp(this.zoom-.1,.67,1.65),"-":()=>this.zoom=clamp(this.zoom+.1,.67,1.65),Home:()=>this.reset()};if(actions[e.key]){e.preventDefault();actions[e.key]();this.request();}});
      on(document,"visibilitychange",()=>{if(document.hidden){cancelAnimationFrame(this.raf);this.raf=null;}else this.request();});
      on(c,"webglcontextlost",e=>{e.preventDefault();this.setFirstPerson(false);this.lost=true;this.stopChairmanTour();cancelAnimationFrame(this.raf);this.raf=null;this.callbacks.onStatus?.("3D 图形上下文中断，正在等待浏览器恢复");});
      on(c,"webglcontextrestored",()=>{try{this.initGL();this.lost=false;this.update(this.state,this.theme);this.callbacks.onStatus?.("3D 场景已恢复");}catch(error){this.callbacks.onStatus?.("3D 恢复失败，请刷新页面");}});
      on(window,"pagehide",event=>{
        this.rememberChairmanPosition();
        if(!event.persisted){this.dispose();return;}
        // The back/forward cache restores this same document and listeners.
        // Pause work, but do not remove its canvas or release the WebGL scene.
        this.suspended=true;
        cancelAnimationFrame(this.raf);this.raf=null;
        this.chairmanInput=[0,0];this.chairmanStep=null;
        this.pointers.clear();
        if(this.drag)this.cancelDrag();
      });
      on(window,"pageshow",event=>{
        if(!event.persisted)return;
        this.suspended=false;
        this.lastFrame=0;this.lastRender=0;this.lastCameraAt=0;
        this.request();
      });
    }
    fitView(){
      if(this.firstPerson){this.firstPersonFov=66;this.firstPersonPitch=0;this.request();return;}
      if(this.followId)this.zoom=.82;
      else if(floorTargets[this.focusScene])this.zoom=.96;
      else if(ROOM_PLAN[persistedSceneToView[this.focusScene]||this.focusScene])this.zoom=.9;
      else this.zoom=1;
      this.request();
    }
    setView(view){if(this.firstPerson&&(view==="in"||view==="out")){this.firstPersonFov=clamp(this.firstPersonFov+(view==="in"?-5:5),54,82);this.request();return;}if(this.firstPerson)this.setFirstPerson(false);if(view==="top"){this.theta=0;this.phi=1.43;this.zoom=.91;}else if(view==="in")this.zoom=clamp(this.zoom-.12,.67,1.65);else if(view==="out")this.zoom=clamp(this.zoom+.12,.67,1.65);else this.reset();this.request();}
    setFollow(id){if(id!=="chairman"&&this.firstPerson)this.setFirstPerson(false);this.followId=this.actorList().some(person=>person.id===id)?id:"";this.focusScene="overview";this.followScene="";this.zoom=this.followId ? 0.82 : 1;this.request();}
    focusZone(scene){if(!(scene in sceneTargets))return;if(this.firstPerson)this.setFirstPerson(false);this.followId="";this.followScene="";this.focusScene=scene;this.zoom=scene==="overview"?1:(floorTargets[scene] ? .96 : .9);this.request();}
    focusFloor(floor){const scene={"1F":"floor-1F","2F":"floor-2F","3F":"floor-3F","屋顶":"floor-roof","室外":"floor-outdoor"}[floor]||floor;if(!(scene in floorTargets))return false;this.focusZone(scene);return true;}
    reset(){if(this.firstPerson)this.setFirstPerson(false);this.theta=.48;this.phi=.58;this.zoom=this.followId ? 0.82 : 1;this.focusScene="overview";this.request();}
    dispose(){this.disposed=true;cancelAnimationFrame(this.raf);this.abort?.abort();this.resizeObserver?.disconnect();this.intersection?.disconnect();this.root.classList.remove("has-webgl","pixel-art-scene","editing-3d","first-person-3d");this.canvas.remove();this.labelLayer.remove();if(this.gl){this.meshes.forEach(m=>m.buffers.forEach(b=>this.gl.deleteBuffer(b)));if(this.atlasTexture)this.gl.deleteTexture(this.atlasTexture);if(this.program)this.gl.deleteProgram(this.program);}}
  }
  window.CompanyOffice3D={create:(root,callbacks)=>new Renderer(root,callbacks)};
})();
