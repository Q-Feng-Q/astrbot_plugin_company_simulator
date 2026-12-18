const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const path = require("node:path");
const { chromium } = require("playwright");

async function bridge() {
  const request=async (endpoint,data)=>{
    const init=data===undefined?{}:{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)};
    const r=await fetch("/__bridge/"+endpoint,init);
    return r.json();
  };
  window.AstrBotPluginView={ready:async()=>{},apiGet:request,apiPost:request};
  let api;
  Object.defineProperty(window,"CompanyOffice3D",{get:()=>api,set(value){
    api={...value,create(...args){return window.__office=value.create(...args);}};
  }});
}

(async () => {
  const server=spawn("python",[path.join(__dirname,"serve_office.py")],{stdio:["ignore","pipe","inherit"]});
  let browser;
  try {
    const url=(await once(server.stdout,"data"))[0].toString().trim();
    browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,
      args:["--enable-webgl","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
    const page=await browser.newPage({viewport:{width:1430,height:1050},reducedMotion:"reduce"});
    await page.addInitScript(bridge);
    const errors=[], posts=[];
    page.on("pageerror",error=>errors.push(error.message));
    page.on("request",request=>{if(request.method()==="POST")posts.push(request.url());});
    await page.goto(url);
    await page.locator("canvas[data-rendered=true]").waitFor();
    const start=page.locator("#chairmanTourStart"),stop=page.locator("#chairmanTourStop");
    const progress=page.locator("#chairmanTourProgress");
    await start.click();
    await page.waitForFunction(()=>document.getElementById("chairmanTourProgress").textContent.includes("9 站"));
    assert.ok(await stop.isEnabled());
    assert.equal(await page.evaluate(()=>window.__office.chairmanTour.stops.at(-1)),"roof-garden");
    await page.keyboard.press("Escape");
    assert.match(await progress.textContent(),/停止/);
    assert.ok(await stop.isDisabled());
    await page.locator("#chairmanTourPreset").selectOption("amenities");
    await start.click();
    await page.waitForFunction(()=>document.getElementById("chairmanTourProgress").textContent.includes("巡楼完成"),null,{timeout:30000});
    const result=await page.evaluate(async()=>{
      const {scenePoint}=await import("/office-layout.js");
      return [window.__office.positions.chairman,scenePoint("f1-cafeteria"),window.__office.chairmanTour];
    });
    assert.deepEqual(result[0],result[1]);
    assert.equal(result[2],null);
    await start.click();
    await page.locator("#chairmanDrive").click();
    assert.match(await progress.textContent(),/停止/);
    assert.ok(await page.locator("#chairmanDriveBar").isVisible());
    await page.keyboard.press("Escape");
    await start.click();
    await page.locator('[data-floor-nav="2F"]').click();
    assert.match(await progress.textContent(),/停止/);
    assert.deepEqual(posts,[]);
    assert.deepEqual(errors,[]);
    console.log("Chairman tour: presets, progress, Escape, arrivals, manual takeover, view changes and no Bridge writes passed.");
  } finally { if(browser)await browser.close(); server.kill(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
