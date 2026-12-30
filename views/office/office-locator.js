import { isModel, personaName } from "./team-tools.js";

const $ = id => document.getElementById(id);
const normalize = text => text.normalize("NFKC").toLowerCase().replace(/\s+/g,"");

// Count only observed positions. A walking actor's destination, desk and nearest
// room while in a corridor are three different things.
export function officeDirectory(view, scenes, floorKey, focusedScene, focusedFloor) {
  if (!view || view.lost) return null;
  const rooms = scenes.map(scene => ({...scene,level:floorKey(scene),names:[]}));
  const byId = new Map(rooms.flatMap(r => [[r.id,r],[r.viewId,r]]));
  const positions = new Map();
  const locate = person => {
    const point = view.positions[person.id];
    if (!point || ["away","off"].includes(person.status)) return;
    const {scene,location} = view.locationAt(point);
    const room = !location && byId.get(scene);
    if (!room && !location) return;
    if (room) room.names.push(person.name);
    positions.set(person.id, {
      room:room?.id, level:location?.level || room.level,
      label:location?.label || room.label, short:location?.area || room.short
    });
  };
  for (const person of view.state.employees) locate(person);
  if (view.state.chairman) locate({id:"chairman",name:view.state.chairman.name || "董事长"});
  const area = view.map.area;
  const following = positions.get(view.followId);
  const room = byId.get(following ? following.room : area ? area.room : focusedFloor ? "" : focusedScene);
  const level = room?.level || following?.level || area?.floor || focusedFloor;
  const isHere = pos => !!pos && (room ? pos.room === room.id : !!level && pos.level === level);
  const locals = new Set(view.state.employees.filter(p => isHere(positions.get(p.id))).map(p => p.id));
  return {rooms,positions,room,level,locals};
}

function makeRow(item) {
  const row = document.createElement("div");
  row.className = "locator-row";
  row.dataset.key = item.key;
  row.innerHTML = '<button type="button" class="locator-go"><span class="locator-badge"></span><span class="locator-copy"><b></b><small></small></span><span class="locator-hint"></span></button>';
  if (item.room) {
    const walk = document.createElement("button");
    walk.type = "button";
    walk.className = "locator-walk";
    walk.textContent = "路线";
    row.append(walk);
  }
  return row;
}

export function createLocator({go,plan}) {
  const dialog = $("officeLocator"), input = $("locatorQuery"), results = $("locatorResults");
  const filters = [...dialog.querySelectorAll("[data-filter]")];
  let filter = "all", selected = "", items = [], entries = new Map();
  const select = key => {
    selected = key;
    for (const [id,row] of entries) row.classList.toggle("selected", id === key);
  };
  function render(reset = false) {
    const terms = input.value.trim().split(/\s+/).map(normalize).filter(Boolean);
    const matches = items.filter(item => (filter === "all" || (item.room ? "rooms" : "people") === filter)
      && terms.every(term => item.keywords.includes(term)));
    // A direct match always wins over a location match, e.g. "茶水间".
    const score = item => (terms.length && terms.every(term => item.primary.includes(term)) ? 10 : 0) + item.rank;
    matches.sort((a,b) => score(b)-score(a));
    const count = matches.length + " 项";
    if ($("locatorCount").textContent !== count) $("locatorCount").textContent = count;
    const active = document.activeElement;
    const next = new Map();
    for (const [index,item] of matches.entries()) {
      const row = entries.get(item.key) || makeRow(item);
      next.set(item.key,row);
      const go = row.firstElementChild;
      const signature = JSON.stringify([item.title,item.subtitle,item.badge,item.hint,item.color]);
      if (row.dataset.signature !== signature) {
        row.dataset.signature = signature;
        const badge = go.firstElementChild;
        badge.textContent = item.badge;
        badge.style.setProperty("--tint",item.color || "var(--accent)");
        go.querySelector("b").textContent = item.title;
        go.querySelector("small").textContent = item.subtitle;
        go.lastElementChild.textContent = item.hint;
        go.title = item.title + " · " + item.subtitle;
        if (item.room) {
          const label = "预览董事长前往" + item.title + "的路线";
          row.lastElementChild.title = label;
          row.lastElementChild.setAttribute("aria-label",label);
        }
      }
      if (results.children[index] !== row) results.insertBefore(row,results.children[index] || null);
    }
    for (const row of [...results.children]) {
      if (!next.has(row.dataset.key)) row.remove();
    }
    entries = next;
    if (!matches.length) {
      const message = document.createElement("p");
      message.className = "locator-empty";
      message.textContent = "没有匹配结果，试试姓名、房间或楼层。";
      results.append(message);
    }
    if (reset) results.scrollTop = 0;
    if (active?.closest(".locator-row") && document.activeElement !== active)
      (active.isConnected ? active : input).focus({preventScroll:true});
    select(!reset && entries.has(selected) ? selected : matches[0]?.key || "");
  }
  function refresh(state, directory, activity, desk) {
    if (!dialog.open || !directory) return;
    const {positions,rooms,room,level,locals} = directory;
    items = rooms.map(place => {
      const {names} = place;
      const guests = names.slice(0,3).join("、") + (names.length > 3 ? " 等" : "");
      const title = place.short, subtitle = names.length ? names.length + " 人在场 · " + guests : "当前无人";
      return {key:"r:"+place.id, room:place, title, subtitle, hint:room === place ? "当前" : "查看",
        badge:place.level, keywords:normalize(place.label + " " + place.floor), primary:normalize(title),
        rank:room === place ? 5 : level === place.level ? 2 : 0};
    });
    const people = [...state.employees];
    if (state.chairman) people.unshift({id:"chairman",name:state.chairman.name || "虚拟董事长",title:"董事长"});
    for (const person of people) {
      const chief = person.id === "chairman", pos = positions.get(person.id);
      const off = ["off","away"].includes(person.status);
      const place = off ? "离岗 · " + desk(person.seat_id) : pos?.label || "正在定位";
      const task = off ? "" : activity(person.id)?.title || person.current_task;
      const profile = chief ? "董事长" : [person.department,person.title,personaName(state,person),isModel(person)?"模型":"NPC"].join(" ");
      const subtitle = [place,task].filter(Boolean).join(" · ");
      items.push({key:"p:"+person.id, person, title:[person.name,!chief && person.title].filter(Boolean).join(" · "),
        badge:chief ? "♛" : person.name.slice(0,1), color:person.color,
        subtitle, hint:off ? "工位" : "跟拍",
        keywords:normalize([person.name,profile,subtitle].join(" ")), primary:normalize(person.name),
        rank:locals.has(person.id) ? 4 : pos && pos.level === level ? 3 : off ? -1 : 1});
    }
    render();
  }
  function setFilter(value) {
    filter = value;
    filters.forEach(button => button.setAttribute("aria-pressed",String(button.dataset.filter === value)));
    render(true);
  }
  filters.forEach(button => button.onclick = () => setFilter(button.dataset.filter));
  input.oninput = () => render(true);
  input.onkeydown = e => {
    if (e.isComposing || !entries.size) return;
    if (e.key === "Enter") {
      e.preventDefault(); entries.get(selected)?.firstElementChild.click(); return;
    }
    if (!["ArrowUp","ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    const keys = [...entries.keys()];
    select(keys[(keys.indexOf(selected)+(e.key === "ArrowDown" ? 1 : -1)+keys.length)%keys.length]);
    entries.get(selected).scrollIntoView({block:"nearest"});
  };
  results.onclick = event => {
    const button = event.target.closest("button"), key = button?.closest(".locator-row")?.dataset.key;
    const item = items.find(entry => entry.key === key);
    if (!item) return;
    dialog.close();
    if (button.classList.contains("locator-walk")) plan(item.room);
    else go(item);
  };
  return {
    refresh,
    open() {
      if (dialog.open) return;
      input.value = "";
      dialog.showModal();
      setFilter("all");
      input.focus();
    }
  };
}
