import { FLOOR_Y, LIFT, ROOM_PLAN, floorIndex } from "./office-layout.js";
import { roomAt, onLevel, routeOnFloor } from "./map-navigation.js";
import { pathLength, WALK_SPEED } from "./chairman-tour.js";

const $ = id => document.getElementById(id);
const levels = ["1F","2F","3F","屋顶"];
const distance = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const levelOf = p => p[0] < 0 && floorIndex(p[1]) === 0 ? "室外" : levels[floorIndex(p[1])];
function routeDetail(path,motion) {
  const length = pathLength(path);
  const landing = path.find((p,i) => i && !onLevel(p,floorIndex(path[i-1][1])));
  const via = landing && (Math.abs(landing[0]-LIFT[0]) < 1 ? "电梯" : "西楼梯");
  return [via,Math.ceil(length)+" 米",motion ? "约 "+Math.ceil(length/WALK_SPEED)+" 秒" : "已减少动画，直接到达"].filter(Boolean).join(" · ");
}

export class Waypoint {
  constructor(view,ui) {
    this.v = view;
    this.ui = ui;
    this.overlay = $("routeOverlay");
    this.overlay.innerHTML = '<path class="route-edge"/><path class="route-line"/><circle class="route-start" r="5"/><g class="route-mark"><circle r="8"/><path d="M0 0C-4-6-12-12-12-20a12 12 0 1 1 24 0c0 8-8 14-12 20Z"/><circle cy="-20" r="4"/></g>';
    this.mark = this.overlay.querySelector("g");
    this.dot = this.overlay.querySelector(".route-start");
    this.lines = this.overlay.querySelectorAll(":scope > path");
    this.picking = false;
    this.walking = false;
    $("mapPick").onclick = $("chiefPick").onclick = () => {
      if (this.walking) this.showRoute();
      else if (this.picking) this.cancel();
      else this.begin();
    };
    $("walkLevel").onclick = () => {
      if (!this.plan) return;
      this.sourceView = !this.sourceView;
      this.switching = true;
      try { this.ui.floor(levelOf(this.plan.path.at(this.sourceView ? 0 : -1))); }
      finally { this.switching = false; }
      this.sync();
    };
    $("walkCancel").onclick = () => {
      if (this.walking) this.v.stopChairmanTour();
      else this.cancel();
      this.v.canvas.focus({preventScroll:true});
    };
    $("walkStart").onclick = () => {
      if (this.walking) {
        if (this.v.followId === "chairman") this.ui.floor(levelOf(this.v.positions.chairman));
        else this.ui.follow();
      } else this.start();
    };
  }

  sync() {
    const active = this.picking || this.walking;
    this.v.root.classList.toggle("picking",this.picking);
    $("walkPlan").hidden = !active;
    $("walkPlan").classList.toggle("walking",this.walking);
    if (!this.walking) $("walkPlan").style.removeProperty("--progress");
    $("walkCancel").textContent = this.walking ? "停止" : "取消";
    $("walkLevel").hidden = !this.plan || levelOf(this.plan.path[0]) === levelOf(this.plan.path.at(-1));
    $("walkLevel").textContent = this.sourceView ? "看终点" : "看起点";
    $("walkStart").hidden = !this.walking && !this.plan;
    $("walkStart").textContent = this.walking ? this.v.followId === "chairman" ? "看路线" : "跟拍" : "出发";
    for (const id of ["mapPick","chiefPick"]) $(id).setAttribute("aria-pressed",String(active));
    $("chiefPick").textContent = this.walking ? "查看董事长步行路线" : this.picking ? "取消地图选点" : "地图选点 · 当前窗口步行";
    $("mapPick").title = this.walking ? "查看步行路线" : this.picking ? "取消地图选点（Esc）" : "董事长地图选点（G）";
    $("mapPick").setAttribute("aria-label",this.walking ? "查看董事长步行路线" : this.picking ? "取消地图选点" : "董事长地图选点");
    this.v.request();
  }

  message(title,detail,problem=false) {
    $("walkPlan").dataset.problem = String(problem);
    if ($("walkTitle").textContent !== title) $("walkTitle").textContent = title;
    $("walkDetail").textContent = detail;
    $("walkPlan").title = title + " · " + detail;
  }

  clearPlan(problem) {
    this.plan = null;
    this.overlay.setAttribute("hidden","");
    this.message(problem || "董事长要去哪里？","切换楼层，点空地或房间名预览路线",!!problem);
    this.sync();
  }

  begin(level) {
    const v = this.v;
    if (v.editing || v.lost || !v.positions.chairman) {
      this.ui.toast(v.editing ? "请先完成装修" : "地图或董事长暂时不可用"); return false;
    }
    if (v.chairmanTour || v.actorTrips.has("chairman")) {
      this.ui.toast("董事长正在移动，请先停止或等待到达"); return false;
    }
    this.ui.prepare();
    if (level && (v.followId || v.focusScene === "overview")) this.ui.floor(level);
    else if (v.followId) this.ui.floor(levelOf(v.positions[v.followId] || v.positions.chairman));
    else if (v.focusScene === "overview") this.ui.floor(levelOf(v.positions.chairman));
    this.picking = true;
    this.clearPlan();
    this.reveal();
    return true;
  }

  reveal() {
    if (matchMedia("(max-width:900px)").matches) $("directorBar").scrollIntoView({block:"start"});
    this.v.canvas.focus({preventScroll:true});
  }

  changingView(scene) {
    if (!this.picking || this.switching) return;
    if (scene === "overview") this.cancel();
    else if (this.plan) this.clearPlan();
  }

  cancel() {
    if (!this.picking) return;
    this.picking = false;
    this.plan = null;
    this.overlay.setAttribute("hidden","");
    this.sync();
  }

  occupied(point) {
    return this.v.state.employees.some(p => {
      const current = this.v.positions[p.id];
      return current && !["off","away"].includes(p.status) && distance(point,current) < .78;
    });
  }

  planRoom(id) {
    if (!Object.hasOwn(ROOM_PLAN,id)) return;
    const v = this.v, floor = ROOM_PLAN[id].floor;
    const level = id === "outdoor-parking" ? "室外" : levels[floor];
    if (!this.picking && !this.begin(level)) return;
    if (v.activeFloor() !== floor || (v.focusScene !== id && v.focusScene !== (floor===3 ? "floor-roof" : level==="室外" ? "floor-outdoor" : "floor-"+level)) || v.map.center)
      this.ui.floor(level);
    for (let i = 0; i < 18; i++) {
      const p = v.roomSpot(id,i);
      if (!this.occupied(p) && v.walkable(p[0],p[2],p[1]) && roomAt(floor,p[0],p[2]) === id) {
        this.pick(p); this.reveal(); return;
      }
    }
    this.clearPlan("入口拥挤，请在附近另选空地");
  }

  pickLabel(id) {
    if (Object.hasOwn(ROOM_PLAN,id)) return this.planRoom(id);
    const point = this.v.positions[id];
    if (!point) return this.clearPlan("请点物品旁边的空地");
    if (id === "chairman") return this.clearPlan("这里是董事长当前位置");
    const [x,y,z] = point, floor = floorIndex(y);
    if (onLevel(point,floor)) {
      const room = roomAt(floor,x,z);
      for (const step of [1.1,1.5,2]) for (let i = 0; i < 12; i++) {
        const a = x + step*Math.sin(i*Math.PI/6), b = z + step*Math.cos(i*Math.PI/6);
        if (roomAt(floor,a,b)===room && this.v.walkable(a,b,y) && !this.occupied([a,y,b]))
          return this.pick([a,y,b]);
      }
    }
    this.clearPlan("同事身边暂时没有落脚点");
  }

  pick(point) {
    const v = this.v;
    if (!this.picking) return;
    if (!point || !v.walkable(point[0],point[2],point[1])) return this.clearPlan("此处无法落脚，请选一块空地");
    if (this.occupied(point)) return this.clearPlan("这里有人，请换个位置");
    const from = v.positions.chairman.slice();
    if (distance(from,point) < .4) return this.clearPlan("已经在这里了");
    const path = v.chairmanTravelPath(from,point);
    if (!path) return this.clearPlan("找不到通道，请换个位置");
    const {scene,location} = v.locationAt(point);
    const label = location?.label || this.ui.info(scene).label;
    this.sourceView = false;
    this.plan = {layout:v.patrolLayout,origin:v.chairmanTravelKey,path,label,scene};
    const start = levelOf(from);
    this.message((start !== levelOf(point) ? start+" → " : "前往 ") + label,routeDetail(path,v.motion));
    this.sync();
  }

  start() {
    if (!this.picking || !this.plan) return;
    if (this.occupied(this.plan.path.at(-1))) return this.clearPlan("刚有同事走到这里，请重新选点");
    if (!this.v.beginPointWalk(this.plan)) return this.clearPlan("位置已变化，请重新选点");
    this.ui.follow();
    this.reveal();
  }

  progress(result,label) {
    this.picking = false;
    this.walking = result === "running";
    this.plan = null;
    this.overlay.setAttribute("hidden","");
    this.sync();
    if (this.walking) {
      this.lastDetail = "";
      this.message("步行前往 "+label,"正在出发");
    } else this.ui.toast(result === "complete" ? "董事长已到达 "+label :
      result === "occupied" ? "同事占用了落点，董事长已在附近停下" : "董事长已停止步行");
  }

  showRoute() {
    this.ui.prepare();
    this.ui.floor(levelOf(this.v.positions.chairman));
    this.reveal();
  }

  get points() {
    if (this.plan) return this.plan.path;
    const tour = this.v.chairmanTour;
    if (tour && tour.index < tour.total) return [tour.position,...tour.legs[tour.index].slice(tour.segment)];
    return [];
  }

  draw() {
    const v = this.v;
    if (this.walking && v.chairmanTour) {
      const {length,walked,label} = v.chairmanTour;
      const following = v.followId === "chairman";
      const percent = Math.min(100,Math.floor(walked/length*100));
      const detail = "剩余 "+Math.ceil(Math.max(0,length-walked))+" 米 · "+percent+"%";
      if (detail !== this.lastDetail || following !== this.following) {
        this.lastDetail = detail; this.following = following;
        this.message("步行前往 "+label,detail);
        $("walkPlan").style.setProperty("--progress",percent+"%");
        $("walkStart").textContent = following ? "看路线" : "跟拍";
      }
    }
    if (!this.plan && !(this.walking && !v.followId && v.focusScene!=="overview")) {
      if (!this.overlay.hasAttribute("hidden")) this.overlay.setAttribute("hidden","");
      return;
    }
    const floor = v.activeFloor(), points = this.points;
    if (!points.length) return;
    const path = routeOnFloor(points,floor,p => v.project([p[0],p[1]+.08,p[2]]));
    if (this.lastPath !== path) {
      for (const line of this.lines) line.setAttribute("d",path);
      this.lastPath = path;
    }
    const entered = points.find(p => onLevel(p,floor));
    const dot = entered && v.project(entered);
    this.dot.style.display = dot ? "" : "none";
    if (dot) this.dot.setAttribute("transform","translate("+dot.x+" "+dot.y+")");
    const last = this.sourceView && this.plan ? points.findLast(p => onLevel(p,floor)) : points.at(-1);
    const mark = last && onLevel(last,floor) && v.project(last);
    this.overlay.toggleAttribute("hidden",!path && !mark);
    this.mark.style.display = mark ? "" : "none";
    if (mark) {
      this.mark.setAttribute("transform","translate("+mark.x+" "+mark.y+")");
      return {left:mark.x-14,right:mark.x+14,top:mark.y-35,bottom:mark.y+9};
    }
  }
}
