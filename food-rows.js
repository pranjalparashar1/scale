// Touching a logged food in the logbook:
//   a tap opens it (a click, handled in food.js);
//   holding its amount or its kcal, then sliding sideways, changes the amount;
//   pulling the row left shows its Delete button, which deletes it when tapped;
//   holding it anywhere left of that lifts its whole row out of the list, to be dropped into another meal.
// The foods in a meal of your own are rows as well, under its own: each has its own amount and Delete button, but
// they are lifted and picked only together, as the meal.
// While several foods are being picked, a tap picks one, a finger down the circles picks each food it
// passes, and holding a food lifts all the picked ones.
// Moving up or down before that scrolls the list natively. The rows scroll, so no haptic switch can lie over them.

const START_PX = 8; // movement that decides what a touch is
const AMOUNT_HOLD_MS = 250; // the same as on the grid
const LIFT_MS = 450;
const CIRCLE_W = 44; // from the row's left end, where a finger picks as it goes, as in styles.css
const AMOUNT_ROOM = 6; // px before the amount that are already its own
const CARRY_PX = 14; // about half a row: less than this is still a hold
const DELETE_W = 36; // the Delete button; a finger has 44 px, in styles.css
const OPEN_PX = DELETE_W + 10; // how far left the row stands while it shows
const FLICK = 0.3; // px a ms: this fast opens or closes a row from anywhere
const ROW = '.food-row, .food-kid';
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';
const RUBBER_PX = 120; // a row pulled past its end comes ever closer to this far beyond it, and never gets there
const SPRING = { stiffness: 320, mass: 1 }; // how a row that is let go comes to rest: about 0.4 s
const FRAME_MS = 1000 / 60;

// How far a row goes for `past` px of finger beyond its end: half as far at first, then less and less, as an iPhone list does
export const rubber = (past) => RUBBER_PX * (1 - 1 / ((past * 0.55) / RUBBER_PX + 1));

/* The places of something on a spring, frame by frame, from where it is and how fast it goes (px a ms) to where
   it rests. damping: 1 comes to rest without passing it, less swings a little past */
export function springPath(from, to, speed, damping) {
  const step = 1 / 240;
  const drag = 2 * damping * Math.sqrt(SPRING.stiffness * SPRING.mass);
  const path = [from];
  let x = from - to;
  let v = speed * 1000;
  for (let n = 1; n <= 240 && (Math.abs(x) > 0.2 || Math.abs(v) > 8); n += 1) {
    v += ((-SPRING.stiffness * x - drag * v) / SPRING.mass) * step;
    x += v * step;
    if (n % 4 === 0) path.push(to + x);
  }
  path.push(to);
  return path;
}

/* A row that is pulled left shows its Delete button, in the logbook and on My meals. The caller decides that a touch
   is a pull and then hands it over: begin, to, end. list: what scrolls the rows, which they are placed in. on:
     name(row)      what the row is called
     deleted(row)   its button was tapped, and the row is out of sight
   edge: how many px its words end before the row does */
export function createRowSwipe(list, on, { reduceMotion }, edge = 0) {
  let open = null; // the row whose Delete button shows: { row, button }
  let pull = null; // the pull going on: { row, button, x, from, at how far the row is pulled, wasOpen, trail }
  let isShutting = false; // this press only closed that row, so its click does nothing

  /* The Delete button stands at the row's right end, under the finger's way out. It and the row
     move together, so it comes in from the edge as the row makes room for it. */
  function buildDelete(row) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'food-row-delete';
    button.dataset.part = 'Food Row Delete Button';
    button.setAttribute('aria-label', `Delete ${on.name(row)}`);
    button.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.9 12.5h9.2L17.5 7M10.2 11v5M13.8 11v5" /></svg>';
    Object.assign(button.style, {
      top: `${row.offsetTop + 2}px`,
      left: `${row.offsetLeft + row.offsetWidth - DELETE_W - edge}px`,
      width: `${DELETE_W}px`,
      height: `${row.offsetHeight - 4}px`,
    });
    button.addEventListener('click', () => remove(row, button));
    list.append(button);
    return button;
  }

  // Pulled further than it needs, the button stays in the middle of the room the row has made
  const buttonAt = (x) => (x < -OPEN_PX ? (OPEN_PX + x) / 2 : OPEN_PX + x);
  const placeAt = (x) => [`translate3d(${x}px, 0, 0)`, `translate3d(${buttonAt(x)}px, 0, 0)`];

  function place({ row, button }, x) {
    [row.style.transform, button.style.transform] = placeAt(x);
  }

  // On a spring, from where the finger left them and as fast as it went. Opening swings a little past, closing doesn't
  function springTo({ row, button }, from, x, speed, done = () => {}) {
    place({ row, button }, x);
    if (reduceMotion() || !row.animate) {
      done();
      return;
    }
    const steps = springPath(from, x, speed, x < 0 ? 0.72 : 1).map(placeAt);
    const timing = { duration: (steps.length - 1) * FRAME_MS };
    button.animate({ transform: steps.map(([, b]) => b) }, timing);
    row.animate({ transform: steps.map(([a]) => a) }, timing).finished.then(done, done);
  }

  // Where a row is seen now, which may be on its way
  const seenAt = (row) => new DOMMatrix(getComputedStyle(row).transform).m41;

  function shut(from = open ? seenAt(open.row) : 0, speed = 0) {
    if (!open) return;
    const { row, button } = open;
    open = null;
    springTo({ row, button }, from, 0, speed, () => {
      button.remove();
      if (open?.row !== row) row.style.transform = '';
    });
  }

  function remove(row, button) {
    if (open?.button !== button) return;
    open = null;
    const done = () => {
      button.remove();
      on.deleted(row);
      row.style.transform = '';
    };
    const [from, to] = [seenAt(row), -row.offsetWidth - OPEN_PX].map((x) => `translate3d(${x}px, 0, 0)`);
    row.style.transform = to;
    button.style.opacity = '0';
    if (reduceMotion() || !row.animate) {
      done();
      return;
    }
    button.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120 });
    row.animate([{ transform: from }, { transform: to }], { duration: 200, easing: EASE }).finished.then(done, done);
  }

  // landed: { x, y, time } where the finger came down. x: from where the row follows it, so nothing jumps
  function begin(row, x, landed) {
    const wasOpen = open?.row === row;
    pull = { row, x, wasOpen, from: wasOpen ? seenAt(row) : 0, button: wasOpen ? open.button : buildDelete(row), trail: [landed] };
    for (const el of [row, pull.button]) el.getAnimations?.().forEach((a) => a instanceof CSSTransition || a.cancel()); // still on its way from the last swipe
    open = { row, button: pull.button };
    pull.at = pull.from;
  }

  function to(x, time) {
    const at = pull.from + x - pull.x;
    // Past the button, or back past its own place, it follows the finger less and less: there is nothing more to reach
    if (at < -OPEN_PX) pull.at = -OPEN_PX - rubber(-OPEN_PX - at);
    else pull.at = at > 0 ? rubber(at) : at;
    place(pull, pull.at);
    pull.trail = [...pull.trail.filter((p) => time - p.time < 80), { x, time }];
  }

  function end(cancelled, time) {
    const { at, wasOpen, trail } = pull;
    const [first, last] = [trail[0], trail.at(-1)];
    const isMoving = first && last.time > first.time && time - last.time < 80;
    const speed = isMoving ? (last.x - first.x) / (last.time - first.time) : 0;
    const isOpen = cancelled ? wasOpen : Math.abs(speed) > FLICK ? speed < 0 : at < -OPEN_PX / 2;
    // Where it is held back, the row goes slower than the finger
    const pace = at < -OPEN_PX || at > 0 ? speed * 0.3 : speed;
    if (isOpen) springTo(pull, at, -OPEN_PX, pace);
    else shut(at, pace);
    pull = null;
  }

  // While a Delete button shows, a press anywhere else closes that row. In the list it does nothing
  // more, unless it becomes a swipe.
  document.addEventListener('pointerdown', (e) => {
    if (open && !open.row.isConnected) open = null; // the list was drawn again
    isShutting = Boolean(open) && !open.button.contains(e.target);
    if (isShutting && !open.row.contains(e.target)) shut();
  }, { capture: true, passive: true });
  list.addEventListener('click', (e) => {
    if (!isShutting) return;
    isShutting = false;
    e.stopPropagation();
  }, true);

  return { begin, to, end, shut: () => shut(), isShutting: () => isShutting, isOpenAt: (row) => open?.row === row };
}

/* list: the scrolling list. on:
     canMove(row)                 false for rows that are not a food
     mealOf(row)                  the row of the meal that this food is in, or the row itself
     block(row)                   a row and those of the foods in it, from the top
     amount(row).start(x, y) / .move(x, y) / .end(save)
     carry(rows, held row)        makes the list ready for these foods to be dropped: { to(y), end() }, where
                                  to() follows the middle of the lifted row and end() answers where it lands, or null
     moved(rows, where | null, the lifted row's top)
     deleted(row)
     picked()                     the ids of the picked foods, or null while none are being picked
     pick(ids)                    picks these foods and no others
     name(row)                    the food's name
     claimed()                    a touch became one of these, so it is no longer a tap
     ended(isTapNext)             isTapNext: the finger's next tap comes right after and must count */
export function attachRowTouch(list, on, { reduceMotion }) {
  let touch = null; // { id, row, x, y, now the finger's place, state: 'wait' | 'amount' | 'swipe' | 'lift' | 'brush' | 'shut', timer, onAmount, onCircle, ... }

  // The list may have been drawn again while the finger waited: its row is then the new one for the
  // same food, and without one there is nothing left to hold
  function isRowThere() {
    if (!touch.row.isConnected) touch.row = [...list.querySelectorAll(ROW)].find((row) => row.dataset.id === touch.row.dataset.id);
    if (!touch.row) touch = null;
    return touch !== null;
  }

  const claim = (state) => {
    clearTimeout(touch.timer);
    touch.state = state;
    touch.row.setPointerCapture?.(touch.id);
    on.claimed();
  };

  function beginAmount() {
    if (!isRowThere()) return;
    claim('amount');
    touch.amount = on.amount(touch.row);
    touch.amount.start(touch.now.x, touch.now.y); // from here, so one that trembled while it held changes nothing
  }

  function beginSwipe(x) {
    if (!isRowThere()) return;
    claim('swipe');
    swipe.begin(touch.row, x, touch.landed);
  }

  /* A finger down the circles: the foods from where it started to where it is are all picked, or all
     let go if the first one was picked. Going back leaves the rest as they were. */
  function beginBrush() {
    if (!isRowThere()) return;
    claim('brush');
    touch.rows = [...list.querySelectorAll('.food-row[data-id]')].map((row) => {
      const { top, bottom } = row.getBoundingClientRect();
      return { id: row.dataset.id, top, bottom };
    });
    touch.before = on.picked();
    touch.isAdding = !touch.before.has(on.mealOf(touch.row).dataset.id);
  }

  function brush(y) {
    const [from, to] = [Math.min(y, touch.y), Math.max(y, touch.y)];
    const ids = new Set(touch.before);
    for (const { id, top, bottom } of touch.rows) {
      if (bottom < from || top > to) continue;
      if (touch.isAdding) ids.add(id);
      else ids.delete(id);
    }
    on.pick(ids);
  }

  function lift() {
    if (!isRowThere()) return;
    claim('lift');
    const picked = on.picked();
    const held = on.mealOf(touch.row);
    if (picked && !picked.has(held.dataset.id)) on.pick(new Set([...picked, held.dataset.id]));
    touch.rows = picked ? [...list.querySelectorAll('.food-row.is-picked')] : [held];
    const block = on.block(held);
    const box = held.getBoundingClientRect();
    const height = block.at(-1).getBoundingClientRect().bottom - box.top;
    const ghost = document.createElement('div');
    ghost.className = 'food-ghost';
    ghost.append(...block.map((row) => {
      const copy = row.cloneNode(true);
      copy.removeAttribute('data-part');
      copy.classList.remove('is-pressed', 'is-picked');
      return copy;
    }));
    if (touch.rows.length > 1) ghost.dataset.count = String(touch.rows.length);
    ghost.setAttribute('aria-hidden', 'true');
    Object.assign(ghost.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${height}px` });
    touch.ghost = ghost;
    document.body.append(ghost);
    void ghost.offsetWidth;
    ghost.classList.add('is-lifted');
    touch.middle = box.top + height / 2 - touch.y;
    touch.carry = on.carry(touch.rows, held);
  }

  function moveGhost(x, y) {
    // Up and down only, as a row in an iPhone list: it goes from one place in the list to another
    touch.ghost.style.transform = `translate3d(0, ${y - touch.y}px, 0)`;
    // The meals without food come up under a finger that has not moved yet: letting go there must change nothing
    touch.isCarried ||= Math.abs(y - touch.y) >= CARRY_PX;
    if (touch.isCarried) touch.carry.to(y + touch.middle);
  }

  function end(cancelled, time = 0) {
    if (!touch) return;
    clearTimeout(touch.timer);
    const t = touch;
    touch = null;
    if (t.state === 'shut') swipe.shut(); // the open row itself was touched
    if (t.state === 'wait' || t.state === 'shut') return;
    if (t.state === 'amount') t.amount.end(!cancelled);
    if (t.state === 'lift') {
      const { top } = t.ghost.getBoundingClientRect();
      const where = t.carry.end();
      t.ghost.remove();
      on.moved(t.rows, cancelled ? null : where, top);
    }
    if (t.state === 'swipe') swipe.end(cancelled, time);
    on.ended(t.state === 'swipe' || t.state === 'brush');
  }

  document.addEventListener('pointerdown', (e) => {
    if (touch && e.isPrimary) end(true); // a first finger comes down, so the one before has gone unheard
  }, { capture: true, passive: true });
  const swipe = createRowSwipe(list, on, { reduceMotion });
  list.addEventListener('pointerdown', (e) => {
    if (touch || !e.isPrimary || e.button !== 0) return;
    const row = e.target.closest(ROW);
    if (!row || !on.canMove(row)) return;
    const landed = { x: e.clientX, y: e.clientY, time: e.timeStamp };
    if (swipe.isShutting()) {
      touch = { id: e.pointerId, row, x: e.clientX, y: e.clientY, state: 'shut', landed };
      return;
    }
    const isPicking = on.picked() !== null;
    const onCircle = isPicking && e.clientX < row.getBoundingClientRect().left + CIRCLE_W;
    const onAmount = !isPicking && e.clientX >= row.querySelector('.food-amount').getBoundingClientRect().left - AMOUNT_ROOM;
    touch = { id: e.pointerId, row, x: e.clientX, y: e.clientY, now: landed, state: 'wait', isPicking, onAmount, onCircle, landed };
    touch.timer = setTimeout(onAmount ? beginAmount : lift, onAmount ? AMOUNT_HOLD_MS : LIFT_MS);
  });
  // Once a touch is one of these, the list must not scroll with it as well
  list.addEventListener('touchmove', (e) => {
    if (touch && (touch.onCircle || (touch.state !== 'wait' && touch.state !== 'shut')) && e.cancelable) e.preventDefault();
  }, { passive: false });
  list.addEventListener('pointermove', (e) => {
    if (!touch || e.pointerId !== touch.id) return;
    touch.now = { x: e.clientX, y: e.clientY };
    const dx = e.clientX - touch.x;
    const dy = e.clientY - touch.y;
    if (touch.state === 'wait' || touch.state === 'shut') {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < START_PX) return;
      const isUpright = Math.abs(dy) > Math.abs(dx);
      if (isUpright && touch.onCircle) beginBrush();
      else if (isUpright || touch.isPicking || (dx > 0 && !swipe.isOpenAt(touch.row))) {
        end(true); // a scroll, or sideways where there is nothing
        return;
      } else {
        beginSwipe(touch.x + Math.sign(dx) * START_PX);
      }
    }
    if (!touch) return;
    if (touch.state === 'brush') brush(e.clientY);
    if (touch.state === 'amount') touch.amount.move(e.clientX, e.clientY);
    if (touch.state === 'lift') moveGhost(e.clientX, e.clientY);
    if (touch.state === 'swipe') swipe.to(e.clientX, e.timeStamp);
  });
  // Heard on the whole window: when iOS cancels a touch that has not moved since it lifted a food, the
  // pointercancel goes to what lies under the finger, which may not be the list
  window.addEventListener('pointerup', (e) => {
    if (e.pointerId === touch?.id) end(false, e.timeStamp);
  }, true);
  window.addEventListener('pointercancel', (e) => {
    if (e.pointerId === touch?.id) end(true);
  }, true);
  // Nothing may stay held without a finger, so Scale going away ends it too
  window.addEventListener('blur', () => end(true));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) end(true);
  });
  list.addEventListener('contextmenu', (e) => {
    if (touch) e.preventDefault();
  });

  const isActive = () => touch !== null && touch.state !== 'wait' && touch.state !== 'shut';
  // A finger on a circle is about to pick, even before it has moved far enough to
  return { isActive, holdsFinger: () => isActive() || Boolean(touch?.onCircle), cancel: () => end(true) };
}
