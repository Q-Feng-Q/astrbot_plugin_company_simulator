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
    await page.locator("#nav-settings").click();
    const monday=page.locator('#weekdays input[value="0"]');
    await monday.focus();
    await page.waitForTimeout(4400);
    assert.equal(await monday.evaluate(node=>node===document.activeElement),true,"polls must not remove the focused weekday");
    const timezone=page.locator('#policyForm [name="timezone"]');
    await timezone.fill("UTC");
    await monday.uncheck();
    assert.equal(await page.locator("#policyDiscard").isEnabled(),true);
    assert.match(await page.locator("#policyDraftStatus").textContent(),/未保存/);
    await page.waitForTimeout(4400);
    assert.equal(await timezone.inputValue(),"UTC");
    assert.equal(await monday.isChecked(),false);
    await page.locator("#policyDiscard").click();
    assert.equal(await timezone.inputValue(),"Asia/Shanghai");
    assert.equal(await monday.isChecked(),true);
    assert.equal(await page.locator("#policyDiscard").isDisabled(),true);
    await timezone.fill("UTC");
    await page.locator('#policyForm button[type="submit"]').click();
    await page.waitForFunction(()=>document.getElementById("policyDraftStatus").textContent==="");
    const saved=await page.evaluate(async()=>(await window.AstrBotPluginView.apiGet("state")).state.policy.timezone);
    assert.equal(saved,"UTC");
    assert.deepEqual(errors,[]);
    console.log("Policy form: keyboard focus across polling, draft preservation, discard and real core save passed.");
  } finally { if(browser)await browser.close(); server.kill(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
