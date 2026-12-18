import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp,readFile,readdir,rm,writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

test("second-floor static mesh with 28 furnished desks stays under 130,000 vertices",async()=>{
  const src=new URL("../views/office/",import.meta.url);
  const folder=await mkdtemp(join(tmpdir(),"astrbot-mesh-budget-"));
  const previousWindow=globalThis.window;
  try{
    await writeFile(join(folder,"package.json"),'{"type":"module"}');
    for(const name of await readdir(src)){
      if(!name.endsWith(".js"))continue;
      const code=await readFile(new URL(name,src),"utf8");
      const testable=name==="office-3d.js"?
        code.replace("  window.CompanyOffice3D=", "  window.MeshBudgetRenderer=Renderer;\n  window.CompanyOffice3D="):code;
      await writeFile(join(folder,name),testable);
    }
    globalThis.window={};
    await import(pathToFileURL(join(folder,"office-3d.js")).href);
    const r=Object.create(globalThis.window.MeshBudgetRenderer.prototype);
    r.palette=Object.fromEntries(["floor","wall","edge","surface","plant","window","desk","lamp","accent"].map(k=>[k,[.45,.53,.56]]));
    r.theme={style:"cozy"};
    const layout={};
    for(let i=0;i<28;i++)layout["desk-"+(i+1)]={x:[9,29,49,69,19,39,59][i%7],y:i%7<4?16:49};
    r.state={layout,decorations:{},employees:[],lights_on:true};
    const {p,n,c}=r.room(1),vertices=p.length/3;
    assert.equal(n.length,p.length);
    assert.equal(c.length,vertices*4);
    assert.ok(vertices>90000,"check the real furnished floor, not an empty shell");
    assert.ok(vertices<=130000,`second-floor mesh uses ${vertices} vertices`);
  }finally{
    if(previousWindow===undefined)delete globalThis.window;
    else globalThis.window=previousWindow;
    await rm(folder,{recursive:true,force:true});
  }
});
