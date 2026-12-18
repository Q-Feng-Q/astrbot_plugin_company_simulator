/* The browser UI must not discard button presses while a passive poll is running. */
const assert=require("node:assert/strict");
const {spawn}=require("node:child_process");
const {once}=require("node:events");
const path=require("node:path");
const {chromium}=require("playwright");
(async()=>{
  const server=spawn(process.env.PYTHON||"python",[path.join(__dirname,"serve_office.py")],{stdio:["ignore","pipe","inherit"]});
  let browser;
  try{
    const url=(await once(server.stdout,"data"))[0].toString().trim();
    browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:["--no-sandbox"]});
    const page=await browser.newPage();
    await page.addInitScript(()=>{
      const context=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(key,...rest){
        return key==="webgl"?null:context.call(this,key,...rest);
      };
      const harness=window.syncTest={hold:false,release:null,stale:false,posts:[]};
      const request=async (key,data)=>{
        if(data)harness.posts.push(data);
        const result=await fetch("/__bridge/"+key,data===undefined?{}:{
          method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)
        });
        const payload=await result.json();
        if(!result.ok)throw Error(payload.error);
        if(!data&&harness.hold){
          await new Promise(resolve=>{harness.release=resolve;});
          harness.release=null;harness.hold=false;
          if(harness.stale)payload.state.revision++;
        }
        return payload;
      };
      window.AstrBotPluginView={ready:async()=>{},apiGet:request,apiPost:request};
    });
    await page.goto(url);
    await page.locator("#nav-workbench").click();
    const title=page.locator("#taskTitle"), submit=page.locator("#taskForm button[type=submit], #taskForm button").first();
    const arm=async stale=>{
      await page.evaluate(value=>{window.syncTest.hold=true;window.syncTest.stale=value;},stale);
      await page.waitForFunction(()=>!!window.syncTest.release);
    };
    await title.fill("后台同步时仍能派任务");
    await arm(false);
    await submit.click();
    await page.waitForFunction(()=>document.body.classList.contains("is-saving"));
    assert.equal(await page.evaluate(()=>window.syncTest.posts.length),0);
    await page.evaluate(()=>window.syncTest.release());
    await page.waitForFunction(()=>window.syncTest.posts.length===1&&!document.body.classList.contains("is-saving"));
    assert.match(await page.locator("#jobList").textContent(),/后台同步时仍能派任务/);
    assert.equal(await title.inputValue(),"");
    await title.fill("版本变化时保留这份草稿");
    await arm(true);
    await submit.click();
    await page.waitForFunction(()=>document.body.classList.contains("is-saving"));
    await page.evaluate(()=>window.syncTest.release());
    await page.waitForFunction(()=>!document.body.classList.contains("is-saving"));
    assert.equal(await page.evaluate(()=>window.syncTest.posts.length),1,"never replay a conflicting write");
    assert.equal(await title.inputValue(),"版本变化时保留这份草稿");
    assert.match(await page.locator("#toast").textContent(),/核对后再试/);
    console.log("Sync: action waits for poll, submits once, and retains draft on conflict.");
  }finally{if(browser)await browser.close();server.kill();}
})().catch(error=>{console.error(error);process.exitCode=1;});
