import { Waypoint } from "./wayfinding.js";
import { createLocator, officeDirectory } from "./office-locator.js";
import { createCustomTour } from "./custom-tour.js";
import { interactions, availableForAction, participantsFor } from "./office-actions.js";
import { isModel, personaName, setupPersona, previewPersona, setupRecruitment, renderRoster } from "./team-tools.js";
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const copy = value => JSON.parse(JSON.stringify(value));
  const uid = () => crypto.randomUUID ? crypto.randomUUID() : "request-" + Date.now() + "-" + Math.random().toString(36).slice(2);
  const colors = ["#684d46", "#514b48", "#785c48", "#443e4b"];
  const decos = {none:["∅","清空"],plant:["🪴","绿植"],coffee:["☕","咖啡杯"],book:["📚","书本"],lantern:["🏮","灯笼"],photo:["🖼️","相框"],cake:["🍰","小蛋糕"],robot:["🤖","桌面机器人"],plush:["🧸","毛绒玩偶"],pencil_cup:["✏️","笔筒"],clock:["🕰️","小闹钟"],trophy:["🏆","奖杯"],snacks:["🍬","零食盒"]};
  const labels = {idle:"待命",walking:"移动中",speaking:"发言中",thinking:"模型处理中",meeting:"会议中",break:"休息中",patrol:"巡查中",away:"暂时离开",off:"已下班",queued:"排队",running:"执行中",blocked:"等待处理",interrupted:"中断待恢复",failed:"失败",review:"待验收",plan_review:"待确认计划",done:"已完成",cancelled:"已取消"};
  const TEAM_ROOMS=["public-office","team-office-b","team-office-c","team-office-d"];
  const seatRoom = seat => TEAM_ROOMS[Math.floor((Number(String(seat).replace("desk-",""))-1)/7)] || TEAM_ROOMS[0];
  const seatLabel = seat => sceneInfo(seatRoom(seat)).label+" · "+seat.replace("desk-","工位 ");
  const fallbackScenes = [
    {id:"reception",name:"主入口及前台",floor:"1F · 接待与后勤"},
    {id:"atrium",name:"中庭大厅",floor:"1F · 接待与后勤"},
    {id:"meeting-room",name:"访客会议室",floor:"1F · 接待与后勤",capacity:12},
    {id:"tea-room",name:"茶水间",floor:"1F · 接待与后勤",capacity:6},
    {id:"restroom",name:"卫生间",floor:"1F · 接待与后勤",capacity:4},
    {id:"cafeteria",name:"食堂",floor:"1F · 接待与后勤",capacity:24},
    {id:"security",name:"安保室",floor:"1F · 接待与后勤"},
    {id:"delivery",name:"收发室",floor:"1F · 接待与后勤"},
    {id:"public-office",name:"团队办公区 A",floor:"2F · 团队办公与管理",capacity:7},
    {id:"team-office-b",name:"团队办公区 B",floor:"2F · 团队办公与管理",capacity:7},
    {id:"team-office-c",name:"团队办公区 C",floor:"2F · 团队办公与管理",capacity:7},
    {id:"team-office-d",name:"团队办公区 D",floor:"2F · 团队办公与管理",capacity:7},
    {id:"supervisor-office-a",name:"主管办公室 A",floor:"2F · 团队办公与管理",capacity:3},
    {id:"supervisor-office-b",name:"主管办公室 B",floor:"2F · 团队办公与管理",capacity:3},
    {id:"manager-lounge",name:"管理层休息区",floor:"2F · 团队办公与管理",capacity:8},
    {id:"hr-office",name:"人事办公室",floor:"2F · 团队办公与管理"},
    {id:"internal-meeting",name:"内部会议室",floor:"2F · 团队办公与管理"},
    {id:"utility",name:"设备间",floor:"2F · 团队办公与管理"},
    {id:"restroom-2",name:"二楼卫生间",floor:"2F · 团队办公与管理"},
    {id:"chairman-office",name:"董事长办公室",floor:"3F · 董事长与高管",capacity:8},
    {id:"executive-lounge",name:"高管会客厅",floor:"3F · 董事长与高管",capacity:12},
    {id:"archive-room",name:"公司档案室",floor:"3F · 董事长与高管",capacity:2},
    {id:"secretary-office",name:"秘书办公室",floor:"3F · 董事长与高管"},
    {id:"executive-meeting",name:"高管会议室",floor:"3F · 董事长与高管"},
    {id:"terrace",name:"三楼退台花园",floor:"3F · 董事长与高管"},
    {id:"restroom-3",name:"三楼卫生间",floor:"3F · 董事长与高管"},
    {id:"roof-garden",name:"屋顶天台",floor:"屋顶 · 天台"},
    {id:"parking",name:"室外停车区",floor:"室外 · 停车区",capacity:8},
  ];
  const sceneViewIds = {
    "reception":"f1-reception", "f1-reception":"f1-reception",
    "atrium":"f1-atrium", "restroom-2":"f2-bathroom", "restroom-3":"f3-bathroom",
    "meeting-room":"f1-meeting", "f1-meeting":"f1-meeting",
    "tea-room":"f1-lounge", "f1-lounge":"f1-lounge",
    "restroom":"f1-bathroom", "f1-bathroom":"f1-bathroom",
    "cafeteria":"f1-cafeteria", "f1-cafeteria":"f1-cafeteria",
    "security":"f1-security", "f1-security":"f1-security",
    "delivery":"f1-delivery", "f1-delivery":"f1-delivery",
    "public-office":"f2-open", "f2-open":"f2-open",
    "team-office-b":"f2-team-b", "f2-team-b":"f2-team-b",
    "team-office-c":"f2-team-c", "f2-team-c":"f2-team-c",
    "team-office-d":"f2-team-d", "f2-team-d":"f2-team-d",
    "supervisor-office-a":"f2-manager-a", "f2-manager-a":"f2-manager-a",
    "supervisor-office-b":"f2-manager-b", "f2-manager-b":"f2-manager-b",
    "manager-lounge":"f2-manager-lounge", "f2-manager-lounge":"f2-manager-lounge",
    "hr-office":"f2-hr", "f2-hr":"f2-hr",
    "internal-meeting":"f2-internal-meeting", "f2-internal-meeting":"f2-internal-meeting",
    "utility":"f2-utility", "f2-utility":"f2-utility",
    "chairman-office":"f3-chairman", "f3-chairman":"f3-chairman",
    "executive-lounge":"f3-executive-lounge", "f3-executive-lounge":"f3-executive-lounge",
    "archive-room":"f3-archive-room", "f3-archive-room":"f3-archive-room",
    "secretary-office":"f3-secretary", "f3-secretary":"f3-secretary",
    "executive-meeting":"f3-executive-meeting", "f3-executive-meeting":"f3-executive-meeting",
    "terrace":"f3-terrace", "f3-terrace":"f3-terrace",
    "roof-garden":"roof-garden",
    "parking":"outdoor-parking", "outdoor-parking":"outdoor-parking",
    "f1-open":"f2-open","f1-team-b":"f2-team-b","f3-team-d":"f2-team-d",open:"f2-open",meeting:"f1-meeting",lounge:"f1-lounge",
    bathroom:"f1-bathroom",cafeteria:"f1-cafeteria",chairman:"f3-chairman"
  };
  const sceneCanonicalIds = Object.fromEntries(fallbackScenes.map(({id})=>[sceneViewIds[id],id]));
  const defaultPalette = {page_bg:"#f4f3ef",surface:"#fffdfa",ink:"#343735",muted:"#72776f",accent:"#df916b",accent_soft:"#f9e9dd",wall:"#fffaf0",floor:"#e7d8bd",floor_line:"#dac7a4",desk:"#b47b56",desk_edge:"#81543c",plant:"#669578",lamp:"#f5ca68",window:"#c9e5df",shadow:"#5c49302a"};
  const SCENE_STYLE_STORAGE_KEY = "astrbot_company_simulator_art_style";
  let state, themes = [], providers = [], bots = [], bridge, renderer3d, polling = null, busy = false, editing = false, dragging = false, activeTab = "overview", hudCollapsed = false;
  let selectedJob = "", lastActivity = "", employeeSignature = "", jobSignature = "", policyDirty = false, focusedScene = "overview", focusedFloor = "";
  let toastTimer, eventTimer, actionTimer, interactionTicker, hidden = document.hidden;
  let chairmanDriving = false, flatOffice=TEAM_ROOMS[0];
  let interactionSession = null, recentActions = [], viewHistory = [];
  const driveInputs = new Map();
  const driveKeys = {KeyW:"up",ArrowUp:"up",KeyA:"left",ArrowLeft:"left",KeyS:"down",ArrowDown:"down",KeyD:"right",ArrowRight:"right"};
  const driveDirections = {up:[0,-1],left:[-1,0],down:[0,1],right:[1,0]};

  function savedSceneArtStyle() {
    try { return localStorage.getItem(SCENE_STYLE_STORAGE_KEY)==="realistic"?"realistic":"pixel"; }
    catch { return "pixel"; }
  }
  function setSceneArtStyle(style,persist=false) {
    if(!renderer3d)return;
    const selected=renderer3d.setArtStyle(style),pixel=selected==="pixel",button=$("sceneStyleToggle");
    $("renderMode").textContent=pixel?"像素风 3D":"写实风 3D";
    $("renderMode").nextElementSibling.textContent=pixel?"PIXEL OFFICE":"REALISTIC OFFICE";
    button.textContent=pixel?"像素":"写实";
    button.setAttribute("aria-pressed",String(pixel));
    button.setAttribute("aria-label",pixel?"当前像素风，点击切换到写实风":"当前写实风，点击切换到像素风");
    button.title=pixel?"当前像素风，点击切换到写实风":"当前写实风，点击切换到像素风";
    if(persist)try{localStorage.setItem(SCENE_STYLE_STORAGE_KEY,selected);}catch{}
  }

  function toast(message, bad = false, dialog = null) {
    if (bad && dialog?.open) {
      let feedback=dialog.querySelector(".dialog-feedback");
      if(!feedback){
        feedback=document.createElement("p");
        feedback.className="dialog-feedback";
        feedback.setAttribute("role","alert");
        (dialog.querySelector("form")||dialog).append(feedback);
      }
      feedback.textContent=message;
      feedback.scrollIntoView({block:"nearest"});
      return;
    }
    $("toast").textContent = message;
    $("toast").className = "toast show" + (bad ? " bad" : "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $("toast").className = "toast", 4500);
  }
  function ask(message, input = false) {
    const dialog=$("confirmDialog"), field=$("confirmInput");
    $("confirmMessage").textContent=message;field.hidden=!input;field.value="";dialog.returnValue="cancel";
    return new Promise(resolve=>{dialog.onclose=()=>resolve(dialog.returnValue==="yes"?(input?field.value.trim():true):null);dialog.showModal();if(input)field.focus();});
  }
  function showSceneEvent(message, duration = 5000) {
    $("sceneEventText").textContent = message;
    $("sceneEvent").classList.add("visible");
    clearTimeout(eventTimer); eventTimer = setTimeout(() => $("sceneEvent").classList.remove("visible"), duration);
  }
  function addRecentAction(text, icon = "✦") {
    recentActions.unshift({id:uid(), text, icon, at:Date.now()});
    recentActions = recentActions.slice(0, 5);
    renderRecentActions();
  }
  function renderRecentActions() {
    const list=$("recentActionList");
    if(!list) return;
    list.innerHTML = recentActions.length ? recentActions.map(item => '<div class="recent-action-item"><span>' + esc(item.icon) + '</span><b>' + esc(item.text) + '</b><time>' + time(item.at) + '</time></div>').join("") : '<span class="hint">还没有操作记录</span>';
  }
  function renderInteractionStatus() {
    const box=$("interactionStatus");
    if(!box) return;
    if(!interactionSession){ box.hidden=true; clearInterval(interactionTicker); return; }
    const now=Date.now(), total=Math.max(1,interactionSession.endsAt-interactionSession.startedAt), left=Math.max(0,interactionSession.endsAt-now);
    const percent=Math.max(0,Math.min(100,(1-left/total)*100));
    box.hidden=false; $("interactionStatusTitle").textContent=interactionSession.icon+" "+interactionSession.title;
    const phase=now<interactionSession.arriveAt?"前往中":now>=interactionSession.leaveAt?"返程中":"互动中";
    $("interactionStatusTime").textContent=left>0?phase+" · "+Math.ceil(left/1000)+" 秒":"已完成";
    $("interactionProgressBar").style.width=percent+"%";
    $("interactionStatusPeople").textContent=interactionSession.participants.length?"参与："+interactionSession.participants.join("、"):"办公室同事";
  }
  function finishInteraction(cancelled = false) {
    if(!interactionSession) return;
    const session=interactionSession; interactionSession=null; renderInteractionStatus();
    clearTimeout(actionTimer);
    $("officeScene").classList.remove("fallback-action");
    delete $("officeScene").dataset.action;
    $("officeScene").querySelectorAll(".participating").forEach(node=>node.classList.remove("participating"));
    if(renderer3d?.action)renderer3d.stopAction();
    const message=session.title+(cancelled?"已结束":"完成");
    addRecentAction(message,session.icon);
    showSceneEvent(session.icon+" "+message,3000);
    renderLive();
  }
  function sceneDirectory() {
    const building=state?.building, rows=[];
    if (Array.isArray(building?.floors)) for (const floor of building.floors) {
      const floorName=String(floor?.name||floor?.id||"公司");
      for (const room of Array.isArray(floor?.rooms)?floor.rooms:[]) if (room&&typeof room.id==="string") rows.push({...room,floor:floorName});
    }
    if (building?.rooftop?.id && !rows.some(room=>room.id===building.rooftop.id)) rows.push({...building.rooftop,floor:"屋顶 · 天台"});
    if (building?.outdoor&&typeof building.outdoor.id==="string") rows.push({...building.outdoor,floor:building.outdoor.name||"室外"});
    const source=rows.length?rows:fallbackScenes;
    return source.map(room=>{
      const id=room.id, viewId=room.view_id||sceneViewIds[id]||id, name=String(room.name||id), floor=String(room.floor||"公司");
      const detail=room.capacity?(id==="parking"?`${room.capacity} 个车位`:`可容纳 ${room.capacity} 人`):"公司场景";
      const floorShort=floor.match(/(?:^|\s)([123]F|屋顶|室外)/i)?.[1]||floor.replace(/\s*[·・].*$/u,"");
      return {id,viewId,label:floorShort&&!name.startsWith(floorShort)?floorShort+" "+name:name,short:name,detail,floor};
    });
  }
  function canonicalSceneId(id) {
    const scenes=sceneDirectory();
    return scenes.find(scene=>scene.id===id)?.id || scenes.find(scene=>scene.viewId===id)?.id || sceneCanonicalIds[sceneViewIds[id]||id] || id || "";
  }
  function viewSceneId(id) { return sceneViewIds[id] || sceneDirectory().find(scene=>scene.id===id)?.viewId || id; }
  function sceneInfo(id) { return sceneDirectory().find(scene=>scene.id===id||scene.viewId===id) || {id,label:id||"公司",short:id||"公司",detail:"",floor:"",viewId:viewSceneId(id)}; }
  function chairmanData() {
    const chairman = state?.chairman;
    return chairman && typeof chairman === "object" ? chairman : null;
  }
  function chairmanSpeech(chairman) {
    if (!chairman) return "";
    if (typeof chairman.speech === "string") return chairman.speech;
    if (typeof chairman.last_speech === "string") return chairman.last_speech;
    if (typeof chairman.message === "string") return chairman.message;
    return chairman.speech?.text || chairman.last_speech?.text || "";
  }
  function runInteraction(key, leadId="") {
    const action=interactions[key], dialog=$("interactionDialog");
    if (!action || !state) return;
    if (interactionSession) return toast("上一场互动还没有结束",true,dialog);
    if (editing) return toast("请先完成装修",true,dialog);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || state.reduced_motion)
      return toast("已启用减少动画，请先在设备或工作策略中允许动画。",true,dialog);
    const selected=leadId||(dialog.open?$("interactionLead").value:currentFocus().person?.id);
    const partner=dialog.open?$("interactionPartner").value:"";
    const people=participantsFor(action,state.employees,selected,partner);
    if (!people.length || (action.group==="pair" && people.length<2))
      return toast("请选择足够的空闲同事，任务、会议与巡查优先。",true,dialog);
    const ids=people.map(p=>p.id);
    let travel=0, returning=0;
    if(renderer3d){
      const plan=renderer3d.playAction(key,ids);
      if(!plan)return toast("互动路线暂不可用，请检查工位出口或更换参与者",true,dialog);
      travel=plan.travelDuration;
      returning=plan.returnDuration;
    }else{
      flatOffice=seatRoom(people[0].seat_id);
      renderFlatOffice(); renderDesks(); renderPeople();
      const scene=$("officeScene");
      scene.dataset.action=key;scene.classList.add("fallback-action");
      scene.querySelectorAll("[data-person]").forEach(node=>node.classList.toggle("participating",ids.includes(node.dataset.person)));
    }
    const startedAt=Date.now(),arriveAt=startedAt+travel,leaveAt=arriveAt+action.duration;
    interactionSession={key,title:action.title,icon:action.icon,startedAt,arriveAt,leaveAt,endsAt:leaveAt+returning,ids,participants:people.map(p=>p.name)};
    clearInterval(interactionTicker);
    interactionTicker=setInterval(()=>{renderInteractionStatus();if(interactionSession&&Date.now()>=interactionSession.endsAt)finishInteraction();},250);
    renderInteractionStatus();
    const watch=!dialog.open||$("autoWatch").checked;
    if(dialog.open)dialog.close();
    setTab("overview");
    if(watch && renderer3d) watchEmployee(people[0]);
    addRecentAction(action.title+" · "+people.map(p=>p.name).join("、"),action.icon);
    showSceneEvent(action.icon+" "+action.title+" · "+action.detail,3200);
    return true;
  }
  function time(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "" : date.toLocaleTimeString("zh-CN", {timeZone:state?.policy.timezone || "Asia/Shanghai",hour:"2-digit",minute:"2-digit",hour12:false});
  }
  async function connect() {
    for (let i = 0; i < 60; i++) {
      const api = window.AstrBotPluginView || window.AstrBotPluginPage;
      if (api && typeof api.apiGet === "function" && typeof api.apiPost === "function") {
        if (api.ready) await Promise.race([api.ready(), new Promise((_, reject) => setTimeout(() => reject(new Error("页面桥接连接超时")), 6000))]);
        return api;
      }
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    throw new Error("请从 AstrBot 管理面板的插件页面打开机器人公司");
  }
  function receive(payload) {
    if (!payload?.state || !Array.isArray(payload.themes)) throw new Error("办公室接口返回格式异常");
    if(interactionSession&&state&&(
      JSON.stringify(state.layout)!==JSON.stringify(payload.state.layout)||
      interactionSession.ids.some(id=>state.employees.find(p=>p.id===id)?.seat_id!==payload.state.employees.find(p=>p.id===id)?.seat_id)
    ))finishInteraction(true);
    state = payload.state; themes = payload.themes; providers = Array.isArray(payload.providers) ? payload.providers : []; bots = Array.isArray(payload.bots) ? payload.bots : [];
    render();
    if (renderer3d) renderer3d.update(state,themes.find(t=>t.id===state.theme_id));
  }
  async function readState() {
    let timer;
    try {
      return await Promise.race([
        bridge.apiGet("state"),
        new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error("办公室状态同步超时")),8000);})
      ]);
    } finally { clearTimeout(timer); }
  }
  function refresh() {
    if (!bridge || busy || polling || dragging) return polling;
    polling = readState().then(receive).catch(() => {
      if (!busy) $("saveStatus").textContent = "连接暂时中断，正在等待恢复…";
    }).finally(() => { polling = null; });
    return polling;
  }
  async function act(action, data = {}) {
    const dialog=Array.from(document.querySelectorAll("dialog[open]")).at(-1);
    if (!bridge || !state) { toast("办公室还未连接", true,dialog); return false; }
    if (busy) { toast("上一项操作正在保存，请稍候", Boolean(dialog), dialog); return false; }
    dialog?.querySelector(".dialog-feedback")?.remove();
    const revision=state.revision;
    busy = true; document.body.classList.add("is-saving");
    $("saveStatus").textContent = "正在保存…";
    try {
      // Do not discard clicks during a passive poll, or rebase stale full edits.
      if (polling) await polling;
      if (state.revision!==revision) {
        toast("其他操作刚更新了办公室，请核对后再试",true,dialog);
        return false;
      }
      receive(await bridge.apiPost("action", {action, data, request_id:uid(), revision}));
      return true;
    } catch (error) {
      toast(error.message || String(error), true,dialog);
      try { receive(await readState()); } catch (_) { $("saveStatus").textContent = "连接中断，操作结果未确认；请恢复连接后查看"; }
      return false;
    } finally { busy = false; document.body.classList.remove("is-saving"); }
  }
  function theme() {
    const current = themes.find(t => t.id === state.theme_id) || themes[0];
    if (!current) return;
    for (const [key, fallback] of Object.entries(defaultPalette)) {
      const value = current.palette?.[key];
      document.documentElement.style.setProperty("--" + key.replaceAll("_", "-"), /^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(value || "") ? value : fallback);
    }
    document.body.dataset.style = current.style;
    $("officeScene").dataset.style = current.style;
    for (const key of ["background","desk","avatar"]) {
      const url = current.assets?.[key];
      const safe = typeof url === "string" && /^themes\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_/-]+\.(svg|png|webp|jpg)$/.test(url);
      document.documentElement.style.setProperty("--theme-" + key, safe ? 'url("' + url + '")' : "none");
      $("officeScene").classList.toggle("asset-" + key, safe);
    }
    const options = themes.map(t => '<option value="' + esc(t.id) + '">' + esc(t.name) + '</option>').join("");
    if ($("themeSelect").innerHTML !== options) $("themeSelect").innerHTML = options;
    $("themeSelect").value = current.id;
    $("statTheme").textContent = current.name;
    $("themeDescription").textContent = current.description;
    document.body.classList.toggle("reduce-motion", state.reduced_motion);
  }
  function setHudCollapsed(value) {
    if(value && waypoint?.picking)waypoint.cancel();
    hudCollapsed = Boolean(value);
    document.body.classList.toggle("hud-collapsed", hudCollapsed);
    const button = $("focusMode");
    if (button) {
      button.setAttribute("aria-pressed", String(hudCollapsed));
      button.title = hudCollapsed ? "退出专注视角" : "切换专注视角";
      button.setAttribute("aria-label", button.title);
      const label = button.querySelector("[data-action-label]");
      if (label) label.textContent = hudCollapsed ? "退出专注" : "专注视角";
    }
  }
  function render() {
    theme();
    $("companyNameLabel").textContent = state.company_name;
    $("pluginVersion").textContent = state.version || "";
    if (document.activeElement !== $("companyName")) $("companyName").value = state.company_name;
    const open = state.office_open;
    $("officeScene").classList.toggle("is-closed", !state.lights_on);
    $("statPeople").textContent = state.employees.filter(p => p.status !== "off").length + " 人";
    $("statOffice").textContent = state.paused ? "已暂停新工作" : state.phase === "lunch" ? "午休中" : open ? "营业中" : "已打烊";
    $("statLights").textContent = state.lights_on ? "灯光已开启" : "灯光已关闭";
    $("sceneOpenLabel").textContent = $("statOffice").textContent;
    $("toggleOfficeLabel").textContent = open ? "下班关灯" : "开门上班";
    $("toggleOffice").querySelector("span").textContent = open ? "☾" : "☀";
    $("welcomeText").textContent = open ? "任命同事、布置工位，或交给主管一个新目标。" : "办公室休息中；已有成果随时可以查看。";
    $("weatherText").textContent = state.paused ? "公司暂停接新工作" : state.phase === "lunch" ? "午休时间，歇一歇吧" : open ? "新的一天，各就各位" : "夜色安静，明天再见";
    $("toggleEvents").querySelector("[data-action-label]").textContent = state.random_events ? "日常事件开" : "日常事件关";
    $("toggleEvents").setAttribute("aria-pressed",String(state.random_events));
    $("pauseCompany").textContent = state.paused ? "恢复公司" : "暂停新工作";
    $("undoScene").disabled = !state.can_undo; $("redoScene").disabled = !state.can_redo;
    $("addEmployee").disabled = $("hireNpcs").disabled = $("quickRecruit").disabled = state.employees.length >= Object.keys(state.layout || {}).length;
    if(interactionSession && (state.reduced_motion || interactionSession.ids.some(id=>!state.employees.some(p=>p.id===id && availableForAction(p)))))finishInteraction(true);
    $("usageLabel").textContent = "今日调用 " + state.usage_today.calls + " / " + state.policy.daily_limit;
    if (!renderer3d) { renderFlatOffice(); renderDesks(); renderPeople(); }
    renderEmployees(); renderProviderOptions(); renderBulkProviderOptions(); renderBotOptions(); renderEmployeeMode(); renderBuildingScenes(); renderChairman(); renderChairmanBoard(); renderFocusCard(); renderSceneNavigation(); renderInteractionStatus(); renderRecentActions(); renderActivities(); renderJobs(); fillPolicy(); tickClock();
    $("saveStatus").textContent = state.warning || "已同步 · " + time(state.updated_at);
  }
  function sceneFloorKey(scene) {
    return /^(?:[123]F|屋顶|室外)/.exec(scene?.floor||"")?.[0] || "";
  }
  let roomNavigationSignature="";
  function renderBuildingScenes() {
    const scenes=sceneDirectory(),select = $("chairmanScene");
    if (select) {
      const current=canonicalSceneId(chairmanData()?.scene||chairmanData()?.scene_id||state?.building?.current_scene||scenes[0]?.id);
      const requested=select.value;
      const selected=scenes.some(scene=>scene.id===requested)?requested:current;
      const groups=new Map();
      for(const scene of scenes){
        if(!groups.has(scene.floor))groups.set(scene.floor,[]);
        groups.get(scene.floor).push(scene);
      }
      const html=[...groups].map(([floor,rooms])=>'<optgroup label="'+esc(floor)+'">'+rooms.map(scene=>
        '<option value="'+esc(scene.id)+'">'+esc(scene.short)+' · '+esc(scene.detail)+'</option>'
      ).join("")+'</optgroup>').join("");
      if (select.innerHTML !== html) select.innerHTML = html;
      select.value = selected;
    }
    const canonicalFocus=canonicalSceneId(focusedScene);
    const area=renderer3d?.map.area;
    const floor=area?.floor||focusedFloor||sceneFloorKey(scenes.find(scene=>scene.id===canonicalFocus));
    $("campusFloors").querySelectorAll("button").forEach(button => {
      button.setAttribute("aria-pressed",String(button.dataset.floorNav?button.dataset.floorNav===floor:!floor));
    });
    const jump=$("roomJump"), signature=JSON.stringify(scenes);
    if(signature!==roomNavigationSignature) {
      roomNavigationSignature=signature;
      jump.replaceChildren(new Option("直达房间",""));
      const groups=new Map();
      for(const room of scenes){
        if(!groups.has(room.floor)){
          const group=document.createElement("optgroup");
          group.label=room.floor; jump.append(group); groups.set(room.floor,group);
        }
        groups.get(room.floor).append(new Option(room.label,room.id));
      }
    }
    jump.value=area||focusedFloor||canonicalFocus==="overview"?"":canonicalFocus;
    $("stopFollow").hidden=!renderer3d?.followId;
  }
  function viewLevel() {
    if (renderer3d?.firstPerson) return "第一人称";
    if (renderer3d?.followId) return "跟拍对象";
    if (renderer3d?.map.area) return "自由浏览";
    if (focusedFloor) return ["1F","2F","3F"].includes(focusedFloor) ? "楼层完整透视" : "区域完整视图";
    if (focusedScene === "overview") return "公司全景";
    return "房间近景";
  }
  function captureView() {
    return {scene:focusedScene || "overview", floor:focusedFloor || "", followId:renderer3d?.followId || "",
      firstPerson:Boolean(renderer3d?.firstPerson),driving:chairmanDriving&&renderer3d?.followId==="chairman",camera:renderer3d?.map.snapshot()};
  }
  function sameView(a,b) {
    return Boolean(a&&b) && a.scene===b.scene && a.floor===b.floor && a.followId===b.followId && a.firstPerson===b.firstPerson &&
      Boolean(a.driving)===Boolean(b.driving)&&JSON.stringify(a.camera)===JSON.stringify(b.camera);
  }
  function rememberView() {
    const current=captureView(), last=viewHistory.at(-1);
    if (sameView(current,last)) return;
    viewHistory.push(current);
    if(viewHistory.length>12)viewHistory.shift();
  }
  function renderSceneNavigation() {
    const nav=$("sceneBreadcrumb"), back=$("sceneBack"), level=viewLevel();
    if(!nav) return;
    const area=renderer3d?.map.area;
    const scene=sceneInfo(area?.room||focusedScene), floor=area?.floor||focusedFloor||sceneFloorKey(scene), parts=[];
    parts.push('<button type="button" data-nav-view="overview"'+(focusedScene==="overview"&&!renderer3d?.followId?' aria-current="page"':'')+'>公司全景</button>');
    if(renderer3d?.followId){
      const id=renderer3d.followId, person=id==="chairman"?chairmanData():state?.employees?.find(item=>item.id===id);
      const name=person?.name || (id==="chairman"?"虚拟董事长":"跟拍对象");
      parts.push('<span class="crumb-separator" aria-hidden="true">›</span><button type="button" data-nav-view="follow" aria-current="page">跟拍：'+esc(name)+'</button>');
    } else if(area){
      parts.push('<span class="crumb-separator" aria-hidden="true">›</span><button type="button" data-nav-floor="'+esc(floor)+'">'+esc(floor)+'</button>');
      if(area.room)parts.push('<span class="crumb-separator" aria-hidden="true">›</span><button type="button" data-nav-view="room">'+esc(scene.short)+'</button>');
    } else if(focusedFloor){
      const floorLabel=["1F","2F","3F"].includes(focusedFloor)?focusedFloor+" 完整楼层":focusedFloor+" 完整视图";
      parts.push('<span class="crumb-separator" aria-hidden="true">›</span><button type="button" data-nav-floor="'+esc(focusedFloor)+'" aria-current="page">'+esc(floorLabel)+'</button>');
    } else if(focusedScene!=="overview"){
      if(floor) parts.push('<span class="crumb-separator" aria-hidden="true">›</span><button type="button" data-nav-floor="'+esc(floor)+'">'+esc(["1F","2F","3F"].includes(floor)?floor+" 楼层":floor)+'</button>');
      parts.push('<span class="crumb-separator" aria-hidden="true">›</span><button type="button" data-nav-view="room" aria-current="page">'+esc(scene.short||scene.label)+'</button>');
    }
    nav.innerHTML=parts.join("")+ '<span class="scene-view-level" aria-label="当前视角">'+esc(level)+'</span>';
    if(back){back.disabled=viewHistory.length===0;back.title=viewHistory.length?"返回上一个场景视角":"已经是最早的场景视角";}
    const overview=$("sceneOverview");if(overview)overview.disabled=focusedScene==="overview"&&!focusedFloor&&!renderer3d?.followId;
  }
  function applyView(view,record=true) {
    if(!view) return;
    if(view.followId){
      if(record)rememberView();
      if(chairmanDriving&&!view.driving)setChairmanDriving(false,false);
      if(renderer3d?.firstPerson&&!view.firstPerson)renderer3d.setFirstPerson(false);
      focusedFloor="";focusedScene="overview";$("followEmployee").value=view.followId;renderer3d?.setFollow(view.followId);
      const person=view.followId==="chairman"?chairmanData():state?.employees?.find(item=>item.id===view.followId);
      $("followSceneLabel").textContent="跟随 "+(person?.name||"对象")+" · 自动切换场景";
      if(view.driving&&!chairmanDriving)setChairmanDriving(true,false,true);
      if(view.firstPerson)renderer3d?.setFirstPerson(true);
      renderBuildingScenes();renderFocusCard();renderSceneNavigation();return;
    }
    if(view.floor){focusBuildingFloor(view.floor,record);return;}
    focusBuildingScene(view.scene||"overview",record);
  }
  function goBackView() {
    const previous=viewHistory.pop();
    if(previous){
      if(previous.followId&&previous.followId!=="chairman"&&!state.employees.some(p=>p.id===previous.followId&&!["off","away"].includes(p.status)))previous.followId="";
      applyView(previous,false);
      renderer3d?.map.restore(previous.camera);
    }
    renderSceneNavigation();
  }
  function renderChairman() {
    const chairman = chairmanData(), speech = chairmanSpeech(chairman), box = $("chairmanSpeech");
    if (box) {
      box.hidden = !speech;
      if (speech) {
        const name = chairman?.name || "虚拟董事长";
        if ($("chairmanSpeechName").textContent !== name) $("chairmanSpeechName").textContent = name;
        if ($("chairmanSpeechText").textContent !== speech) $("chairmanSpeechText").textContent = speech;
      } else { box.classList.remove("anchored"); $("chairmanSpeechText").textContent = ""; }
    }
    const status = $("chairmanStatus");
    if (status) {
      if (!chairman) status.textContent="待命";
      else {
        const pos=renderer3d?.positions.chairman,here=pos&&renderer3d.locationAt(pos);
        const place=here?.location?.label||sceneInfo(here?.scene||chairman.scene||chairman.scene_id).short;
        const activity=renderer3d&&!$("chairmanTourStop").disabled?(waypoint?.walking?"步行中":"巡楼中"):chairmanDriving?"操控中":
          renderer3d?.chairmanWalking?"行走中":labels[chairman.status]||chairman.status||"待命";
        status.textContent=activity+(place?" · "+place:"");
      }
    }
  }
  function renderChairmanBoard() {
    const board=$("chairmanBoard");
    if(!board||!state)return;
    const area=renderer3d?.map.area;
    const isChairmanRoom=area?area.room==="f3-chairman":!focusedFloor&&(focusedScene==="chairman-office"||focusedScene==="f3-chairman");
    board.hidden=!isChairmanRoom;
    if(!isChairmanRoom)return;
    const employees=Array.isArray(state.employees)?state.employees:[];
    const onDuty=employees.filter(person=>!['off','away'].includes(person.status));
    const working=employees.filter(person=>['thinking','running','walking','meeting','patrol'].includes(person.status));
    const jobs=typeof allJobs==="function"?allJobs():[];
    const activeJobs=jobs.filter(job=>['queued','running','review','plan_review','blocked','interrupted'].includes(job.status));
    const calls=state.usage_today?.calls??0;
    const policyLimit=state.policy?.daily_limit;
    const usage=policyLimit?String(calls)+" / "+String(policyLimit):String(calls);
    const status=state.paused?"已暂停":state.office_open?"营业中":"休息中";
    $("boardPeople").textContent=onDuty.length;
    $("boardWorking").textContent=working.length;
    $("boardJobs").textContent=activeJobs.length;
    $("boardCalls").textContent=usage;
    $("boardStatus").textContent=status;
    $("chairmanBoardDate").textContent=new Date().toLocaleDateString("zh-CN",{timeZone:state.policy?.timezone||"Asia/Shanghai",month:"long",day:"numeric"})+" · "+time(new Date());
  }
  function currentFocus() {
    const id=$("followEmployee")?.value||"";
    const liveLocation=id&&renderer3d?.followId===id&&renderer3d.followScene?
      (focusedFloor?renderer3d.followScene:sceneInfo(focusedScene).label):"";
    if(id==="chairman") {
      const chairman=chairmanData(), place=sceneInfo(chairman?.scene||chairman?.scene_id||focusedScene);
      const touring=renderer3d&&!$("chairmanTourStop").disabled;
      return {id,name:chairman?.name||"虚拟董事长",meta:"董事长 · 虚拟角色",
        task:touring?$("chairmanTourProgress").textContent:chairmanDriving?"正在亲自操控":chairman?.current_task||chairman?.task||"正在观察公司",
        status:touring?(waypoint?.walking?"步行中":"巡楼中"):labels[chairman?.status]||chairman?.status||"待命",scene:liveLocation||place.label||"公司",icon:"♛",chairman:true};
    }
    const person=state?.employees?.find(item=>item.id===id);
    if(person) {
      const motion=renderer3d?.activityFor?.(id), mood=motion?.manual?"互动中":person.routine?.mood;
      const meta=[person.title,personaName(state,person),mood].filter(Boolean).join(" · ");
      return {id,name:person.name,meta,task:motion?.title||person.current_task||"在工位待命",
        status:labels[person.status]||"待命",scene:liveLocation||(motion?.room?sceneInfo(motion.room).label:seatLabel(person.seat_id)),
        icon:person.name?.slice(0,1)||"人",person};
    }
    const scene=sceneInfo(focusedScene),floorLabel=focusedFloor?(["1F","2F","3F"].includes(focusedFloor)?focusedFloor+" 完整楼层透视":focusedFloor+" 完整视图"):scene.label;
    return {id:"",name:focusedFloor?floorLabel:"全景视角",meta:focusedFloor?"整层建筑透视":"自由浏览公司",task:"选择员工或虚拟董事长后，这里会显示他正在做什么。",status:"可浏览",scene:floorLabel||"办公室全景",icon:focusedFloor?"▦":"◎"};
  }
  function renderFocusCard() {
    const focus=currentFocus(), card=$("focusCard");
    if(!card) return;
    $("focusAvatar").textContent=focus.icon;
    $("focusObjectName").textContent=focus.name;
    $("focusObjectMeta").textContent=focus.meta;
    $("focusObjectTask").textContent=focus.task;
    $("focusObjectStatus").textContent=focus.status;
    $("focusObjectScene").textContent=focus.scene;
    $("focusProfile").hidden=$("focusLocate").hidden=!focus.person;
    $("focusInteract").hidden=!focus.person||!availableForAction(focus.person);
    $("focusPatrol").hidden=!focus.id||(focus.chairman&&!$("chairmanTourStop").disabled)||Boolean(focus.person?.scene_route)||["meeting","thinking"].includes(focus.person?.status);
    $("focusSpeak").hidden=!focus.chairman;
    $("focusAssignTask").hidden=!isModel(focus.person);
    $("focusObjectTask").title=focus.task;
    card.dataset.focus=focus.id||"overview";
    $("stopFollow").hidden=!renderer3d?.followId;
    $("stopPatrol").hidden=!focus.person?.scene_route?.length;
    renderLive();
  }

  function changeDeck(name, keyboard=false){
    for(const button of document.querySelectorAll("[data-deck]")){
      const active=button.dataset.deck===name;
      button.setAttribute("aria-selected",String(active));
      button.tabIndex=active?0:-1;
      $(button.getAttribute("aria-controls")).hidden=!active;
      if(active&&keyboard)button.focus({preventScroll:true});
    }
    const target=$("bossTarget");
    if(name==="order" && !$("bossCommand").value.trim() && currentFocus().id){
      target.value=currentFocus().id;
      renderCommandHint();
    }
    document.querySelector(".control-deck").scrollTop=0;
  }

  function watchEmployee(person){
    if(!person)return;
    if(editing)return toast("请先完成装修",true);
    if(chairmanDriving)setChairmanDriving(false,false);
    if(hudCollapsed)setHudCollapsed(false);
    changeDeck("live");
    if(["off","away"].includes(person.status))return locateEmployee(person);
    if(!renderer3d) {
      flatOffice=seatRoom(person.seat_id); renderFlatOffice(); renderDesks(); renderPeople();
      $("followEmployee").value=person.id;
      renderFocusCard();
    }else if(renderer3d.followId!==person.id)applyView({followId:person.id});
    else renderer3d.fitView();
    if(matchMedia("(max-width:900px)").matches)$(renderer3d?"directorBar":"officeScene").scrollIntoView({block:"start"});
  }

  let locator, waypoint, scopeLocal=false;
  function updateDirectory(){
    const directory=renderer3d?.state?officeDirectory(renderer3d,sceneDirectory(),sceneFloorKey,focusedScene,focusedFloor):null;
    const scope=$("rosterScope"), hasArea=Boolean(directory?.level);
    scope.hidden=!hasArea;
    if(!hasArea)scopeLocal=false;
    if(hasArea){
      const label=directory.room?.short||directory.level;
      const title="只看"+label+"的同事，共 "+directory.locals.size+" 人";
      if(scope.title!==title){
        scope.title=title; scope.setAttribute("aria-label",title);
        scope.textContent=(directory.room?"本房间":"本层")+" "+directory.locals.size;
      }
      scope.setAttribute("aria-pressed",String(scopeLocal));
    }
    const activity=id=>renderer3d?.activityFor?.(id);
    renderRoster(state,$("followEmployee").value,activity,directory,scopeLocal);
    locator?.refresh(state,directory,activity,seatLabel);
  }

  function renderLive(){
    if(!state)return;
    const enabled=state.autonomy!==false;
    const present=state.employees.filter(p=>!["off","away"].includes(p.status)).length;
    $("liveSummary").textContent=$("statOffice").textContent+" · "+present+" 人在岗";
    $("liveOffice").textContent=state.paused?"恢复工作":!state.office_open?"开门上班":state.mode!=="auto"?"恢复排班":"下班";
    $("liveOffice").title=state.paused?"恢复新工作和日常":state.office_open&&state.mode!=="auto"?"回到公司设置中的排班时间":"手动切换开门状态，可随时恢复自动排班";
    $("toggleAutonomy").setAttribute("aria-checked",String(enabled));
    $("toggleAutonomy").textContent=enabled?"自主日常 · 开":"自主日常 · 关";
    const hint= !state.office_open?"下班期间可招募和编辑同事。开门后可跟拍。":
      state.paused?"公司暂停中，模型队列和自主日常暂缓。":
      state.reduced_motion?"已启用减少动画，仍可在下方查看同事动态。":"";
    $("liveHint").hidden=!hint;$("liveHint").textContent=hint;
    $("quickTask").disabled=!state.employees.some(isModel);
    $("quickTask").title=$("quickTask").disabled?"先添加一位模型员工":"给模型员工派任务";
    updateDirectory();
  }

  function renderCommandHint(){
    const id=$("bossTarget").value, person=state.employees.find(p=>p.id===id);
    const npc=person&&!isModel(person);
    const hint=!id?"本地装修，可撤销。":id==="chairman"?"以董事长身份在场景内发言。":
      npc?"NPC 只执行巡查和本地动作，如取件、喝水、打印。不会调用模型。":"巡查在本地运行，其他文字指令会创建模型任务。";
    $("commandHint").textContent=hint;
    const examples=!id?["布置公司迎接春节","整理工位"]:id==="chairman"?["大家辛苦了！","一起去吃饭吧！"]:
      person?.scene_route?["结束巡查"]:["巡查一下公司"];
    if(npc&&!person.scene_route)examples.push("喝杯咖啡","取打印件","活动肩颈");
    $("bossCommand").placeholder=isModel(person)?"输入任务目标或巡查指令":examples[0];
    const group=$("commandExamples");
    if(group.dataset.examples===examples.join("|"))return;
    group.dataset.examples=examples.join("|");
    group.replaceChildren(...examples.map(value=>{
      const button=document.createElement("button");
      button.type="button"; button.textContent=value;
      button.onclick=()=>{$("bossCommand").value=value;$("bossCommand").focus();};
      return button;
    }));
  }

  function wireDeck(){
    const tabs=[...document.querySelectorAll("[data-deck]")];
    tabs.forEach((button,index)=>{
      button.onclick=()=>changeDeck(button.dataset.deck);
      button.onkeydown=event=>{
        const next={ArrowRight:(index+1)%3,ArrowLeft:(index+2)%3,Home:0,End:2}[event.key];
        if(next!==undefined){event.preventDefault();changeDeck(tabs[next].dataset.deck,true);}
      };
    });
    $("bossTarget").onchange=renderCommandHint;
    $("liveSearch").oninput=updateDirectory;
    $("rosterScope").onclick=()=>{scopeLocal=!scopeLocal;updateDirectory();};
    $("liveRoster").onclick=event=>{
      const id=event.target.closest("[data-watch]")?.dataset.watch;
      if(id)watchEmployee(state.employees.find(p=>p.id===id));
    };
    $("liveOffice").onclick=async()=>{
      if(state.paused)return act("settings",{paused:false});
      const mode=!state.office_open?"open":state.mode!=="auto"?"auto":"closed";
      if(mode==="open" && allJobs().some(j=>j.status==="queued")&&!await ask("手动开门后，符合条件的排队任务会开始调用模型。继续开门吗？"))return;
      if(await act("settings",{mode}))toast(mode==="auto"?"已恢复自动排班":"已手动切换，可点「恢复排班」恢复自动上下班");
    };
    $("toggleAutonomy").onclick=()=>act("settings",{autonomy:state.autonomy===false});
    $("focusProfile").onclick=()=>openEmployee(currentFocus().person);
    $("quickTask").onclick=()=>{
      const selected=currentFocus().person;
      openTaskShortcut(isModel(selected)?selected.id:$("taskOwner").value||state.employees.find(isModel)?.id);
    };
    $("seePending").onclick=openActionableJobs;
    $("endInteraction").onclick=()=>finishInteraction(true);
    $("watchInteraction").onclick=()=>watchEmployee(state.employees.find(p=>p.id===interactionSession?.ids[0]));
    $("stopFollow").onclick=()=>focusedFloor?focusBuildingFloor(focusedFloor):focusBuildingScene(focusedScene);
    for(const tab of document.querySelectorAll("[data-group]"))tab.onclick=()=>selectInteractionGroup(tab.dataset.group);
    $("interactionLead").onchange=updatePartners;
    $("interactionPartner").onchange=()=>{
      if(!$("interactionLead").value&&$("interactionPartner").value){
        const other=state.employees.find(p=>availableForAction(p)&&p.id!==$("interactionPartner").value);
        if(other)$("interactionLead").value=other.id;
      }
    };
  }
  function syncChairmanInput() {
    let x=0,z=0;
    for (const direction of new Set(driveInputs.values())) {
      const vector=driveDirections[direction]; x+=vector[0]; z+=vector[1];
    }
    renderer3d?.setChairmanInput(x,z);
  }
  function clearChairmanInput() { driveInputs.clear(); syncChairmanInput(); }
  function followChairman() {
    rememberView();
    focusedFloor="";
    $("followEmployee").value="chairman";
    renderer3d?.setFollow("chairman");
    $("followSceneLabel").textContent="跟随虚拟董事长 · 自动切换场景";
    renderFocusCard(); renderSceneNavigation();
  }
  function syncChairmanView(enabled) {
    $("chairmanFirstPerson").setAttribute("aria-pressed", String(enabled));
    $("chairmanFirstPerson").textContent=enabled?"切回第三人称":"第一人称";
    $("officeScene").classList.toggle("first-person",enabled);
    $("chairmanViewMode").textContent=enabled?"第一人称 · 拖动画面转头":"第三人称";
    renderSceneNavigation();
  }
  function toggleChairmanView() {
    if(!renderer3d || renderer3d.lost) return;
    rememberView();
    if(renderer3d.firstPerson) {
      renderer3d.setFirstPerson(false);
      renderer3d.canvas.focus({preventScroll:true});
      return;
    }
    if(setChairmanDriving(true) && !renderer3d.setFirstPerson(true)) toast("当前无法开启第一人称",true);
  }
  function setChairmanDriving(enabled, focus=true, restoring=false) {
    if (enabled && (!renderer3d || renderer3d.lost || !chairmanData())) return false;
    if (enabled && editing) { toast("请先完成装修，再操控董事长"); return false; }
    if(!enabled && renderer3d?.firstPerson) renderer3d.setFirstPerson(false);
    chairmanDriving=enabled;
    clearChairmanInput();
    renderer3d?.setChairmanDriving(enabled);
    $("chairmanDrive").setAttribute("aria-pressed",String(enabled));
    $("chairmanDrive").textContent=enabled?"退出董事长操控":"亲自操控董事长";
    $("chairmanDriveBar").hidden=!enabled;
    renderChairman();
    if(enabled) {
      setTab("overview");
      if(!restoring)followChairman();
      if(focus) { $("officeScene").scrollIntoView({block:"nearest"}); renderer3d.canvas.focus({preventScroll:true}); }
    } else if (focus) $("chairmanDrive").focus();
    return true;
  }
  function focusChairmanSpeech() {
    clearChairmanInput();
    setHudCollapsed(false);
    changeDeck("chief");
    $("chairmanSay").closest("details").open=true;
    $("chairmanSay").focus();
  }
  function wireChairmanDriving() {
    $("chairmanFirstPerson").onclick=toggleChairmanView;
    $("chairmanDrive").onclick=()=>setChairmanDriving(!chairmanDriving);
    $("chairmanDriveStop").onclick=()=>setChairmanDriving(false);
    $("chairmanDriveSpeak").onclick=focusChairmanSpeech;
    const clearPointer=e=>{driveInputs.delete(e.pointerId);syncChairmanInput();};
    for(const button of $("chairmanDriveBar").querySelectorAll("[data-drive]")) {
      button.addEventListener("pointerdown",e=>{
        if(e.button!==0||!chairmanDriving) return;
        e.preventDefault(); button.setPointerCapture(e.pointerId);
        driveInputs.set(e.pointerId,button.dataset.drive); syncChairmanInput();
        // A brief tap still takes one step even between two rendered frames.
        renderer3d?.stepChairman(...driveDirections[button.dataset.drive]);
      });
      for(const event of ["pointerup","pointercancel","lostpointercapture"]) button.addEventListener(event,clearPointer);
      button.addEventListener("click",e=>{ if(e.detail===0&&chairmanDriving) renderer3d?.stepChairman(...driveDirections[button.dataset.drive]); });
    }
    window.addEventListener("keydown",e=>{
      if(e.key==="Escape"&&waypoint?.picking&&!document.querySelector("dialog[open]")){ e.preventDefault();waypoint.cancel();return; }
      if(e.key==="Escape"&&renderer3d?.chairmanTour&&!document.querySelector("dialog[open]")){ e.preventDefault(); renderer3d.stopChairmanTour(); return; }
      if(!chairmanDriving||e.defaultPrevented||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||document.querySelector("dialog[open]")) return;
      if(e.key==="Escape"){ e.preventDefault(); setChairmanDriving(false); return; }
      if(e.target.closest?.("input, textarea, select, [contenteditable]")) return;
      if(e.key==="Enter"&&e.target===renderer3d?.canvas){ e.preventDefault(); focusChairmanSpeech(); return; }
      const direction=driveKeys[e.code]||driveKeys[e.key];
      if(!direction) return;
      e.preventDefault();
      if(!e.repeat&&!driveInputs.size) renderer3d?.stepChairman(...driveDirections[direction]);
      driveInputs.set(e.code||e.key,direction); syncChairmanInput();
    },true);
    window.addEventListener("keyup",e=>{ if(driveInputs.delete(e.code||e.key)) syncChairmanInput(); },true);
    document.addEventListener("focusin",e=>{ if(e.target.closest?.("input, textarea, select, [contenteditable], dialog")) clearChairmanInput(); });
    document.addEventListener("visibilitychange",()=>{ if(document.hidden) clearChairmanInput(); });
    window.addEventListener("blur",clearChairmanInput);
  }
  function revealMobileEditingCanvas() {
    if(!editing||!renderer3d||!matchMedia("(max-width:730px)").matches)return;
    const scene=$("officeScene"),rect=scene.getBoundingClientRect();
    if(rect.top>=window.innerHeight||rect.bottom<=0)
      scene.scrollIntoView({block:"nearest",inline:"nearest",behavior:"instant"});
  }
  function focusBuildingScene(sceneId,recordHistory=true) {
    if(recordHistory) rememberView();
    if (chairmanDriving) setChairmanDriving(false,false);
    const scene = sceneInfo(sceneId);
    focusedFloor="";
    if(sceneId==="overview"){focusedScene="overview";renderer3d?.focusZone("overview");$("followEmployee").value="";$("followSceneLabel").textContent="全景视角";renderBuildingScenes();renderChairmanBoard();renderFocusCard();renderSceneNavigation();return;}
    focusedScene=scene.id;
    if(TEAM_ROOMS.includes(scene.id)) { flatOffice=scene.id; renderFlatOffice(); renderDesks(); renderPeople(); }
    $("followEmployee").value = "";
    if (renderer3d?.focusZone) renderer3d.focusZone(scene.viewId);
    $("followSceneLabel").textContent = scene.label + "视角";
    renderBuildingScenes(); renderChairmanBoard(); renderFocusCard(); renderSceneNavigation();
  }
  function focusBuildingFloor(floor,recordHistory=true) {
    if(recordHistory) rememberView();
    if (chairmanDriving) setChairmanDriving(false,false);
    const rooms=sceneDirectory().filter(room=>sceneFloorKey(room)===floor);
    if(!rooms.length) return;
    focusedFloor=floor;
    focusedScene=rooms[0].id;
    $("followEmployee").value="";
    const focused=renderer3d?.focusFloor?.(floor);
    if(renderer3d&&!focused) return toast("这个楼层暂时没有可用的完整视图",true);
    $("followSceneLabel").textContent=floor+" 完整视图";
    renderBuildingScenes(); renderChairmanBoard(); renderFocusCard(); renderSceneNavigation();
  }
  function renderFlatOffice() {
    const select=$("flatTeamOffice");
    const options=TEAM_ROOMS.map(id=>'<option value="'+esc(id)+'">'+esc(sceneInfo(id).label)+'</option>').join("");
    if(select.innerHTML!==options)select.innerHTML=options;
    select.value=flatOffice;
    $("flatTeamOfficeName").textContent=sceneInfo(flatOffice).short;
  }
  function renderDesks() {
    const layer=$("deskLayer");
    for (const desk of layer.querySelectorAll("[data-seat]")) if(seatRoom(desk.dataset.seat)!==flatOffice)desk.remove();
    for (const [seat, pos] of Object.entries(state.layout)) {
      if(seatRoom(seat)!==flatOffice) continue;
      let desk = $("deskLayer").querySelector('[data-seat="' + seat + '"]');
      if (!desk) {
        desk = document.createElement("div"); desk.className = "desk"; desk.dataset.seat = seat;
        desk.tabIndex = 0; desk.setAttribute("role", "button");
        desk.innerHTML = '<div class="desk-top"></div><div class="desk-legs"></div><div class="desk-chair"></div><span class="desk-decoration"></span>';
        desk.addEventListener("pointerdown", startDrag);
        desk.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); seatClick(seat); } });
        $("deskLayer").append(desk);
      }
      desk.style.left = pos.x + "%"; desk.style.top = pos.y + "%";
      const owner = state.employees.find(p => p.seat_id === seat);
      desk.setAttribute("aria-label", seat.replace("desk-", "工位 ") + (owner ? "，" + owner.name : "，空闲"));
      desk.classList.toggle("computer-on", Boolean(owner && owner.status !== "off" && !["break","away"].includes(owner.status)));
      desk.querySelector(".desk-decoration").textContent = decos[state.decorations[seat]]?.[0] || "";
    }
  }
  function startDrag(e) {
    if (e.button !== 0 || busy) return;
    const desk = e.currentTarget, seat = desk.dataset.seat;
    if (!editing) { seatClick(seat); return; }
    const start = {x:e.clientX,y:e.clientY}, pos = copy(state.layout[seat]);
    const bounds = $("deskLayer").getBoundingClientRect(); let moved = false, next = pos;
    dragging = true; desk.setPointerCapture(e.pointerId);
    const move = ev => {
      if (Math.hypot(ev.clientX-start.x, ev.clientY-start.y) > 5) moved = true;
      if (!moved) return;
      next = {x:Math.max(0,Math.min(78,Math.round(pos.x+(ev.clientX-start.x)/bounds.width*100))), y:Math.max(0,Math.min(65,Math.round(pos.y+(ev.clientY-start.y)/bounds.height*100)))};
      desk.style.left = next.x + "%"; desk.style.top = next.y + "%";
    };
    const cleanup = ev => { desk.removeEventListener("pointermove", move); desk.removeEventListener("pointerup", end); desk.removeEventListener("pointercancel", cancel); dragging=false; if(desk.hasPointerCapture(ev.pointerId))desk.releasePointerCapture(ev.pointerId); };
    const end = async ev => {
      cleanup(ev);
      if (moved) { const layout = copy(state.layout); layout[seat] = next; await act("scene", {layout}); renderDesks(); renderPeople(); }
      else seatClick(seat);
    };
    const cancel = ev => { cleanup(ev); renderDesks(); };
    desk.addEventListener("pointermove", move); desk.addEventListener("pointerup", end); desk.addEventListener("pointercancel", cancel);
  }
  function openDecorationDialog(seat) {
    $("decoTitle").textContent = seat.replace("desk-", "工位 ") + " · 桌面装饰";
    $("decoChoices").replaceChildren();
    for (const [key, [glyph, name]] of Object.entries(decos)) {
      const button = document.createElement("button"); button.className = "btn-soft deco-choice"; button.textContent = glyph + " " + name;
      button.onclick = async () => { const decorations = copy(state.decorations); if (key === "none") delete decorations[seat]; else decorations[seat] = key; if (await act("scene", {decorations})) $("decoDialog").close(); };
      $("decoChoices").append(button);
    }
    $("decoDialog").showModal();
  }
  let activeDeskSeat="";
  function openDeskDialog(seat) {
    const person=state.employees.find(p=>p.seat_id===seat),decoration=decos[state.decorations[seat]]?.[1]||"无";
    $("deskDialogTitle").textContent=seatLabel(seat)+" · 工位交互";
    $("deskDetails").innerHTML=
      "<strong>"+esc(person?person.name+" · "+person.title:"空闲工位")+"</strong>"+
      "<p>状态："+esc(person?(labels[person.status]||person.status):"等待安排员工")+"</p>"+
      "<p>桌面摆件："+esc(decoration)+"</p>"+
      "<p>可以从工位查看员工、直接派发任务，或调整桌面摆件。</p>";
    $("deskAssignTask").disabled=!person;
    $("deskAssignTask").textContent=person?(isModel(person)?"给"+person.name+"派任务":"跟拍 "+person.name):"先安排员工";
    $("deskOpenEmployee").textContent=person?"查看员工档案":"添加员工到此工位";
    activeDeskSeat=seat;
    $("deskDialog").showModal();
  }
  function seatClick(seat) { if (editing) openDecorationDialog(seat); else openDeskDialog(seat); }
  function position(person, index) {
    if (person.status === "off" || person.status === "away") return {x:7 + index % 3 * 3,y:87};
    if (person.status === "meeting") { const group = state.employees.filter(p => p.status === "meeting"); const i = group.findIndex(p => p.id === person.id); return {x:75+i%3*8,y:26+Math.floor(i/3)*12}; }
    if (person.status === "break") return {x:76+index%3*7,y:70+Math.floor(index/3)*9};
    const desk = $("deskLayer").querySelector('[data-seat="' + person.seat_id + '"]');
    if(!desk)return {x:0,y:0};
    const rect = desk.getBoundingClientRect(), scene = $("officeScene").getBoundingClientRect();
    return {x:(rect.left+rect.width*.5-scene.left)/scene.width*100,y:(rect.top+rect.height*.95-scene.top)/scene.height*100};
  }
  function renderPeople() {
    if (renderer3d) return;
    const layer = $("employeeLayer");
    const people=state.employees.filter(p=>seatRoom(p.seat_id)===flatOffice);
    for (const token of Array.from(layer.children)) if (!people.some(p => p.id === token.dataset.person)) token.remove();
    people.forEach((person, index) => {
      let token = Array.from(layer.children).find(n => n.dataset.person === person.id);
      if (!token) {
        token = document.createElement("div"); token.dataset.person = person.id; token.tabIndex = 0; token.setAttribute("role", "button");
        token.innerHTML = '<div class="avatar-art"><div class="avatar-shadow"></div><div class="avatar-hair"></div><div class="avatar-face"></div><div class="avatar-body"></div><div class="avatar-arm left"></div><div class="avatar-arm right"></div><div class="avatar-legs"></div><i class="avatar-badge"></i></div><div class="avatar-name"></div><div class="avatar-role"></div>';
        token.style.left = "7%"; token.style.top = "87%";
        token.onclick = () => { if (!editing) watchEmployee(state.employees.find(p => p.id === token.dataset.person)); };
        token.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); token.click(); } };
        layer.append(token);
      }
      token.className = "avatar-token " + person.status;
      token.classList.toggle("participating", Boolean(interactionSession?.ids.includes(person.id)));
      token.dataset.routine=person.routine?.key || "";
      token.style.setProperty("--person-color", person.color); token.style.setProperty("--hair", colors[index%colors.length]);
      token.querySelector(".avatar-name").textContent = person.name;
      token.querySelector(".avatar-role").textContent = person.routine?.title || labels[person.status] || person.status;
      token.title = person.name + " · " + person.current_task;
      token.setAttribute("aria-label", token.title);
      const pos = position(person,index);
      requestAnimationFrame(() => { token.style.left = pos.x + "%"; token.style.top = pos.y + "%"; });
    });
  }
  function employeeModeLabel(person, compact = false) {
    if(person?.agent_mode==="npc")return compact?"NPC":"本地 NPC";
    return person?.agent_mode === "bot" ? (compact ? "身份+模型" : "大模型 + 机器人身份") : (compact ? "仅模型" : "仅使用大模型");
  }
  function options(selected, people=state.employees.filter(isModel)) { return people.map(p => '<option value="' + esc(p.id) + '"' + (p.id===selected?' selected':'') + '>' + esc(p.name + " · " + p.title + " · " + employeeModeLabel(p, true)) + '</option>').join(""); }
  function followOptions(selected) {
    const chairman = chairmanData();
    const chairmanOption = chairman ? '<option value="chairman"'+(selected==="chairman"?" selected":"")+'>♛ '+esc(chairman.name || "虚拟董事长")+' · 董事长</option>' : "";
    return chairmanOption + options(selected,state.employees);
  }
  function renderProviderOptions(selected = $("employeeProvider").value) {
    const select = $("employeeProvider");
    const known = new Set(providers.map(provider => provider.id));
    const stale = selected && !known.has(selected) ? '<option value="' + esc(selected) + '">当前绑定不可用 · ' + esc(selected) + '</option>' : "";
    const entries = providers.map(provider => '<option value="' + esc(provider.id) + '">' + esc((provider.model || "文本模型") + " · " + provider.id) + '</option>').join("");
    const html = '<option value="">未绑定模型</option>' + stale + entries;
    if (select.innerHTML !== html) select.innerHTML = html;
    if (selected && (known.has(selected) || stale)) select.value = selected;
  }
  function renderBulkProviderOptions(selected = $("employeeBulkProvider")?.value) {
    const select = $("employeeBulkProvider");
    if (!select) return;
    const known = new Set(providers.map(provider => provider.id));
    const stale = selected && !known.has(selected) ? '<option value="' + esc(selected) + '">当前绑定不可用 · ' + esc(selected) + '</option>' : "";
    const entries = providers.map(provider => '<option value="' + esc(provider.id) + '">' + esc((provider.model || "文本模型") + " · " + provider.id) + '</option>').join("");
    const html = '<option value="">不绑定模型</option>' + stale + entries;
    if (select.innerHTML !== html) select.innerHTML = html;
    if (selected && (known.has(selected) || stale)) select.value = selected;
  }
  function renderBotOptions(selected = $("employeeBot").value) {
    const select = $("employeeBot");
    const known = new Set(bots.map(bot => bot.id));
    const stale = selected && !known.has(selected) ? '<option value="' + esc(selected) + '">当前机器人不可用 · ' + esc(selected) + '</option>' : "";
    const entries = bots.map(bot => '<option value="' + esc(bot.id) + '">' + esc(bot.name || "AstrBot") + ' · ' + esc(bot.id) + '</option>').join("");
    const html = '<option value="">未绑定机器人</option>' + stale + entries;
    if (select.innerHTML !== html) select.innerHTML = html;
    if (selected && (known.has(selected) || stale)) select.value = selected;
  }
  function renderEmployeeMode(mode = $("employeeMode")?.value) {
    const select = $("employeeMode"), bot = $("employeeBot"), field = $("employeeBotField"), hint = $("employeeModeHint");
    if (!select || !bot) return;
    const active = ["bot","npc"].includes(mode) ? mode : "model";
    if (select.value !== active) select.value = active;
    bot.disabled = field.hidden = active !== "bot";
    $("employeeProvider").disabled = $("employeeProviderField").hidden = active === "npc";
    previewPersona(state);
    if (hint) hint.textContent = active === "npc"
      ? "NPC 可互动、巡查和自主活动，不接模型任务。保存为 NPC 会解除模型和机器人绑定。"
      : active === "model"
      ? "该员工只通过文本 Provider 执行模型任务，不需要占用或绑定机器人账号。"
      : "机器人 ID 只作为这个员工的身份标记；实际任务和辩论仍通过文本 Provider 调用模型。";
  }
  function setTab(name, focus = false) {
    if (!$("tab-" + name)) return;
    if (name!=="overview"){
      setHudCollapsed(false);
      if(chairmanDriving)setChairmanDriving(false,false);
      waypoint?.cancel(); renderer3d?.stopChairmanTour();
    }
    activeTab = name;
    document.body.classList.toggle("overview-fullscreen", name === "overview");
    for (const button of document.querySelectorAll("[data-tab]")) {
      const selected = button.dataset.tab === name;
      button.classList.toggle("active", selected); button.setAttribute("aria-selected", String(selected)); button.tabIndex = selected ? 0 : -1;
    }
    for (const panel of document.querySelectorAll("[data-tab-panel]")) {
      const selected = panel.dataset.tabPanel === name;
      panel.hidden = !selected; panel.classList.toggle("active", selected);
    }
    if (focus) $("nav-" + name)?.focus();
  }
  const finderStatuses=["idle","thinking","meeting","break","patrol","away","off"];
  function renderEmployeeFinder() {
    if(!state) return;
    const field=$("employeeQuery"), room=$("employeeRoomFilter"), department=$("employeeDepartmentFilter"), status=$("employeeStatusFilter");
    function refreshChoices(select,html) {
      if(select.innerHTML!==html){
        const value=select.value;
        select.innerHTML=html;
        select.value=[...select.options].some(option=>option.value===value)?value:"";
      }
    }
    refreshChoices(room,'<option value="">所有办公室</option>'+TEAM_ROOMS.map(id=>'<option value="'+esc(id)+'">'+esc(sceneInfo(id).label)+'</option>').join(""));
    refreshChoices(department,'<option value="">所有部门</option>'+[...new Set(state.employees.map(p=>p.department).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"zh-CN")).map(value=>'<option value="'+esc(value)+'">'+esc(value)+'</option>').join(""));
    refreshChoices(status,'<option value="">全部状态</option>'+[...new Set([...finderStatuses,...state.employees.map(p=>p.status).filter(Boolean)])].map(id=>'<option value="'+esc(id)+'">'+esc(labels[id]||id)+'</option>').join(""));
    const mode=$("employeeModeFilter").value;
    const terms=field.value.normalize("NFKC").trim().toLowerCase().split(/\s+/).filter(Boolean);
    const matches=state.employees.filter(p=>{
      const searchable=[p.name,p.title,p.department,personaName(state,p),employeeModeLabel(p)].join(" ").normalize("NFKC").toLowerCase();
      return (!mode||mode===p.agent_mode)&&terms.every(term=>searchable.includes(term))&&(!room.value||seatRoom(p.seat_id)===room.value)&&(!department.value||p.department===department.value)&&(!status.value||p.status===status.value);
    });
    const count="显示 "+matches.length+" / "+state.employees.length+" 位同事";
    if($("employeeResultsCount").textContent!==count)$("employeeResultsCount").textContent=count;
    const models=state.employees.filter(isModel), npcCount=state.employees.length-models.length;
    const modelCount=models.filter(person=>Boolean(person.provider_id)).length;
    $("employeeBulkApply").disabled=!models.length;
    const summary="本地 NPC "+npcCount+" · 模型员工 "+models.length+" · 已配置模型 "+modelCount+" / "+models.length+" · 空工位 "+(Object.keys(state.layout).length-state.employees.length);
    if($("employeeSetupSummary")?.textContent!==summary)$("employeeSetupSummary").textContent=summary;
    const signature=JSON.stringify([matches.map(p=>[p.id,p.name,p.title,p.department,p.seat_id,p.status,p.color,p.bot_id,p.provider_id,p.agent_mode,p.persona_id,p.autonomous,seatLabel(p.seat_id)]),state.employees.length>0]);
    if(signature===employeeSignature)return;
    employeeSignature=signature;
    const list=$("employeeList"), focused=document.activeElement;
    const restore=list.contains(focused)?[focused.dataset.employee||focused.dataset.locateEmployee,focused.hasAttribute("data-locate-employee")]:null;
    list.innerHTML=matches.length?matches.map(p=>{
      const canFollow=!["off","away"].includes(p.status), id=esc(p.id);
      const stateClass=finderStatuses.includes(p.status)?p.status:"idle";
      return '<div class="employee-result"><button type="button" class="employee-card" data-employee="'+id+'"><span class="employee-avatar-mini" style="--mini-color:'+(/^#[0-9a-f]{6}$/i.test(p.color)?p.color:"#684d46")+'">'+esc(p.name.slice(0,1))+'</span><span class="employee-copy"><b>'+esc(p.name)+'</b><small>'+esc(p.title)+(p.department?' · '+esc(p.department):"")+'</small><small>'+esc(seatLabel(p.seat_id))+'</small><small>'+esc(employeeModeLabel(p,true))+' · '+esc(personaName(state,p))+' · '+(isModel(p)?(p.provider_id?"已配置模型":"待绑定模型"):p.autonomous?"自主日常":"手动互动")+'</small></span><span class="employee-state '+stateClass+'"><i></i>'+esc(labels[p.status]||p.status)+'</span></button><button type="button" class="btn-soft employee-locate" data-locate-employee="'+id+'" aria-label="'+esc("定位 "+p.name+" 的工位或跟随镜头")+'">'+(canFollow?"定位 / 跟随":"查看工位")+'</button></div>';
    }).join(""):'<p class="empty-note">'+(state.employees.length?"没有符合筛选条件的同事。":"还没有同事，点击「添加同事」开始组建团队。")+'</p>';
    if(restore){
      const [id,locate]=restore, key=locate?"locateEmployee":"employee";
      [...list.querySelectorAll("button")].find(button=>button.dataset[key]===id)?.focus({preventScroll:true});
    }
  }
  function locateEmployee(person) {
    setTab("overview");
    focusBuildingScene(seatRoom(person.seat_id));
    const walkingVisible=renderer3d&&!renderer3d.lost&&!["off","away"].includes(person.status);
    if(walkingVisible){
      $("followEmployee").value=person.id;
      renderer3d.setFollow(person.id);
    }
    const location=seatLabel(person.seat_id);
    $("followSceneLabel").textContent=(walkingVisible?"跟随 "+person.name+" · ":person.name+"的工位 · ")+location; renderFocusCard();
    $("officeScene").scrollIntoView({block:"center"});
    if(!walkingVisible){
      const desk=[...$("deskLayer").querySelectorAll("[data-seat]")].find(node=>node.dataset.seat===person.seat_id);
      $("deskLayer").querySelector(".desk-located")?.classList.remove("desk-located");
      desk?.classList.add("desk-located");
      if(!renderer3d) desk?.focus({preventScroll:true});
      showSceneEvent(person.name+"的工位 · "+location,7000);
    }
  }
  function renderEmployees() {
    renderEmployeeFinder();
    const models=state.employees.filter(isModel);
    $("workTeamHint").textContent=models.length+" 位模型员工可选，NPC 不参与模型工作。"+(models.length<3?"辩论需要三位不同的模型员工。":"");
    $("taskForm").querySelector("button").disabled=!models.length;
    $("meetingForm").querySelector("button").disabled=models.length<3;
    for (const [i, key] of ["taskOwner","rolePro","roleCon","roleJudge"].entries()) {
      const select=$(key), previous=select.value;
      const selected=select.dataset.choicesReady?previous:models[Math.max(0,i-1)]?.id;
      const list='<option value="">请选择员工</option>'+options("");
      if(select.innerHTML!==list){
        select.innerHTML=list;
        select.value=models.some(person=>person.id===selected)?selected:"";
      }
      select.dataset.choicesReady="true";
    }
    const follow = $("followEmployee"), currentFollow = follow.value;
    const followId = currentFollow === "chairman" || state.employees.some(person => person.id === currentFollow&&!["off","away"].includes(person.status)) ? currentFollow : "";
    if(currentFollow&&!followId&&renderer3d?.followId){
      // If the person goes off duty, keep the last view instead of jumping to the campus.
      renderer3d.map.free();
      renderer3d.request();
    }
    const followList='<option value="">自由视角</option>'+followOptions("");
    if(follow.innerHTML!==followList)follow.innerHTML=followList;
    if(follow.value!==followId)follow.value=followId;
    if (followId === "chairman") { $("stopPatrol").hidden = true; }
    const followed = state.employees.find(person => person.id === followId);
    $("stopPatrol").hidden = followId === "chairman" || !Array.isArray(followed?.scene_route) || !followed.scene_route.length;
    const target = $("bossTarget"), targetId = target.value === "chairman" || state.employees.some(p => p.id === target.value) ? target.value : "";
    const targetList='<option value="">公司装修指令</option>'+(chairmanData()?'<option value="chairman">♛ 虚拟董事长 · 董事长</option>':"")+options("",state.employees);
    if(target.innerHTML!==targetList)target.innerHTML=targetList;
    if(target.value!==targetId)target.value=targetId;
    renderCommandHint();
  }
  function renderActivities() {
    $("activityList").innerHTML = state.activities.slice(0,30).map(a => '<div class="activity-item"><span class="activity-icon">' + ({boss:"♛",model:"◈",life:"☕"}[a.kind] || "✦") + '</span><span class="activity-text">' + esc(a.text) + '</span><time class="activity-time">' + time(a.time) + '</time></div>').join("") || '<p class="empty-note">办公室已准备好，等你安排第一件事。</p>';
    const latest = state.activities[0];
    if (latest && latest.id !== lastActivity) {
      if (lastActivity) {
        $("sceneEventText").textContent = latest.text;
        $("sceneEvent").classList.add("visible");
        clearTimeout(eventTimer); eventTimer = setTimeout(() => $("sceneEvent").classList.remove("visible"), 5000);
      }
      lastActivity = latest.id;
    }
  }
  function allJobs() { return [...state.tasks,...state.meetings].sort((a,b) => b.created_at.localeCompare(a.created_at)); }
  const jobGroups = {
    all:()=>true,
    actionable:j=>["review","plan_review","failed","blocked","interrupted"].includes(j.status),
    active:j=>["queued","running"].includes(j.status),
    finished:j=>["done","cancelled"].includes(j.status)
  };
  const jobKind = j => ({meeting:"辩论",plan:"主管计划",task:j.parent_id?"子任务":"任务"}[j.kind] || "工作");
  const jobOwner = j => {
    const employee=state.employees.find(p=>p.id===j.employee_id);
    if(employee)return employee.name;
    if(j.kind==="meeting"&&j.roles)return ["pro","con","judge"].map(role=>state.employees.find(p=>p.id===j.roles[role])?.name||"未指定").join(" / ");
    return j.employee_id?"历史员工":"未分配";
  };
  const jobNextStep = j => j.status==="queued"
    ? state.paused?"等待恢复任务调度":state.phase==="lunch"?"午休中，午休结束后继续":state.phase!=="open"?"等待下一个工作时段":"等待调用额度或并发空位"
    : ({review:"等待你验收成果",plan_review:"等待你确认主管拆解计划",failed:"失败，可重试或交接",blocked:"遇到阻塞，可调整负责人",interrupted:"执行中断，可重试",running:"模型正在处理",done:"已完成",cancelled:"已取消"}[j.status]||"打开档案查看详情");
  const jobNote = j => j.reason || jobNextStep(j);
  let jobDetailsSignature = "";
  function renderJobs() {
    const jobs=allJobs(), group=$("jobFilter").value, query=$("jobSearch").value.trim().toLocaleLowerCase();
    const paused=Boolean(state.paused),phase=state.phase||"closed";
    $("jobQueueStatus").textContent=paused?"任务调度已暂停":phase==="lunch"?"午休中":phase==="open"?"任务队列运行中":"非工作时段";
    $("jobQueueHint").textContent=paused?"不再启动新模型步骤，当前步骤完成后等待恢复":phase==="lunch"?"午休结束后继续处理排队任务":phase==="open"?"按额度与并发设置执行":"排队任务会在下个工作时段继续";
    $("jobQueueToggle").textContent=paused?"恢复任务调度":"暂停新工作";
    $("jobQueueToggle").setAttribute("aria-pressed",String(paused));
    const matches=jobs.filter(j=>!query||[j.title,jobOwner(j),jobKind(j),labels[j.status],j.reason,jobNextStep(j)].some(v=>String(v||"").toLocaleLowerCase().includes(query)));
    for(const option of $("jobFilter").options){
      const label=option.dataset.label+"（"+matches.filter(jobGroups[option.value]).length+"）";
      if(option.textContent!==label)option.textContent=label;
    }
    for(const button of $("jobQuickFilters").querySelectorAll("[data-job-filter]")){
      const key=button.dataset.jobFilter;
      button.setAttribute("aria-pressed",String(key===group));
      button.querySelector("[data-job-count]").textContent=matches.filter(jobGroups[key]).length;
    }
    const visible=matches.filter(jobGroups[group]);
    const summary=`显示 ${visible.length} / ${jobs.length} 项`;
    if($("jobResults").textContent!==summary)$("jobResults").textContent=summary;
    const signature=JSON.stringify([visible.map(j=>[j.id,j.title,j.status,jobKind(j),jobOwner(j),jobNote(j)]),jobs.length>0]);
    if(signature!==jobSignature){
      jobSignature=signature;
      const list=$("jobList"), focused=document.activeElement?.dataset.job;
      list.innerHTML=visible.map(j=>'<button type="button" class="job-card" data-job="'+esc(j.id)+'"><span class="job-kind">'+esc(jobKind(j))+'</span><b>'+esc(j.title)+'</b><span class="job-status">'+esc(labels[j.status]||j.status)+'</span><span class="job-owner">'+(j.kind==="meeting"?"角色：":"负责人：")+esc(jobOwner(j))+'</span><small>'+esc(j.reason?"说明："+j.reason:jobNextStep(j))+'</small></button>').join("") ||
        '<p class="empty-note">'+(jobs.length?"没有符合条件的工作。试试更换筛选条件。":"队列很清闲。没有任务时，不会自动调用模型。")+'</p>';
      if(focused)(Array.from(list.querySelectorAll("[data-job]")).find(button=>button.dataset.job===focused)||$("jobSearch")).focus({preventScroll:true});
    }
    if($("jobDialog").open)renderJob();
  }
  function jobButton(label, op) {
    const button = document.createElement("button"); button.className = "btn-soft"; button.textContent = label;
    button.onclick = async () => {
      const data = {id:selectedJob,op};
      if (op === "rework") { const feedback = await ask("写下需要修改的地方：",true); if (!feedback) return; data.feedback = feedback; }
      if (["cancel","delete","dispatch"].includes(op) && !await ask(op === "dispatch" ? "确认派发这些子任务？工作时段内将按额度调用模型。" : op === "delete" ? "删除此档案？建议先导出保存。" : "取消此工作？已发出的模型调用可能仍计费。")) return;
      if (await act("job",data)) { if (op === "delete") $("jobDialog").close(); else renderJob(); }
    };
    $("jobActions").append(button);
  }
  function renderJob() {
    const job = allJobs().find(j => j.id === selectedJob);
    if (!job) { $("jobDialog").close(); return; }
    const visibleHistory=Array.from($("jobDetails").querySelectorAll("details"),el=>el.open);
    const oldAssignee=$("jobActions").querySelector("select");
    const oldAssigneeValue=oldAssignee?.value;
    const oldAction=document.activeElement;
    const oldActionLabel=oldAction===oldAssignee?"select":$("jobActions").contains(oldAction)?oldAction.textContent:"";
    const sameJob=jobDetailsSignature.startsWith(job.id+"|");
    const signature=job.id+"|"+JSON.stringify([job,state.employees.map(p=>[p.id,p.name,p.title,p.agent_mode])]);
    if(signature===jobDetailsSignature)return;
    jobDetailsSignature=signature;
    $("jobDetails").innerHTML = '<h3>' + esc(job.title) + '</h3><p>' + esc(labels[job.status]) + ' · ' + esc(job.reason) + '</p>' +
      (job.transcript || []).map(t => '<article><b>' + esc(t.name) + ' · ' + ({pro:"正方",con:"反方",judge:"裁判"}[t.role]) + '</b><pre>' + esc(t.text) + '</pre></article>').join("") +
      (job.kind !== "meeting" && job.output ? '<h4>成果</h4><pre>' + esc(job.output) + '</pre>' : "") +
      (job.plan ? '<h4>待派发计划</h4><ol>' + job.plan.map(p => '<li>' + esc(state.employees.find(e => e.id === p.employee_id)?.name || "未知员工") + '：' + esc(p.title) + '</li>').join("") + '</ol>' : "") +
      (job.history || []).map((h,i) => '<details><summary>第 ' + (i+1) + ' 版与返工意见</summary><pre>' + esc(h.output) + '</pre><p>' + esc(h.feedback) + '</p></details>').join("");
    $("jobActions").replaceChildren();
    if (job.status === "review") jobButton("验收通过", "accept");
    if (job.status === "review" && job.kind === "task") jobButton("提出返工", "rework");
    if (job.status === "plan_review") jobButton("确认并派发子任务", "dispatch");
    if (["failed","blocked","interrupted"].includes(job.status)) jobButton("重试未完成步骤", "retry");
    if (job.kind !== "meeting" && ["queued","blocked","failed","interrupted"].includes(job.status)) {
      const select = document.createElement("select"); select.innerHTML = options(job.employee_id); select.setAttribute("aria-label","交接员工"); if(sameJob&&[...select.options].some(o=>o.value===oldAssigneeValue))select.value=oldAssigneeValue; $("jobActions").append(select);
      const button = document.createElement("button"); button.className="btn-soft"; button.textContent="交接任务"; button.onclick=()=>act("job",{id:job.id,op:"handover",employee_id:select.value}); $("jobActions").append(button);
    }
    if (!["done","cancelled"].includes(job.status)) jobButton("取消工作", "cancel");
    if (["done","cancelled","failed"].includes(job.status)) jobButton("删除档案", "delete");
    if (job.kind === "meeting" && job.output) {
      const button = document.createElement("button"); button.className = "btn-primary"; button.textContent = "以结论起草任务";
      button.onclick = async () => {
        const field=$("taskTitle");
        const draft=("根据会议「"+job.title+"」的结论完成后续工作：\n"+job.output).slice(0,field.maxLength>0?field.maxLength:1000);
        if(field.value.trim()&&field.value!==draft){
          if(!await ask("已有未提交的任务草稿。要用会议结论替换它吗？")){
            $("jobActions").querySelector("[data-job-draft]")?.focus({preventScroll:true});
            return;
          }
        }
        field.value=draft;
        $("jobDialog").close();
        field.scrollIntoView({block:"center"});
        field.focus();
        toast("已填入任务草稿，可修改并选择负责人后提交");
      };
      button.dataset.jobDraft="";
      $("jobActions").append(button);
    }
    if(sameJob){
      $("jobDetails").querySelectorAll("details").forEach((detail,i)=>detail.open=Boolean(visibleHistory[i]));
      if(oldActionLabel){
        const current=oldActionLabel==="select"?$("jobActions").querySelector("select"):
          [...$("jobActions").querySelectorAll("button")].find(b=>b.textContent===oldActionLabel);
        (current||$("jobDialog").querySelector(".close-dialog"))?.focus({preventScroll:true});
      }
    }
  }
  let policyDraftVersion=0, policySaving=false;
  function setPolicyDirty(dirty) {
    policyDirty=dirty;
    $("policyDiscard").disabled=!dirty||policySaving;
    const label=dirty?"有未保存的工作策略修改":"";
    if($("policyDraftStatus").textContent!==label)$("policyDraftStatus").textContent=label;
  }
  function fillPolicy() {
    if (policyDirty) return;
    for (const [key,value] of Object.entries({...state.policy,mode:state.mode,ambience:state.ambience,reduced_motion:state.reduced_motion})) {
      const control = $("policyForm").elements.namedItem(key);
      if (control) {
        if (control.type === "checkbox") control.checked = value;
        else if(control.value!==String(value))control.value = value;
      }
    }
    const weekdays=$("weekdays");
    if(!weekdays.querySelector("input")) weekdays.insertAdjacentHTML("beforeend",["一","二","三","四","五","六","日"].map((day,i)=>'<label><input type="checkbox" value="'+i+'" />周'+day+'</label>').join(""));
    for(const input of weekdays.querySelectorAll("input"))input.checked=state.policy.weekdays.includes(Number(input.value));
  }
  function openEmployee(person, seat = "") {
    const used = new Set(state.employees.filter(p => p.id !== person?.id).map(p=>p.seat_id));
    const seats = Object.keys(state.layout).filter(s=>!used.has(s));
    if (!seats.length) return toast((Object.keys(state.layout || {}).length || 0) + " 个工位已满，请先移除或调整同事");
    $("dialogTitle").textContent = person ? "员工档案" : "添加一位同事";
    renderBotOptions(person?.bot_id || ""); renderProviderOptions(person?.provider_id || "");
    for (const [id,key,fallback] of [["employeeId","id",""],["employeeName","name",""],["employeeTitle","title",""],["employeeColor","color","#ee9d68"],["employeeDepartment","department","创意工作室"],["employeeMode","agent_mode","model"],["employeeBot","bot_id",""],["employeeProvider","provider_id",""],["employeePersonality","personality",""]]) $(id).value = person?.[key] ?? fallback;
    setupPersona(state,person);
    renderEmployeeMode(person?.agent_mode || "model");
    $("employeeSeat").innerHTML = seats.map(s=>'<option value="'+esc(s)+'">'+esc(seatLabel(s))+'</option>').join("");
    $("employeeSeat").value = person?.seat_id || seat || seats[0];
    $("deleteEmployee").hidden = !person;
    $("employeeDialog").showModal();
    $("employeeDialog").scrollTop=0;
  }
  function download(name, value) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:"application/json"}));
    const link = document.createElement("a"); link.href = url; link.download = name; link.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function tickClock() {
    if (!state) return;
    const now = new Date(); $("clock").textContent = time(now);
    $("dateLabel").textContent = now.toLocaleDateString("zh-CN",{timeZone:state.policy.timezone,month:"long",day:"numeric",weekday:"long"});
    $("sceneClock").textContent = state.policy.timezone + " " + time(now);
  }
  function selectInteractionGroup(group) {
    for(const button of document.querySelectorAll("[data-group]")) button.setAttribute("aria-pressed",String(button.dataset.group===group));
    for(const button of $("interactionChoices").children) button.hidden=interactions[button.dataset.action].group!==group;
    $("partnerField").hidden=group!=="pair";
    if(group==="pair" && !$("interactionLead").value)$("interactionLead").selectedIndex=1;
    updatePartners();
  }
  function updatePartners(){
    const lead=$("interactionLead").value, partner=$("interactionPartner"), last=partner.value;
    const others=state.employees.filter(p=>availableForAction(p)&&p.id!==lead);
    partner.innerHTML='<option value="">自动匹配</option>'+options("",others);
    if(others.some(p=>p.id===last))partner.value=last;
  }
  function openInteractionDialog() {
    const available=state?.employees.filter(availableForAction);
    if (!available?.length) return toast(state?.office_open?"当前没有空闲同事":"公司已下班，开门后可以安排互动",true);
    if (interactionSession) return toast("可在进行中的互动卡上选择结束",true);
    const lead=$("interactionLead"), selected=currentFocus().person;
    lead.innerHTML='<option value="">随机一位空闲同事</option>'+options("",available);
    if(selected&&availableForAction(selected))lead.value=selected.id;
    $("interactionPartner").value="";
    const pair=document.querySelector('[data-group="pair"]');
    pair.disabled=available.length<2;
    pair.title=pair.disabled?"需要两位空闲同事":"";
    selectInteractionGroup("desk");
    $("interactionDialog").showModal();
    $("interactionDialog").scrollTop=0;
  }
  function openMeetingShortcut() {
    setTab("workbench"); $("meetingForm").scrollIntoView({block:"center"}); $("meetingTitle").focus();
  }
  function openTaskShortcut(employeeId) {
    const owner=$("taskOwner"),field=$("taskTitle");
    if(!state.employees.some(isModel))return toast("请先添加一位模型员工，NPC 可以参与本地互动和巡查",true);
    if(!employeeId||![...owner.options].some(option=>option.value===employeeId))return toast("先选择一位模型员工",true);
    setTab("workbench");
    owner.value=employeeId;
    field.scrollIntoView({block:"center"});
    field.focus();
    toast(field.value.trim()?"已选好负责人，现有任务草稿已保留":"已选好负责人，写下任务目标后提交");
  }
  function openActionableJobs() {
    setTab("workbench");
    $("jobFilter").value="actionable";
    renderJobs();
    $("jobQuickFilters").scrollIntoView({block:"center"});
    $("jobQuickFilters").querySelector('[data-job-filter="actionable"]')?.focus({preventScroll:true});
  }
  function activateSceneObject(key) {
    if(key==="object-meeting-table"){openMeetingShortcut();addRecentAction("在会议桌发起辩论","▦");return;}
    if(key==="object-tea-cabinet"){$("coffeeButton").click();return;}
    if(key==="object-chairman-board"){openActionableJobs();addRecentAction("从经营看板查看待处理工作","▤");}
  }
  async function patrolCurrentFocus() {
    const focus=currentFocus();
    if(!focus.id) return toast("先选择一个员工或虚拟董事长",true);
    if(focus.person && ["off","away"].includes(focus.person.status)) return toast(focus.name+"当前不在办公室",true);
    if(focus.chairman){
      if(!renderer3d?.beginChairmanTour("campus")) return toast("董事长当前无法开始巡楼",true);
      followChairman(); toast("董事长开始巡楼"); addRecentAction("董事长开始巡楼","⌁"); return;
    }
    if(await act("instruction",{employee_id:focus.id,title:"巡查一下公司，回来汇报异常"})){
      setTab("overview"); $("followEmployee").value=focus.id; renderer3d?.setFollow(focus.id); renderFocusCard();
      toast(focus.name+"已开始巡查"); addRecentAction(focus.name+"开始巡查","⌁");
    }
  }
  function speakAsChairman() {
    followChairman(); setTab("overview"); focusChairmanSpeech();
    $("chairmanSay").scrollIntoView({block:"center"});
  }
  let customTourControls;
  function wireCustomTour() {
    return customTourControls=createCustomTour(sceneDirectory());
  }
  function wire() {
    wireChairmanDriving(); wireDeck();
    locator=createLocator({
      go:({room,person})=>{
        waypoint?.cancel();
        if(room)focusBuildingScene(room.id);
        else if(person.id==="chairman"){changeDeck("chief");followChairman();}
        else watchEmployee(person);
        if(matchMedia("(max-width:900px)").matches)$("directorBar").scrollIntoView({block:"start"});
      },
      plan:room=>waypoint?.planRoom(room.viewId)
    });
    $("openLocator").onclick=()=>{
      if(editing)return toast("请先完成装修");
      locator.open();updateDirectory();
    };
    // Let the canvas consume right-drag, while suppressing native menus and mouse gestures.
    const scene=$("officeScene");
    for(const type of ["mousedown","mousemove","mouseup","contextmenu","auxclick"]){
      scene.addEventListener(type,event=>{
        if(event.pointerType&&event.pointerType!=="mouse")return;
        if(event.button!==2&&!(event.buttons&2))return;
        event.preventDefault();event.stopPropagation();
      },true);
    }
    $("mapHelp").onclick=()=>$("mapHelpDialog").showModal();
    $("mapHelpClose").onclick=()=>$("mapHelpDialog").close();
    $("employeeQuery").addEventListener("input",renderEmployeeFinder);
    for(const id of ["employeeRoomFilter","employeeDepartmentFilter","employeeStatusFilter","employeeModeFilter"])$(id).addEventListener("change",renderEmployeeFinder);
    $("employeeClearFilters").onclick=()=>{
      for(const id of ["employeeQuery","employeeRoomFilter","employeeDepartmentFilter","employeeStatusFilter","employeeModeFilter"])$(id).value="";
      renderEmployeeFinder(); $("employeeQuery").focus();
    };
    $("employeeBulkApply").onclick=async()=>{
      const count=state.employees.filter(isModel).length;
      if(!count)return toast("还没有模型员工可以设置",true);
      const providerId=$("employeeBulkProvider").value;
      const provider=providers.find(item=>item.id===providerId);
      const label=provider ? (provider.model || provider.id) : "不绑定模型";
      if(!await ask("将把 "+count+" 位模型员工的文本 Provider 设置为“"+label+"”。NPC、机器人身份和工位不会改变。"))return;
      if(await act("bulk_employee_provider",{provider_id:providerId}))toast(providerId?"已为模型员工设置文本 Provider":"已清除模型员工的模型绑定");
    };
    $("findEmployeeShortcut").onclick=()=>{setTab("team");$("employeeQuery").focus();};
    $("employeeList").addEventListener("click",event=>{
      const button=event.target.closest("[data-employee],[data-locate-employee]");
      if(!button)return;
      const person=state.employees.find(p=>p.id===(button.dataset.employee||button.dataset.locateEmployee));
      if(!person)return;
      if(button.dataset.locateEmployee)locateEmployee(person);else openEmployee(person);
    });
    $("flatTeamOffice").onchange=e=>{flatOffice=e.target.value;renderFlatOffice();renderDesks();renderPeople();};
    document.querySelectorAll("dialog").forEach(dialog=>dialog.addEventListener("close",()=>dialog.querySelector(".dialog-feedback")?.remove()));
    document.querySelectorAll(".close-dialog").forEach(button => button.onclick = ()=>button.closest("dialog").close());
    $("employeeMode").addEventListener("change", () => renderEmployeeMode());
    for(const id of ["employeePersona","employeeAutonomous"])$(id).onchange=()=>previewPersona(state);
    setupRecruitment(()=>state,act,(person,count)=>{
      toast("已安排 "+count+" 位 NPC 入职"+(state.office_open?"":"，开门后可查看日常"));
      if(activeTab==="overview" && person && state.office_open)watchEmployee(person);
      if(activeTab==="team")$("employeeClearFilters").click();
    });
    for (const button of document.querySelectorAll("[data-tab]")) button.onclick = () => setTab(button.dataset.tab);
    $("nav-tabs")?.addEventListener("keydown", event => {
      const tabs = [...document.querySelectorAll("[data-tab]")], index = tabs.indexOf(document.activeElement);
      const next = {ArrowDown:(index+1)%tabs.length,ArrowRight:(index+1)%tabs.length,ArrowUp:(index-1+tabs.length)%tabs.length,ArrowLeft:(index-1+tabs.length)%tabs.length,Home:0,End:tabs.length-1}[event.key];
      if (next !== undefined) { event.preventDefault(); setTab(tabs[next].dataset.tab,true); }
    });
    setTab(activeTab);
    $("companyName").onchange = ()=>act("settings",{company_name:$("companyName").value});
    $("themeSelect").onchange = ()=>act("scene",{theme_id:$("themeSelect").value});
    $("toggleOffice").onclick = ()=>act("settings",{mode:state.office_open?"closed":"open"});
    $("pauseCompany").onclick = ()=>act("settings",{paused:!state.paused});
    $("jobQueueToggle").onclick = ()=>act("settings",{paused:!state.paused});
    $("chairmanBoard").onclick=()=>activateSceneObject("object-chairman-board");
    $("chairmanBoard").onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();activateSceneObject("object-chairman-board");}};
    $("toggleEvents").onclick = ()=>act("settings",{random_events:!state.random_events});
    $("coffeeButton").onclick=()=>runInteraction("coffee");
    $("randomButton").onclick = async ()=>{if(await act("event"))addRecentAction("触发办公室小事","✧");};
    $("quickPatrol").onclick=()=>{followChairman();patrolCurrentFocus();};
    $("quickSpeak").onclick=speakAsChairman;
    $("focusLocate").onclick=()=>{const person=currentFocus().person;if(person)focusBuildingScene(seatRoom(person.seat_id));};
    $("focusInteract").onclick=openInteractionDialog;
    $("focusAssignTask").onclick=()=>openTaskShortcut(currentFocus().id);
    $("focusPatrol").onclick=patrolCurrentFocus;
    $("focusSpeak").onclick=speakAsChairman;
    $("clearRecentActions").onclick=()=>{recentActions=[];renderRecentActions();};
    const choices = $("interactionChoices");
    choices.replaceChildren();
    for (const [key, action] of Object.entries(interactions)) {
      const button = document.createElement("button"); button.type = "button"; button.className = "interaction-choice"; button.dataset.action = key;
      button.innerHTML = '<span class="interaction-icon">' + action.icon + '</span><span class="interaction-copy"><b>' + esc(action.title) + '</b><small>' + esc(action.detail) + '</small></span><span class="interaction-arrow">↗</span>';
      button.onclick = () => runInteraction(key); choices.append(button);
    }
    $("interactionButton").onclick = openInteractionDialog;
    $("deskAssignTask").onclick=()=>{const owner=state.employees.find(p=>p.seat_id===activeDeskSeat);$("deskDialog").close();if(isModel(owner))openTaskShortcut(owner.id);else watchEmployee(owner);};
    $("deskDecorate").onclick=()=>{const seat=activeDeskSeat;$("deskDialog").close();openDecorationDialog(seat);};
    $("deskOpenEmployee").onclick=()=>{const seat=activeDeskSeat,person=state.employees.find(item=>item.seat_id===seat);$("deskDialog").close();openEmployee(person,seat);};
    $("meetingButton").onclick = openMeetingShortcut;
    $("resetCamera").onclick = () => { renderer3d?.reset(); focusBuildingScene("overview"); };
    $("focusMode").onclick = () => setHudCollapsed(!hudCollapsed);
    $("sceneBack").onclick = goBackView;
    $("sceneOverview").onclick = () => focusBuildingScene("overview");
    $("sceneFit").onclick = () => {
      if(!renderer3d) return toast("场景视角控制需要可用的 3D 场景",true);
      renderer3d.fitView?.();
      addRecentAction("自动适配当前场景镜头","⌖");
      renderSceneNavigation();
    };
    $("sceneBreadcrumb")?.addEventListener("click",event=>{
      const button=event.target.closest("button");
      if(!button) return;
      if(button.dataset.navView==="overview") focusBuildingScene("overview");
      else if(button.dataset.navFloor) focusBuildingFloor(button.dataset.navFloor);
      else if(button.dataset.navView==="room")focusBuildingScene(renderer3d?.map.area?.room||focusedScene);
      else if(button.dataset.navView==="follow")renderer3d?.fitView();
    });
    document.querySelectorAll("[data-camera]").forEach(button=>button.onclick=()=>renderer3d?.setView(button.dataset.camera));
    $("sceneStyleToggle").onclick=()=>setSceneArtStyle(renderer3d?.pixelArt?"realistic":"pixel",true);
    $("followEmployee").onchange = () => {
      const id = $("followEmployee").value, person = state.employees.find(item => item.id === id);
      if(id!=="chairman"&&chairmanDriving)setChairmanDriving(false,false);
      if (!id) { focusedFloor?focusBuildingFloor(focusedFloor):focusBuildingScene(focusedScene); return; }
      if(person) return watchEmployee(person);
      rememberView();
      focusedFloor="";
      renderer3d?.setFollow(id);
      $("followSceneLabel").textContent = id === "chairman" ? "跟随 " + (chairmanData()?.name || "虚拟董事长") + " · 自动切换场景" : person ? "跟随 " + person.name + " · 自动切换场景" : "全景视角";
      renderFocusCard(); renderSceneNavigation();
      if (!renderer3d) toast("镜头跟随需要可用的 3D 场景", true);
    };
    document.querySelectorAll("[data-focus-scene]").forEach(button => button.onclick = () => {
      if (!renderer3d) return toast("场景视角控制需要可用的 3D 场景", true);
      const scene = button.dataset.focusScene; focusBuildingScene(scene);
    });
    $("campusFloors").addEventListener("click", event => {
      const floor=event.target.closest("[data-floor-nav]")?.dataset.floorNav;
      if(!floor) return;
      focusBuildingFloor(floor);
    });
    $("roomJump").onchange=event=>{
      if(waypoint?.picking&&event.target.value){waypoint.planRoom(viewSceneId(event.target.value));return;}
      if(event.target.value){focusBuildingScene(event.target.value);revealMobileEditingCanvas();}
      else focusBuildingScene("overview");
    };
    $("stopPatrol").onclick = async () => {
      const employeeId = $("followEmployee").value; if (!employeeId) return;
      const person = state.employees.find(item => item.id === employeeId);
      if (await act("instruction", {employee_id:employeeId,title:"结束巡查"})) toast((person?.name || "员工") + "已结束巡查");
    };
    $("decorateButton").onclick = () => {
      if(chairmanDriving) setChairmanDriving(false,false);
      if(!editing && renderer3d) {
        const room=canonicalSceneId(renderer3d.map.area?.room||focusedScene);
        const target=TEAM_ROOMS.includes(room)?room:flatOffice;
        focusBuildingScene(target);
      }
      editing=!editing;
      document.body.classList.toggle("editing",editing);
      $("editTools").hidden=!editing;
      $("decorateButton").setAttribute("aria-pressed",String(editing));
      $("decorateButton").querySelector("[data-action-label]").textContent=editing?"完成装修":"装修模式";
      renderer3d?.setEditing(editing);
      revealMobileEditingCanvas();
    };
    $("undoScene").onclick = ()=>act("undo"); $("redoScene").onclick = ()=>act("redo");
    $("exportLayout").onclick = ()=>download("company-layout.json",{layout_version:state.layout_version||3,theme_id:state.theme_id,layout:state.layout,decorations:state.decorations});
    $("importLayout").onclick = ()=>$("layoutFile").click();
    $("layoutFile").onchange = async e => { const file=e.target.files[0]; try { if(!file) return; if(file.size>128000) throw new Error("布局文件过大"); const data=JSON.parse(await file.text()); if(data?.layout && data.layout_version===undefined)data.layout_version=1; if(await ask("应用文件中的主题、工位位置和装饰？可撤销。")) await act("scene",data); } catch(error) { toast(error.message,true); } finally { e.target.value=""; } };
    $("exportData").onclick = async ()=>{ try { download("company-archive.json",await bridge.apiGet("export")); } catch(error) { toast(error.message,true); } };
    $("bossForm").onsubmit = async e => {
      e.preventDefault(); const command = $("bossCommand").value.trim(), employeeId = $("bossTarget").value;
      if (employeeId === "chairman") {
        if (await act("chairman", {op:"say", text:command})) {
          $("bossCommand").value = ""; setTab("overview"); followChairman(); toast("董事长已发言");
        }
        return;
      }
      if (employeeId) {
        const person = state.employees.find(item => item.id === employeeId);
        if(person?.agent_mode==="npc"&&!/巡查|巡视|巡检|巡逻|巡一圈|检查一下公司/.test(command)){
          const commands=[
            [/咖啡/,"coffee"],[/喝水|接水/,"water"],[/打印/,"print"],[/快递|取件|包裹/,"parcel"],
            [/吃饭|午餐/,"lunch"],[/点心|饼干/,"snack"],[/午休|打盹|小憩/,"nap"],
            [/归档|档案/,"archive"],[/浇水|绿植/,"plant"],[/散步|走一走/,"walk"],[/露台|远眺/,"garden"],
            [/肩颈|拉伸|伸懒腰/,"stretch"],[/草图|画画/,"sketch"],[/打字/,"type"],[/整理工位|收拾桌面/,"tidy"],
            [/做笔记|记要点/,"note"],[/读书|翻阅/,"read"],[/打招呼|挥手/,"wave"],[/打电话|接电话/,"wave_phone"]
          ];
          const key=commands.find(([pattern])=>pattern.test(command))?.[1];
          if(!key)return toast("NPC 暂时不懂这条指令，请选择示例或到「现场 → 安排互动」选动作。",true);
          if(runInteraction(key,person.id))$("bossCommand").value="";
          return;
        }
        if (await act("instruction", {employee_id:employeeId,title:command})) {
          $("bossCommand").value = ""; setTab("overview"); $("followEmployee").value = employeeId; renderer3d?.setFollow(employeeId);
          $("followSceneLabel").textContent = "跟随 " + (person?.name || "员工") + " · 自动切换场景";
          toast("已下达指令，并开始跟随" + (person?.name || "员工"));
        }
      } else if (await act("boss", {command})) { $("bossCommand").value = ""; toast("布置完成，可以撤销"); }
    };
    const customTour=wireCustomTour();
    $("chairmanTourStart")?.addEventListener("click", () => {
      if (editing) return toast("请先完成装修，再开始巡楼");
      const preset=$("chairmanTourPreset").value;
      const route=preset==="custom"?customTour.route():preset;
      if (!route) return toast("请添加 2–8 个巡楼站点",true);
      if (chairmanDriving) setChairmanDriving(false,false);
      if (!renderer3d?.beginChairmanTour(route)) return toast("有站点暂时无法到达，请调整路线后重试",true);
      followChairman();
      $("officeScene").scrollIntoView({block:"nearest"});
    });
    $("chairmanTourStop")?.addEventListener("click", () => renderer3d?.stopChairmanTour());
    $("chairmanMove")?.addEventListener("click", async () => {
      const sceneId = $("chairmanScene").value;
      if (!sceneId) return;
      clearChairmanInput();
      if (await act("chairman", {op:"move", scene_id:sceneId})) { renderer3d?.stopChairmanTour(); followChairman(); toast("董事长正在前往 " + sceneInfo(sceneId).label); }
    });
    $("chairmanFollow")?.addEventListener("click", () => {
      if (!chairmanData()) return toast("虚拟董事长尚未加载", true);
      followChairman();
      if(renderer3d) $("officeScene").scrollIntoView({block:"nearest"});
    });
    $("chairmanSayForm")?.addEventListener("submit", async event => {
      event.preventDefault(); const text = $("chairmanSay").value.trim(); if (!text) return;
      if (await act("chairman", {op:"say", text})) {
        $("chairmanSay").value = ""; followChairman();
        if (chairmanDriving) {
          $("officeScene").scrollIntoView({block:"nearest"});
          renderer3d.canvas.focus({preventScroll:true});
        }
      }
    });
    window.addEventListener("keydown", event => {
      if(event.defaultPrevented||event.isComposing||event.ctrlKey||event.altKey||event.metaKey) return;
      if(chairmanDriving) return;
      if(event.target.closest?.("input, textarea, select, [contenteditable], dialog")) return;
      const key=event.key.toLowerCase(), tabs={"1":"overview","2":"team","3":"workbench","4":"settings","5":"activities"};
      if(activeTab==="overview"&&!event.repeat&&key==="g"&&waypoint){event.preventDefault();$("mapPick").click();return;}
      if(activeTab==="overview"&&!event.repeat&&key==="/"&&!$("openLocator").hidden){event.preventDefault();$("openLocator").click();return;}
      if(tabs[event.key]){event.preventDefault();setTab(tabs[event.key],true);return;}
      if(key==="r"){event.preventDefault();renderer3d?.reset();focusBuildingScene("overview");addRecentAction("重置 3D 视角","⌖");return;}
      if(key==="f"){event.preventDefault();const focus=currentFocus();if(focus.id){if(focus.chairman)followChairman();else locateEmployee(focus.person);}else toast("先在镜头跟随中选择对象");return;}
      if(key==="i"){event.preventDefault();openInteractionDialog();return;}
      if(key==="m"){event.preventDefault();openMeetingShortcut();return;}
      if(key==="e"){event.preventDefault();$("randomButton").click();return;}
      if(key==="h" && activeTab==="overview"){event.preventDefault();setHudCollapsed(!hudCollapsed);}
    });
    $("addEmployee").onclick=()=>openEmployee();
    $("employeeForm").onsubmit = async e => {
      e.preventDefault();
      const data={autonomous:$("employeeAutonomous").checked};
      for(const [id,key] of [["employeeId","id"],["employeeName","name"],["employeeTitle","title"],["employeeColor","color"],["employeeSeat","seat_id"],["employeeDepartment","department"],["employeeMode","agent_mode"],["employeeBot","bot_id"],["employeeProvider","provider_id"],["employeePersona","persona_id"],["employeePersonality","personality"]]) data[key]=$(id).value;
      const existing=state.employees.find(p=>p.id===data.id);
      if(data.agent_mode==="npc"){
        if((existing?.provider_id||existing?.bot_id) && !await ask("改为 NPC 将解除当前模型与机器人绑定，保留岗位、工位和性格。确认转换吗？"))return;
        data.provider_id=""; data.bot_id="";
      }
      if(await act("employee",data)){$("employeeDialog").close();toast(data.name+" 的档案已保存");}
    };
    $("deleteEmployee").onclick=async()=>{ if(await ask("移除这位员工？历史任务仍会保留。") && await act("remove_employee",{id:$("employeeId").value})) $("employeeDialog").close(); };
    $("jobSearch").addEventListener("input",renderJobs);
    $("jobFilter").addEventListener("change",renderJobs);
    $("jobQuickFilters").addEventListener("click",event=>{
      const button=event.target.closest("[data-job-filter]");
      if(!button)return;
      $("jobFilter").value=button.dataset.jobFilter;
      renderJobs();
    });
    $("jobList").addEventListener("click",event=>{
      const card=event.target.closest("[data-job]");
      if(!card)return;
      selectedJob=card.dataset.job; jobDetailsSignature=""; renderJob(); $("jobDialog").showModal();
    });
    $("taskForm").onsubmit=async e=>{ e.preventDefault(); if(await act("task",{title:$("taskTitle").value,employee_id:$("taskOwner").value,kind:$("taskKind").value})) { $("taskTitle").value=""; toast("任务已加入队列"); } };
    $("meetingForm").onsubmit=async e=>{ e.preventDefault(); if(await act("meeting",{title:$("meetingTitle").value,rounds:Number($("meetingRounds").value),roles:{pro:$("rolePro").value,con:$("roleCon").value,judge:$("roleJudge").value}})) { $("meetingTitle").value=""; toast("会议已加入队列"); } };
    $("policyForm").oninput=()=>{ policyDraftVersion++; setPolicyDirty(true); };
    $("policyDiscard").onclick=()=>{
      if(!state||policySaving)return;
      setPolicyDirty(false); fillPolicy();
      $("policyForm").elements.namedItem("timezone").focus({preventScroll:true});
    };
    $("policyForm").onsubmit=async e=>{
      e.preventDefault();
      if(policySaving)return;
      const form=e.target, policy={}, version=policyDraftVersion, submit=form.querySelector("[type=submit]");
      for(const key of Object.keys(state.policy)) {
        const input=form.elements.namedItem(key);
        if(input)policy[key]=input.type==="number"?Number(input.value):input.value;
      }
      policy.weekdays=Array.from($("weekdays").querySelectorAll("input:checked"),i=>Number(i.value));
      policySaving=true; submit.disabled=true; setPolicyDirty(policyDirty);
      try {
        if(await act("settings",{policy,mode:form.elements.mode.value,ambience:form.elements.ambience.value,reduced_motion:form.elements.reduced_motion.checked})){
          if(version===policyDraftVersion){setPolicyDirty(false);fillPolicy();}
          toast("工作策略已保存");
        }
      } finally {policySaving=false;submit.disabled=false;setPolicyDirty(policyDirty);}
    };
    document.addEventListener("visibilitychange",()=>{ hidden=document.hidden; document.body.classList.toggle("tab-hidden",hidden); if(!hidden) refresh(); });
    new ResizeObserver(()=>{ if(state&&!dragging) renderPeople(); }).observe($("officeScene"));
  }
  async function boot() {
    try {
      bridge=await connect(); receive(await bridge.apiGet("state")); wire();
      if(window.CompanyOffice3D) {
        try {
          renderer3d=window.CompanyOffice3D.create($("officeScene"),{
            onEmployee:id=>{ if(id==="chairman"){changeDeck("chief");followChairman();}else watchEmployee(state.employees.find(p=>p.id===id)); },
            onEmployeeActivity:()=>{if(activeTab==="overview")renderFocusCard();},
            onMapRoom:room=>waypoint?.picking?waypoint.planRoom(room):focusBuildingScene(canonicalSceneId(room)),
            onFreeMap:(floor,camera)=>{
              const previous=$("followEmployee").value;
              if(previous==="chairman"||state.employees.some(p=>p.id===previous&&!["off","away"].includes(p.status)))
                viewHistory.push({scene:focusedScene,floor:"",followId:previous,firstPerson:false,camera});
              if(viewHistory.length>12)viewHistory.shift();
              focusedFloor=["1F","2F","3F","屋顶"][floor];
              focusedScene=sceneDirectory().find(room=>sceneFloorKey(room)===focusedFloor)?.id||"overview";
              $("followEmployee").value="";
              renderFocusCard();
            },
            onMapBrowse:area=>{
              if(!renderer3d||renderer3d.followId)return;
              if(area)$("followSceneLabel").textContent=(area.room?sceneInfo(area.room).label:area.floor)+" · 自由浏览";
              else if(focusedFloor)$("followSceneLabel").textContent=focusedFloor+" 完整视图";
              else $("followSceneLabel").textContent=focusedScene==="overview"?"全景视角":sceneInfo(focusedScene).label+"视角";
              renderBuildingScenes();renderChairmanBoard();renderSceneNavigation();updateDirectory();
            },
            onSeat:seat=>seatClick(seat),
            onObject:activateSceneObject,
            onMove:async(seat,pos)=>{const layout=copy(state.layout);layout[seat]=pos;await act("scene",{layout});},
            seatClearances:seat=>state.seat_clearances?.[seatRoom(seat)],
            onDrag:(value,problem)=>{
              dragging=value;
              const message=$("placementWarning");
              message.hidden=!problem;
              if(problem)message.textContent=problem+"，松手将恢复原位";
            },
            onFirstPersonChange:syncChairmanView,
            onStatus:message=>{ if (chairmanDriving&&renderer3d?.lost) setChairmanDriving(false,false); toast(message); },
            onChairmanTour:({result,index,total,scene,arrived,kind,label})=>{
              const running=result==="running",walking=kind==="walk";
              if(walking)waypoint.progress(result,label);
              $("chairmanTourStop").textContent=walking&&running?"停止步行":"停止巡楼";
              $("quickPatrol").disabled=running;
              customTourControls?.setRunning(running);
              $("chairmanTourStop").disabled=!running;
              $("chairmanTourPreset").disabled=running;
              const name=sceneInfo(scene).short;
              $("chairmanTourProgress").textContent=walking
                ? running?"步行前往 "+label:result==="complete"?"已到达 "+label:result==="occupied"?"落点有人，已在附近停下":"步行已停止"
                : running
                ? `第 ${index} / ${total} 站 · ${arrived?"已到":"前往"}${name}`
                : result==="complete"?`巡楼完成 · 共 ${total} 站`:"巡楼已停止，可以亲自接管或重新开始。";
              if(!running&&document.activeElement===$("chairmanTourStop")) $("chairmanTourStart").focus();
              renderChairman();
              if(renderer3d?.followId==="chairman")renderFocusCard();
            },
            onChairmanSpeechAnchor:(point,width)=>{
              const bubble=$("chairmanSpeech"); if(bubble.hidden) return;
              bubble.classList.toggle("anchored",Boolean(point));
              if(point) {
                const margin=bubble.offsetWidth/2+8;
                bubble.style.setProperty("--speaker-x",Math.max(margin,Math.min(width-margin,point.x))+"px");
                bubble.style.setProperty("--speaker-y",Math.max(bubble.offsetHeight+8,point.y)+"px");
              }
            },
            onFollowScene:(scene,id,location)=>{
              const person=id==="chairman"?chairmanData():state.employees.find(item=>item.id===id);
              const info=sceneInfo(scene),name=location?.label||info.label;
              focusedFloor=location?.level||""; focusedScene=info.id;
              if(id==="chairman")renderChairman();
              renderBuildingScenes();renderChairmanBoard();renderSceneNavigation();
              $("followSceneLabel").textContent="跟随 "+(person?.name||"同事")+" · "+name;
              renderFocusCard();
            }
          });
          renderer3d.update(state,themes.find(t=>t.id===state.theme_id));
          setSceneArtStyle(savedSceneArtStyle());
          renderSceneNavigation();
          $("directorBar").hidden=false;
          $("openLocator").hidden=false;
          waypoint=renderer3d.waypoint=new Waypoint(renderer3d,{
            info:sceneInfo,floor:focusBuildingFloor,toast,
            follow:followChairman,
            prepare:()=>{
              if(hudCollapsed)setHudCollapsed(false);
              if(chairmanDriving)setChairmanDriving(false,false);
            }
          });
          $("chiefPick").hidden=false;
          setInterval(()=>{
            if(!hidden && activeTab==="overview" && renderer3d && ($("officeLocator").open || (!$("panel-live").hidden && !hudCollapsed)))
              updateDirectory();
          },1000);
          $("followTools").hidden=false;
          $("flatTeamOfficeControl").hidden=true;
          $("chairmanDrive").hidden=false;
          $("chairmanFirstPerson").hidden=false;
          $("chairmanTourControls").hidden=false;
          $("chairmanTourProgress").hidden=false;
          $("chairmanDriveHint").hidden=false;
          $("resetCamera").hidden=false;
          if(state.office_open && state.employees.length){
            const populated=TEAM_ROOMS.map(id=>({id,count:state.employees.filter(p=>seatRoom(p.seat_id)===id).length}));
            focusBuildingScene(populated.sort((a,b)=>b.count-a.count)[0].id,false);
          }
        } catch(error) { console.warn("WebGL office fallback:",error); toast("未检测到可用的 3D 图形环境，已启用兼容办公室场景"); }
      }
    }
    catch(error) { $("saveStatus").textContent=error.message; toast(error.message,true); return; }
    const poll = async()=>{ if(!hidden) await refresh(); setTimeout(poll,4000); }; setTimeout(poll,4000);
    setInterval(tickClock,15000);
  }
  boot();
})();
