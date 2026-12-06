const svg = document.getElementById("symbolCanvas");
const slider = document.getElementById("hueSlider");
const lightSlider = document.getElementById("lightSlider");
const input = document.getElementById("wordInput");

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

const startX = 230;
const startY = 40;
const spacingX = 120;
const spacingY = 70;

const SYMBOL_BASE_RADIUS = 8;

const gridLayer = document.createElementNS(SVG_NS, "g");
const symbolLayer = document.createElementNS(SVG_NS, "g");

svg.appendChild(gridLayer);
svg.appendChild(symbolLayer);

function getNodeColor() {
    return `hsl(${slider.value},100%,${100 - lightSlider.value}%)`;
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

function drawGrid() {
    gridLayer.innerHTML = "";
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

function normalizeWord(text) {
    return text
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toUpperCase()
        .replace(/[^A-Z]/g, "");
}

function buildSymbolInstant() {
    clearSymbol();

const word = normalizeWord(input.value);

    const counts = {};
    const uniqueLetters = [];

    for (const letter of word) {
        counts[letter] = (counts[letter] || 0) + 1;

        if (!uniqueLetters.includes(letter)) {
            uniqueLetters.push(letter);
        }
    }

    const color = getNodeColor();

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

    centerSymbol();
}

function buildSymbolAnimated() {
    clearSymbol();

const word = normalizeWord(input.value);
    const lettersInWord = [];
    const counts = {};

    for (const letter of word) {
        counts[letter] = (counts[letter] || 0) + 1;

        if (!lettersInWord.includes(letter)) {
            lettersInWord.push(letter);
        }
    }

    const color = getNodeColor();
    const drawn = [];
    let index = 0;

    function step() {
        if (index >= lettersInWord.length) {
            centerSymbol();
            return;
        }

        const current = lettersInWord[index];
        const currentPos = getLetterPosition(current);

        for (let i = 0; i < drawn.length; i++) {
            const previous = drawn[i];
            const previousPos = getLetterPosition(previous);

            if (!previousPos || !currentPos) continue;

            drawLine(previousPos.x, previousPos.y, currentPos.x, currentPos.y);
        }

        drawn.push(current);

        const count = counts[current] || 1;
        const radius = SYMBOL_BASE_RADIUS + (count - 1) * 4;
        const opacityLevels = [1, 0.72, 0.52, 0.36];
        const opacity = opacityLevels[Math.min(count - 1, 3)];

        if (currentPos) {
            drawNode(currentPos.x, currentPos.y, radius, color, opacity);
        }

        index += 1;
        centerSymbol();

        setTimeout(step, 180);
    }

    step();
}

function update() {
    buildSymbolInstant();
}

input.addEventListener("input", update);
slider.addEventListener("input", update);
lightSlider.addEventListener("input", update);

drawGrid();
update();