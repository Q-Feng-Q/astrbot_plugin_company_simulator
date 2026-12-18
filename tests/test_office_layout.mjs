import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

// Load the browser ES module without changing the AstrBot plugin's package type.
const source=await readFile(new URL("../views/office/office-layout.js",import.meta.url),"utf8");
const { FLOOR_Y, ROOM_PLAN, scenePoint, campusWalkable, buildCampusFloor, seatWorld } =
  await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));

const floor=(n)=>FLOOR_Y[n];
const defaultSeats=Object.fromEntries(Array.from({length:28},(_,i)=>["desk-"+(i+1),
  {x:[5,17,29,41,53,65,77][i%7], y:[8,25,42,59][Math.floor(i/7)]}]));

test("all twelve campus destinations have a walkable spawn and indoor rooms connect to their corridor",()=>{
  assert.equal(Object.keys(ROOM_PLAN).length,12);
  assert.deepEqual(FLOOR_Y,[.02,3.42,6.82]);
  for(const [id,room] of Object.entries(ROOM_PLAN)){
    const [x,y,z]=scenePoint(id);
    assert.ok(campusWalkable(x,z,y,defaultSeats),id+" spawn");
    if(room.door){
      const [dx,dz]=room.door;
      assert.ok(campusWalkable(dx,dz,y,defaultSeats),id+" doorway");
      assert.ok(!campusWalkable(dx+1.4,dz,y,defaultSeats),id+" adjacent wall");
      for(let progress=0;progress<=1;progress+=.125)
        assert.ok(campusWalkable(dx,dz*progress,y,defaultSeats),id+" corridor approach");
    }
  }
});
test("parking pedestrian crossing and elevator approach connect, but exterior walls and cars block",()=>{
  for(let x=-28;x<=15;x+=.25)assert.ok(campusWalkable(x,0,floor(0),defaultSeats),x);
  assert.equal(campusWalkable(-16,-3,floor(0),defaultSeats),false);
  assert.equal(campusWalkable(-25.6,2.56,floor(0),defaultSeats),false);
  for(const y of FLOOR_Y)assert.ok(campusWalkable(14.25,0,y,defaultSeats));
  assert.equal(campusWalkable(-24,0,floor(1),defaultSeats),false);
});
test("all 28 seats have distinct footprints and a walkable aisle behind each row",()=>{
  const positions=Object.values(defaultSeats).map(seatWorld);
  assert.equal(new Set(positions.map(p=>p.join(","))).size,28);
  for(const [x,y,z] of positions){
    assert.equal(campusWalkable(x,z,y,defaultSeats),false);
    assert.ok(campusWalkable(x,z+1.47,y,defaultSeats));
  }
});
test("meeting layout draws twelve distinct chairs, without drawing ground furniture on the other floors",()=>{
  const geom=FLOOR_Y.map((_,f)=>{
    const boxes=[], palette=Object.fromEntries(["edge","wall","desk","surface","window","floor","plant","lamp","accent"].map(k=>[k,[.7,.7,.7]]));
    buildCampusFloor({palette,box:(_, ...args)=>boxes.push(args),sphere:()=>{},cylinder:()=>{}},{},f);
    return boxes;
  });
  const conferenceSeats=geom[0].filter(([x,y,z,w,h,d])=>x>=4&&x<=9&&z< -4.9&&z> -8&&w===.48&&h===.12&&d===.47);
  assert.equal(conferenceSeats.length,12);
  const cafeSeats=geom[0].filter(([x,y,z,w,h,d])=>x>=-5&&x<=11&&z>4.55&&z<6.85&&w===.48&&h===.12&&d===.47);
  assert.equal(cafeSeats.length,24);
  const parkingLines=geom[0].filter(([x,y,z,w])=>x===-25.6&&w===5.14);
  assert.equal(parkingLines.length-2,8);
  for(const [f,boxes] of geom.entries()){
    assert.ok(boxes.length>100);
    assert.ok(boxes.every(([,y])=>y>=FLOOR_Y[f]-.2));
  }
});
