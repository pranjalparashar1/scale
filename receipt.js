// The day's food as a receipt, drawn on a canvas: to look at on its sheet, and as a picture to share or
// keep. Loaded only when it is asked for.

const SHARP = 3; // pixels of the picture for each px here
const PAPER_W = 340;
const MARGIN = 24; // black around the paper in the picture
const TILT = 2 * Math.PI / 180; // how far the paper leans to the left, as one torn off by hand
const PAD = 18; // from the paper's edge to its print
const TOP = 22;
const BOTTOM = 26;
const HEAD_H = 78;
const COLUMNS_H = 21; // the columns' names, over the foods
const MEAL_H = 21;
const MEAL_GAP = 4;
const ROW_H = 19;
const KCAL_W = 54; // the calories' column
const PROTEIN_W = 54; // and the protein's, when it is there
const PAPER = '#f4f1ea';
const INK = '#111111';
const INK_DIM = '#555555';
const RULE = '#999999';
const MONO = 'ui-monospace, "SF Mono", Menlo, monospace';
const UI = 'system-ui, -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';

const number = (n) => Math.round(n).toLocaleString('en-US');
const grams = (n) => `${Math.round(n)} g`;

// The torn edge: a whole number of bites, so both ends of the paper look alike
export function tornEdge(width, tooth = 12, radius = 5.5) {
  const count = Math.max(1, Math.round(width / tooth));
  const step = width / count;
  return { count, step, r: Math.min(radius, step / 2 - 0.5) };
}

// The room a leaning paper takes up
export function leaningBox(width, height, angle) {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  return { width: width * cos + height * sin, height: width * sin + height * cos };
}

// The longest start of a text that fits, with … where it was cut. measure gives a text's width.
export function cutText(text, width, measure) {
  if (measure(text) <= width) return text;
  let end = text.length;
  while (end > 0 && measure(`${text.slice(0, end).trimEnd()}…`) > width) end -= 1;
  return `${text.slice(0, end).trimEnd()}…`;
}

/* What the receipt says under its foods. With a column of its own, the day's protein is under that
   column, between the word and the calories, in place of on a line. */
export function receiptTotals({ total, target, protein, showProtein = false }) {
  return [
    showProtein ? ['Total', grams(protein), number(total)] : ['Total', `${number(total)} kcal`],
    ['Target', number(target)],
    [total > target ? 'Over' : 'Left', number(Math.abs(target - total))],
    ...(showProtein ? [] : [['Protein', grams(protein)]]),
  ];
}

function tracePaper(ctx, w, h) {
  const { count, step, r } = tornEdge(w);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, 0);
  ctx.lineTo(w, h);
  for (let i = count - 1; i >= 0; i -= 1) {
    const cx = (i + 0.5) * step;
    ctx.lineTo(cx + r, h);
    ctx.arc(cx, h, r, 0, Math.PI, true);
  }
  ctx.lineTo(0, h);
  ctx.closePath();
}

/* data: { date, groups: [{ name, kcal, protein, items: [{ name, amount, kcal, protein }] }], rest the calories typed in,
   total, target, protein, showProtein whether each food says its protein }. Returns the leaning paper on a canvas, with that much black around it,
   or none and as wide as its print is meant to be read, or as its place on the page. */
export function drawReceipt(data, margin = 0) {
  const totals = receiptTotals(data);
  const foodsH = data.groups.reduce((sum, group) => sum + MEAL_H + group.items.length * ROW_H, 0)
    + Math.max(0, data.groups.length - 1) * MEAL_GAP + (data.rest !== 0 ? ROW_H + 6 : 0);
  const paperH = TOP + HEAD_H + COLUMNS_H + foodsH + 20 + totals.length * ROW_H + BOTTOM;

  const canvas = document.createElement('canvas');
  const box = leaningBox(PAPER_W, paperH, TILT);
  const width = box.width + margin * 2;
  const height = box.height + margin * 2;
  canvas.width = Math.ceil(width * SHARP);
  canvas.height = Math.ceil(height * SHARP);
  canvas.style.width = `min(100%, ${width.toFixed(1)}px)`;
  const ctx = canvas.getContext('2d');
  ctx.scale(SHARP, SHARP);
  if (margin > 0) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, width + 1, height + 1);
  }
  // From here on, 0, 0 is the paper's own corner
  ctx.translate(width / 2, height / 2);
  ctx.rotate(-TILT);
  ctx.translate(-PAPER_W / 2, -paperH / 2);
  tracePaper(ctx, PAPER_W, paperH);
  ctx.fillStyle = PAPER;
  ctx.fill();

  const left = PAD;
  const right = PAPER_W - PAD;
  const middle = PAPER_W / 2;
  const amountRight = right - KCAL_W - (data.showProtein ? PROTEIN_W : 0);
  let y = TOP;

  const write = (text, x, align, font, color = INK) => {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
  };
  const rule = (width, color, dash) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    ctx.stroke();
  };

  // Scale's balance, its name and the day
  ctx.save();
  ctx.translate(middle - 15, y - 4);
  ctx.scale(30 / 26, 30 / 26);
  ctx.fillStyle = 'rgba(17, 17, 17, 0.5)';
  ctx.fill(new Path2D('M13 8 17.5 17h-9Z'));
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.roundRect(2, 6, 22, 2.4, 1.2);
  ctx.fill();
  ctx.restore();
  ctx.textBaseline = 'middle';
  y += 30;
  write('Scale', middle, 'center', `700 18px ${UI}`);
  y += 21;
  write(data.date, middle, 'center', `400 12px ${MONO}`, INK_DIM);
  y += 17;
  rule(1, RULE, [4, 3]);
  y = TOP + HEAD_H + 9;
  write('kcal', right, 'right', `400 11px ${MONO}`, INK_DIM);
  if (data.showProtein) {
    write('Food', left, 'left', `400 11px ${MONO}`, INK_DIM);
    write('Amount', amountRight, 'right', `400 11px ${MONO}`, INK_DIM);
    write('Protein', right - KCAL_W, 'right', `400 11px ${MONO}`, INK_DIM);
  }
  y = TOP + HEAD_H + COLUMNS_H;

  const row = (name, amount, kcal, protein) => {
    y += ROW_H / 2;
    write(number(kcal), right, 'right', `600 13px ${MONO}`);
    if (data.showProtein && protein !== undefined) write(grams(protein), right - KCAL_W, 'right', `400 13px ${MONO}`);
    let room = amountRight - left;
    if (amount) {
      write(amount, amountRight, 'right', `400 12px ${MONO}`, INK_DIM);
      room -= ctx.measureText(amount).width + (data.showProtein ? 5 : 10);
    }
    ctx.font = `400 13px ${MONO}`;
    write(cutText(name, room, (text) => ctx.measureText(text).width), left, 'left', `400 13px ${MONO}`);
    y += ROW_H / 2;
  };

  data.groups.forEach((group, n) => {
    if (n > 0) y += MEAL_GAP;
    y += MEAL_H / 2;
    write(group.name, left, 'left', `700 13px ${MONO}`);
    write(number(group.kcal), right, 'right', `700 13px ${MONO}`);
    if (data.showProtein) write(grams(group.protein), right - KCAL_W, 'right', `700 13px ${MONO}`);
    y += MEAL_H / 2;
    for (const item of group.items) row(item.name, item.amount, item.kcal, item.protein);
  });
  if (data.rest !== 0) {
    y += 6;
    row('Calories typed in', '', data.rest);
  }

  y += 10;
  rule(2, INK, []);
  y += 10;
  totals.forEach(([name, ...values], n) => {
    y += ROW_H / 2;
    const font = n > 0 ? `400 13px ${MONO}` : `700 ${data.showProtein ? 14 : 16}px ${MONO}`; // 14 keeps the two sums apart
    write(name, left, 'left', font);
    write(values.at(-1), right, 'right', font);
    if (values.length > 1) write(values[0], right - KCAL_W, 'right', font);
    y += ROW_H / 2;
  });

  return canvas;
}

/* The same receipt on black, as a PNG. Resolves with null if the phone can't make one. */
export function pictureOf(data) {
  return new Promise((resolve) => { drawReceipt(data, MARGIN).toBlob(resolve, 'image/png'); });
}
