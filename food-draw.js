// Drawing a line through the holes at the top of the foods, with no DOM so the tests can run it.
//
// Only a hole takes the line, never the rest of a food, so passing over a food does nothing. A
// food already on the line is different: the finger may be going back to it, to undo what came
// after, or only crossing it on the way to a food beyond it in the same row. Which one it is shows
// in what the finger does there. Resting on the hole, letting go on it or turning off it goes back
// to that food; carrying straight on changes nothing.

export const PICK_PX = 20; // this close to a hole's centre takes the line
export const LEAVE_PX = 28; // and this far lets it go again
export const REST_MS = 180; // this long without moving is a rest
export const REST_PX = 6; // a finger that rests still trembles this much
const SWIPE_MS = 60; // a finger already this fast when it lands is swiping, not pointing at a hole
const SWIPE_SPEED = 0.45; // px a ms
const SWIPE_PX = 12;
const PULL_PX = 38; // from here in, the end of the line leans towards the hole
const TURN_DEG = 30; // less than this is carrying straight on
const TRAIL_PX = 18; // the finger's direction is read over this much travel

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Whether a finger that came down on a hole is only passing over it. Aiming at a hole ends in a
// still finger, and a line drawn from there gathers speed; a swipe is at speed from the first moment.
export const isSwipe = (distance, ms) => ms <= SWIPE_MS && distance > SWIPE_PX && distance > ms * SWIPE_SPEED;

// How far along the way from a to b (0 to 1) it comes closest to p
function nearestOnWay(a, b, p) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = dx * dx + dy * dy;
  return length === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length));
}

/* holes: the centres, in the order of the foods, null where nothing can be picked. first: the one
   the line starts in. */
export function createLine(holes, first) {
  let picks = [first];
  let at = first; // the hole the finger is in
  let trail = [holes[first]]; // where the finger has been, newest last
  let cameIn = null; // its direction as it entered that hole

  // The direction of the last stretch of travel, in degrees
  function heading() {
    const end = trail.at(-1);
    const from = trail.findLast((p) => dist(p, end) >= TRAIL_PX) ?? trail[0];
    return (Math.atan2(end.y - from.y, end.x - from.x) * 180) / Math.PI;
  }

  function goBackTo(hole) {
    const n = picks.indexOf(hole);
    if (n < 0 || n === picks.length - 1) return false;
    picks = picks.slice(0, n + 1);
    return true;
  }

  const isVisiting = () => at !== null && picks.includes(at) && at !== picks.at(-1);

  return {
    get picks() { return picks; },
    isVisiting,
    // Returns whether a food was added to the line or taken off it
    move(x, y) {
      const from = trail.at(-1);
      const to = { x, y };
      let isChanged = false;
      trail.push(to);
      if (trail.length > 40) trail = trail.slice(-30);

      let left = null;
      if (at !== null && dist(to, holes[at]) > LEAVE_PX) {
        if (isVisiting() && cameIn !== null) {
          const turn = Math.abs(((heading() - cameIn + 540) % 360) - 180);
          if (turn > TURN_DEG) isChanged = goBackTo(at);
        }
        left = at;
        at = null;
      }
      const crossed = holes
        .map((hole, n) => ({ n, hole, way: hole ? nearestOnWay(from, to, hole) : 0 }))
        .filter(({ n, hole, way }) => hole && n !== at && n !== left
          && dist(hole, { x: from.x + (to.x - from.x) * way, y: from.y + (to.y - from.y) * way }) <= PICK_PX)
        .sort((a, b) => a.way - b.way);
      for (const { n, hole } of crossed) {
        if (!picks.includes(n)) {
          picks = [...picks, n];
          isChanged = true;
        }
        if (dist(to, hole) <= LEAVE_PX) {
          at = n;
          cameIn = heading();
        }
      }
      return isChanged;
    },
    // The finger has rested for REST_MS. Returns whether that took foods off the line.
    rest: () => isVisiting() && goBackTo(at),
    // The foods the line logs when the finger lifts: none if it reached no second food
    end() {
      if (isVisiting()) goBackTo(at);
      return picks.length > 1 ? picks : [];
    },
    // Where the loose end of the line is drawn: in the hole the finger is in, or leaning towards one nearby
    tip() {
      const finger = trail.at(-1);
      if (at !== null) return holes[at];
      let best = null;
      holes.forEach((hole, n) => {
        if (!hole || picks.includes(n)) return;
        const d = dist(hole, finger);
        if (d < PULL_PX && (!best || d < best.d)) best = { hole, d };
      });
      if (!best) return finger;
      const lean = ((PULL_PX - best.d) / (PULL_PX - PICK_PX)) * 0.6;
      return { x: finger.x + (best.hole.x - finger.x) * lean, y: finger.y + (best.hole.y - finger.y) * lean };
    },
  };
}
