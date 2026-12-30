// All previews use the same server catalogue as the scheduler and model prompts.
const $ = id => document.getElementById(id);
export const isModel = person => person && person.agent_mode !== "npc";
export const personaName = (state, person) => state.personas?.[person.persona_id]?.name || "自定义";

export function setupPersona(state, person) {
  const select = $("employeePersona");
  const items = Object.entries(state.personas || {custom:{name:"自定义"}});
  select.replaceChildren(...items.map(([id, profile]) => new Option(profile.name, id)));
  select.value = person?.persona_id || "custom";
  $("employeeAutonomous").checked = person?.autonomous !== false;
  previewPersona(state);
}

export function previewPersona(state) {
  const profile = state.personas?.[$("employeePersona").value];
  if (!profile) return;
  const npc = $("employeeMode").value === "npc";
  $("personaName").textContent = profile.name + " · “" + profile.greeting + "”";
  $("personaHabits").textContent = $("employeeAutonomous").checked ? profile.habits : "已关闭自主日常，仍可安排互动和巡查。";
  $("personaStyle").textContent = npc ? "本地行为由性格决定。个人备注只保存在档案中。" :
    profile.style || "使用下方填写的表达习惯与职责，不附加预设话术。";
  $("personalityLabel").textContent = npc ? "个人备注" : "表达习惯与职责补充";
}

export function setupRecruitment(getState, act, onHired) {
  const form = $("npcForm"), dialog = $("npcDialog"), choices = $("npcChoices");
  const checked = () => [...choices.querySelectorAll("input:checked")].map(input => input.value);
  const remaining = () => Object.keys(getState().layout).length - getState().employees.length;
  function update() {
    const count = checked().length, free = remaining();
    $("npcCount").textContent = "已选 " + count + " 人 · 空工位 " + free + " 个";
    $("npcConfirm").textContent = count ? "招募 " + count + " 人" : "确认招募";
    $("npcConfirm").disabled = !count || count > free;
    for (const input of choices.querySelectorAll("input")) {
      input.disabled = input.dataset.hired === "true" || (!input.checked && count >= free);
    }
  }
  function open() {
    const state = getState(), hired = new Set(state.employees.map(p => p.npc_template));
    choices.replaceChildren();
    for (const [key, p] of Object.entries(state.npc_templates || {})) {
      const profile = state.personas[p.persona_id];
      const label = document.createElement("label"), input = document.createElement("input");
      input.type = "checkbox";
      input.value = key;
      input.dataset.hired = String(hired.has(key));
      const copy = document.createElement("span"), title = document.createElement("b");
      title.textContent = p.name + " · " + p.title + (hired.has(key) ? "（已入职）" : "");
      const summary = document.createElement("small");
      summary.textContent = profile.name + " · " + profile.habits;
      copy.append(title, summary);
      label.append(input, copy);
      choices.append(label);
    }
    update();
    dialog.showModal();
  }
  $("hireNpcs").onclick = $("quickRecruit").onclick = open;
  choices.addEventListener("change", update);
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const templates = checked();
    if (!templates.length || templates.length > remaining()) return update();
    $("npcConfirm").disabled = true;
    if (await act("hire_npcs", {templates})) {
      dialog.close();
      onHired(getState().employees.find(p => p.npc_template === templates[0]), templates.length);
    } else update();
  });
}

export function renderRoster(state, followed, motionInfo, directory, scoped = false) {
  const list = $("liveRoster"), term = $("liveSearch").value.trim().toLowerCase();
  const byId = new Map([...list.children].map(el => [el.dataset.watch, el]));
  let count = 0;
  for (const person of state.employees) {
    if (scoped && !directory.locals.has(person.id)) continue;
    const profile = personaName(state, person), position = directory?.positions.get(person.id);
    if (![person.name,person.department,person.title,profile,position?.label,isModel(person) ? "模型" : "NPC"]
        .join(" ").toLowerCase().includes(term)) continue;
    let row = byId.get(person.id);
    if (!row) {
      row = document.createElement("button");
      row.type = "button";
      row.dataset.watch = person.id;
      row.innerHTML = '<span class="roster-avatar"></span><span class="roster-copy"><b></b><small></small></span><span class="roster-tag"></span>';
      list.insertBefore(row, list.children[count] || null);
    }
    byId.delete(person.id);
    count++;
    const active = followed === person.id, off = ["off","away"].includes(person.status);
    const info = !off && motionInfo?.(person.id);
    const task = info?.title || person.current_task || person.title;
    const signature = JSON.stringify([active,off,task,profile,person.name,person.title,person.color,person.agent_mode,position?.label,scoped]);
    if (row.dataset.signature === signature) continue;
    row.dataset.signature = signature;
    row.setAttribute("aria-pressed", String(active));
    row.dataset.off = String(off);
    row.title = [person.name,profile,position?.label,task].filter(Boolean).join(" · ");
    row.setAttribute("aria-label", (off ? "查看工位 " : "跟拍 ") + row.title);
    const avatar = row.firstElementChild;
    avatar.style.setProperty("--avatar", person.color);
    avatar.textContent = person.name.slice(0, 1);
    row.querySelector("b").textContent = person.name + " · " + person.title;
    row.querySelector("small").textContent = [!scoped && position?.short,task].filter(Boolean).join(" · ");
    row.lastElementChild.textContent = active ? "跟拍中" : off ? "离岗" : isModel(person) ? "模型" : "NPC";
  }
  for (const el of byId.values()) el.remove();
  if (!count) {
    const message = document.createElement("p");
    message.className = "hint";
    message.textContent = scoped ? "这里暂无匹配的同事，点上方区域按钮查看全公司。" :
      term ? "没找到这位同事，换个关键词试试。" : "还没有同事。可以先招一位 NPC。";
    list.append(message);
  }
}
