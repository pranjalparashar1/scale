// The wheel for a weight, made as the iPhone's own wheel for a time is: whole kilograms on the left, hundredths on
// the right, which go round. iOS gives web pages its own wheel for dates and times only. Both columns are plain
// scrollers, so the phone does the moving, the glide and the stop on a row. day-menu.js opens it and keeps what it says.

export const WHEEL = { min: 20, max: 400 }; // kg
const TURNS = 5; // times the hundredths stand under each other, so that 99 is followed by 00
const REST_MS = 140; // without a scroll before a column counts as standing still
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';

// The two rows for a weight, and back
export function splitWeight(kg) {
  const hundredths = Math.round(kg * 100);
  return [Math.floor(hundredths / 100), hundredths % 100];
}

export const joinWeight = (whole, part) => Math.min(WHEEL.max, (whole * 100 + part) / 100);

// The row in the middle turn that shows the same as this one
export const middleRow = (row, count, turns) => (row % count) + count * Math.floor(turns / 2);

/* A column. count: how many different rows; turns: how often they repeat; say: what a row says */
function createColumn(el, { count, turns, say, moved }) {
  let row = 0; // the one in the middle
  let isHeld = false;
  let restTimer = 0;

  el.append(...Array.from({ length: count * turns }, (_, n) => {
    const line = document.createElement('span');
    line.textContent = say(n % count);
    return line;
  }));

  const rowHeight = () => el.firstElementChild.offsetHeight;

  function put(next) {
    row = next;
    el.scrollTop = row * rowHeight();
  }

  // Back to the middle turn, unseen, so that neither end is ever reached
  function rest() {
    clearTimeout(restTimer);
    if (turns === 1) return;
    restTimer = setTimeout(() => {
      const to = middleRow(row, count, turns);
      if (!isHeld && to !== row) put(to);
    }, REST_MS);
  }

  el.addEventListener('scroll', () => {
    const height = rowHeight();
    if (!height) return; // hidden
    rest();
    const at = Math.max(0, Math.min(count * turns - 1, Math.round(el.scrollTop / height)));
    if (at === row) return;
    row = at;
    moved();
  }, { passive: true });
  el.addEventListener('touchstart', () => { isHeld = true; }, { passive: true });
  for (const type of ['touchend', 'touchcancel']) {
    el.addEventListener(type, () => {
      isHeld = false;
      rest();
    }, { passive: true });
  }
  // A tap on a row brings it to the middle
  el.addEventListener('click', (e) => {
    const at = [...el.children].indexOf(e.target);
    if (at >= 0) el.scrollTo({ top: at * rowHeight(), behavior: 'smooth' });
  });
  el.addEventListener('keydown', (e) => {
    const by = { ArrowUp: 1, ArrowDown: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    const at = row + by;
    if (at < 0 || at >= count * turns) return;
    put(at);
    moved();
    rest();
  });

  return {
    read: () => row % count,
    show: (n) => put(middleRow(n, count, turns)),
    stop: () => clearTimeout(restTimer),
  };
}

/* root: the .weight-wheel element. changed(kg) is called as another row comes to the middle */
export function mountWeightWheel(root, { changed, reduceMotion }) {
  const [wholeEl, partEl] = root.querySelectorAll('.wheel-column');
  const line = root.querySelector('.wheel-line');
  let columns = null; // built when it is first opened
  let leaving = null; // its way out

  const read = () => joinWeight(WHEEL.min + columns[0].read(), columns[1].read());

  function tell() {
    const [whole, part] = splitWeight(read());
    wholeEl.setAttribute('aria-valuenow', String(whole));
    partEl.setAttribute('aria-valuenow', String(part));
  }

  function moved() {
    if (root.inert) return; // it glides on while it fades away
    tell();
    changed(read());
  }

  function show(kg) {
    const [whole, part] = splitWeight(kg);
    columns[0].show(whole - WHEEL.min);
    columns[1].show(part);
    tell();
  }

  return {
    root,
    show,
    // said: the line over it; place(): puts it where it belongs, once it has its size
    open(kg, said, place) {
      leaving?.cancel();
      root.hidden = false;
      root.inert = false;
      line.textContent = said;
      line.hidden = said === '';
      columns ??= [
        createColumn(wholeEl, { count: WHEEL.max - WHEEL.min + 1, turns: 1, say: (n) => String(WHEEL.min + n), moved }),
        createColumn(partEl, { count: 100, turns: TURNS, say: (n) => String(n).padStart(2, '0'), moved }),
      ];
      place();
      show(kg);
      wholeEl.focus({ preventScroll: true });
      if (reduceMotion()) return;
      root.animate([{ transform: 'scale(0.8)' }, { transform: 'none' }], { duration: 280, easing: EASE });
      root.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
    },
    close() {
      root.inert = true;
      for (const column of columns) column.stop();
      if (reduceMotion()) {
        root.hidden = true;
        return;
      }
      const anim = root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' });
      leaving = anim;
      anim.onfinish = () => {
        root.hidden = true;
        anim.cancel();
      };
    },
  };
}
