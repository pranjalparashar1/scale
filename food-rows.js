// Touching a logged food, in the food card and on the Add food screen:
//   a tap opens it (a click, handled in food.js);
//   sliding its amount sideways, or holding the amount, changes the amount;
//   pulling the row left past a third of its width deletes it;
//   holding the row picks it up, to be dropped on another meal.
// Moving up or down scrolls the list natively. The rows scroll, so no haptic switch can lie over them.

const START_PX = 8; // movement that decides what a touch is
const AMOUNT_HOLD_MS = 250; // the same as on the grid
const LIFT_MS = 450;
export const DELETE_AT = 0.35; // of the row's width
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';

/* list: the scrolling list. on:
     canMove(row)                 false for rows that are not a food
     amount(row).start() / .move(dx) / .end(save)
     meals()                      the four places to drop on, in meal order, and shows them
     ceiling()                    the highest the held row may go
     moved(row, meal | null, rowTop)
     deleted(row)
     claimed()                    a touch became one of these, so it is no longer a tap
     ended() */
export function attachRowTouch(list, on, { reduceMotion }) {
  let touch = null; // { id, row, x, y, state: 'wait' | 'amount' | 'delete' | 'lift', timer, onAmount, ... }

  const claim = (state) => {
    clearTimeout(touch.timer);
    touch.state = state;
    touch.row.setPointerCapture?.(touch.id);
    on.claimed();
  };

  function beginAmount() {
    claim('amount');
    touch.amount = on.amount(touch.row);
    touch.amount.start();
  }

  function beginDelete() {
    claim('delete');
    touch.width = touch.row.offsetWidth;
    touch.label = document.createElement('span');
    touch.label.className = 'food-row-delete';
    touch.label.textContent = 'Delete';
    touch.row.append(touch.label);
  }

  function lift() {
    claim('lift');
    const box = touch.row.getBoundingClientRect();
    const ghost = touch.row.cloneNode(true);
    ghost.removeAttribute('data-part');
    ghost.classList.remove('is-pressed');
    ghost.classList.add('food-ghost');
    ghost.setAttribute('aria-hidden', 'true');
    Object.assign(ghost.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
    touch.ghost = ghost;
    touch.top = box.top;
    touch.meals = on.meals();
    document.body.append(ghost);
    void ghost.offsetWidth;
    ghost.classList.add('is-lifted');
    touch.row.classList.add('is-away');
    moveGhost(touch.x, touch.y);
  }

  function moveGhost(x, y) {
    // It stops under places it would hide, such as the meal tabs, while the finger goes on
    touch.dy = Math.max(y - touch.y, on.ceiling() - touch.top);
    touch.ghost.style.transform = `translate3d(${(x - touch.x) * 0.1}px, ${touch.dy}px, 0)`;
    touch.over = null;
    touch.meals.forEach((el, meal) => {
      const r = el.getBoundingClientRect();
      const isOver = x >= r.left - 4 && x < r.right + 4 && y >= r.top - 4 && y < r.bottom + 4 && touch.over === null;
      if (isOver) touch.over = meal;
      el.classList.toggle('is-drop', isOver);
    });
  }

  function end(cancelled) {
    if (!touch) return;
    clearTimeout(touch.timer);
    const t = touch;
    touch = null;
    if (t.state === 'wait') return;
    if (t.state === 'amount') t.amount.end(!cancelled);
    if (t.state === 'lift') {
      t.ghost.remove();
      t.row.classList.remove('is-away');
      t.meals.forEach((el) => el.classList.remove('is-drop'));
      on.moved(t.row, cancelled ? null : t.over, t.top + t.dy);
    }
    if (t.state === 'delete') {
      const from = t.row.style.transform;
      const isGone = !cancelled && t.row.classList.contains('is-going');
      const to = isGone ? `translate3d(${-t.width - 90}px, 0, 0)` : 'none';
      const done = () => {
        if (isGone) on.deleted(t.row);
        t.row.style.transform = '';
        t.row.classList.remove('is-going');
        t.label.remove();
      };
      if (reduceMotion() || !t.row.animate) done();
      else {
        t.row.style.transform = isGone ? to : '';
        t.row.animate([{ transform: from || 'none' }, { transform: to }], { duration: isGone ? 160 : 240, easing: EASE }).finished.then(done, done);
      }
    }
    on.ended();
  }

  list.addEventListener('pointerdown', (e) => {
    if (touch || !e.isPrimary || e.button !== 0) return;
    const row = e.target.closest('.food-row');
    if (!row || !on.canMove(row)) return;
    // The amount and a little around it, so a thumb finds it; the kcal on its right pulls the row
    const chip = row.querySelector('.food-amount').getBoundingClientRect();
    const onAmount = e.clientX >= chip.left - 12 && e.clientX <= chip.right + 6;
    touch = { id: e.pointerId, row, x: e.clientX, y: e.clientY, state: 'wait', onAmount };
    touch.timer = setTimeout(onAmount ? beginAmount : lift, onAmount ? AMOUNT_HOLD_MS : LIFT_MS);
  });
  // Once a touch is one of these, the list must not scroll with it as well
  list.addEventListener('touchmove', (e) => {
    if (touch && touch.state !== 'wait' && e.cancelable) e.preventDefault();
  }, { passive: false });
  list.addEventListener('pointermove', (e) => {
    if (!touch || e.pointerId !== touch.id) return;
    const dx = e.clientX - touch.x;
    const dy = e.clientY - touch.y;
    if (touch.state === 'wait') {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < START_PX) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        end(true); // a scroll
        return;
      }
      if (touch.onAmount) {
        touch.x += Math.sign(dx) * START_PX; // the first step still takes a full step of the finger
        beginAmount();
      } else beginDelete();
    }
    if (touch.state === 'amount') touch.amount.move(e.clientX - touch.x);
    if (touch.state === 'lift') moveGhost(e.clientX, e.clientY);
    if (touch.state === 'delete') {
      const x = Math.min(0, e.clientX - touch.x);
      touch.row.style.transform = `translate3d(${x}px, 0, 0)`;
      touch.row.classList.toggle('is-going', -x > touch.width * DELETE_AT);
    }
  });
  list.addEventListener('pointerup', (e) => {
    if (e.pointerId === touch?.id) end(false);
  });
  list.addEventListener('pointercancel', (e) => {
    if (e.pointerId === touch?.id) end(true);
  });
  list.addEventListener('contextmenu', (e) => {
    if (touch) e.preventDefault();
  });

  return { isActive: () => touch !== null && touch.state !== 'wait', cancel: () => end(true) };
}
