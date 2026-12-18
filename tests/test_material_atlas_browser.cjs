/* Offline photo atlas integration. CHROMIUM may override Playwright's binary. */
const assert=require("node:assert/strict");
const {once}=require("node:events");
const {spawn}=require("node:child_process");
const {join}=require("node:path");
const {chromium}=require("playwright");
(async()=>{
  const server=spawn(process.env.PYTHON||"python",[join(__dirname,"serve_office.py")],{stdio:["ignore","pipe","inherit"]});
  let browser;
  try{
    const url=(await once(server.stdout,"data"))[0].toString().trim();
    browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:[
      "--no-sandbox","--enable-webgl","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
    const page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:"reduce"});
    const errors=[];page.on("pageerror",error=>errors.push(error.message));
    await page.addInitScript(()=>{
      const get=async key=>(await fetch("/__bridge/"+key)).json();
      window.AstrBotPluginView={ready:async()=>{},apiGet:get,apiPost:get};
      let api;
      Object.defineProperty(window,"CompanyOffice3D",{get:()=>api,set(value){
        api={...value,create(...args){return window.__office=value.create(...args);}};
      }});
    });
    await page.route("**/materials/material-atlas.jpg",request=>request.abort());
    await page.goto(url);
    await page.locator("canvas[data-rendered=true]").waitFor();
    assert.deepEqual(await page.evaluate(()=>{
      const r=window.__office;return [r.atlasReady,r.gl.getError()];
    }),[false,0],"photo failure leaves complete neutral WebGL shading");
    await page.unroute("**/materials/material-atlas.jpg");
    const asset=page.waitForResponse(response=>response.url().endsWith("/materials/material-atlas.jpg")&&response.ok());
    await page.reload();
    await asset;
    await page.waitForFunction(()=>{
      const r=window.__office;return r?.atlasReady&&r.canvas.dataset.rendered==="true"&&r.gl.getUniform(r.program,r.loc.atlasReady);
    });
    const textures=await page.evaluate(()=>{
      const r=window.__office,g=r.gl;
      g.bindTexture(g.TEXTURE_2D,r.atlasTexture);
      return {w:r.atlasImage.naturalWidth,h:r.atlasImage.naturalHeight,
        min:g.getTexParameter(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER),
        expected:g.LINEAR_MIPMAP_LINEAR,uniform:g.getUniform(r.program,r.loc.atlasReady),error:g.getError()};
    });
    assert.deepEqual(textures,{w:1024,h:1024,min:textures.expected,expected:textures.expected,uniform:true,error:0});
    const lost=await page.evaluate(()=>{
      const r=window.__office;
      const extension=r.gl.getExtension("WEBGL_lose_context");
      if(!extension)return false;
      window.__oldAtlas=r.atlasTexture;
      r.canvas.addEventListener("webglcontextlost",()=>setTimeout(()=>extension.restoreContext(),90),{once:true});
      extension.loseContext();
      return true;
    });
    if(lost)await page.waitForFunction(()=>window.__office.atlasReady&&window.__office.atlasTexture!==window.__oldAtlas);
    assert.deepEqual(errors,[]);
    console.log("Atlas: WebGL fallback, local 1024px image + POT mipmaps"+(lost?", and context restore":"")+" passed.");
  }finally{if(browser)await browser.close();server.kill();}
})().catch(error=>{console.error(error);process.exitCode=1;});
