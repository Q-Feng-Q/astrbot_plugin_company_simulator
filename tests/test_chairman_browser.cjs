/* Optional WebGL integration test: install Playwright, then run
 * node tests/test_chairman_browser.cjs. CHROMIUM may point to a Chromium binary.
 */
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { spawn } = require("node:child_process");
const path = require("node:path");
const { chromium } = require("playwright");

(async () => {
  const server=spawn(process.env.PYTHON||"python",[path.join(__dirname,"serve_office.py")],{stdio:["ignore","pipe","inherit"]});
  let browser;
  try {
    const url=(await once(server.stdout,"data"))[0].toString().trim();
    browser=await chromium.launch({
      executablePath: process.env.CHROMIUM || undefined,
      args:["--no-sandbox","--enable-webgl","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"],
    });
    const page=await browser.newPage({viewport:{width:1440,height:1050},reducedMotion:"reduce"});
    const errors=[];
    page.on("pageerror",error=>errors.push(error.message));
    await page.addInitScript(()=>{
      const request=async (path,data)=>{
        const options=data===undefined?{}:{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)};
        const response=await fetch("/__bridge/"+path,options);
        const payload=await response.json();
        if(!response.ok)throw Error(payload.error);
        return payload;
      };
      window.AstrBotPluginView={ready:async()=>{},apiGet:request,apiPost:request};
      let api;
      Object.defineProperty(window,"CompanyOffice3D",{get:()=>api,set(value){
        api={...value,create(...args){return window.__office=value.create(...args);}};
      }});
    });
    await page.goto(url);
    await page.locator("canvas[data-rendered=true]").waitFor();
    await page.locator(".chairman-controls-summary").click();
    const position=()=>page.evaluate(()=>window.__office.positions.chairman);
    const distance=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
    const start=await position();
    await page.locator("#chairmanDrive").click();
    assert.equal(await page.locator("#chairmanDriveBar").isVisible(),true);
    await page.keyboard.down("w");
    await page.waitForFunction(start=>{
      const p=window.__office.positions.chairman;
      return Math.hypot(p[0]-start[0],p[2]-start[2])>.35;
    },start);
    await page.keyboard.up("w");
    const afterKeys=await position();
    assert.equal(afterKeys[1],start[1]);
    assert.ok(distance(start,afterKeys)>.35);
    await page.waitForTimeout(160);
    assert.ok(distance(afterKeys,await position())<.01);
    await page.locator('[data-drive="down"]').click();
    await page.waitForFunction(start=>{
      const p=window.__office.positions.chairman;
      return Math.hypot(p[0]-start[0],p[2]-start[2])>.18;
    },afterKeys);
    await page.locator("#chairmanDriveSpeak").click();
    assert.equal(await page.evaluate(()=>document.activeElement.id),"chairmanSay");
    const sentence="各部门下午三点开会。<b>测试字样</b>";
    await page.keyboard.type(sentence);
    assert.equal(await page.locator("#chairmanSay").inputValue(),sentence);
    await page.locator("#chairmanSayForm button").click();
    await page.waitForFunction(text=>document.getElementById("chairmanSpeechText").textContent===text,sentence);
    assert.ok(await page.locator("#chairmanSpeech").isVisible());
    assert.equal(await page.locator("#chairmanSpeechText b").count(),0);
    const state=await page.evaluate(async()=> (await window.AstrBotPluginView.apiGet("state")).state);
    assert.equal(state.chairman.speech,sentence);
    assert.ok(state.activities.some(entry=>entry.text.includes(sentence)));
    await page.keyboard.press("Escape");
    assert.equal(await page.locator("#chairmanDriveBar").isHidden(),true);
    const beforeReload=await position();
    await page.goto(url+"/?same-tab", {waitUntil:"commit"});
    await page.locator("canvas[data-rendered=true]").waitFor();
    assert.ok(distance(beforeReload,await position())<.01,"same-tab reload restores walking position");
    const route=await page.evaluate(async()=>{
      const {scenePoint}=await import("/office-layout.js");
      const r=window.__office, start=scenePoint("roof-garden"), target=scenePoint("outdoor-parking");
      const points=r.chairmanTravelPath(start,target);
      if(!points)return null;
      return {
        elevator:points.some((point,index)=>index>0&&Math.abs(point[1]-points[index-1][1])>1&&point[0]===points[index-1][0]&&point[2]===points[index-1][2]),
        clear:points.slice(1).every((point,index)=>{
          const prev=points[index];
          if(Math.abs(point[1]-prev[1])>1)return true;
          const samples=Math.max(1,Math.ceil(Math.hypot(point[0]-prev[0],point[2]-prev[2])/.2));
          return Array.from({length:samples},(_,i)=>(i+1)/samples)
            .every(t=>r.walkable(prev[0]+(point[0]-prev[0])*t,point[2]*t+prev[2]*(1-t),point[1]));
        }),
      };
    });
    assert.deepEqual(route,{elevator:true,clear:true});
    assert.deepEqual(errors,[]);
    console.log("Chairman browser: keyboard walk, d-pad, same WebGL floor, plain-text speech, activity, Escape, reload, and elevator route passed.");
  } finally {
    if(browser) await browser.close();
    server.kill();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
