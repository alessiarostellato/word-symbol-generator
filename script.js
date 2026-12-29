const colorBox = document.getElementById("colorBox");
const svg = document.getElementById("symbolCanvas");
const input = document.getElementById("wordInput");
const baseColorInput = document.getElementById("baseColorInput");
const baseColorPreview = document.getElementById("baseColorPreview");
const paletteGrid = document.getElementById("paletteGrid");
const pngBtn = document.getElementById("pngBtn");
const svgBtn = document.getElementById("svgBtn");
const themeBtn = document.getElementById("themeBtn");
const expandBtn = document.getElementById("expandBtn");
const gridBtn = document.getElementById("gridBtn");
const symbolCard = document.getElementById("symbolCard");
const contrastNote = document.getElementById("contrastNote");
const contrastMode = document.getElementById("contrastMode");
const contrastText = document.getElementById("contrastText");
const hueKnob = document.getElementById("hueKnob");
const hueTrack = document.querySelector(".hue-track");

const SVG_NS = "http://www.w3.org/2000/svg";
const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

const positions = [
  [0, 0], [1, 0], [2, 0], [3, 0],
  [0.5, 1], [1.5, 1], [2.5, 1], [3.5, 1],
  [0, 2], [1, 2], [2, 2], [3, 2],
  [0.5, 3], [1.5, 3], [2.5, 3], [3.5, 3],
  [0, 4], [1, 4], [2, 4], [3, 4],
  [0.5, 5], [1.5, 5], [2.5, 5], [3.5, 5],
  [1, 6], [2, 6]
];

const startX = 240;
const startY = 90;
const spacingX = 120;
const spacingY = 70;
const SYMBOL_BASE_RADIUS = 8;
const MAX_SAVED_COLORS = 7;
const DEFAULT_HEX = "#4F46FF";

// Area visibile del disegno. Su mobile è ritagliata attorno alla griglia,
// così griglia e simbolo sono grandi, con un po' di margine ai lati.
// Entrambe hanno lo stesso centro (450, 300), usato da centerSymbol().
const DESKTOP_VIEWBOX = "0 0 900 600";
const MOBILE_VIEWBOX = "180 50 540 500";
const mobileQuery = window.matchMedia("(max-width: 720px)");

const gridLayer = document.createElementNS(SVG_NS, "g");
const symbolLayer = document.createElementNS(SVG_NS, "g");
gridLayer.classList.add("grid-layer");
symbolLayer.classList.add("symbol-layer");
svg.appendChild(gridLayer);
svg.appendChild(symbolLayer);

let darkPreview = false;
let expandedPreview = false;
let showGrid = false;
let hueDragging = false;
let boxDragging = false;
let hueMoved = false;
let boxMoved = false;

let currentH = 242;
let currentS = 72;
let currentV = 100;
let currentColor = DEFAULT_HEX;

let savedColors = [
  DEFAULT_HEX,
  null,
  null,
  null,
  null,
  null,
  null
];

let activeSavedIndex = 0;

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function normalizeWord(text) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z]/g, "");
}

function normalizeHex(hex) {
  const clean = hex.trim().replace(/^#/, "");
  if (!/^([0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})$/.test(clean)) return null;

  const normalized = clean.length === 3
    ? clean.split("").map(c => c + c).join("")
    : clean;

  return `#${normalized.toUpperCase()}`;
}

function hexToRgb(hex) {
  const normalized = normalizeHex(hex);
  if (!normalized) return null;

  const value = parseInt(normalized.slice(1), 16);
  return {
    r: (value >> 16) & 255,
    g: (value >> 8) & 255,
    b: value & 255
  };
}

function rgbToHex(r, g, b) {
  return "#" + [r, g, b]
    .map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
}

function rgbToHsv(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const v = max;

  let h = 0;
  let s = max === 0 ? 0 : d / max;

  if (d !== 0) {
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
    }
    h *= 60;
  }

  return { h, s: s * 100, v: v * 100 };
}

function hsvToRgb(h, s, v) {
  h = ((h % 360) + 360) % 360;
  s /= 100;
  v /= 100;

  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;

  let r = 0;
  let g = 0;
  let b = 0;

  if (h < 60) {
    r = c; g = x; b = 0;
  } else if (h < 120) {
    r = x; g = c; b = 0;
  } else if (h < 180) {
    r = 0; g = c; b = x;
  } else if (h < 240) {
    r = 0; g = x; b = c;
  } else if (h < 300) {
    r = x; g = 0; b = c;
  } else {
    r = c; g = 0; b = x;
  }

  return {
    r: (r + m) * 255,
    g: (g + m) * 255,
    b: (b + m) * 255
  };
}

function hsvToHex(h, s, v) {
  const rgb = hsvToRgb(h, s, v);
  return rgbToHex(rgb.r, rgb.g, rgb.b);
}

function hexToHsv(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb) return null;
  return rgbToHsv(rgb.r, rgb.g, rgb.b);
}

function getLetterPosition(letter) {
  const index = letters.indexOf(letter);
  if (index === -1) return null;

  const [gx, gy] = positions[index];
  return {
    x: startX + gx * spacingX,
    y: startY + gy * spacingY
  };
}

function clearSymbol() {
  symbolLayer.innerHTML = "";
  symbolLayer.removeAttribute("transform");
}

function drawLine(x1, y1, x2, y2) {
  const line = document.createElementNS(SVG_NS, "line");
  line.setAttribute("x1", x1);
  line.setAttribute("y1", y1);
  line.setAttribute("x2", x2);
  line.setAttribute("y2", y2);
  line.setAttribute("stroke", "#8A8F98");
  line.setAttribute("stroke-width", "2");
  line.setAttribute("stroke-linecap", "round");
  symbolLayer.appendChild(line);
}

function drawNode(x, y, radius, color, opacity) {
  const circle = document.createElementNS(SVG_NS, "circle");
  circle.setAttribute("cx", x);
  circle.setAttribute("cy", y);
  circle.setAttribute("r", radius);
  circle.setAttribute("fill", color);
  circle.setAttribute("fill-opacity", opacity);
  symbolLayer.appendChild(circle);
}

function centerSymbol() {
  const bbox = symbolLayer.getBBox();
  if (!bbox.width || !bbox.height) {
    symbolLayer.removeAttribute("transform");
    return;
  }

  const svgWidth = 900;
  const svgHeight = 600;
  const offsetX = (svgWidth - bbox.width) / 2 - bbox.x;
  const offsetY = (svgHeight - bbox.height) / 2 - bbox.y;
  symbolLayer.setAttribute("transform", `translate(${offsetX}, ${offsetY})`);
}

function drawGrid() {
  gridLayer.innerHTML = "";

  letters.forEach((letter) => {
    const pos = getLetterPosition(letter);
    if (!pos) return;

    const circle = document.createElementNS(SVG_NS, "circle");
    circle.setAttribute("cx", pos.x);
    circle.setAttribute("cy", pos.y);
    circle.setAttribute("r", 9);
    circle.setAttribute("fill", darkPreview ? "#24262B" : "#F5F5F5");
    circle.setAttribute("stroke", darkPreview ? "#3B3E46" : "#D9D9D9");
    circle.setAttribute("stroke-width", "1.5");
    gridLayer.appendChild(circle);

    const text = document.createElementNS(SVG_NS, "text");
    text.setAttribute("x", pos.x);
    text.setAttribute("y", pos.y + 28);
    text.setAttribute("text-anchor", "middle");
    text.setAttribute("font-size", "12");
    text.setAttribute("font-family", "Montserrat, sans-serif");
    text.setAttribute("font-weight", "500");
    text.setAttribute("fill", darkPreview ? "#7F8792" : "#B9BEC8");
    text.setAttribute("pointer-events", "none");
    text.textContent = letter;

    gridLayer.appendChild(text);
  });
}

function parseWord(word) {
  const cleanWord = normalizeWord(word);
  const counts = {};
  const uniqueLetters = [];

  for (const letter of cleanWord) {
    counts[letter] = (counts[letter] || 0) + 1;
    if (!uniqueLetters.includes(letter)) uniqueLetters.push(letter);
  }

  return { counts, uniqueLetters };
}

function updateHueKnob() {
  hueKnob.style.left = `${clamp((currentH / 360) * 100, 0, 100)}%`;
}

function updateColorBox() {
  colorBox.style.background = `
    linear-gradient(to top, rgba(0,0,0,.98), rgba(0,0,0,0)),
    linear-gradient(to right, #ffffff, hsl(${currentH}, 100%, 50%))
  `;
  colorBox.style.setProperty("--cursor-x", `${clamp(currentS, 0, 100)}%`);
  colorBox.style.setProperty("--cursor-y", `${clamp(100 - currentV, 0, 100)}%`);
  colorBox.style.setProperty("--cursor-color", hsvToHex(currentH, currentS, currentV));
}

function saveColor(hex) {
  const normalized = normalizeHex(hex);
  if (!normalized) return;

  savedColors = [
    normalized,
    ...savedColors.filter(c => c && c !== normalized)
  ].slice(0, MAX_SAVED_COLORS);

  activeSavedIndex = 0;
}

function applyHexColor(hex, { save = true } = {}) {
  const normalized = normalizeHex(hex);
  if (!normalized) return false;

  const hsv = hexToHsv(normalized);
  if (!hsv) return false;

  currentColor = normalized;
  currentH = hsv.h;
  currentS = hsv.s;
  currentV = hsv.v;

  baseColorInput.value = normalized;
  baseColorPreview.style.background = normalized;

  updateHueKnob();
  updateColorBox();

  if (save) saveColor(normalized);
  renderPalette();
  updateSymbol();
  return true;
}

function setHueFromClientX(clientX, commit = false) {
  if (!hueTrack) return;

  const rect = hueTrack.getBoundingClientRect();
  const pct = clamp((clientX - rect.left) / rect.width, 0, 1);

  currentH = pct * 360;
  currentColor = hsvToHex(currentH, currentS, currentV);
  baseColorInput.value = currentColor;
  baseColorPreview.style.background = currentColor;

  updateHueKnob();
  updateColorBox();
  updateSymbol();

  if (commit) {
    saveColor(currentColor);
    renderPalette();
  }
}

function setColorBoxFromClient(clientX, clientY, commit = false) {
  const rect = colorBox.getBoundingClientRect();
  const x = clamp((clientX - rect.left) / rect.width, 0, 1);
  const y = clamp((clientY - rect.top) / rect.height, 0, 1);

  currentS = clamp(x * 100, 0, 100);
  currentV = clamp(100 - (y * 100), 0, 100);
  currentColor = hsvToHex(currentH, currentS, currentV);

  baseColorInput.value = currentColor;
  baseColorPreview.style.background = currentColor;

  updateColorBox();
  updateSymbol();

  if (commit) {
    saveColor(currentColor);
    renderPalette();
  }
}

function renderPalette() {
  paletteGrid.innerHTML = "";

  for (let i = 0; i < MAX_SAVED_COLORS; i++) {
    const color = savedColors[i];
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "palette-swatch";

    if (color) {
      btn.style.background = color;
      if (i === activeSavedIndex) btn.classList.add("is-active");
      btn.title = color;
      btn.addEventListener("click", () => {
        activeSavedIndex = i;
        applyHexColor(color, { save: false });
      });
    } else {
      btn.classList.add("is-empty");
      btn.disabled = true;
      btn.title = "Empty slot";
    }

    paletteGrid.appendChild(btn);
  }

  baseColorPreview.style.background = currentColor;
  updateHueKnob();
  updateColorBox();
}

function renderSymbol() {
  clearSymbol();

  const { counts, uniqueLetters } = parseWord(input.value);
  const color = currentColor;

  // La frase iniziale si vede solo finché non c'è un simbolo
  symbolCard.classList.toggle("has-symbol", uniqueLetters.length > 0);

  for (let i = 0; i < uniqueLetters.length; i++) {
    for (let j = 0; j < i; j++) {
      const p1 = getLetterPosition(uniqueLetters[j]);
      const p2 = getLetterPosition(uniqueLetters[i]);
      if (!p1 || !p2) continue;
      drawLine(p1.x, p1.y, p2.x, p2.y);
    }
  }

  uniqueLetters.forEach((letter) => {
    const pos = getLetterPosition(letter);
    if (!pos) return;

    const count = counts[letter] || 1;
    const radiusMap = {
      1: SYMBOL_BASE_RADIUS,
      2: SYMBOL_BASE_RADIUS + 6,
      3: SYMBOL_BASE_RADIUS + 10,
      4: SYMBOL_BASE_RADIUS + 13
    };
    const opacityMap = {
      1: 1,
      2: 0.68,
      3: 0.46,
      4: 0.32
    };

    const radius = radiusMap[Math.min(count, 4)];
    const opacity = opacityMap[Math.min(count, 4)];

    drawNode(pos.x, pos.y, radius, color, opacity);
  });

  if (!showGrid) {
    centerSymbol();
  }
}

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map(i => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(hexA, hexB) {
  const a = luminance(hexA);
  const b = luminance(hexB);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

// Avviso: quanto si vede il colore scelto sullo sfondo attivo.
// Gli sfondi sono gli stessi di .symbol-card in style.css
function updateContrastNote() {
  const ratio = contrastRatio(currentColor, darkPreview ? "#101114" : "#FFFFFF");
  const level = ratio >= 4.5 ? "good" : ratio >= 3 ? "ok" : "bad";
  const mode = darkPreview ? "Dark mode" : "Light mode";
  const text = { good: "Easy to see", ok: "Acceptable", bad: "Hard to see" }[level];

  contrastNote.dataset.level = level;
  if (contrastMode.textContent !== mode) contrastMode.textContent = mode;
  if (contrastText.textContent !== text) contrastText.textContent = text;
}

function updateSymbol() {
  renderSymbol();
  updateContrastNote();
}

function exportSvg() {
  const clone = document.createElementNS(SVG_NS, "svg");
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("viewBox", "0 0 900 600");
  clone.setAttribute("width", "900");
  clone.setAttribute("height", "600");
  clone.appendChild(symbolLayer.cloneNode(true));

  const source = new XMLSerializer().serializeToString(clone);
  const blob = new Blob([source], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  const fileName = input.value.trim() ? normalizeWord(input.value).toLowerCase() : "symbol";
  link.href = url;
  link.download = `${fileName}.svg`;
  link.click();

  URL.revokeObjectURL(url);
}

function exportPng() {
  const clone = document.createElementNS(SVG_NS, "svg");
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("viewBox", "0 0 900 600");
  clone.setAttribute("width", "1800");
  clone.setAttribute("height", "1200");
  clone.appendChild(symbolLayer.cloneNode(true));

  const source = new XMLSerializer().serializeToString(clone);
  const blob = new Blob([source], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  const img = new Image();
  img.onload = function () {
    const canvas = document.createElement("canvas");
    canvas.width = 1800;
    canvas.height = 1200;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);
    URL.revokeObjectURL(url);

    const link = document.createElement("a");
    const fileName = input.value.trim() ? normalizeWord(input.value).toLowerCase() : "symbol";
    link.download = `${fileName}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };
  img.src = url;
}

function updateViewBox() {
  svg.setAttribute("viewBox", mobileQuery.matches ? MOBILE_VIEWBOX : DESKTOP_VIEWBOX);
}

function toggleDarkPreview() {
  darkPreview = !darkPreview;
  symbolCard.classList.toggle("is-dark", darkPreview);
  themeBtn.setAttribute("aria-pressed", darkPreview);
  drawGrid();
  updateContrastNote();
}

function toggleExpanded() {
  expandedPreview = !expandedPreview;
  symbolCard.classList.toggle("is-expanded", expandedPreview);
  expandBtn.setAttribute("aria-pressed", expandedPreview);
  document.body.style.overflow = expandedPreview ? "hidden" : "";
}

function toggleGrid() {
  showGrid = !showGrid;
  svg.classList.toggle("show-grid", showGrid);
  gridBtn.setAttribute("aria-pressed", showGrid);
  drawGrid();
  updateSymbol();
}

input.addEventListener("input", updateSymbol);

baseColorInput.addEventListener("input", () => {
  const raw = baseColorInput.value.trim();
  if (!/^#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})$/.test(raw)) return;
  applyHexColor(raw, { save: false });
});

baseColorInput.addEventListener("change", () => {
  const value = normalizeHex(baseColorInput.value);
  if (value) applyHexColor(value, { save: true });
  else baseColorInput.value = currentColor;
});

pngBtn.addEventListener("click", exportPng);
svgBtn.addEventListener("click", exportSvg);
themeBtn.addEventListener("click", toggleDarkPreview);
expandBtn.addEventListener("click", toggleExpanded);
gridBtn.addEventListener("click", toggleGrid);
mobileQuery.addEventListener("change", updateViewBox);

if (hueTrack) {
  hueTrack.addEventListener("pointerdown", (e) => {
    hueDragging = true;
    hueMoved = false;
    if (hueTrack.setPointerCapture) hueTrack.setPointerCapture(e.pointerId);
    setHueFromClientX(e.clientX, false);
  });
}

if (colorBox) {
  colorBox.addEventListener("pointerdown", (e) => {
    boxDragging = true;
    boxMoved = false;
    if (colorBox.setPointerCapture) colorBox.setPointerCapture(e.pointerId);
    setColorBoxFromClient(e.clientX, e.clientY, false);
  });
}

window.addEventListener("pointermove", (e) => {
  if (hueDragging) {
    hueMoved = true;
    setHueFromClientX(e.clientX, false);
  }
  if (boxDragging) {
    boxMoved = true;
    setColorBoxFromClient(e.clientX, e.clientY, false);
  }
});

window.addEventListener("pointerup", () => {
  if ((hueDragging && hueMoved) || (boxDragging && boxMoved)) {
    saveColor(currentColor);
    renderPalette();
  }
  hueDragging = false;
  boxDragging = false;
  hueMoved = false;
  boxMoved = false;
});

window.addEventListener("pointercancel", () => {
  hueDragging = false;
  boxDragging = false;
  hueMoved = false;
  boxMoved = false;
});

updateViewBox();
renderPalette();
drawGrid();
updateSymbol();
