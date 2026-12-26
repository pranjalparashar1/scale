// The number pad in the menu of a day (day-menu.js). It knows what each number can be: the point and the
// colon come by themselves, a key that can't come next is dimmed, and a bedtime that is complete goes on
// to the waking time. So the iPhone's keyboard, which would cover half the menu, is never needed.
import { formatCalories } from './scale-core.js';

/* The rules, with no DOM. digits is what was typed so far, as text; last is the weight known so far, in kg. */

const isTwoDigitHour = (digits) => /^1[012]/.test(digits);

// 71.40 kg or 104.20 kg: nobody weighs 10 to 19, and 2 or 3 starts what is nearer to the last weight
const wholeDigits = (first, last) => (first === '1' || ('23'.includes(first) && last >= 150) ? 3 : 2);

export function canType(name, digits, last) {
  if (digits[0] === '0') return name === 'calories' && digits.length === 1;
  if (name === 'weight') return digits.length <= wholeDigits(digits[0], last) + 2;
  if (name === 'calories') return digits.length <= 4;
  if (digits.length === 1) return true;
  if (digits.length === 2) return isTwoDigitHour(digits) || digits[1] <= '5';
  if (digits.length === 3) return digits[1] <= '5' || (isTwoDigitHour(digits) && digits[2] <= '5');
  return digits.length === 4 && isTwoDigitHour(digits) && digits[2] <= '5';
}

export const isComplete = (name, digits, last) => digits !== '' && ![...'0123456789'].some((key) => canType(name, digits + key, last));

// What was typed as a value, and as it is shown. Going to bed is taken for the evening or the night and
// getting up for the morning or the early afternoon, unless isPm says otherwise.
export function readTyped(name, digits, last, isPm = null) {
  if (name === 'calories') return { value: Number(digits), text: `${formatCalories(Number(digits))} kcal`, half: '' };
  if (name === 'weight') {
    const whole = wholeDigits(digits[0], last);
    const text = digits.length > whole ? `${digits.slice(0, whole)}.${digits.slice(whole)}` : digits;
    return { value: Number(text), text: `${text} kg`, half: '' };
  }
  let [hour, minute, text] = [Number(digits), 0, digits];
  if (digits.length === 2 && !isTwoDigitHour(digits)) {
    [hour, minute, text] = [Number(digits[0]), Number(digits[1]) * 10, `${digits[0]}:${digits[1]}`];
  } else if (digits.length > 2) {
    const [hours, minutes] = [digits.slice(0, -2), digits.slice(-2)];
    [hour, minute, text] = [Number(hours), Number(minutes), `${hours}:${minutes}`];
  }
  const isLate = isPm ?? (name === 'bed' ? hour >= 6 && hour < 12 : hour === 12 || hour < 4);
  return { value: (hour % 12) * 60 + minute + (isLate ? 720 : 0), text, half: isLate ? 'PM' : 'AM' };
}

const KEYS = ['1', '2', '3', 'delete', '4', '5', '6', 'half', '7', '8', '9', 'next', '0'];
const DELETE_ICON = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5h10.5a1.5 1.5 0 0 1 1.5 1.5v11a1.5 1.5 0 0 1-1.5 1.5H9l-6-7zM11.5 9.5l5 5M16.5 9.5l-5 5" /></svg>';

/* box: the pad's empty element. on: value(name) the value shown now, last() the weight known so far,
   typed(name, value) with every key, moved() as it goes on to another number, saved() once the last one
   is complete, done() for Done. */
export function createNumberPad(box, on) {
  let names = [];
  let name = null; // the number being typed
  let digits = '';
  let isPm = null; // the half of the day, once the key for it was tapped
  let before = 0; // the value before the first key, which deleting them all brings back
  let isStarted = false;

  const keys = Object.fromEntries(KEYS.map((key) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.key = key;
    button.dataset.part = 'Number Pad Key';
    if (key === 'delete') {
      button.innerHTML = DELETE_ICON;
      button.setAttribute('aria-label', 'Delete');
    } else {
      button.textContent = key;
    }
    button.addEventListener('click', () => press(key));
    box.append(button);
    return [key, button];
  }));

  const isTime = () => name === 'bed' || name === 'wake';
  const isLast = () => name === names.at(-1);

  function render() {
    // The next digit after a complete number begins a new one
    const from = isComplete(name, digits, on.last()) ? '' : digits;
    for (const key of '0123456789') keys[key].disabled = !canType(name, from + key, on.last());
    const other = on.value(name) < 720 ? 'PM' : 'AM';
    keys.half.hidden = !isTime();
    keys.half.textContent = other;
    keys.half.setAttribute('aria-label', `Change to ${other}`);
    keys.delete.disabled = digits === '';
    keys.next.textContent = isLast() ? 'Done' : 'Next';
  }

  function start(which) {
    name = which;
    digits = '';
    isPm = null;
    before = on.value(name);
    render();
  }

  function goOn() {
    start(names[names.indexOf(name) + 1]);
    on.moved();
  }

  function put() {
    on.typed(name, digits ? readTyped(name, digits, on.last(), isPm).value : before);
    render();
  }

  function press(key) {
    if (!name || keys[key].disabled) return;
    if (key === 'next') {
      if (isLast()) on.done();
      else goOn();
      return;
    }
    if (key === 'half') {
      isPm = on.value(name) < 720;
      if (digits) put();
      else {
        on.typed(name, (on.value(name) + 720) % 1440);
        render();
      }
      return;
    }
    if (key === 'delete') {
      digits = digits.slice(0, -1);
      put();
      return;
    }
    digits = isComplete(name, digits, on.last()) ? key : digits + key;
    put();
    if (!isComplete(name, digits, on.last())) return;
    if (isLast()) on.saved();
    else goOn();
  }

  return {
    // Which numbers it types, one after the other, and which it starts with
    open(all, first = all[0]) {
      names = all;
      isStarted = true;
      start(first);
    },
    close() {
      isStarted = false;
      name = null;
    },
    isOpen: () => isStarted,
    name: () => name,
    // The number as typed so far, or null when nothing was
    typed: () => (name && digits ? readTyped(name, digits, on.last(), isPm) : null),
  };
}
