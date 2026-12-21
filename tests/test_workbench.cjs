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
    const errors=[];page.on("pageerror",e=>errors.push(e.message));
    await page.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(kind,...args){return kind==="webgl"?null:get.call(this,kind,...args);};
      window.workbenchJobs=[
        {id:"newer",kind:"task",title:"预算复核",employee_id:"employee-1",status:"review",created_at:"2026-12-16",output:"预算成果"},
        {id:"active",kind:"task",title:"开放区域说明",employee_id:"employee-2",status:"queued",created_at:"2026-12-15",history:[{output:"初稿",feedback:"再细化"}]},
        {id:"old",kind:"task",title:"年度归档",employee_id:"employee-3",status:"done",created_at:"2026-12-14"},
      ];
      const withFixtures=p=>{
        p.state.tasks=window.workbenchJobs;
        p.state.employees=[{id:"employee-1",name:"小星",title:"设计师",department:"创意组",seat_id:Object.keys(p.state.layout)[0],color:"#ee9d68",status:"idle",current_task:""}];
        return p;
      };
      window.AstrBotPluginView={ready:async()=>{},apiGet:async path=>withFixtures(await (await fetch("/__bridge/"+path)).json()),apiPost:async(path,data)=>{
        if(path!=="action"||data?.action!=="settings")throw Error("unexpected workbench write");
        const response=await fetch("/__bridge/action",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
        const payload=await response.json();if(!response.ok)throw Error(payload.error);return withFixtures(payload);
      }};
    });
    await page.goto(url);
    await page.locator("#nav-workbench").click();
    assert.match(await page.locator("#jobQueueStatus").textContent(),/任务队列运行中/);
    await page.locator("#jobQueueToggle").click();
    await page.waitForFunction(()=>document.querySelector("#jobQueueStatus").textContent==="任务调度已暂停");
    assert.equal(await page.locator("#jobQueueToggle").textContent(),"恢复任务调度");
    assert.match(await page.locator('[data-job="active"] small').textContent(),/等待恢复任务调度/);
    await page.locator("#jobQueueToggle").click();
    await page.waitForFunction(()=>document.querySelector("#jobQueueStatus").textContent==="任务队列运行中");
    assert.equal(await page.locator("#jobQueueToggle").textContent(),"暂停新工作");
    await page.locator("#taskTitle").fill("保留这条任务草稿");
    await page.locator("#nav-overview").click();
    const desk=page.locator('#deskLayer [data-seat="desk-1"]');
    await desk.click();
    assert.ok(await page.locator("#deskDialog").isVisible());
    assert.match(await page.locator("#deskDetails").textContent(),/小星/);
    await page.locator("#deskDecorate").click();
    assert.ok(await page.locator("#decoDialog").isVisible());
    await page.locator("#decoDialog .close-dialog").click();
    await desk.click();
    await page.locator("#deskAssignTask").click();
    assert.equal(await page.locator("#taskOwner").inputValue(),"employee-1");
    assert.equal(await page.locator("#taskTitle").inputValue(),"保留这条任务草稿");
    await page.locator("#nav-workbench").click();
    const rows=page.locator("#jobList [data-job]");
    assert.deepEqual(await rows.evaluateAll(nodes=>nodes.map(n=>n.dataset.job)),["newer","active","old"]);
    assert.deepEqual(await page.locator("#jobQuickFilters [data-job-count]").evaluateAll(nodes=>nodes.map(n=>n.textContent)),["3","1","1","1"]);
    assert.match(await page.locator('[data-job="newer"]').textContent(),/负责人：小星/);
    assert.match(await page.locator('[data-job="newer"] small').textContent(),/等待你验收成果/);
    const filter=page.locator("#jobFilter"), search=page.locator("#jobSearch");
    assert.deepEqual(await filter.locator("option").allTextContents(),["全部（3）","待处理（1）","排队／进行中（1）","已结束（1）"]);
    await page.locator('[data-job-filter="actionable"]').click();
    assert.equal(await rows.count(),1);
    assert.equal(await filter.inputValue(),"actionable");
    await filter.selectOption("actionable");
    assert.equal(await rows.count(),1);
    await rows.first().click();
    assert.ok(await page.getByRole("button",{name:"验收通过"}).isVisible());
    await page.keyboard.press("Escape");
    await filter.selectOption("active");
    await search.fill("不存在");
    assert.match(await page.locator("#jobList").textContent(),/没有符合/);
    await search.fill("开放");
    assert.equal(await rows.count(),1);
    await rows.first().click();
    const handover=page.locator('#jobActions select');
    await handover.selectOption("employee-3");
    await page.locator("#jobDetails summary").click();
    await handover.focus();
    await page.evaluate(()=>window.workbenchJobs[1].reason="等待工作时段");
    await page.waitForFunction(()=>document.querySelector("#jobDetails").textContent.includes("等待工作时段"),null,{timeout:12000});
    assert.equal(await handover.inputValue(),"employee-3");
    assert.ok(await handover.evaluate(el=>el===document.activeElement));
    assert.ok(await page.locator("#jobDetails details").evaluate(el=>el.open));
    await page.keyboard.press("Escape");
    await search.fill("");
    await filter.selectOption("finished");
    assert.equal(await rows.first().getAttribute("data-job"),"old");
    assert.deepEqual(errors,[]);
    console.log("Workbench: search, queues, counts, detail actions and polling-safe draft/focus passed.");
  } finally { if(browser)await browser.close(); server.kill(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
