/* Local WebGL miniature office. Geometry and themes do not require a CDN. */
(() => {
  "use strict";
    const color=(hex,fallback="#ffffff")=>{const m=/^#([0-9a-f]{6})/i.exec(hex||fallback)||/^#([0-9a-f]{6})/i.exec(fallback);return [0,2,4].map(i=>parseInt(m[1].slice(i,i+2),16)/255);};
  const mix=(a,b,t)=>a.map((v,i)=>v*(1-t)+b[i]*t), add=(a,b)=>a.map((v,i)=>v+b[i]), mul=(a,s)=>a.map(v=>v*s), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], norm=a=>mul(a,1/(Math.hypot(...a)||1));
  function perspective(fov,aspect,near,far){const f=1/Math.tan(fov/2),nf=1/(near-far),o=new Float32Array(16);o[0]=f/aspect;o[5]=f;o[10]=(far+near)*nf;o[11]=-1;o[14]=2*far*near*nf;return o;}
  function lookAt(eye,center,up){const z=norm(sub(eye,center)),x=norm(cross(up,z)),y=cross(z,x),o=new Float32Array(16);o[0]=x[0];o[1]=y[0];o[2]=z[0];o[4]=x[1];o[5]=y[1];o[6]=z[1];o[8]=x[2];o[9]=y[2];o[10]=z[2];o[12]=-dot(x,eye);o[13]=-dot(y,eye);o[14]=-dot(z,eye);o[15]=1;return o;}
  function multiply(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o;}
  function project(p,m,w,h){const [x,y,z]=p,cx=m[0]*x+m[4]*y+m[8]*z+m[12],cy=m[1]*x+m[5]*y+m[9]*z+m[13],cw=m[3]*x+m[7]*y+m[11]*z+m[15];return cw>0?{x:(cx/cw+1)*w/2,y:(1-cy/cw)*h/2}:null;}


  const empty = () => ({p:[], n:[], c:[]});
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const statuses = {idle:"在岗",thinking:"思考中",meeting:"会议中",break:"休息中",patrol:"巡查中"};
  // 场景目录与后端保持稳定的 scene id，旧版 open/meeting/lounge 仍然兼容。
  const sceneCatalog = [
    ["f1-open","1F / 公共办公区","open"], ["f1-meeting","1F / 会议室","meeting"],
    ["f1-lounge","1F / 茶水间","lounge"], ["f1-bathroom","1F / 卫生间","bathroom"],
    ["f1-cafeteria","1F / 食堂","cafeteria"], ["f2-manager-a","2F / 主管办公室 A","manager-a"],
    ["f2-manager-b","2F / 主管办公室 B","manager-b"], ["f2-manager-lounge","2F / 管理层休息区","manager-lounge"],
    ["f3-chairman","3F / 董事长办公室","chairman"], ["f3-executive-lounge","3F / 董事会客厅","executive-lounge"],
    ["f3-archive-room","3F / 公司档案室","archive-room"],
    ["outdoor-parking","室外 / 停车区","parking"]
  ];
  const persistedSceneToView = {
    open:"f1-open", "public-office":"f1-open", "f1-open":"f1-open",
    meeting:"f1-meeting", "meeting-room":"f1-meeting", "f1-meeting":"f1-meeting",
    lounge:"f1-lounge", "tea-room":"f1-lounge", "f1-lounge":"f1-lounge",
    bathroom:"f1-bathroom", restroom:"f1-bathroom", "f1-bathroom":"f1-bathroom",
    cafeteria:"f1-cafeteria", "f1-cafeteria":"f1-cafeteria",
    "manager-a":"f2-manager-a", "supervisor-office-a":"f2-manager-a", "f2-manager-a":"f2-manager-a",
    "manager-b":"f2-manager-b", "supervisor-office-b":"f2-manager-b", "f2-manager-b":"f2-manager-b",
    "manager-lounge":"f2-manager-lounge", "f2-manager-lounge":"f2-manager-lounge",
    "chairman-office":"f3-chairman", chairman:"f3-chairman",
    "executive-lounge":"f3-executive-lounge", "f3-executive-lounge":"f3-executive-lounge",
    "archive-room":"f3-archive-room", "f3-archive-room":"f3-archive-room",
    parking:"outdoor-parking", "outdoor-parking":"outdoor-parking"
  };
  // Backend coordinates describe a scene-local point. Reproject them around each
  // room's anchor because the rendered building uses separate coordinates and
  // each floor is a small vertical slice in this camera view.
  const chairmanAnchors = {
    "public-office":{view:"f1-open",logical:[0,0,0],world:[0,.02,.75]},
    "meeting-room":{view:"f1-meeting",logical:[3.5,0,-1.4],world:[4.75,.02,-2.1]},
    "tea-room":{view:"f1-lounge",logical:[4.2,0,2.2],world:[4.75,.02,2.35]},
    restroom:{view:"f1-bathroom",logical:[-3.8,0,3.1],world:[9.2,.02,-2.25]},
    cafeteria:{view:"f1-cafeteria",logical:[5,0,4],world:[10.95,.02,2.25]},
    "supervisor-office-a":{view:"f2-manager-a",logical:[-2.4,1,-1.2],world:[9.2,1.34,-2.25]},
    "supervisor-office-b":{view:"f2-manager-b",logical:[2.4,1,-1.2],world:[10.95,1.34,2.25]},
    "manager-lounge":{view:"f2-manager-lounge",logical:[0,1,2.2],world:[10.05,1.34,.05]},
    "chairman-office":{view:"f3-chairman",logical:[0,2,-1],world:[10.05,2.66,.1]},
    "executive-lounge":{view:"f3-executive-lounge",logical:[2.8,2,2],world:[10.05,2.66,2.95]},
    "archive-room":{view:"f3-archive-room",logical:[-2.8,2,2],world:[8.55,2.66,-2.15]},
    parking:{view:"outdoor-parking",logical:[0,-1,6],world:[-9.1,.02,.1]}
  };
  const canonicalScene = scene => {
    const view=persistedSceneToView[scene]||"f3-chairman";
    return Object.keys(chairmanAnchors).find(id=>chairmanAnchors[id].view===view&&persistedSceneToView[id]===view)||"chairman-office";
  };
  const chairmanWorldPosition = chairman => {
    const raw=chairman.scene||chairman.scene_id||"chairman-office",canonical=chairmanAnchors[raw]?raw:canonicalScene(raw);
    const anchor=chairmanAnchors[canonical],logical=chairman.position;
    if(!logical||![logical.x,logical.y,logical.z].every(Number.isFinite))return anchor.world.slice();
    const dx=clamp((logical.x-anchor.logical[0])*.35,-1.35,1.35);
    const dz=clamp((logical.z-anchor.logical[2])*.35,-1.35,1.35);
    const dy=clamp((logical.y-anchor.logical[1])*1.32,-.65,.65);
    const floorY=Number.isFinite(chairman.floor) ? .02+clamp(chairman.floor-1,0,2)*1.32 : anchor.world[1]+dy;
    return [anchor.world[0]+dx,floorY,anchor.world[2]+dz];
  };
  const sceneTargets = {
    overview:[0,.7,0], open:[-.7,.65,-.2], meeting:[4.75,.65,-2.1], lounge:[4.75,.65,2.25],
    "f1-open":[-.7,.65,-.2], "f1-meeting":[4.75,.65,-2.1], "f1-lounge":[4.75,.65,2.25],
    "f1-bathroom":[10.05,.65,-2.25], "f1-cafeteria":[10.05,.65,2.25],
    "f2-manager-a":[10.05,1.8,-2.25], "f2-manager-b":[10.05,1.8,2.25],
    "f2-manager-lounge":[10.05,1.8,.05],
    "f3-chairman":[10.05,3.05,.1], "f3-executive-lounge":[10.05,3.05,2.95],
    "f3-archive-room":[8.55,3.05,-2.15], "outdoor-parking":[-9.1,.45,.1], parking:[-9.1,.45,.1]
  };
  const scenePoints = {
    "f1-open":[0,.02,.75], "f1-meeting":[4.75,.02,-2.1], "f1-lounge":[4.75,.02,2.35],
    "f1-bathroom":[9.2,.02,-2.25], "f1-cafeteria":[10.95,.02,2.25],
    "f2-manager-a":[9.2,1.34,-2.25], "f2-manager-b":[10.95,1.34,2.25],
    "f2-manager-lounge":[10.05,1.34,.05],
    "f3-chairman":[10.05,2.66,.1], "f3-executive-lounge":[10.05,2.66,2.95],
    "f3-archive-room":[8.55,2.66,-2.15], "outdoor-parking":[-9.1,.02,.1]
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
      this.root=root;this.callbacks=callbacks;this.positions={};this.people=new Map();this.labels=new Map();this.meshes=[];this.pointers=new Map();
      this.theta=.48;this.phi=.79;this.zoom=1;this.target=[0,.65,0];this.focusScene="overview";this.followId="";this.followScene="";this.visible=true;this.lastFrame=0;this.action=null;this.actorTrips=new Map();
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
        root.classList.add("has-webgl");this.request();
      } catch(error) { this.dispose();throw error; }
    }
    initGL() {
      const gl=this.gl;
      const vertex="attribute vec3 aP;attribute vec3 aN;attribute vec3 aC;uniform mat4 uM;uniform vec3 uOffset;uniform float uYaw;varying vec3 vC;varying vec3 vN;varying vec3 vWorld;vec3 rotateY(vec3 v){float c=cos(uYaw),s=sin(uYaw);return vec3(c*v.x+s*v.z,v.y,-s*v.x+c*v.z);}void main(){vWorld=rotateY(aP)+uOffset;vN=normalize(rotateY(aN));vC=aC;gl_Position=uM*vec4(vWorld,1.0);}";
      const fragment="precision mediump float;varying vec3 vC;varying vec3 vN;varying vec3 vWorld;uniform vec3 uEye;uniform float uLight;uniform float uTime;void main(){vec3 n=normalize(vN);vec3 lightDir=normalize(vec3(-0.55,0.88,0.42));vec3 viewDir=normalize(uEye-vWorld);vec3 halfDir=normalize(lightDir+viewDir);float diffuse=max(dot(n,lightDir),0.0);float spec=pow(max(dot(n,halfDir),0.0),24.0);float rim=pow(1.0-max(dot(n,viewDir),0.0),2.0);float shimmer=0.018*sin(uTime*1.2+vWorld.x*0.7+vWorld.z*0.45);vec3 base=vC*(0.56+0.39*diffuse);vec3 shine=vec3(1.0,0.91,0.76)*(spec*0.25+rim*0.09+shimmer);gl_FragColor=vec4(clamp((base+shine)*uLight,0.0,1.0),1.0);}";
      const compile=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const message=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(message);}return s;};
      const shaders=[];
      try {
        shaders.push(compile(gl.VERTEX_SHADER,vertex),compile(gl.FRAGMENT_SHADER,fragment));
        this.program=gl.createProgram();shaders.forEach(s=>gl.attachShader(this.program,s));gl.linkProgram(this.program);
        if(!gl.getProgramParameter(this.program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(this.program));
      } finally {shaders.forEach(s=>gl.deleteShader(s));}
      this.loc={p:gl.getAttribLocation(this.program,"aP"),n:gl.getAttribLocation(this.program,"aN"),c:gl.getAttribLocation(this.program,"aC"),m:gl.getUniformLocation(this.program,"uM"),offset:gl.getUniformLocation(this.program,"uOffset"),yaw:gl.getUniformLocation(this.program,"uYaw"),light:gl.getUniformLocation(this.program,"uLight"),eye:gl.getUniformLocation(this.program,"uEye"),time:gl.getUniformLocation(this.program,"uTime")};
      gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
      this.meshes=[];this.people.clear();this.staticMesh=null;this.armMesh=null;this.signature="";
    }
    upload(geometry, previous, dynamic=false) {
      const gl=this.gl,mesh=previous||{buffers:[gl.createBuffer(),gl.createBuffer(),gl.createBuffer()]};
      if(!previous)this.meshes.push(mesh);
      for(const [i,key] of ["p","n","c"].entries()){gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffers[i]);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(geometry[key]),dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);}
      mesh.count=geometry.p.length/3;return mesh;
    }
    deleteMesh(mesh) {if(!mesh)return;mesh.buffers.forEach(b=>this.gl.deleteBuffer(b));this.meshes=this.meshes.filter(m=>m!==mesh);}
        quad(a,b,c,d,col,normal,arr){for(const p of [a,b,c,a,c,d]){arr.p.push(...p);arr.n.push(...normal);arr.c.push(...col);}}
    smoothQuad(a,b,c,d,col,arr){for(const v of [a,b,c,a,c,d]){arr.p.push(...v.p);arr.n.push(...v.n);arr.c.push(...col);}}
    box(arr,x,y,z,w,h,d,col){const x0=x-w/2,x1=x+w/2,y0=y-h/2,y1=y+h/2,z0=z-d/2,z1=z+d/2,q=(a,b,c,e,n)=>this.quad(a,b,c,e,col,n,arr);q([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],[0,0,1]);q([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],[0,0,-1]);q([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],[-1,0,0]);q([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[1,0,0]);q([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],[0,1,0]);q([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],[0,-1,0]);}
    sphere(arr,x,y,z,rx,ry,rz,col,seg=9,rings=6){for(let j=0;j<rings;j++)for(let i=0;i<seg;i++){const at=(u,v)=>{const t=v*Math.PI,a=u*Math.PI*2,n=[Math.sin(t)*Math.cos(a),Math.cos(t),Math.sin(t)*Math.sin(a)];return{p:[x+n[0]*rx,y+n[1]*ry,z+n[2]*rz],n};};this.smoothQuad(at(i/seg,j/rings),at((i+1)/seg,j/rings),at((i+1)/seg,(j+1)/rings),at(i/seg,(j+1)/rings),col,arr);}}
    cylinder(arr,a,b,r,col,seg=8){const axis=norm(sub(b,a)),ref=Math.abs(axis[1])>.92?[1,0,0]:[0,1,0],u=norm(cross(axis,ref)),v=norm(cross(axis,u));for(let i=0;i<seg;i++){const at=t=>add(a,add(mul(u,Math.cos(t)*r),mul(v,Math.sin(t)*r))),p=at(i*2*Math.PI/seg),q=at((i+1)*2*Math.PI/seg),n=norm(add(norm(sub(p,a)),norm(sub(q,a))));this.quad(p,q,add(q,sub(b,a)),add(p,sub(b,a)),col,n,arr);this.quad(a,q,p,a,col,mul(axis,-1),arr);this.quad(b,add(p,sub(b,a)),add(q,sub(b,a)),b,col,axis,arr);}}

    seatPosition(seat, layout=this.previewLayout||this.state.layout) {
      const pos=layout[seat];return[-6.2+pos.x*.158,.02,-4.75+pos.y*.106];
    }
    shadow(a,x,z,rx,rz) {
      const p=this.palette;this.sphere(a,x,.031,z,rx,.007,rz,mix(p.floor,p.edge,.12),16,3);
      this.sphere(a,x,.04,z,rx*.73,.008,rz*.7,mix(p.floor,p.edge,.18),16,3);
    }
    plant(a,x,z,scale=1) {
      const p=this.palette;this.shadow(a,x,z,.31*scale,.26*scale);
      this.cylinder(a,[x,.05,z],[x,.39*scale,z],.19*scale,p.surface,12);
      this.cylinder(a,[x,.38*scale,z],[x,.91*scale,z],.035*scale,p.edge,8);
      for(let i=0;i<6;i++){const t=i*2.4,y=(.65+i*.07)*scale;this.sphere(a,x+Math.cos(t)*.18*scale,y,z+Math.sin(t)*.17*scale,.2*scale,.11*scale,.16*scale,mix(p.plant,p.surface,(i%3)*.08),10,6);}
    }
    room() {
      const a=empty(),p=this.palette,dark=mix(p.edge,[0,0,0],.45),wood=mix(p.desk,p.surface,.25);
      // 扩展成三层公司：左侧保留开放办公区，右侧叠放主管室/董事长室，外侧增加停车区。
      // 这些结构使用程序化几何，主题切换时会自动沿用同一套材质。
      this.box(a,10.05,-.12,0,5.35,.22,10.05,mix(p.edge,p.surface,.12));
      for(const y of [.02,1.34,2.66]){
        this.box(a,10.05,y,0,5.05,.1,9.55,p.floor);
        this.box(a,12.52,y+.78,0,.16,1.55,9.7,mix(p.wall,p.edge,.1));
      }
      for(const y of [.78,2.1,3.42]){
        this.box(a,10.05,y,-4.74,5.05,1.45,.12,p.wall);
        this.box(a,10.05,y,4.74,5.05,1.45,.12,p.wall);
      }
      // 一楼功能房：卫生间、食堂；二楼两间主管室；三楼董事长办公室。
      const roomSign=(x,y,z,w,col)=>{this.box(a,x,y,z,w,.035,.035,col);};
      roomSign(9.2,.24,-2.18,1.3,p.window);roomSign(10.95,.24,2.18,1.3,p.accent);
      roomSign(9.2,1.56,-2.18,1.7,p.window);roomSign(10.95,1.56,-2.18,1.7,p.accent);
      roomSign(10.05,2.88,.1,3.25,p.lamp);
      // 卫生间隔间、洗手台与镜面。
      for(const z of [-3.25,-2.3,-1.35]){this.box(a,8.35,.7,z,.08,1.35,.08,p.surface);this.box(a,9.12,.7,z,.08,1.35,.08,p.surface);this.box(a,8.74,1.35,z,.85,.08,.08,p.edge);this.box(a,8.74,.17,z+.19,.64,.24,.38,p.surface);}
      this.box(a,9.63,.75,-3.2,.82,.14,.48,wood);this.box(a,9.63,1.23,-3.42,.82,.72,.08,p.window);
      for(const x of [9.38,9.88])this.sphere(a,x,.92,-3.2,.13,.08,.12,p.surface,10,6);
      // 食堂有取餐台、餐桌和成组座椅，和会议桌的椭圆形区别开。
      this.box(a,10.92,.78,4.22,3.1,.16,.58,wood);this.box(a,10.92,.48,4.22,2.95,.48,.45,p.edge);
      for(let i=0;i<3;i++){const x=9.25+i*1.65;this.box(a,x,.78,1.05,1.25,.13,.86,wood);this.cylinder(a,[x,.12,1.05],[x,.7,1.05],.07,dark,9);for(const side of [-1,1]){this.box(a,x,.38,1.05+side*.68,.38,.58,.3,p.plant);this.box(a,x,.63,1.05+side*.68,.4,.12,.3,p.plant);}}
      for(const x of [9.82,10.92,12.02])this.box(a,x,1.08,4.13,.43,.04,.22,p.surface);
      // 电梯井和每层的门让三层体块结构更容易读懂。
      this.box(a,11.86,1.98,-.02,.62,3.85,.18,p.edge);
      for(const y of [.69,2.01,3.33]){this.box(a,11.86,y,-.11,.48,1.05,.05,p.surface);this.box(a,11.86,y,-.075,.025,.92,.018,p.window);this.sphere(a,12.08,y,-.045,.025,.025,.018,p.lamp,7,4);}
      // 主管办公室配办公桌和文件柜。
      for(const [x,z] of [[9.2,-2.22],[10.95,-2.22],[9.2,2.22],[10.95,2.22]]){
        this.box(a,x,1.98,z,.95,.12,.5,wood);this.box(a,x,1.68,z,.08,.55,.08,dark);
        this.box(a,x-.32,1.9,z-.18,.16,.28,.24,p.edge);this.sphere(a,x+.28,2.1,z-.18,.07,.07,.07,p.lamp,8,5);
      }
      // Two upper floors are split into separate rooms with broad door openings.
      for(const floorY of [1.34,2.66])for(const z of floorY<2?[-1.35,1.35]:[-1.4,1.4]){
        this.box(a,9.08,floorY+.57,z,1.88,1.12,.09,p.wall);
        this.box(a,11.02,floorY+.57,z,1.88,1.12,.09,p.wall);
        this.box(a,10.05,floorY+1.15,z,1.15,.045,.1,p.edge);
      }
      // 2F 管理层休息区 has a sofa, low table, coffee and wall shelf.
      this.box(a,9.35,1.66,.35,1.18,.42,.48,mix(p.plant,p.surface,.18));
      this.box(a,9.35,1.98,.12,1.18,.55,.16,mix(p.plant,p.surface,.18));
      this.box(a,10.65,1.49,.25,.82,.08,.5,wood);
      for(const x of [10.34,10.95])this.box(a,x,1.39,.25,.07,.2,.07,dark);
      this.cylinder(a,[10.18,1.54,.23],[10.18,1.68,.23],.07,p.surface,10);
      this.sphere(a,10.18,1.68,.23,.055,.012,.055,p.edge,9,5);
      this.box(a,11.72,1.78,-.45,.28,.78,.55,wood);
      for(let i=0;i<3;i++)this.box(a,11.72,1.53+i*.22,-.45,.3,.025,.57,p.edge);
      // 董事长办公室更宽敞：大班台、沙发、奖章墙和专属灯。
      this.box(a,10.05,3.43,.2,3.1,.16,1.08,wood);this.box(a,10.05,2.86,.2,2.9,1.05,.78,mix(p.desk,p.surface,.5));
      this.box(a,10.05,3.88,-4.46,2.9,1.1,.12,p.edge);this.box(a,10.05,3.88,-4.38,2.65,.88,.035,p.lamp);
      this.box(a,10.05,2.84,2.95,2.15,.14,.72,mix(p.plant,p.surface,.35));
      for(const x of [9.18,10.92])this.box(a,x,3.05,2.95,.15,.75,.55,p.edge);
      // 3F 董事会客厅休闲桌，供董事长会客与小型讨论。
      this.box(a,10.05,2.78,2.95,1.35,.12,.65,wood);
      this.box(a,10.05,2.64,2.95,.09,.22,.09,dark);
      this.box(a,9.2,3.12,2.95,.16,.48,.48,p.edge);this.box(a,10.9,3.12,2.95,.16,.48,.48,p.edge);
      // 档案室加入分层柜体、文件夹和整理台。
      for(const x of [8.28,8.68,9.08]){
        this.box(a,x,3.3,-3.15,.31,1.18,.48,wood);
        for(let i=0;i<4;i++){const y=2.86+i*.27;this.box(a,x,y,-2.89,.28,.025,.025,p.edge);this.box(a,x-.07+(i%2)*.13,y+.1,-3.13,.1,.16,.04,[p.accent,p.window,p.plant,p.lamp][i]);}
      }
      this.box(a,9.5,3.02,-1.8,.72,.09,.48,wood);
      this.sphere(a,11.93,3.15,1.35,.28,.08,.2,p.lamp,12,6);this.cylinder(a,[11.93,3.05,1.35],[11.93,3.55,1.35],.035,p.edge,8);
      // 室外停车区：车位、车道和入口灯。
      this.box(a,-9.45,.018,0,3.35,.03,9.6,mix(p.floor,p.edge,.2));
      this.box(a,-9.45,.035,0,.18,.018,9.2,p.edge);
      for(const z of [-3.5,-1.15,1.2,3.55]){this.box(a,-10.28,.05,z,1.45,.018,.055,p.window);this.box(a,-8.62,.05,z,1.45,.018,.055,p.window);}
      for(const z of [-4.55,-2.2,.15,2.5,4.85])this.box(a,-9.45,.06,z,.045,.02,1.8,p.surface);
      this.box(a,-9.45,.12,-4.86,3.3,.18,.16,p.edge);this.sphere(a,-10.55,.42,-4.68,.11,.2,.11,p.lamp,10,6);this.sphere(a,-8.35,.42,-4.68,.11,.2,.11,p.lamp,10,6);
      const car=(x,z,body)=>{this.shadow(a,x,z,.64,.88);this.box(a,x,.34,z,.95,.34,1.55,body);this.box(a,x,.59,z-.08,.72,.35,.79,mix(body,p.window,.5));for(const dx of [-.49,.49])for(const dz of [-.49,.49])this.box(a,x+dx,.19,z+dz,.12,.25,.27,dark);for(const dx of [-.29,.29])this.box(a,x+dx,.32,z-.79,.14,.06,.045,p.lamp);};
      car(-10.28,-2.35,p.accent);car(-8.62,-2.35,p.window);car(-10.28,2.35,p.plant);car(-8.62,2.35,mix(p.accent,p.window,.4));
      this.box(a,0,-.28,0,14.35,.5,10.3,mix(p.edge,p.surface,.2));
      this.box(a,0,-.025,0,14.2,.08,10.1,p.floor);
      // Individual floorboards give the miniature a readable scale.
      for(let z=-4.6;z<5;z+=.46)for(let x=-6.8;x<7;x+=1.8){const offset=Math.round((z+4.6)/.46)%2*.85;const xx=Math.min(6.2,x+offset);this.box(a,xx,.023,z,1.72,.012,.44,mix(p.floor,p.surface,((Math.round(x*10)+Math.round(z*10))%5+5)*.008));}
      this.box(a,0,1.78,-4.95,14.2,3.55,.22,p.wall);
      this.box(a,-7,1.48,0,.2,2.95,10,mix(p.wall,p.edge,.08));
      this.box(a,0,.13,-4.78,14,.19,.09,p.edge);this.box(a,-6.85,.13,0,.09,.19,9.6,p.edge);
      this.box(a,0,3.56,-4.94,14.45,.11,.35,wood);
      this.box(a,-7,2.97,0,.35,.11,10.2,wood);
      for(const x of [-4.6,-1.6,1.4]){
        this.box(a,x,2.3,-4.78,2.17,1.6,.13,wood);this.box(a,x,2.3,-4.68,1.99,1.43,.08,p.window);
        this.box(a,x-.46,2.39,-4.62,.05,1.18,.02,mix(p.window,p.surface,.5));
        this.box(a,x,2.3,-4.59,.06,1.5,.07,p.surface);this.box(a,x,2.3,-4.59,2.1,.06,.07,p.surface);
        this.box(a,x,1.48,-4.58,2.3,.12,.4,wood);
      }
      // Rugs separate the meeting area and lounge from the desk zone.
      this.box(a,4.75,.048,-2.08,3.65,.025,3.8,mix(p.window,p.floor,.4));
      this.box(a,4.8,.048,2.4,3.7,.025,3.2,mix(p.plant,p.surface,.64));
      for(const seat of Object.keys(this.state.layout)){
        const [x,,z]=this.seatPosition(seat);this.shadow(a,x,z+.45,.95,.9);
        this.box(a,x,1.01,z,1.72,.14,.87,wood);this.box(a,x,.91,z,1.66,.08,.79,p.edge);
        for(const dx of [-.69,.69])for(const dz of [-.29,.29])this.box(a,x+dx,.47,z+dz,.075,.86,.075,dark);
        const owner=this.state.employees.find(e=>e.seat_id===seat),on=owner&&!['off','break','away'].includes(owner.status)&&this.state.lights_on;
        this.box(a,x,1.49,z-.18,.71,.55,.095,dark);this.box(a,x,1.5,z-.126,.62,.45,.02,on?p.window:mix(dark,p.window,.12));
        if(on){this.box(a,x-.13,1.58,z-.11,.23,.018,.01,p.surface);this.box(a,x-.06,1.5,z-.11,.37,.014,.01,mix(p.window,p.surface,.65));this.box(a,x-.1,1.43,z-.11,.3,.014,.01,mix(p.window,p.surface,.38));}
        this.box(a,x,1.16,z-.17,.09,.2,.1,dark);this.box(a,x,1.09,z-.11,.33,.03,.23,dark);
        this.box(a,x-.05,1.1,z+.24,.48,.04,.18,p.surface);for(let k=0;k<5;k++)this.box(a,x-.22+k*.08,1.126,z+.24,.045,.007,.11,mix(p.edge,p.surface,.4));
        this.sphere(a,x+.35,1.11,z+.23,.07,.04,.09,p.surface,8,5);
        const cz=z+.85;this.box(a,x,.59,cz,.57,.15,.53,p.plant);this.box(a,x,.78,cz+.24,.59,.42,.12,mix(p.plant,p.edge,.15));
        this.cylinder(a,[x,.12,cz],[x,.5,cz],.055,dark);for(let k=0;k<5;k++){const t=k*Math.PI*2/5;this.cylinder(a,[x,.13,cz],[x+Math.cos(t)*.29,.09,cz+Math.sin(t)*.29],.03,dark,7);}
        this.box(a,x+.66,1.1,z-.22,.17,.04,.17,dark);this.cylinder(a,[x+.66,1.12,z-.22],[x+.66,1.39,z-.22],.02,dark,7);
        this.sphere(a,x+.66,1.42,z-.22,.12,.065,.12,on?p.lamp:p.edge);
        this.decoration(a,seat,this.state.decorations[seat]);
      }
      this.shadow(a,4.75,-2.1,1.55,1.06);this.box(a,4.75,.91,-2.1,2.65,.15,1.45,wood);
      for(const x of [3.8,5.7])this.box(a,x,.45,-2.1,.13,.86,.68,p.edge);
      for(const [x,z] of [...Array.from({length:6},(_,i)=>[3.5+i*.5,-3.28]),...Array.from({length:6},(_,i)=>[3.5+i*.5,-.92])]){this.box(a,x,.53,z,.39,.12,.34,p.plant);this.box(a,x,.85,z+(z<-2?-.18:.18),.39,.57,.1,p.plant);this.cylinder(a,[x,.08,z],[x,.48,z],.055,dark);}
      this.box(a,4.75,2.3,-4.77,2.65,1.3,.14,p.edge);this.box(a,4.75,2.3,-4.68,2.45,1.12,.04,p.surface);
      for(let i=0;i<3;i++)this.box(a,4.08+i*.64,2.25,-4.64,.4,.31,.03,[p.accent,p.window,p.plant][i]);
      this.box(a,4.75,2.64,-4.64,1.72,.025,.02,p.edge);
      this.box(a,4.75,1.31,3.75,3,.13,.71,wood);this.box(a,4.75,.67,3.75,2.86,1.16,.59,mix(p.desk,p.surface,.58));
      for(const x of [3.83,4.75,5.67])this.box(a,x,.7,4.06,.015,1.03,.012,p.edge);
      this.box(a,4.1,1.63,3.72,.43,.5,.38,dark);this.box(a,4.1,1.67,3.93,.23,.29,.025,p.edge);
      this.cylinder(a,[4.1,1.4,3.96],[4.1,1.54,3.96],.065,p.surface,10);
      this.cylinder(a,[5.8,1.39,3.7],[5.8,1.79,3.7],.15,p.window,12);
      this.box(a,4.5,.37,1.2,1.9,.5,.65,p.plant);this.box(a,4.5,.72,.97,1.95,.61,.18,p.plant);
      for(const x of [3.58,5.42])this.box(a,x,.58,1.2,.19,.55,.72,mix(p.plant,p.surface,.15));
      for(const x of [4.08,4.92])this.box(a,x,.65,1.27,.72,.11,.5,mix(p.plant,p.surface,.2));
      this.cylinder(a,[4.55,.16,2.35],[4.55,.53,2.35],.06,p.edge);this.sphere(a,4.55,.59,2.35,.54,.07,.39,wood,14,5);
      this.plant(a,-6.35,-4.15,1.35);this.plant(a,6.3,-4.14,1.05);this.plant(a,6.22,2.5,1.1);this.plant(a,-6.3,3.9,1.2);
      this.box(a,-6.85,1.02,2.5,.12,2.02,1.3,p.edge);this.box(a,-6.76,1.02,2.5,.08,1.84,1.12,wood);
      this.sphere(a,-6.69,1.04,2.1,.06,.06,.06,p.lamp,8,5);
      // Wall shelves, books and a clock finish the room without external assets.
      this.box(a,-6.7,1.98,-1.4,.52,.12,2.4,wood);
      for(let i=0;i<7;i++)this.box(a,-6.7,2.21,-2.3+i*.25,.31,.4,.16,[p.plant,p.accent,p.window,p.edge][i%4]);
      this.sphere(a,-6.83,2.27,1.1,.05,.39,.39,p.surface,16,10);this.box(a,-6.75,2.37,1.1,.02,.22,.025,p.edge);this.box(a,-6.75,2.27,1.22,.02,.025,.25,p.edge);
      if(this.theme.style==="festival"){for(let i=0;i<8;i++){const x=-5.7+i*1.65;this.cylinder(a,[x,3.44,-4.42],[x,3,-4.42],.018,p.lamp,6);this.sphere(a,x,2.87,-4.42,.16,.22,.16,p.accent,10,7);this.box(a,x,2.63,-4.42,.018,.13,.018,p.lamp);}}
      if(this.theme.style==="neon"){this.box(a,0,3.38,-4.76,13.8,.035,.035,p.accent);this.box(a,-6.82,2.84,0,.035,.035,9.7,p.window);}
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
    personMesh(person,index) {
      const a=empty(),isChairman=person.id==="chairman",c=color(isChairman?"#33485c":person.color,"#ee9d68"),skin=[.98,.77,.63],hair=[[.27,.19,.17],[.22,.25,.22],[.29,.25,.22],[.3,.22,.29]][index%4];
      this.box(a,0,.7,-.02,.45,.49,.32,c);this.sphere(a,0,.93,-.02,.23,.15,.17,c);
      // 员工坐在电脑的 +Z 一侧，人物正面统一朝向电脑所在的 -Z。
      if(isChairman){
        this.box(a,0,.88,-.19,.18,.31,.035,this.palette.surface);
        this.box(a,0,.85,-.214,.055,.28,.03,this.palette.accent);
        this.sphere(a,-.15,.94,-.2,.035,.035,.025,this.palette.lamp,8,5);
      }else{
        this.box(a,0,.92,-.15,.1,.12,.025,this.palette.surface);this.box(a,0,.96,-.17,.07,.018,.01,this.palette.accent);
      }
      this.cylinder(a,[0,.93,0],[0,1.09,0],.085,skin);this.sphere(a,0,1.3,.02,.255,.285,.25,skin,14,10);
      this.sphere(a,0,1.47,.005,.26,.15,.25,hair,14,8);this.sphere(a,-.22,1.32,.01,.07,.16,.13,hair);
      // Eyes, brows and nose use small facial features so people read as people at scene scale.
      for(const x of [-.09,.09]){
        this.sphere(a,x,1.34,-.208,.043,.038,.025,this.palette.surface,9,6);
        this.sphere(a,x,1.34,-.231,.019,.023,.014,[.19,.22,.24],8,5);
        this.box(a,x,1.402,-.21,.075,.016,.025,hair);
      }
      this.sphere(a,0,1.275,-.238,.027,.04,.035,skin,8,5);
      for(const x of [-.15,.15])this.sphere(a,x,1.2,-.218,.035,.018,.014,[.94,.56,.48],8,5);
      this.box(a,0,1.2,-.259,.055,.014,.012,[.66,.34,.3]);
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
      let best="f1-open",distance=Infinity;
      for(const [scene,point] of Object.entries(scenePoints)){const d=Math.hypot((pos[0]||0)-point[0],((pos[1]||0)-point[1])*1.6,(pos[2]||0)-point[2]);if(d<distance){distance=d;best=scene;}}
      return best;
    }
    destination(person,index) {
      if(Array.isArray(person.scene_route)&&person.scene_route.length){
        const route=person.scene_route.map(scene=>persistedSceneToView[scene]||scene).filter(scene=>scenePoints[scene]);
        if(route.length){
          const start=Date.parse(person.route_started_at)||Date.now(),duration=Math.max(12,Number(person.route_loop_seconds)||36),segments=Math.max(1,route.length-1);
          const progress=((Date.now()-start)/1000%duration+duration)%duration/duration*segments,segment=Math.min(segments-1,Math.floor(progress)),blend=progress-segment;
          const from=scenePoints[route[segment]],to=scenePoints[route[Math.min(segment+1,route.length-1)]];
          return from.map((value,i)=>value+(to[i]-value)*blend);
        }
      }
      if(person.id==="chairman") {
        return chairmanWorldPosition(person);
      }
      if(person.status==="meeting"){const group=this.state.employees.filter(e=>e.status==="meeting"),i=group.findIndex(e=>e.id===person.id);return[3.8+(i%3)*.95,.02,i<3?-3.25:-.95];}
      if(person.status==="break")return[3.7+(index%3)*.8,.02,2.4+(Math.floor(index/3))*.45];
      const pos=this.seatPosition(person.seat_id);return[pos[0],.02,pos[2]+.72];
    }
    chairmanTravelPath(from,to) {
      const sameFloor=Math.abs(from[1]-to[1])<.66;
      if(sameFloor) {
        if((from[0]<-6)!==(to[0]<-6))return [from,[from[0],from[1],4.35],[-7.2,from[1],4.35],to];
        return [from,to];
      }
      const elevatorX=11.32,elevatorZ=-.08;
      const path=[from];
      if(from[0]<-6)path.push([-7.2,from[1],4.35],[0,from[1],4.35],[elevatorX,from[1],4.35]);
      else path.push([elevatorX,from[1],from[2]]);
      path.push([elevatorX,from[1],elevatorZ],[elevatorX,to[1],elevatorZ]);
      if(to[0]<-6)path.push([0,to[1],4.35],[-7.2,to[1],4.35]);
      else path.push([elevatorX,to[1],to[2]]);
      path.push(to);return path;
    }
    chairmanTripPosition(person,from,target,now) {
      if(!this.motion){this.actorTrips.delete(person.id);return {position:target,walking:false};}
      const key=JSON.stringify([person.scene,person.scene_id,person.position||target]);
      let trip=this.actorTrips.get(person.id);
      if(trip&&trip.key!==key) { this.actorTrips.delete(person.id);trip=null; }
      if(!trip&&person.status==="walking"&&Math.hypot(target[0]-from[0],target[1]-from[1],target[2]-from[2])>.22) {
        const path=this.chairmanTravelPath(from,target),length=path.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p[0]-path[i][0],p[1]-path[i][1],p[2]-path[i][2]),0);
        trip={key,path,started:now,duration:Math.max(850,length/4.5*1000),length};this.actorTrips.set(person.id,trip);
      }
      if(!trip)return {position:target,walking:false};
      const progress=clamp((now-trip.started)/trip.duration,0,1);
      if(progress>=1){this.actorTrips.delete(person.id);return {position:target,walking:false};}
      let remaining=trip.length*progress;
      for(let i=1;i<trip.path.length;i++){
        const a=trip.path[i-1],b=trip.path[i],segment=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
        if(remaining<=segment){const t=segment?remaining/segment:1;return {position:a.map((v,j)=>v+(b[j]-v)*t),walking:true};}
        remaining-=segment;
      }
      return {position:target,walking:false};
    }
    playAction(key) {
      if(!this.state||!this.motion||this.action)return false;
      const people=this.actorList().filter(e=>!["off","away"].includes(e.status));
      if(!people.length)return false;
      const pair=["chat","highfive","handover"].includes(key),solo=key==="coffee";
      if(pair&&people.length<2)return false;
      const definitions={wave:4200,chat:6500,highfive:5000,celebrate:5600,photo:5200,stretch:4300,coffee:5000,brainstorm:6800,handover:5200};
      if(!definitions[key])return false;
      const ids=(pair?people.slice(0,2):solo?[people[Math.floor(Math.random()*people.length)]]:people).map(e=>e.id),positions={};
      ids.forEach((id,i)=>{
        if(key==="chat")positions[id]=[3.75+i*.92,.02,2.12];
        else if(key==="highfive")positions[id]=[3.2+i*.82,.02,-1.42];
        else if(key==="handover")positions[id]=[3.83+i*.88,.02,2.12];
        else if(key==="brainstorm")positions[id]=[4.0+(i%3)*.58,.02,-2.78+Math.floor(i/3)*.48];
        else if(key==="celebrate")positions[id]=[3.35+(i%4)*.6,.02,-1.02+Math.floor(i/4)*.58];
        else if(key==="photo")positions[id]=[3.48+(i%4)*.58,.02,.15+Math.floor(i/4)*.55];
        else if(key==="coffee")positions[id]=[4.72,.02,2.18];
      });
      this.action={key,ids,positions,started:performance.now(),duration:definitions[key]};
      this.request();return true;
    }
    update(state,theme={}) {
      this.state=state;this.theme=theme;const p=theme.palette||{};this.palette={};
      for(const [k,hex] of Object.entries({wall:"#fffaf0",floor:"#e7d8bd",edge:"#81543c",desk:"#b47b56",plant:"#669578",lamp:"#f5ca68",window:"#c9e5df",accent:"#df916b",surface:"#fffdfa"}))this.palette[k]=color(p[k==="edge"?"desk_edge":k],hex);
      this.motion=!state.reduced_motion&&!matchMedia("(prefers-reduced-motion: reduce)").matches;
      if(this.lost)return;
      this.rebuild();
      const actors=this.actorList();
      const ids=new Set(actors.map(e=>e.id));
      for(const [id,data] of this.people)if(!ids.has(id)){this.deleteMesh(data.mesh);this.people.delete(id);delete this.positions[id];}
      actors.forEach((e,i)=>{const sig=e.color+"/"+i+"/"+theme.id+e.title+['idle','thinking'].includes(e.status),old=this.people.get(e.id);if(!old||old.sig!==sig){if(old)this.deleteMesh(old.mesh);this.people.set(e.id,{sig,mesh:this.personMesh(e,i)});}});
      this.syncLabels();this.request();
    }
    rebuild() {
      const signature=JSON.stringify([this.palette,this.theme.style,this.previewLayout||this.state.layout,this.state.decorations,this.state.lights_on,this.state.employees.map(e=>[e.seat_id,e.status])]);
      if(signature!==this.signature){this.signature=signature;this.staticMesh=this.upload(this.room(),this.staticMesh);}
    }
    syncLabels() {
      const wanted=new Set();
      const label=(key,text,kind,click)=>{wanted.add(key);let el=this.labels.get(key);if(!el){el=document.createElement(kind==="zone"?"span":"button");el.className="world-label "+kind;el.dataset.worldId=key;this.labelLayer.append(el);this.labels.set(key,el);}el.textContent=text;el.onclick=click;return el;};
      for(const [key,text] of sceneCatalog)label(key,text,"zone");
      if(this.editing){for(const seat of Object.keys(this.state.layout)){const el=label(seat,seat.replace("desk-","工位 "),"seat",()=>this.callbacks.onSeat?.(seat));el.onpointerdown=e=>this.pointerDown(e,seat);el.onkeydown=e=>this.nudge(e,seat);}}
      else for(const e of this.actorList()){if(["off","away"].includes(e.status))continue;const el=label(e.id,e.name+" · "+(statuses[e.status]||e.status),"person",()=>this.callbacks.onEmployee?.(e.id));el.dataset.status=e.status;el.title=e.current_task||e.title;}
      for(const [key,el] of this.labels)if(!wanted.has(key)){el.remove();this.labels.delete(key);}
    }
    nudge(event,seat) {
      const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];if(!delta)return;event.preventDefault();
      const p=this.state.layout[seat];this.callbacks.onMove?.(seat,{x:clamp(p.x+delta[0],0,78),y:clamp(p.y+delta[1],0,65)});
    }
    setEditing(value){this.cancelDrag();this.editing=value;this.root.classList.toggle("editing-3d",value);this.syncLabels();this.request();}
    camera() {
      const aspect=this.canvas.width/this.canvas.height;
      let focus=sceneTargets[this.focusScene]||sceneTargets.overview;
      if(this.followId){const pos=this.positions[this.followId];if(pos){focus=[pos[0],(pos[1]||0)+.68,pos[2]];const scene=this.sceneForPosition(pos);if(scene!==this.followScene){this.followScene=scene;this.callbacks.onFollowScene?.(scene,this.followId);}}}
      const ease=this.motion?1-Math.exp(-Math.max(.016,(performance.now()-(this.lastCameraAt||performance.now()))/1000)*5):1;this.lastCameraAt=performance.now();this.target=this.target.map((v,i)=>v+(focus[i]-v)*ease);
      const focused=Boolean(this.followId)||this.focusScene!=="overview";this.radius=(focused?Math.max(13.5,19/Math.max(1,aspect)):Math.max(23,33/Math.max(1,aspect)))*this.zoom;
      const r=this.radius,eye=[r*Math.sin(this.theta)*Math.cos(this.phi),this.target[1]+r*Math.sin(this.phi),r*Math.cos(this.theta)*Math.cos(this.phi)];
      return multiply(perspective(42*Math.PI/180,aspect,.1,160),lookAt(eye,this.target,[0,1,0]));
    }
    resize() {
      const rect=this.root.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,1.5);this.width=rect.width;this.height=rect.height;
      const w=Math.max(1,Math.round(rect.width*d)),h=Math.max(1,Math.round(rect.height*d));if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;this.gl.viewport(0,0,w,h);}
    }
    project(pos){return this.mvp&&project(pos,this.mvp,this.width,this.height);}
    ground(clientX,clientY,y=1.02) {
      if(!this.mvp)return null;const inv=inverse(this.mvp);if(!inv)return null;const rect=this.canvas.getBoundingClientRect(),x=(clientX-rect.left)/rect.width*2-1,z=1-(clientY-rect.top)/rect.height*2;
      const at=depth=>{const v=[x,z,depth,1],p=Array.from({length:4},(_,r)=>v.reduce((sum,a,c)=>sum+inv[c*4+r]*a,0));return p.slice(0,3).map(a=>a/p[3]);};
      const a=at(-1),b=at(1),d=sub(b,a);if(Math.abs(d[1])<1e-7)return null;return add(a,mul(d,(y-a[1])/d[1]));
    }
    seatAt(x,y) {
      const hit=this.ground(x,y);if(!hit)return null;return Object.keys(this.state.layout).find(seat=>{const p=this.seatPosition(seat);return Math.abs(hit[0]-p[0])<.99&&Math.abs(hit[2]-p[2])<.9;});
    }
    drawMesh(mesh,offset=[0,0,0],yaw=0) {
      const gl=this.gl;if(!mesh?.count)return;for(const [i,key] of ["p","n","c"].entries()){gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffers[i]);gl.vertexAttribPointer(this.loc[key],3,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(this.loc[key]);}gl.uniform3fv(this.loc.offset,offset);gl.uniform1f(this.loc.yaw,yaw);gl.drawArrays(gl.TRIANGLES,0,mesh.count);
    }
    render(now) {
      this.resize();const gl=this.gl,p=this.palette||{floor:[.9,.86,.8]};let action=this.action,actionProgress=0;
      if(action){actionProgress=(now-action.started)/action.duration;if(actionProgress>=1){this.action=null;action=null;actionProgress=0;}}
      const flash=action?.key==="photo"&&actionProgress>.58&&actionProgress<.64,bg=flash?mix(p.floor,[1,1,1],.88):mix(p.floor,[1,1,1],.42);
      gl.clearColor(...bg,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);if(!this.state)return;
      this.mvp=this.camera();gl.useProgram(this.program);gl.uniformMatrix4fv(this.loc.m,false,this.mvp);gl.uniform1f(this.loc.light,this.state.lights_on?1:.55);
      const r=this.radius,eye=[r*Math.sin(this.theta)*Math.cos(this.phi),this.target[1]+r*Math.sin(this.phi),r*Math.cos(this.theta)*Math.cos(this.phi)];
      gl.uniform3fv(this.loc.eye,eye);gl.uniform1f(this.loc.time,this.motion?now/1000:0);this.drawMesh(this.staticMesh);
      const dt=Math.min(.1,Math.max(.001,(now-(this.lastRender||now))/1000));this.lastRender=now;const arms=empty(),t=this.motion?now/1000:0;this.hits=[];
      this.actorList().forEach((e,i)=>{
        if(["off","away"].includes(e.status))return;const actionIndex=action?.ids.indexOf(e.id)??-1;let dest=this.destination(e,i);if(actionIndex>=0&&action.positions[e.id])dest=action.positions[e.id];const prev=this.positions[e.id]||dest;
        const trip=e.id==="chairman"&&actionIndex<0?this.chairmanTripPosition(e,prev,dest,now):{position:dest,walking:false};dest=trip.position;const k=this.motion?1-Math.exp(-dt*4):1;
        const pos=prev.map((v,j)=>v+(dest[j]-v)*k),move=[dest[0]-prev[0],dest[2]-prev[2]],distance=Math.hypot(...move),walking=this.motion&&(trip.walking||distance>.12);
        this.positions[e.id]=pos;const [x,floorY=0,z]=pos,armStart=arms.p.length,shirt=color(e.color),phase=t*10+i*1.7,walk=walking?Math.sin(phase)*.16:0,sideStep=walking?Math.cos(phase)*.035:0;
        const bounce=actionIndex>=0&&action?.key==="celebrate"?Math.abs(Math.sin(t*7+i))*.075:0;
        const bob=walking?Math.abs(Math.sin(phase*2))*.035:bounce||Math.sin(t*1.8+i)*.008,body=[x,.02+floorY+bob,z],yaw=walking?Math.atan2(-move[0],-move[1]):0;this.drawMesh(this.people.get(e.id)?.mesh,body,yaw);
        const strideDir=distance>.001?[move[0]/distance,move[1]/distance]:[0,1];
        for(const side of [-1,1]){
          const step=walking?walk*side:0,lateral=walking?sideStep*side:0;
          const hip=[x+side*.13,.49+bob,z-.03],knee=[x+side*.14+lateral*.5,.29+bob+Math.max(0,step)*.12,z+strideDir[1]*step*.48],ankle=[x+side*.15+lateral,.105+bob+Math.max(0,step)*.2,z+strideDir[1]*step];
          const calf=[ankle[0]-strideDir[0]*step*.13,ankle[1]+.06,ankle[2]-.02];
          this.cylinder(arms,hip,knee,.09,mix(shirt,[.13,.16,.2],.62),9);this.cylinder(arms,knee,calf,.058,mix(shirt,[.13,.16,.2],.62),8);
          this.box(arms,ankle[0],ankle[1]-.035,ankle[2]+.075,.18,.11,.25,[.23,.25,.26]);
        }
        const skin=[.98,.77,.63],wave=Math.sin(t*3+i)*.045,typing=this.motion&&e.status==='thinking'?Math.sin(t*17+i)*.045:0;
        for(const side of [-1,1]){
          const shoulder=[x+side*.235,.89+bob,z],elbow=[x+side*.32,.66+bob,z+.03];
          let hand=[x+side*.32,.5+bob,z+.12];
          if(e.status==="meeting"&&side===1)hand=[x+.38,.95+wave*2,z+.12];
          if(e.status==="thinking")hand=[x+side*.25,.94+bob+typing,z-.17];
          if(e.status==="break"&&side===1)hand=[x+.32,.9+wave,z+.24];
          if(e.status==="idle")hand=[x+side*.24,.94+bob+wave*.2,z-.15];
          if(actionIndex>=0){const pulse=Math.sin(t*9+i*1.7);if(action.key==="wave"&&side===1)hand=[x+.31,1.16+bob+pulse*.13,z+.1];if(action.key==="chat")hand=[x+side*.34,.78+bob+Math.sin(t*5+i*2)*.11,z+.2];if(action.key==="highfive"&&actionProgress>.4&&actionProgress<.76)hand=[x+side*.47,1.02+bob+Math.sin(t*16)*.035,z+.1];if(action.key==="handover"&&actionProgress>.28&&actionProgress<.82&&((actionIndex===0&&side===1)||(actionIndex===1&&side===-1)))hand=[x+side*.42,1.03+bob,z+.18];if(action.key==="brainstorm"){if(side===1)hand=[x+.33,1.26+bob+Math.sin(t*4+i)*.1,z+.14];else hand=[x-.3,.97+bob+Math.sin(t*3+i)*.04,z+.18];}if(action.key==="celebrate")hand=[x+side*.34,1.2+bob+Math.sin(t*8+i+side)*.11,z+.08];if(action.key==="photo"&&side===1&&actionProgress>.34)hand=[x+.34,1.13+bob+pulse*.1,z+.08];if(action.key==="stretch")hand=[x+side*.18,1.53+bob,z-.02];if(action.key==="coffee"&&side===1)hand=[x+.29,1.12+bob,z+.3];}
          this.cylinder(arms,shoulder,elbow,.078,shirt,8);this.cylinder(arms,elbow,hand,.065,skin,8);this.sphere(arms,...hand,.068,.068,.068,skin,8,5);
        }
        if(e.status==="break"||(actionIndex>=0&&action?.key==="coffee"))this.cylinder(arms,[x+.32,.9,z+.25],[x+.32,1.04,z+.25],.075,this.palette.surface,10);
        const blink=this.motion&&Math.sin(t*1.55+i*2.1)>.992;
        // 动态眼睛也必须与静态人物模型朝向一致，否则眨眼时会出现在后脑。
        for(const ex of [-.085,.085]){if(blink)this.box(arms,x+ex,1.31+bob,z-.25,.07,.009,.014,skin);else this.sphere(arms,x+ex,1.31+bob,z-.25,.018,.026,.012,[.18,.16,.17],8,5);}
        // 肢体几何以局部地面为基准生成，统一抬到对应楼层；这样三层场景中的人物仍能走动。
        for(let vertex=armStart;vertex<arms.p.length;vertex+=3)arms.p[vertex+1]+=floorY;
        const hit=this.project([x,1.2+floorY,z]);if(hit)this.hits.push({...hit,id:e.id});
      });
      if(this.motion&&action&&["celebrate","photo","highfive"].includes(action.key)){
        const count=action.key==="highfive"?2:action.ids.length;
        for(let i=0;i<count;i++){const pos=this.positions[action.ids[i]];if(!pos)continue;const pulse=t*5+i*2.4,size=.035+Math.max(0,Math.sin(pulse))*.035;this.sphere(arms,pos[0]+Math.sin(pulse)*.24,1.62+Math.cos(pulse*1.3)*.12,pos[2],size,size,size,mix(this.palette.lamp,this.palette.surface,.3),7,4);}
        if(action.key==="celebrate")for(let i=0;i<12;i++){const pulse=t*4+i*2.2,x=3.1+(i%4)*.75+Math.sin(pulse)*.13,y=1.7+(i%3)*.35,z=-1.1+Math.floor(i/4)*.6+Math.cos(pulse)*.08;this.sphere(arms,x,y,z,.045,.06,.045,[this.palette.accent,this.palette.lamp,this.palette.window][i%3],7,4);}
        if(action.key==="highfive"&&actionProgress>.51&&actionProgress<.7)this.sphere(arms,3.61,1.12,-1.31,.19,.15,.08,this.palette.lamp,10,6);
      }
      if(this.motion&&action?.key==="handover"&&actionProgress>.34&&actionProgress<.76){
        const pulse=Math.sin(actionProgress*Math.PI),x=4.27+Math.sin((actionProgress-.34)/.42*Math.PI)*.15;
        this.box(arms,x,1.03,2.22,.2,.035,.28,this.palette.surface);
        this.box(arms,x,1.055,2.22,.12,.012,.19,this.palette.accent);
        this.sphere(arms,x,1.18,2.22,.055,.055,.055,this.palette.lamp,8,5);
      }
      if(this.motion&&action?.key==="brainstorm")for(let i=0;i<Math.min(action.ids.length,4);i++){
        const pos=this.positions[action.ids[i]];if(!pos)continue;const pulse=Math.sin(t*3+i*1.8);
        this.sphere(arms,pos[0]+.2,1.79+Math.max(0,pulse)*.08,pos[2],.055,.07,.055,this.palette.lamp,8,5);
      }
      if(this.motion)for(let i=0;i<10;i++){const phase=t*.42+i*2.17,x=-5.7+(i%5)*2.65+Math.sin(phase)*.16,y=2.25+(i%3)*.31+Math.sin(phase*1.4)*.09,z=-3.8+Math.floor(i/5)*2.25+Math.cos(phase)*.14,size=.022+(i%3)*.006;this.sphere(arms,x,y,z,size,size,size,mix(this.palette.lamp,this.palette.surface,.42),6,4);}
      this.armMesh=this.upload(arms,this.armMesh,true);this.drawMesh(this.armMesh);
      for(const [key,el] of this.labels){let pos;
        if(sceneTargets[key]){const point=sceneTargets[key];pos=[point[0],point[1]+.1,point[2]];}
        else if(key==="office")pos=[-4.3,.08,3.7];else if(key==="meeting")pos=[4.75,.08,-.1];else if(key==="lounge")pos=[4.75,.08,4.7];
        else if(key.startsWith("desk-")){const p=this.seatPosition(key);pos=[p[0],1.95,p[2]];}
        else{const p=this.positions[key];if(p)pos=[p[0],1.92,p[2]];}
        const q=pos&&this.project(pos),visible=q&&q.x>4&&q.x<this.width-4&&q.y>4&&q.y<this.height-30&&Math.cos(this.theta)>-.15;
        el.hidden=!visible;if(visible)el.style.transform="translate("+q.x.toFixed(1)+"px,"+q.y.toFixed(1)+"px) translate(-50%,-100%)";
      }
      this.canvas.dataset.rendered="true";
    }
    request() {
      if(this.disposed||this.lost||document.hidden||!this.visible||this.raf)return;
      this.raf=requestAnimationFrame(now=>{this.raf=null;if(document.hidden||!this.visible||this.lost)return;
        if(now-this.lastFrame>=33){this.lastFrame=now;this.render(now);}
        else {this.request();return;}
        if(this.motion&&this.actorList().some(e=>!['off','away'].includes(e.status)))this.request();
      });
    }
    pointerDown(e,seat) {
      if(e.button!==0||!this.state)return;e.preventDefault();this.canvas.focus({preventScroll:true});this.canvas.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(this.pointers.size===2){this.cancelDrag();this.pinchDistance=this.pointerDistance();this.pinchZoom=this.zoom;return;}
      const picked=seat||(this.editing&&this.seatAt(e.clientX,e.clientY));
      this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,theta:this.theta,phi:this.phi,seat:picked,origin:picked?this.ground(e.clientX,e.clientY):null,moved:false};
    }
    pointerDistance(){const p=[...this.pointers.values()];return p.length===2?Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y):0;}
    pointerMove(e) {
      if(!this.pointers.has(e.pointerId))return;this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(this.pointers.size===2){this.zoom=clamp(this.pinchZoom*this.pinchDistance/Math.max(10,this.pointerDistance()),.67,1.65);this.request();return;}
      const d=this.drag;if(!d||d.id!==e.pointerId)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;
      if(Math.hypot(dx,dy)>5&&!d.moved){d.moved=true;if(d.seat)this.callbacks.onDrag?.(true);}
      if(!d.moved)return;
      if(d.seat&&d.origin){const p=this.ground(e.clientX,e.clientY);if(!p)return;const old=this.state.layout[d.seat];this.previewLayout={...this.state.layout,[d.seat]:{x:clamp(Math.round(old.x+(p[0]-d.origin[0])/.158),0,78),y:clamp(Math.round(old.y+(p[2]-d.origin[2])/.106),0,65)}};this.rebuild();}
      else{this.theta=d.theta-dx*.007;this.phi=clamp(d.phi+dy*.005,.38,1.44);}
      this.request();
    }
    async pointerUp(e) {
      this.pointers.delete(e.pointerId);if(this.canvas.hasPointerCapture(e.pointerId))this.canvas.releasePointerCapture(e.pointerId);
      const d=this.drag;if(!d||d.id!==e.pointerId)return;this.drag=null;const next=this.previewLayout?.[d.seat];
      this.previewLayout=null;this.callbacks.onDrag?.(false);
      if(d.seat&&d.moved&&next)await this.callbacks.onMove?.(d.seat,next);
      else if(!d.moved){if(d.seat)this.callbacks.onSeat?.(d.seat);else{const rect=this.canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;const person=this.hits?.map(p=>({...p,d:Math.hypot(p.x-x,p.y-y)})).sort((a,b)=>a.d-b.d)[0];if(person&&person.d<26)this.callbacks.onEmployee?.(person.id);else{const seat=this.seatAt(e.clientX,e.clientY);if(seat)this.callbacks.onSeat?.(seat);}}}
      if(this.state&&!this.lost){this.rebuild();this.request();}
    }
    cancelDrag() {this.drag=null;this.previewLayout=null;this.callbacks.onDrag?.(false);if(this.state&&!this.lost){this.rebuild();this.request();}}
    bind() {
      const c=this.canvas,on=(el,name,fn,options={})=>el.addEventListener(name,fn,{...options,signal:this.abort.signal});
      on(c,"pointerdown",e=>this.pointerDown(e));on(c,"pointermove",e=>this.pointerMove(e));on(c,"pointerup",e=>this.pointerUp(e));
      on(c,"pointercancel",e=>{this.pointers.delete(e.pointerId);this.cancelDrag();});
      on(c,"wheel",e=>{e.preventDefault();this.zoom=clamp(this.zoom*Math.exp(e.deltaY*.001),.67,1.65);this.request();},{passive:false});
      on(c,"keydown",e=>{const actions={ArrowLeft:()=>this.theta-=.12,ArrowRight:()=>this.theta+=.12,ArrowUp:()=>this.phi=clamp(this.phi-.08,.38,1.44),ArrowDown:()=>this.phi=clamp(this.phi+.08,.38,1.44),"+":()=>this.zoom=clamp(this.zoom-.1,.67,1.65),"=":()=>this.zoom=clamp(this.zoom-.1,.67,1.65),"-":()=>this.zoom=clamp(this.zoom+.1,.67,1.65),Home:()=>this.reset()};if(actions[e.key]){e.preventDefault();actions[e.key]();this.request();}});
      on(document,"visibilitychange",()=>{if(document.hidden){cancelAnimationFrame(this.raf);this.raf=null;}else this.request();});
      on(c,"webglcontextlost",e=>{e.preventDefault();this.lost=true;cancelAnimationFrame(this.raf);this.raf=null;this.callbacks.onStatus?.("3D 图形上下文中断，正在等待浏览器恢复");});
      on(c,"webglcontextrestored",()=>{try{this.initGL();this.lost=false;this.update(this.state,this.theme);this.callbacks.onStatus?.("3D 场景已恢复");}catch(error){this.callbacks.onStatus?.("3D 恢复失败，请刷新页面");}});
      on(window,"pagehide",()=>this.dispose());
    }
    setView(view){if(view==="top"){this.theta=0;this.phi=1.43;this.zoom=.91;}else if(view==="in")this.zoom=clamp(this.zoom-.12,.67,1.65);else if(view==="out")this.zoom=clamp(this.zoom+.12,.67,1.65);else this.reset();this.request();}
    setFollow(id){this.followId=this.actorList().some(person=>person.id===id)?id:"";this.focusScene="overview";this.followScene="";this.zoom=this.followId ? 0.82 : 1;this.request();}
    focusZone(scene){if(!(scene in sceneTargets))return;this.followId="";this.followScene="";this.focusScene=scene;this.zoom=scene==="overview"?1:.9;this.request();}
    reset(){this.theta=.48;this.phi=.79;this.zoom=this.followId ? 0.82 : 1;this.focusScene="overview";this.request();}
    dispose(){this.disposed=true;cancelAnimationFrame(this.raf);this.abort?.abort();this.resizeObserver?.disconnect();this.intersection?.disconnect();this.root.classList.remove("has-webgl","editing-3d");this.canvas.remove();this.labelLayer.remove();if(this.gl){this.meshes.forEach(m=>m.buffers.forEach(b=>this.gl.deleteBuffer(b)));if(this.program)this.gl.deleteProgram(this.program);}}
  }
  window.CompanyOffice3D={create:(root,callbacks)=>new Renderer(root,callbacks)};
})();
