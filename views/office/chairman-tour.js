/* A local inspection tour. Presets and progress never make Bridge requests. */
import { ROOM_PLAN, scenePoint } from "./office-layout.js";

export const CHAIRMAN_TOURS = {
  campus: ["outdoor-parking", "f1-security", "f1-reception", "f2-open", "f2-team-d", "f2-manager-a", "f2-manager-b", "f3-chairman", "roof-garden"],
  amenities: ["f1-reception", "f1-lounge", "f1-bathroom", "f1-cafeteria"],
};
const length = (a, b) => Math.hypot(...a.map((value, index) => value - b[index]));

export const WALK_SPEED = 3.3;
export const pathLength = path => path.slice(1).reduce((sum,p,i) => sum + length(path[i],p),0);

class WalkingRoute {
  constructor(stops, legs) {
    this.stops = stops;
    this.legs = legs;
    this.walked = 0;
    this.total = this.stops.length;
    this.index = 0;
    this.segment = 1;
    this.offset = 0;
    this.dwell = 0;
    this.arrived = false;
    this.position = this.legs[0][0];
  }

  advance(dt, motion) {
    if (this.index >= this.total) return { position:this.position, done:true, walking:false };
    const path = this.legs[this.index];
    if (this.arrived) {
      this.dwell += dt;
      if (this.dwell < .85) return { position:this.position, walking:false };
      this.index++;
      this.segment = 1;
      this.offset = this.dwell = 0;
      this.arrived = false;
      return { position:this.position, done:this.index === this.total, walking:false };
    }

    let budget = motion ? dt * WALK_SPEED : Infinity;
    while (this.segment < path.length) {
      const a = path[this.segment - 1], b = path[this.segment], segmentLength = length(a, b);
      const used = Math.min(budget, segmentLength - this.offset);
      this.offset += used;
      this.walked += used;
      budget -= used;
      if (this.offset < segmentLength) {
        this.position = a.map((value,i) => value + (b[i] - value) * this.offset / segmentLength);
        return {position:this.position, walking:true};
      }
      this.segment++;
      this.offset = 0;
    }

    this.position = path[path.length - 1];
    this.arrived = true;
    return { position:this.position, walking:false, done:this.kind === "walk" };
  }
}

export class ChairmanTour extends WalkingRoute {
  constructor(preset, from, plan) {
    let stops;
    if(Array.isArray(preset)){
      if(preset.length<2||preset.length>8||!Array.from(preset).every(id=>typeof id==="string"&&Object.hasOwn(ROOM_PLAN,id)))
        throw new RangeError("Invalid custom tour");
      stops=preset.slice();
    }else{
      if(typeof preset!=="string"||!Object.hasOwn(CHAIRMAN_TOURS,preset))throw new RangeError("Unknown tour");
      stops=CHAIRMAN_TOURS[preset];
    }
    const legs = stops.map(id => {
      const to = scenePoint(id);
      const path = plan(from, to);
      if (!path) throw new Error("Unreachable tour stop");
      from = to;
      return path;
    });
    super(stops,legs);
    this.kind = "tour";
  }
}

// A confirmed map preview has one exact endpoint. A custom tour still requires 2–8 rooms.
export class PointWalk extends WalkingRoute {
  constructor({scene,path,label}) {
    super([scene],[path]);
    this.kind = "walk";
    this.label = label;
    this.length = pathLength(path);
  }
}
