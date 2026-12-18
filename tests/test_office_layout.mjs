import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

// Load the browser ES module without changing the AstrBot plugin's package type.
const source=await readFile(new URL("../views/office/office-layout.js",import.meta.url),"utf8");
const { FLOOR_Y, ROOM_PLAN, TEAM_SCENES, scenePoint, campusWalkable, buildCampusFloor, buildCampusExterior, seatWorld, seatScene, seatFacing } =
  await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));

const floor=(n)=>FLOOR_Y[n];
const defaultSeats=Object.fromEntries(Array.from({length:28},(_,i)=>["desk-"+(i+1),
  {x:[9,29,49,69,19,39,59][i%7], y:[16,16,16,16,49,49,49][i%7]}]));

test("campus destinations and lift landings are walkable",()=>{
  assert.deepEqual(FLOOR_Y,[.02,3.82,7.62,11.42]);
  for(const id of ["f1-reception","f1-security","f1-delivery","f1-atrium","f2-hr","f3-secretary","f3-terrace","roof-garden","outdoor-parking"])
    assert.ok(ROOM_PLAN[id],id);
  for(const id of Object.keys(ROOM_PLAN)){
    const [x,y,z]=scenePoint(id);
    assert.ok(campusWalkable(x,z,y,defaultSeats),id+" spawn");
  }
  for(const y of FLOOR_Y)assert.ok(campusWalkable(49,20,y,defaultSeats),`lift at ${y}`);
});
test("atrium void and skylight block upper-level movement, not ground movement",()=>{
  assert.equal(campusWalkable(26,20,floor(0),defaultSeats),true);
  for(let n=1;n<FLOOR_Y.length;n++)assert.equal(campusWalkable(26,20,floor(n),defaultSeats),false);
  assert.equal(campusWalkable(26,4,floor(3),defaultSeats),false,"roof equipment restricted");
  assert.equal(campusWalkable(-40,38,floor(0),defaultSeats),false,"outside lot");
  for(const x of [-.3,-.15,-.05,0,.05,.15,.3]) assert.ok(campusWalkable(x,30,floor(0),defaultSeats), "parking entry remains continuous");
});
test("28 unique seats distributed among four 2F teams",()=>{
  const positions=Object.entries(defaultSeats).map(([id,pos])=>[id,seatWorld(pos,id)]);
  assert.equal(new Set(positions.map(([,p])=>p.join(","))).size,28);
  for(const [id,[x,y,z]] of positions){
    const {rect:[x0,x1,z0,z1],floor}=ROOM_PLAN[seatScene(id)];
    assert.equal(y,FLOOR_Y[floor]);
    assert.ok(x>x0&&x<x1&&z>z0&&z<z1,id);
    assert.equal(campusWalkable(x,z,y,defaultSeats),false,id);
    assert.ok(campusWalkable(x,z+1.47*seatFacing(id),y,defaultSeats),id+" aisle");
  }
  assert.deepEqual(TEAM_SCENES.map(scene=>positions.filter(([id])=>seatScene(id)===scene).length),[7,7,7,7]);
  assert.deepEqual(TEAM_SCENES.map(scene=>ROOM_PLAN[scene].floor),[1,1,1,1]);
});
test("renderer emits finite geometry at all four elevations",()=>{
  for(const [f,y] of FLOOR_Y.entries()){
    const boxes=[], palette=Object.fromEntries(["edge","wall","desk","surface","window","floor","plant","lamp","accent"].map(k=>[k,[.7,.7,.7]]));
    buildCampusFloor({palette,box:(_, ...args)=>boxes.push(args),sphere:()=>{},cylinder:()=>{}},{},f);
    assert.ok(boxes.length>40,`elevation ${f} rendered detailed geometry`);
    assert.ok(boxes.every(args=>args.slice(0,6).every(Number.isFinite)));
    assert.ok(boxes.some(([,top])=>Math.abs(top-y)<.4),`elevation ${f} platform exists`);
    if(f===0){
      for(const [id,capacity] of [["f1-meeting",12],["f1-cafeteria",24]]){
        const [a,b,c,d]=ROOM_PLAN[id].rect;
        const chairs=boxes.filter(([x,,z,w,h,depth])=>x>a&&x<b&&z>c&&z<d&&w===.47&&h===.12&&depth===.45);
        assert.equal(chairs.length,capacity,id+" rendered chair count");
      }
    }
  }
});

test("whole-building exterior spans all three indoor floors",()=>{
  const boxes=[], palette=Object.fromEntries(["wall","window","surface"].map(k=>[k,[.7,.7,.7]]));
  buildCampusExterior({palette,box:(_, ...args)=>boxes.push(args)},{});
  assert.ok(boxes.length>150, "facade panels and structural lines");
  assert.ok(boxes.every(args=>args.slice(0,6).every(Number.isFinite)));
  for(const y of FLOOR_Y.slice(0,3))
    assert.ok(boxes.some(([,center,,,height])=>center>y&&center<y+3.8&&height>2),"full-height glazing at "+y);
});
