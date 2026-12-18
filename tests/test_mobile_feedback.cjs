const assert = require("node:assert/strict");
const {spawn}=require("node:child_process");
const {once}=require("node:events");
const path=require("node:path");
const {chromium}=require("playwright");

(async()=>{
  const server=spawn("python",[path.join(__dirname,"serve_office.py")],{stdio:["ignore","pipe","inherit"]});
  let browser;
  try{
    const base=(await once(server.stdout,"data"))[0].toString().trim();
    browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,
      args:["--enable-webgl","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:"reduce"});
    page.setDefaultTimeout(12000);
    await page.addInitScript(()=>{
      const request=async (endpoint,data)=>{
        const init=data===undefined?{}:{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)};
        const r=await fetch("/__bridge/"+endpoint,init);
        const payload=await r.json();
        if(!r.ok)throw Error(payload.message||payload.error||"Bridge request failed");
        return payload;
      };
      window.AstrBotPluginView={ready:async()=>{},apiGet:request,apiPost:request};
    });
    const errors=[];page.on("pageerror",e=>errors.push(e.message));
    let rejected=false;
    await page.route("**/__bridge/action",async route=>{
      const body=route.request().postDataJSON();
      if(body.action==="employee"&&!rejected){
        rejected=true;
        return route.fulfill({status:400,contentType:"application/json",
          body:JSON.stringify({status:"error",message:"工位已被占用，请修改后再试"})});
      }
      return route.continue();
    });
    await page.goto(base);
    await page.locator("#officeScene").scrollIntoViewIfNeeded();
    await page.locator("canvas[data-rendered=true]").waitFor({timeout:20000});
    for(const [id,label] of [["meetingButton","召开辩论"],["interactionButton","安排互动"],["coffeeButton","去茶水间"],["decorateButton","装修模式"]]){
      const b=page.locator("#"+id);
      assert.ok((await b.innerText()).includes(label),id+" visible text");
      assert.ok(await page.getByRole("button",{name:label,exact:true}).isVisible(),id+" accessible name");
      assert.ok((await b.boundingBox()).height>=44,id+" touch target");
    }
    await page.setViewportSize({width:320,height:780});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await page.locator("#interactionButton").click();
    const interaction=page.getByRole("dialog",{name:"安排一场办公室互动"});
    await interaction.locator('[data-action="wave"]').click();
    assert.match(await interaction.getByRole("alert").textContent(),/设备已开启减少动态效果/);
    await page.keyboard.press("Escape");
    await page.locator("#meetingButton").click();
    assert.equal(await page.evaluate(()=>document.activeElement.id),"meetingTitle");

    await page.locator("#nav-team").click();
    await page.locator("[data-employee]").first().click();
    const dialog=page.locator("#employeeDialog");
    assert.ok(await page.getByRole("dialog",{name:"员工档案"}).isVisible());
    await dialog.locator("#employeeName").fill("保留的修改草稿");
    await dialog.getByRole("button",{name:"保存",exact:true}).click();
    const alert=dialog.getByRole("alert");
    await alert.waitFor();
    assert.match(await alert.textContent(),/工位已被占用/);
    assert.equal(await dialog.locator("#employeeName").inputValue(),"保留的修改草稿");
    assert.ok(await dialog.isVisible());
    assert.equal(await page.locator("#toast.show").count(),0);
    await page.waitForFunction(()=>!document.body.classList.contains("is-saving"));
    await dialog.getByRole("button",{name:"保存",exact:true}).click();
    await dialog.waitFor({state:"hidden"});
    await dialog.locator(".dialog-feedback").waitFor({state:"detached"});
    assert.deepEqual(errors,[]);
    console.log("Mobile office: labelled 44px actions, 320px fit, keyboard focus, reduced-motion feedback, real modal API failure, draft recovery, and successful retry passed.");
  }finally{if(browser)await browser.close();server.kill();}
})().catch(error=>{console.error(error);process.exitCode=1;});
