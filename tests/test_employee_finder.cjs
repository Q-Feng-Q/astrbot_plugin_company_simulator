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
    await page.locator("#findEmployeeShortcut").click();
    assert.equal(await page.evaluate(()=>document.activeElement.id),"employeeQuery");
    await page.locator("#employeeQuery").fill("阿蓝 工程师");
    assert.equal(await page.locator("[data-employee]").count(),1);
    assert.match(await page.locator("[data-employee]").textContent(),/工位 15/);
    await page.locator("#employeeRoomFilter").selectOption("team-office-b");
    assert.equal(await page.locator("[data-employee]").count(),0);
    await page.locator("#employeeClearFilters").click();
    await page.locator("#employeeQuery").fill("创意工作室");
    assert.equal(await page.locator("[data-employee]").count(),4);
    await page.locator("#employeeQuery").fill("阿蓝");
    await page.locator("[data-employee]").click();
    assert.equal(await page.locator("#employeeDialog").isVisible(),true);
    await page.keyboard.press("Escape");
    await page.locator('[data-locate-employee="employee-3"]').click();
    assert.equal(await page.locator("#followEmployee").inputValue(),"employee-3");
    assert.deepEqual(errors,[]);
    await page.close();

    const fallback=await browser.newPage();
    await fallback.addInitScript(bridge);
    await fallback.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(kind,...args){return kind==="webgl"?null:get.call(this,kind,...args);};
    });
    await fallback.goto(url);
    await fallback.locator("#findEmployeeShortcut").click();
    await fallback.locator("#employeeQuery").fill("禾禾");
    await fallback.locator('[data-locate-employee="employee-2"]').click();
    assert.equal(await fallback.locator("#flatTeamOffice").inputValue(),"team-office-b");
    assert.equal(await fallback.locator('.desk-located').getAttribute("data-seat"),"desk-8");
    console.log("Employee finder passed: multi-term and department search, team filters, details, WebGL tracking and planar seat highlighting.");
  } finally { if(browser)await browser.close(); server.kill(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
