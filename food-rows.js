// Touching a logged food in the logbook:
//   a tap opens it (a click, handled in food.js);
//   holding it anywhere right of its name, then sliding sideways, changes the amount;
//   pulling the row left shows its Delete button, which deletes it when tapped;
//   holding its name lifts it, to be dropped on another meal.
// While several foods are being picked, a tap picks one, a finger down the circles picks each food it
// passes, and holding a food lifts all the picked ones.
// Moving up or down before that scrolls the list natively. The rows scroll, so no haptic switch can lie over them.

const START_PX = 8; // movement that decides what a touch is
const AMOUNT_HOLD_MS = 250; // the same as on the grid
const LIFT_MS = 450;
const CIRCLE_W = 44; // from the row's left end, where a finger picks as it goes, as in styles.css
const NAME_ROOM = 8; // px after the last letter that still hold the name
const NAME_MIN = 44; // of a short name such as Egg, for a finger
const DELETE_W = 72; // the Delete button
const OPEN_PX = DELETE_W + 10; // how far left the row stands while it shows
const FLICK = 0.3; // px a ms: this fast opens or closes a row from anywhere
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';

/* list: the scrolling list. on:
     canMove(row)                 false for rows that are not a food
     amount(row).start(x, y) / .move(x, y) / .end(save)
     meals()                      the four places to drop on, in meal order, and shows them
     moved(rows, meal | null, held row, its top)
     deleted(row)
     picked()                     the ids of the picked foods, or null while none are being picked
     pick(ids)                    picks these foods and no others
     name(row)                    the food's name
     claimed()                    a touch became one of these, so it is no longer a tap
     ended(isTapNext)             isTapNext: the finger's next tap comes right after and must count */
export function attachRowTouch(list, on, { reduceMotion }) {
  let touch = null; // { id, row, x, y, now the finger's place, at how far the row is pulled, state: 'wait' | 'amount' | 'swipe' | 'lift' | 'brush' | 'shut', timer, onAmount, onCircle, ... }
  let open = null; // the row whose Delete button shows: { row, button }
  let isShutting = false; // this press only closed that row, so its click does nothing

  // The list may have been drawn again while the finger waited: its row is then the new one for the
  // same food, and without one there is nothing left to hold
  function isRowThere() {
    if (!touch.row.isConnected) touch.row = [...list.querySelectorAll('.food-row')].find((row) => row.dataset.id === touch.row.dataset.id);
    if (!touch.row) touch = null;
    return touch !== null;
  }

  // The name takes only as much as its letters do, and all the rest of the row is the amount's
  function isOnName(row, x) {
    const name = row.querySelector('.food-name');
    const letters = document.createRange();
    letters.selectNodeContents(name);
    const end = Math.min(letters.getBoundingClientRect().right, name.getBoundingClientRect().right);
    return x < Math.max(end + NAME_ROOM, row.getBoundingClientRect().left + NAME_MIN);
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
      left: `${row.offsetLeft + row.offsetWidth - DELETE_W}px`,
      width: `${DELETE_W}px`,
      height: `${row.offsetHeight - 4}px`,
    });
    button.addEventListener('click', () => remove(row, button));
    list.append(button);
    return button;
  }

  const placeAt = (x) => [`translate3d(${x}px, 0, 0)`, `translate3d(${OPEN_PX + x}px, 0, 0)`];

  function place({ row, button }, x) {
    [row.style.transform, button.style.transform] = placeAt(x);
  }

  // From where the finger left them, or from rest
  function slideTo({ row, button }, from, x, duration, done = () => {}) {
    place({ row, button }, x);
    if (reduceMotion() || !row.animate) {
      done();
      return;
    }
    const [a, b] = placeAt(from);
    const [c, d] = placeAt(x);
    const timing = { duration, easing: EASE };
    button.animate([{ transform: b }, { transform: d }], timing);
    row.animate([{ transform: a }, { transform: c }], timing).finished.then(done, done);
  }

  function shut(from = -OPEN_PX) {
    if (!open) return;
    const { row, button } = open;
    open = null;
    slideTo({ row, button }, from, 0, 260, () => {
      button.remove();
      if (open?.row !== row && touch?.row !== row) row.style.transform = '';
    });
  }

  function remove(row, button) {
    if (open?.button !== button) return;
    open = null;
    slideTo({ row, button }, -OPEN_PX, -row.offsetWidth - OPEN_PX, 200, () => {
      button.remove();
      on.deleted(row);
      row.style.transform = '';
    });
  }

  function beginSwipe() {
    if (!isRowThere()) return;
    claim('swipe');
    touch.row.getAnimations?.().forEach((a) => a.cancel()); // still on its way from the last swipe
    touch.from = open?.row === touch.row ? -OPEN_PX : 0;
    touch.button = open?.row === touch.row ? open.button : buildDelete(touch.row);
    open = { row: touch.row, button: touch.button };
    touch.at = touch.from;
    touch.trail = [touch.landed];
  }

  function swipeTo(x, time) {
    const to = Math.min(0, touch.from + x - touch.x);
    // Past the button it follows the finger less and less: there is nothing more to reach
    touch.at = to < -OPEN_PX ? -OPEN_PX + (to + OPEN_PX) * 0.2 : to;
    place(touch, touch.at);
    touch.trail = [...touch.trail.filter((p) => time - p.time < 80), { x, time }];
  }

  function endSwipe(t, cancelled, time) {
    const [first, last] = [t.trail[0], t.trail.at(-1)];
    const isMoving = first && last.time > first.time && time - last.time < 80;
    const speed = isMoving ? (last.x - first.x) / (last.time - first.time) : 0;
    const isOpen = cancelled ? t.from < 0 : Math.abs(speed) > FLICK ? speed < 0 : t.at < -OPEN_PX / 2;
    if (isOpen) slideTo(t, t.at, -OPEN_PX, 260);
    else shut(t.at);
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
    touch.isAdding = !touch.before.has(touch.row.dataset.id);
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
    if (picked && !picked.has(touch.row.dataset.id)) on.pick(new Set([...picked, touch.row.dataset.id]));
    touch.rows = picked ? [...list.querySelectorAll('.food-row.is-picked')] : [touch.row];
    const box = touch.row.getBoundingClientRect();
    const ghost = touch.row.cloneNode(true);
    ghost.removeAttribute('data-part');
    ghost.classList.remove('is-pressed');
    ghost.classList.add('food-ghost');
    if (touch.rows.length > 1) ghost.dataset.count = String(touch.rows.length);
    ghost.setAttribute('aria-hidden', 'true');
    Object.assign(ghost.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
    touch.ghost = ghost;
    touch.top = box.top;
    touch.meals = on.meals();
    document.body.append(ghost);
    void ghost.offsetWidth;
    ghost.classList.add('is-lifted');
    touch.rows.forEach((row) => row.classList.add('is-away'));
    moveGhost(touch.x, touch.y);
  }

  function moveGhost(x, y) {
    touch.dy = Math.max(y - touch.y, -touch.top);
    touch.ghost.style.transform = `translate3d(${(x - touch.x) * 0.1}px, ${touch.dy}px, 0)`;
    // The places come up under a finger that has not moved yet: letting go there must change nothing
    touch.isCarried ||= Math.hypot(x - touch.x, y - touch.y) >= START_PX;
    touch.over = null;
    touch.meals.forEach((el, meal) => {
      const r = el.getBoundingClientRect();
      const isOver = touch.isCarried && x >= r.left - 4 && x < r.right + 4 && y >= r.top - 4 && y < r.bottom + 4 && touch.over === null;
      if (isOver) touch.over = meal;
      el.classList.toggle('is-drop', isOver);
    });
  }

  function end(cancelled, time = 0) {
    if (!touch) return;
    clearTimeout(touch.timer);
    const t = touch;
    touch = null;
    if (t.state === 'shut') shut(); // the open row itself was touched
    if (t.state === 'wait' || t.state === 'shut') return;
    if (t.state === 'amount') t.amount.end(!cancelled);
    if (t.state === 'lift') {
      t.ghost.remove();
      t.rows.forEach((row) => row.classList.remove('is-away'));
      t.meals.forEach((el) => el.classList.remove('is-drop'));
      on.moved(t.rows, cancelled ? null : t.over, t.row, t.top + t.dy);
    }
    if (t.state === 'swipe') endSwipe(t, cancelled, time);
    on.ended(t.state === 'swipe' || t.state === 'brush');
  }

  // While a Delete button shows, a press anywhere else closes that row. In the list it does nothing
  // more, unless it becomes a swipe.
  document.addEventListener('pointerdown', (e) => {
    if (touch && e.isPrimary) end(true); // a first finger comes down, so the one before has gone unheard
    if (open && !open.row.isConnected) open = null; // the list was drawn again
    isShutting = Boolean(open) && !open.button.contains(e.target);
    if (isShutting && open.row !== e.target.closest('.food-row')) shut();
  }, { capture: true, passive: true });
  list.addEventListener('click', (e) => {
    if (!isShutting) return;
    isShutting = false;
    e.stopPropagation();
  }, true);
  list.addEventListener('pointerdown', (e) => {
    if (touch || !e.isPrimary || e.button !== 0) return;
    const row = e.target.closest('.food-row');
    if (!row || !on.canMove(row)) return;
    const landed = { x: e.clientX, y: e.clientY, time: e.timeStamp };
    if (isShutting) {
      touch = { id: e.pointerId, row, x: e.clientX, y: e.clientY, state: 'shut', landed };
      return;
    }
    const isPicking = on.picked() !== null;
    const onCircle = isPicking && e.clientX < row.getBoundingClientRect().left + CIRCLE_W;
    const onAmount = !isPicking && !isOnName(row, e.clientX);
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
      else if (isUpright || touch.isPicking || (dx > 0 && open?.row !== touch.row)) {
        end(true); // a scroll, or sideways where there is nothing
        return;
      } else {
        touch.x += Math.sign(dx) * START_PX; // it starts from here, so nothing jumps
        beginSwipe();
      }
    }
    if (!touch) return;
    if (touch.state === 'brush') brush(e.clientY);
    if (touch.state === 'amount') touch.amount.move(e.clientX, e.clientY);
    if (touch.state === 'lift') moveGhost(e.clientX, e.clientY);
    if (touch.state === 'swipe') swipeTo(e.clientX, e.timeStamp);
  });
  // Heard on the whole window: when iOS cancels a touch that has not moved since it lifted a food, the
  // pointercancel goes to what lies under the finger, and that is the meals, not the list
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
