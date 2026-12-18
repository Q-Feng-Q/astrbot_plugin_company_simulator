import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

// Load the browser ES module without changing the AstrBot plugin's package type.
const source=await readFile(new URL("../views/office/office-layout.js",import.meta.url),"utf8");
const { FLOOR_Y, ROOM_PLAN, TEAM_SCENES, scenePoint, campusWalkable, buildCampusFloor, seatWorld, seatScene, seatFacing } =
  await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));

const floor=(n)=>FLOOR_Y[n];
const defaultSeats=Object.fromEntries(Array.from({length:28},(_,i)=>["desk-"+(i+1),
  {x:[9,29,49,69,19,39,59][i%7], y:[16,16,16,16,49,49,49][i%7]}]));

test("all fifteen campus destinations have a walkable spawn and indoor rooms connect to their corridor",()=>{
  assert.equal(Object.keys(ROOM_PLAN).length,15);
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
test("the original 28 IDs occupy four seven-seat offices on three elevations",()=>{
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
  assert.deepEqual(TEAM_SCENES.map(scene=>ROOM_PLAN[scene].floor),[0,0,1,2]);
  for(const [x,z,floor] of [[-6.5,-5,0],[-1,5,1],[-5,5,2]]) {
    assert.ok(!campusWalkable(x,z,FLOOR_Y[floor],defaultSeats),"cannot walk through team partition");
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
