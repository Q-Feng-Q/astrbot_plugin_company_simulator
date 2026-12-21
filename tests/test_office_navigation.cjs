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
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    await page.addInitScript(bridge);
    const errors=[]; page.on("pageerror",err=>errors.push(err.message));
    page.setDefaultTimeout(12000);
    await page.goto(url);
    await page.locator("#officeScene").scrollIntoViewIfNeeded();
    await page.locator("canvas[data-rendered=true]").waitFor({timeout:15000});
    const active=selector=>page.locator(selector).getAttribute("aria-pressed");
    assert.equal(await active('[data-focus-scene="overview"]'),"true");
    assert.equal(await page.locator("#buildingScenes").isHidden(),true);
    await page.locator('[data-floor-nav="1F"]').click();
    assert.equal(await active('[data-floor-nav="1F"]'),"true");
    assert.equal(await page.locator('[data-building-scene][aria-pressed="true"]').count(),0,"floor view does not select a room");
    const meetingFloor=await page.evaluate(()=>window.__office.state.building.floors.findIndex(f=>f.rooms.some(r=>r.id==="meeting-room"))+1);
    if(meetingFloor!==1) await page.locator(`[data-floor-nav="${meetingFloor}F"]`).click();
    const meeting=page.locator('[data-building-scene="meeting-room"]');
    assert.match(await meeting.textContent(),/12/);
    assert.ok((await meeting.boundingBox()).height>=44);
    await meeting.focus();
    await page.keyboard.press("Enter");
    assert.equal(await active('[data-building-scene="meeting-room"]'),"true");
    await page.waitForTimeout(4250);
    assert.equal(await meeting.evaluate(node=>document.activeElement===node),true,"polling preserves room focus");
    await page.locator('[data-floor-nav="2F"]').click();
    for(const id of ["public-office","team-office-b","team-office-c","team-office-d"]) assert.ok(await page.locator(`[data-building-scene="${id}"]`).isVisible());
    assert.equal(await page.evaluate(()=>window.__office.activeFloor()),1);
    await page.locator('[data-floor-nav="3F"]').click();
    assert.equal(await page.evaluate(()=>window.__office.activeFloor()),2);
    assert.equal(await page.locator('[data-building-scene][aria-pressed="true"]').count(),0,"floor view does not select a room");
    await page.locator("#decorateButton").click();
    assert.equal(await page.evaluate(()=>window.__office.activeFloor()),1);
    await page.locator('[data-building-scene="team-office-d"]').click();
    assert.equal(await active('[data-building-scene="team-office-d"]'),"true");
    assert.equal(await active("#decorateButton"),"true");
    await page.waitForFunction(()=>{
      const r=window.__office,rect=r.root.getBoundingClientRect();
      return r.visible&&rect.top<innerHeight&&rect.bottom>0;
    },null,{timeout:5000});
    const before=await page.evaluate(()=>window.__office.state.layout["desk-22"].x);
    await page.locator('[data-world-id="desk-22"]').waitFor({state:"visible"});
    await page.locator('[data-world-id="desk-22"]').press("ArrowRight");
    await page.waitForFunction(x=>window.__office.state.layout["desk-22"].x===x+1,before);
    assert.equal(await page.evaluate(()=>window.__office.state.layout["desk-1"].x),before);
    await page.locator("#decorateButton").click();
    await page.locator('[data-floor-nav="屋顶"]').click();
    assert.equal(await page.evaluate(()=>window.__office.activeFloor()),3);
    assert.equal(await page.locator('[data-building-scene][aria-pressed="true"]').count(),0,"floor view does not select a room");
    await page.locator('[data-floor-nav="室外"]').click();
    assert.ok(await page.locator('[data-building-scene="parking"]').isVisible());
    assert.equal(await page.locator('[data-building-scene][aria-pressed="true"]').count(),0,"floor view does not select a room");
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await page.locator("#chairmanDrive").click();
    assert.equal(await page.locator("#chairmanDriveBar").isVisible(),true);
    assert.equal(await page.locator("#followEmployee").inputValue(),"chairman");
    await page.locator('[data-floor-nav="2F"]').click();
    assert.equal(await page.locator("#chairmanDriveBar").isHidden(),true);
    assert.equal(await page.evaluate(()=>document.activeElement?.dataset.floorNav),"2F");
    await page.locator("#chairmanDrive").click();
    await page.locator("#nav-team").click();
    assert.equal(await page.evaluate(()=>window.__office.chairmanDriving),false);
    assert.equal(await page.evaluate(()=>document.activeElement?.id),"nav-team");
    await page.locator("#nav-overview").click();
    await page.locator(".chairman-controls-summary").click();
    await page.locator("#chairmanFollow").click();
    const label=page.locator('[data-world-id="chairman"]');
    await label.click();
    assert.equal(await page.locator("#chairmanDriveBar").isVisible(),true);
    assert.equal(await page.locator("#employeeDialog").isHidden(),true);
    assert.deepEqual(errors,[]);
    console.log("Mobile WebGL navigation and control focus passed.");
    await page.close();

    const fallback=await browser.newPage();
    await fallback.addInitScript(bridge);
    await fallback.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(kind,...args){return kind==="webgl"?null:get.call(this,kind,...args);};
    });
    fallback.setDefaultTimeout(12000);
    await fallback.goto(url);
    await fallback.waitForFunction(()=>document.querySelectorAll("#deskLayer [data-seat]").length===7);
    assert.equal(await fallback.locator("#directorBar").isHidden(),true);
    await fallback.locator("#flatTeamOffice").selectOption("team-office-c");
    assert.match(await fallback.locator("#flatTeamOfficeName").textContent(),/团队办公室 C/);
    assert.equal(await fallback.locator("#deskLayer [data-seat]").count(),7);
    assert.equal(await fallback.locator('#deskLayer [data-seat="desk-15"]').count(),1);
    assert.equal(await fallback.locator('#deskLayer [data-seat="desk-1"]').count(),0);
    await fallback.locator(".chairman-controls-summary").click();
    assert.equal(await fallback.locator("#chairmanSay").isVisible(),true);
    console.log("Office navigation: mobile touch targets, floor/room shortcuts, accessible states, stable polling focus, pilot and 2D fallback passed.");
  } finally { if(browser)await browser.close(); server.kill(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
