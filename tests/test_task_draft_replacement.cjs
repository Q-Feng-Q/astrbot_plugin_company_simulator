const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const path = require("node:path");
const { chromium } = require("playwright");

async function bridge() {
  const request=async (endpoint,data)=>{
    const init=data===undefined?{}:{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)};
    const r=await fetch("/__bridge/"+endpoint,init);
    const payload=await r.json();
    if(endpoint==="state"){
      payload.state.meetings.push({id:"test-meeting-summary",kind:"meeting",title:"月度复盘",status:"done",reason:"",created_at:"2026-12-18T00:00:00Z",output:"补充处理节奏"});
    }
    return payload;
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
    await page.locator("#nav-workbench").click();
    const field=page.locator("#taskTitle");
    await field.fill("尚未提交的原草稿");
    await page.locator('[data-job="test-meeting-summary"]').click();
    const draftButton=page.locator("[data-job-draft]");
    await draftButton.click();
    await page.locator('#confirmDialog button[value="cancel"]').click();
    assert.equal(await field.inputValue(),"尚未提交的原草稿");
    assert.equal(await page.locator("#jobDialog").isVisible(),true);
    assert.equal(await draftButton.evaluate(node=>document.activeElement===node),true);
    await draftButton.click();
    await page.locator('#confirmDialog button[value="yes"]').click();
    assert.match(await field.inputValue(),/月度复盘[\s\S]*补充处理节奏/);
    assert.equal(await field.evaluate(node=>document.activeElement===node),true);
    assert.equal(await page.locator("#jobDialog").isHidden(),true);
    assert.deepEqual(errors,[]);
    console.log("Job detail: existing draft is protected, cancel preserves it, confirmed replacement focuses editable task.");
  } finally { if(browser)await browser.close(); server.kill(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
