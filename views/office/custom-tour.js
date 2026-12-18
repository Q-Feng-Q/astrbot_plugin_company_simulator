import { ROOM_PLAN } from "./office-layout.js";

const MIN=2,MAX=8;
const STORAGE_KEY="astrbot-company-custom-tour-v1:"+location.pathname;
export function createCustomTour(directory){
  const $=id=>document.getElementById(id);
  const preset=$("chairmanTourPreset"),panel=$("customTourEditor"),room=$("customTourRoom"),
    add=$("customTourAdd"),list=$("customTourStops"),status=$("customTourStatus"),start=$("chairmanTourStart");
  const labels=new Map(directory.filter(item=>Object.hasOwn(ROOM_PLAN,item.viewId)).map(item=>[item.viewId,item.label]));
  let saved=true,running=false,stops=[];
  try {
    const data=JSON.parse(localStorage.getItem(STORAGE_KEY)||"[]");
    if(Array.isArray(data))stops=data.filter(id=>typeof id==="string"&&labels.has(id)).slice(0,MAX);
  }catch{saved=false;}
  for(const [id,label] of labels)room.append(new Option(label,id));
  function render(focus){
    panel.hidden=preset.value!=="custom";
    panel.disabled=running;
    add.disabled=running||stops.length>=MAX||!labels.size;
    start.disabled=running||(!panel.hidden&&stops.length<MIN);
    list.replaceChildren(...stops.map((id,index)=>{
      const item=document.createElement("li"),row=document.createElement("div"),name=document.createElement("span"),
        actions=document.createElement("div");
      row.className="custom-tour-stop";actions.className="custom-tour-actions";
      name.textContent=labels.get(id);
      for(const [action,text,disabled] of [["up","上移",index===0],["down","下移",index===stops.length-1],["remove","删除",false]]){
        const button=document.createElement("button");button.type="button";button.className="btn-soft";
        button.textContent=text;button.setAttribute("aria-label",text+"第 "+(index+1)+" 站："+name.textContent);
        button.dataset.action=action;button.dataset.index=index;
        button.disabled=Boolean(disabled);actions.append(button);
      }
      row.append(name,actions);item.append(row);return item;
    }));
    const rule=stops.length<MIN?"至少添加 2 站后可以开始。":stops.length>=MAX?"已达到 8 站上限。":"";
    status.textContent=stops.length+" / "+MAX+" 站。"+rule+
      (saved?"路线保存在此浏览器。":"浏览器未允许保存；路线仅在本页面有效。");
    if(focus){
      const [index,action]=focus;
      const candidates=Array.from(list.querySelectorAll("button")).filter(b=>Number(b.dataset.index)===index&&!b.disabled);
      (candidates.find(b=>b.dataset.action===action)||candidates[0]||room).focus();
    }
  }
  function changed(focus){
    try{localStorage.setItem(STORAGE_KEY,JSON.stringify(stops));saved=true;}catch{saved=false;}
    render(focus);
  }
  preset.addEventListener("change",()=>render());
  add.addEventListener("click",()=>{
    if(running||stops.length>=MAX||!labels.has(room.value))return;
    stops.push(room.value);changed(stops.length===MAX?[stops.length-1,"remove"]:undefined);
  });
  list.addEventListener("click",e=>{
    const b=e.target.closest("button[data-action]");if(running||!b||b.disabled)return;
    const index=Number(b.dataset.index),action=b.dataset.action;
    if(!Number.isInteger(index)||index<0||index>=stops.length)return;
    if(action==="remove"){stops.splice(index,1);changed([Math.min(index,stops.length-1),"remove"]);return;}
    const other=index+(action==="up"?-1:1);
    if(other<0||other>=stops.length)return;
    [stops[other],stops[index]]=[stops[index],stops[other]];
    changed([other,action]);
  });
  render();
  return {route:()=>stops.length>=MIN?stops.slice():null,setRunning(value){
    running=Boolean(value);panel.disabled=running;
    start.disabled=running||(!panel.hidden&&stops.length<MIN);
  }};
}
