// Sample each route once when starting an interaction. The same clock drives the
// people, progress bar and return journey, so waiting never drifts with frame rate.
const TICK = 60;
const SPACE = .84;
function tooClose(a,b) {
  const x=a[0]-b[0], y=a[1]-b[1], z=a[2]-b[2];
  return x*x+y*y+z*z < SPACE*SPACE;
}
function samples(path,ms) {
  if (!ms) return [path.points[0]];
  const result=[];
  for (let t=0;t<ms;t+=TICK) result.push(path.sample(t/ms));
  result.push(path.points.at(-1));
  return result;
}

// Let someone vacate a seat before others pass it. Fill a row from its far end
// first. This also applies in reverse when people leave a group photo.
function priority(people) {
  for (const a of people) for (const b of people) {
    if (a === b) continue;
    if (a.route.some(p=>tooClose(p,b.route.at(-1)))) b.before.add(a);
    if (a.route.some(p=>tooClose(p,b.route[0]))) a.before.add(b);
  }
  const order=[];
  while (people.length) {
    people.sort((a,b)=>a.before.size-b.before.size || b.route.length-a.route.length);
    const first=people.shift();
    order.push(first);
    for (const p of people) p.before.delete(first);
  }
  return order;
}

function conflicts(person,delay,scheduled,limit) {
  let hits=0;
  const a=person.route, last=a.length-1;
  for (const other of scheduled) {
    const b=other.route, end=b.length-1, delta=delay-other.delay;
    // Either actor may already be in place or still waiting at the start.
    for (let t=Math.max(-delay,Math.min(0,-delta));t<=Math.max(last,end-delta);t++) {
      const pa=a[t<0?0:t>last?last:t], u=t+delta, pb=b[u<0?0:u>end?end:u];
      if (tooClose(pa,pb) && ++hits>=limit) return hits;
    }
  }
  return hits;
}

function departure(person,scheduled,first,last) {
  let best=Infinity,choice=first;
  for (let delay=first;delay<=last;delay++) {
    const hits=conflicts(person,delay,scheduled,best);
    if (hits<best) {
      choice=delay;
      best=hits;
      if (!hits) break;
    }
  }
  return choice;
}

// A new autonomous trip yields to people who are already on the way. Compute
// this once per destination change and never re-time a step in progress.
export function scheduleTrip(trip,origin,staff,now) {
  if (!trip.duration) return;
  const active=[];
  for (const record of staff.values()) {
    const other=record.trip;
    if (record===origin || !other?.schedule || other.started+other.duration<=now) continue;
    active.push({route:other.schedule,delay:Math.round((other.started-now)/TICK)});
  }
  trip.schedule=samples(trip.path,trip.duration);
  if (active.length) trip.started+=TICK*departure({route:trip.schedule},active,0,50);
}

export function scheduleGroup(tracks,returning) {
  const waiting=Array.from(tracks.values(),track=>({
    track, before:new Set(),
    route:returning?samples(track.back,track.returning):samples(track.out,track.going)
  }));
  const scheduled=[];
  for (const person of priority(waiting)) {
    // Cycles can occur if people are already moving. Bound the search and
    // leave any remaining local conflicts to the normal sidestepping system.
    person.delay=departure(person,scheduled,scheduled.length%4,Math.max(24,tracks.size*6));
    person.track[returning?"returnStagger":"stagger"]=person.delay*TICK;
    scheduled.push(person);
  }
}
