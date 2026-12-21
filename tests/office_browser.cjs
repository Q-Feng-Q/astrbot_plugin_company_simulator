const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const path = require("node:path");
const { once } = require("node:events");
(async () => {
  const server=spawn("python",[path.join(__dirname,"serve_office.py")],{stdio:["ignore","pipe","inherit"]});
  let browser;
  try {
    const url=(await once(server.stdout,"data"))[0].toString().trim();
    browser=await chromium.launch({executablePath:process.env.CHROMIUM || undefined,headless:true,args:["--no-sandbox","--enable-webgl","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
    const page=await browser.newPage({viewport:{width:1550,height:1080}});
    const errors=[]; page.on("pageerror",e=>errors.push(e.message));page.on("console",msg=>{if(msg.type()==="warning" && msg.text().includes("WebGL office fallback")) errors.push(msg.text());});
    await page.addInitScript(() => {
      const request=async (path, data) => {
        const init=data===undefined?{}:{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)};
        const response=await fetch("/__bridge/"+path,init);
        const payload=await response.json();
        if(!response.ok)throw Error(payload.error);
        return payload;
      };
      window.AstrBotPluginView={ready:async()=>{},apiGet:request,apiPost:request};
      let klass;
      Object.defineProperty(window,"CompanyOffice3D",{get:()=>klass,set:(value)=>{
        const create=value.create;
        klass={...value,create(...args){const renderer=create(...args);window.__office=renderer;return renderer;}};
      }});
    });
    await page.goto(url);
    await page.locator("canvas[data-rendered=true]").waitFor({timeout:30000});
    await page.locator(".chairman-controls-summary").click();
    await page.waitForFunction(()=>window.__office.positions.chairman);
    const initial=await page.evaluate(()=>({point:window.__office.positions.chairman,building:window.__office.state.building,layout:window.__office.state.layout}));
    assert.equal(Object.keys(initial.layout).length,28);
    assert.equal(initial.building.floors.length,3);
    assert.ok(initial.building.rooftop,"roof is separate from three indoor floors");
    assert.deepEqual(initial.building.floors.map(f=>f.rooms.filter(r=>r.kind==="team-office").map(r=>r.capacity)),[[],[7,7,7,7],[]]);
    assert.equal(initial.building.floors.flatMap(f=>f.rooms).find(x=>x.id==="meeting-room").capacity,12);
    await page.locator("#chairmanDrive").click();
    await page.waitForFunction(()=>window.__office.chairmanDriving);
    const origin=await page.evaluate(()=>window.__office.positions.chairman.slice());
    await page.keyboard.down("w");
    await page.waitForFunction(a=>Math.hypot(window.__office.positions.chairman[0]-a[0],window.__office.positions.chairman[2]-a[2])>.35,origin,{timeout:12000});
    await page.keyboard.up("w");
    const moved=await page.evaluate(()=>window.__office.positions.chairman.slice());
    await page.keyboard.press("Enter");
    assert.equal(await page.evaluate(()=>document.activeElement.id), "chairmanSay");
    await page.locator("#chairmanSay").fill("各部门，今天下午三点开会。");
    await page.locator("#chairmanSayForm button").click();
    await page.waitForFunction(()=>window.__office.state.chairman.last_speech?.includes("三点") || window.__office.state.chairman.speech?.includes?.("三点") || document.getElementById("sceneEventText")?.textContent.includes("三点"));
    const speech=await page.evaluate(()=>({body:document.getElementById("chairmanSpeechText").textContent,at:window.__office.positions.chairman.slice()}));
    assert.match(speech.body,/三点/);
    assert.ok(Math.hypot(speech.at[0]-moved[0],speech.at[2]-moved[2])<.4,"speaking does not respawn chairman");
    await page.locator("#chairmanDriveStop").click();
    assert.equal(await page.locator("#chairmanDriveBar").isHidden(),true);
    const paths=await page.evaluate(async()=>{
      const {ROOM_PLAN,scenePoint}=await import("/office-layout.js");
      const r=window.__office;
      return Object.keys(ROOM_PLAN).filter(id=>!r.chairmanTravelPath(scenePoint("f3-chairman"),scenePoint(id)));
    });
    assert.deepEqual(paths,[],"all destinations are reachable from chairman's office");
    await page.locator("#chairmanScene").selectOption("parking");
    await page.locator("#chairmanMove").click();
    await page.waitForFunction(()=>window.__office.state.chairman.scene==="parking");
    assert.deepEqual(errors,[]);
    console.log("Office page: WebGL rendered; 3 floors, 28 desks, 12-person meeting, keyboard walking, speech without respawn, all room routes, and parking destination passed.");
  } finally { if(browser)await browser.close(); server.kill(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
