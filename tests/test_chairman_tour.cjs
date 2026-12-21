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
    const measureLayout=()=>page.evaluate(()=>{
      const bar=document.getElementById("directorBar"), wasHidden=bar.hidden;
      bar.hidden=false;
      const rect=selector=>{const r=document.querySelector(selector).getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
      const result={welcome:getComputedStyle(document.querySelector(".welcome-row")).display,actions:rect(".scene-actions"),navigation:rect("#directorBar"),stats:rect(".stats-grid"),deck:rect(".control-deck"),boss:rect(".boss-card"),bossScrollWidth:document.querySelector(".boss-card").scrollWidth,bossClientWidth:document.querySelector(".boss-card").clientWidth};
      bar.hidden=wasHidden;
      return result;
    });
    const desktop=await measureLayout();
    assert.equal(desktop.welcome,"none","the duplicate welcome card stays out of the full-screen HUD");
    assert.ok(desktop.actions.right<=desktop.navigation.left,"left shortcuts leave a clear lane before floor navigation");
    assert.ok(desktop.stats.bottom<desktop.deck.top,"statistics and quick actions do not overlap");
    assert.ok(desktop.deck.bottom<desktop.boss.top,"quick actions and BOSS command stay separate");
    assert.ok(desktop.bossScrollWidth<=desktop.bossClientWidth+1,"BOSS command has no horizontal overflow");
    await page.setViewportSize({width:1430,height:700});
    const compact=await measureLayout();
    assert.ok(compact.deck.right<compact.boss.left,"short-screen action and command docks use separate columns");
    assert.ok(compact.deck.bottom<=700&&compact.boss.bottom<=700,"short-screen docks remain inside the viewport");
    await page.setViewportSize({width:1430,height:1050});
    await page.locator(".chairman-controls-summary").click();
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
    const preset=page.locator("#chairmanTourPreset"),editor=page.locator("#customTourEditor");
    const room=page.locator("#customTourRoom"),add=page.locator("#customTourAdd"),items=page.locator("#customTourStops li");
    await preset.selectOption("custom");
    assert.ok(await editor.isVisible());
    assert.ok(await start.isDisabled());
    await room.selectOption("f1-reception");await add.click();
    assert.ok(await start.isDisabled());
    await room.selectOption("roof-garden");await add.click();
    await room.selectOption("f2-open");await add.click();
    await items.nth(1).locator('[data-action="up"]').click();
    await items.nth(2).locator('[data-action="remove"]').click();
    assert.match(await items.nth(0).textContent(),/屋顶/);
    assert.match(await items.nth(1).textContent(),/前台|接待/);
    await start.click();
    assert.deepEqual(await page.evaluate(()=>window.__office.chairmanTour.stops),["roof-garden","f1-reception"]);
    assert.ok(await add.isDisabled());
    await page.keyboard.press("Escape");
    await page.goto(url+"/?custom-tour-restored",{waitUntil:"commit"});
    await page.locator("canvas[data-rendered=true]").waitFor();
    await page.locator(".chairman-controls-summary").click();
    await preset.selectOption("custom");
    assert.equal(await items.count(),2);
    assert.match(await items.nth(0).textContent(),/屋顶/);
    await page.setViewportSize({width:390,height:844});
    await add.scrollIntoViewIfNeeded();
    assert.ok((await add.boundingBox()).height>=44);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    const valid=await page.evaluate(async ()=>{
      const {ChairmanTour}=await import("/chairman-tour.js");
      const make=route=>new ChairmanTour(route,[0,0,0],(from,to)=>[from,to]);
      return [[],["f1-reception"],Array(9).fill("f1-reception"),["f1-reception","toString"],"constructor"].every(route=>{
        try{make(route);return false;}catch(e){return e instanceof RangeError;}
      });
    });
    assert.ok(valid);
    assert.deepEqual(posts,[]);
    assert.deepEqual(errors,[]);
    console.log("Chairman tour: presets, progress, Escape, arrivals, manual takeover, view changes, custom editing/reorder/reload/mobile and no Bridge writes passed.");
  } finally { if(browser)await browser.close(); server.kill(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
