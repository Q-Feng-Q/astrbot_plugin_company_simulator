/* Chromium integration: run with Playwright installed. CHROMIUM may override its browser binary. */
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { spawn } = require("node:child_process");
const path = require("node:path");
const { chromium } = require("playwright");

function bridge() {
  const request=async (key,data)=>{
    const options=data===undefined?{}:{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)};
    const response=await fetch("/__bridge/"+key,options), payload=await response.json();
    if(!response.ok)throw Error(payload.error);
    return payload;
  };
  window.AstrBotPluginView={ready:async()=>{},apiGet:request,apiPost:request};
  let api;
  Object.defineProperty(window,"CompanyOffice3D",{get:()=>api,set(value){
    api={...value,create(...args){return window.__office=value.create(...args);}};
  }});
}

(async()=>{
  const server=spawn(process.env.PYTHON||"python",[path.join(__dirname,"serve_office.py")],{stdio:["ignore","pipe","inherit"]});
  let browser;
  try{
    const url=(await once(server.stdout,"data"))[0].toString().trim();
    browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,
      args:["--no-sandbox","--enable-webgl","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
    const page=await browser.newPage({viewport:{width:1440,height:1050},reducedMotion:"reduce"});
    const errors=[];page.on("pageerror",error=>errors.push(error.message));
    await page.addInitScript(bridge);
    await page.goto(url);
    const canvas=page.locator("canvas[data-rendered=true]"), button=page.locator("#chairmanFirstPerson");
    await canvas.waitFor();
    await page.locator(".chairman-controls-summary").click();
    const snapshot=()=>page.evaluate(()=>{
      const r=window.__office;
      return {pos:r.positions.chairman.slice(),eye:r.cameraEye?.slice(),active:r.firstPerson,yaw:r.firstPersonYaw,pitch:r.firstPersonPitch};
    });
    const start=await snapshot();
    await button.click();
    await page.waitForFunction(()=>window.__office.firstPerson && window.__office.cameraEye);
    await page.waitForFunction(()=>{
      const r=window.__office, p=r.positions.chairman, q=r.cameraEye;
      return Math.hypot(q[0]-p[0],q[2]-p[2])<.3 && q[1]-p[1]>1.4 && q[1]-p[1]<1.85;
    });
    const fps=await snapshot();
    assert.deepEqual(fps.pos,start.pos,"enter view without moving chairman");
    assert.equal(await button.getAttribute("aria-pressed"),"true");
    assert.equal(await page.locator(".chairman-crosshair").isVisible(),true);
    assert.equal(await page.locator('[data-world-id="chairman"]').isHidden(),true,"no self label");
    if(process.env.FIRST_PERSON_ROOM_CAPTURE){
      const png=await page.evaluate(()=>{
        const r=window.__office, yaw=r.firstPersonYaw;r.firstPersonYaw=-.54;r.render(performance.now());
        const png=r.canvas.toDataURL("image/png").split(",")[1];r.firstPersonYaw=yaw;r.request();return png;
      });
      require("fs").writeFileSync(process.env.FIRST_PERSON_ROOM_CAPTURE,Buffer.from(png,"base64"));
    }
    const canvasBox=await canvas.boundingBox();
    const x=canvasBox.x+canvasBox.width*.53,y=canvasBox.y+canvasBox.height*.45;
    await page.mouse.move(x,y);await page.mouse.down();
    await page.mouse.move(x+76,y+30,{steps:6});await page.mouse.up();
    await page.waitForFunction(a=>Math.abs(window.__office.firstPersonYaw-a.yaw)>.15&&
      Math.abs(window.__office.firstPersonPitch-a.pitch)>.03,fps);
    await canvas.focus();
    const heading=(await snapshot()).yaw;
    await page.keyboard.press("q");
    assert.ok((await snapshot()).yaw>heading,"Q turns toward the left");
    await page.keyboard.press("e");
    assert.ok(Math.abs((await snapshot()).yaw-heading)<.001,"E turns right by the same angle");
    const beforeWalk=(await snapshot()).pos;
    await page.keyboard.down("w");
    await page.waitForFunction(a=>{
      const r=window.__office,b=r.positions.chairman;
      return Math.hypot(a[0]-b[0],a[2]-b[2])>.24 && r.walkable(b[0],b[2],b[1]);
    },beforeWalk);
    await page.keyboard.up("w");
    await page.keyboard.press("Enter");
    assert.equal(await page.evaluate(()=>document.activeElement.id),"chairmanSay");
    await page.locator("#chairmanSay").fill("第一人称里也能发言。");
    await page.locator("#chairmanSayForm button").click();
    await page.waitForFunction(()=>document.getElementById("chairmanSpeechText").textContent.includes("第一人称里也能发言"));
    assert.equal(await button.getAttribute("aria-pressed"),"true","speech keeps first-person active");
    await button.click();
    assert.equal(await button.getAttribute("aria-pressed"),"false");
    assert.equal(await page.locator("#chairmanDriveBar").isVisible(),true,"third-person pilot retained");
    assert.equal(await page.locator(".chairman-crosshair").isHidden(),true);
    await button.click();
    await page.keyboard.press("Escape");
    assert.equal(await button.getAttribute("aria-pressed"),"false");
    assert.equal(await page.locator("#chairmanDriveBar").isHidden(),true);
    await button.click();
    await page.locator('[data-floor-nav="2F"]').click();
    assert.equal(await button.getAttribute("aria-pressed"),"false");
    assert.equal(await page.evaluate(()=>window.__office.activeFloor()),1);
    await page.locator("#chairmanScene").selectOption("roof-garden");
    await page.locator("#chairmanMove").click();
    await page.waitForFunction(()=>window.__office.positions.chairman[1]>10);
    await button.click();
    await page.waitForFunction(()=>window.__office.firstPerson&&window.__office.cameraEye[1]>12.7);
    assert.equal(await page.evaluate(()=>window.__office.activeFloor()),3);
    assert.equal(await page.evaluate(()=>window.__office.gl.getError()),0);
    // Send the same lifecycle events as a Back/Forward Cache roundtrip, to
    // verify the live first-person canvas exists and can paint again afterward.
    const cache=await page.evaluate(()=>{
      const r=window.__office,canvas=r.canvas,gl=r.gl;
      r.chairmanInput=[0,-1];
      window.dispatchEvent(new PageTransitionEvent("pagehide",{persisted:true}));
      const frozen=r.suspended&&r.raf===null&&r.chairmanInput.every(v=>v===0);
      delete canvas.dataset.rendered;
      window.dispatchEvent(new PageTransitionEvent("pageshow",{persisted:true}));
      return {frozen,retained:r.canvas===canvas&&r.gl===gl&&canvas.isConnected,firstPerson:r.firstPerson};
    });
    assert.deepEqual(cache,{frozen:true,retained:true,firstPerson:true});
    await page.locator("canvas[data-rendered=true]").waitFor();

    if(process.env.FIRST_PERSON_CAPTURE){
      const png=await page.evaluate(()=>{const r=window.__office;r.firstPersonYaw=1.16;r.firstPersonPitch=-.12;r.render(performance.now());return r.canvas.toDataURL("image/png").split(",")[1];});
      require("fs").writeFileSync(process.env.FIRST_PERSON_CAPTURE,Buffer.from(png,"base64"));
    }
    assert.deepEqual(errors,[]);
    console.log("First person: eye height, no respawn, mouse look, keyboard walk and speech, toggle / Escape / floor exit, rooftop, no WebGL error.");
  }finally{if(browser)await browser.close();server.kill();}
})().catch(error=>{console.error(error);process.exitCode=1;});
