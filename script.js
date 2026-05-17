const GRID_SIZE = 128;
const CELL_SIZE = 4;

const EMPTY = 0;
const SAND = 1;
const WATER = 2;
const FIRE = 3;
const STONE = 4;
const SMOKE = 5;
const SEED = 6;
const PLANT = 7;
const WOOD = 8;

const materialColors = {
    [EMPTY]: [0, 0, 0],
    [SAND]: [230, 200, 110],
    [WATER]: [74, 144, 226],
    [FIRE]: [255, 107, 53],
    [STONE]: [128, 128, 128],
    [SMOKE]: [160, 160, 160],
    [SEED]: [139, 69, 19],
    [PLANT]: [34, 139, 34],
    [WOOD]: [160, 82, 45]
};

const flammable = {
    [WOOD]: true,
    [PLANT]: true,
    [SEED]: true
};

let grid = [];
let velocityY = [];
let updated = [];
let frameCount = 0;
let selectedMaterial = SAND;
let isErasing = false;
let brushSize = 3;
let speed = 0;
let isMouseDown = false;
let animationId = null;

const GRAVITY = 1;
const MAX_VELOCITY = 8;

const canvas = document.getElementById('sim-canvas');
const ctx = canvas.getContext('2d');

function initGrid() {
    grid = new Array(GRID_SIZE);
    velocityY = new Array(GRID_SIZE);
    updated = new Array(GRID_SIZE);
    for (let i = 0; i < GRID_SIZE; i++) {
        grid[i] = new Array(GRID_SIZE).fill(EMPTY);
        velocityY[i] = new Array(GRID_SIZE).fill(0);
        updated[i] = new Array(GRID_SIZE).fill(false);
    }
}

function getMaterial(name) {
    const map = {
        'sand': SAND,
        'water': WATER,
        'fire': FIRE,
        'stone': STONE,
        'smoke': SMOKE,
        'seed': SEED,
        'plant': PLANT,
        'wood': WOOD
    };
    return map[name] || EMPTY;
}

function inBounds(x, y) {
    return x >= 0 && x < GRID_SIZE && y >= 0 && y < GRID_SIZE;
}

function swap(x1, y1, x2, y2) {
    const tempMat = grid[y1][x1];
    const tempVel = velocityY[y1][x1];
    grid[y1][x1] = grid[y2][x2];
    velocityY[y1][x1] = velocityY[y2][x2];
    grid[y2][x2] = tempMat;
    velocityY[y2][x2] = tempVel;
    updated[y1][x1] = true;
    updated[y2][x2] = true;
}

function isEmpty(x, y) {
    return inBounds(x, y) && grid[y][x] === EMPTY;
}

function isType(x, y, type) {
    return inBounds(x, y) && grid[y][x] === type;
}

function canPassThrough(x, y) {
    return isEmpty(x, y) || isType(x, y, WATER) || isType(x, y, SMOKE);
}

function updateSand(x, y) {
    velocityY[y][x] = Math.min(velocityY[y][x] + GRAVITY, MAX_VELOCITY);
    const moveDist = Math.floor(velocityY[y][x]);
    let moved = false;
    let finalY = y;
    for (let i = moveDist; i >= 1; i--) {
        const targetY = y + i;
        if (canPassThrough(x, targetY)) {
            finalY = targetY;
            moved = true;
            break;
        }
    }
    if (moved) {
        const vel = velocityY[y][x];
        const targetMat = grid[finalY][x];
        const targetVel = velocityY[finalY][x];
        grid[finalY][x] = SAND;
        velocityY[finalY][x] = vel;
        grid[y][x] = targetMat;
        velocityY[y][x] = targetVel;
        updated[y][x] = true;
        updated[finalY][x] = true;
    } else {
        velocityY[y][x] = 0;
        const dir = Math.random() < 0.5 ? -1 : 1;
        if (canPassThrough(x + dir, y + 1)) {
            swap(x, y, x + dir, y + 1);
        } else if (canPassThrough(x - dir, y + 1)) {
            swap(x, y, x - dir, y + 1);
        }
    }
}

function updateWater(x, y) {
    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            if (isType(x + dx, y + dy, FIRE)) {
                grid[y][x] = EMPTY;
                if (inBounds(x, y - 1)) {
                    grid[y - 1][x] = SMOKE;
                }
                return;
            }
        }
    }
    if (isEmpty(x, y + 1) || isType(x, y + 1, SMOKE)) {
        swap(x, y, x, y + 1);
    } else if (isEmpty(x - 1, y + 1) || isType(x - 1, y + 1, SMOKE)) {
        swap(x, y, x - 1, y + 1);
    } else if (isEmpty(x + 1, y + 1) || isType(x + 1, y + 1, SMOKE)) {
        swap(x, y, x + 1, y + 1);
    } else if (isEmpty(x - 1, y) || isType(x - 1, y, SMOKE)) {
        swap(x, y, x - 1, y);
    } else if (isEmpty(x + 1, y) || isType(x + 1, y, SMOKE)) {
        swap(x, y, x + 1, y);
    }
}

function updateFire(x, y) {
    const life = Math.random();
    if (life < 0.08) {
        grid[y][x] = SMOKE;
        return;
    }
    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = x + dx;
            const ny = y + dy;
            if (inBounds(nx, ny)) {
                const neighbor = grid[ny][nx];
                if (flammable[neighbor] && Math.random() < 0.03) {
                    grid[ny][nx] = FIRE;
                }
                if (neighbor === WATER) {
                    grid[y][x] = EMPTY;
                    grid[ny][nx] = SMOKE;
                    return;
                }
            }
        }
    }
    if (Math.random() < 0.05 && isEmpty(x, y - 1)) {
        swap(x, y, x, y - 1);
    }
}

function updateSmoke(x, y) {
    const life = Math.random();
    if (life < 0.01) {
        grid[y][x] = EMPTY;
        return;
    }
    const dir = Math.random() < 0.5 ? -1 : 1;
    if (isEmpty(x, y - 1)) {
        swap(x, y, x, y - 1);
    } else if (isEmpty(x + dir, y - 1)) {
        swap(x, y, x + dir, y - 1);
    } else if (isEmpty(x - dir, y - 1)) {
        swap(x, y, x - dir, y - 1);
    } else if (isEmpty(x + dir, y)) {
        swap(x, y, x + dir, y);
    } else if (isEmpty(x - dir, y)) {
        swap(x, y, x - dir, y);
    }
}

function updateSeed(x, y) {
    if (isEmpty(x, y + 1)) {
        swap(x, y, x, y + 1);
    } else if (isType(x, y + 1, WATER)) {
        swap(x, y, x, y + 1);
    } else {
        const dir = Math.random() < 0.5 ? -1 : 1;
        if (isEmpty(x + dir, y + 1)) {
            swap(x, y, x + dir, y + 1);
        } else if (isEmpty(x - dir, y + 1)) {
            swap(x, y, x - dir, y + 1);
        }
    }
    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            if (isType(x + dx, y + dy, WATER)) {
                grid[y][x] = PLANT;
                growPlant(x, y);
                return;
            }
        }
    }
}

function growPlant(x, y) {
    const maxHeight = Math.floor(Math.random() * 4) + 2;
    for (let i = 1; i <= maxHeight; i++) {
        if (isEmpty(x, y - i)) {
            grid[y - i][x] = PLANT;
        } else {
            break;
        }
    }
    if (maxHeight >= 2) {
        if (isEmpty(x + 1, y - maxHeight + 1)) grid[y - maxHeight + 1][x + 1] = PLANT;
        if (isEmpty(x - 1, y - maxHeight + 1)) grid[y - maxHeight + 1][x - 1] = PLANT;
        if (isEmpty(x, y - maxHeight)) grid[y - maxHeight][x] = PLANT;
    }
}

function updateStone(x, y) {
}

function updatePlant(x, y) {
}

function updateWood(x, y) {
}

function update() {
    frameCount++;
    for (let y = 0; y < GRID_SIZE; y++) {
        for (let x = 0; x < GRID_SIZE; x++) {
            updated[y][x] = false;
        }
    }
    const startY = GRID_SIZE - 1;
    const endY = 0;
    const stepY = -1;
    const leftToRight = frameCount % 2 === 0;
    const startX = leftToRight ? 0 : GRID_SIZE - 1;
    const endX = leftToRight ? GRID_SIZE : -1;
    const stepX = leftToRight ? 1 : -1;
    for (let y = startY; y >= endY; y--) {
        for (let x = startX; x !== endX; x += stepX) {
            if (updated[y][x]) continue;
            const cell = grid[y][x];
            switch (cell) {
                case SAND:
                    updateSand(x, y);
                    break;
                case WATER:
                    updateWater(x, y);
                    break;
                case FIRE:
                    updateFire(x, y);
                    break;
                case STONE:
                    updateStone(x, y);
                    break;
                case SMOKE:
                    updateSmoke(x, y);
                    break;
                case SEED:
                    updateSeed(x, y);
                    break;
                case PLANT:
                    updatePlant(x, y);
                    break;
                case WOOD:
                    updateWood(x, y);
                    break;
            }
        }
    }
}

function render() {
    const imageData = ctx.createImageData(canvas.width, canvas.height);
    const data = imageData.data;
    for (let y = 0; y < GRID_SIZE; y++) {
        for (let x = 0; x < GRID_SIZE; x++) {
            const material = grid[y][x];
            let color;
            if (material === FIRE) {
                const flicker = Math.floor(Math.random() * 60);
                color = [255, 107 + flicker, 53];
            } else if (material === SMOKE) {
                const alpha = 100 + Math.floor(Math.random() * 50);
                color = [alpha, alpha, alpha];
            } else if (material === WATER) {
                const shade = Math.floor(Math.random() * 20);
                color = [74 + shade, 144 + shade, 226];
            } else {
                color = materialColors[material];
            }
            for (let py = 0; py < CELL_SIZE; py++) {
                for (let px = 0; px < CELL_SIZE; px++) {
                    const pixelX = x * CELL_SIZE + px;
                    const pixelY = y * CELL_SIZE + py;
                    const idx = (pixelY * canvas.width + pixelX) * 4;
                    data[idx] = color[0];
                    data[idx + 1] = color[1];
                    data[idx + 2] = color[2];
                    data[idx + 3] = 255;
                }
            }
        }
    }
    ctx.putImageData(imageData, 0, 0);
}

function gameLoop() {
    if (speed > 0) {
        for (let i = 0; i < speed; i++) {
            update();
        }
    }
    render();
    animationId = requestAnimationFrame(gameLoop);
}

function placeMaterial(e) {
    if (!isMouseDown) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const mouseX = (e.clientX - rect.left) * scaleX;
    const mouseY = (e.clientY - rect.top) * scaleY;
    const gridX = Math.floor(mouseX / CELL_SIZE);
    const gridY = Math.floor(mouseY / CELL_SIZE);
    for (let dy = -brushSize + 1; dy < brushSize; dy++) {
        for (let dx = -brushSize + 1; dx < brushSize; dx++) {
            const x = gridX + dx;
            const y = gridY + dy;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < brushSize && inBounds(x, y)) {
                if (isErasing) {
                    grid[y][x] = EMPTY;
                    velocityY[y][x] = 0;
                } else {
                    grid[y][x] = selectedMaterial;
                    velocityY[y][x] = 0;
                }
            }
        }
    }
}

canvas.addEventListener('mousedown', (e) => {
    isMouseDown = true;
    placeMaterial(e);
});

canvas.addEventListener('mousemove', placeMaterial);

canvas.addEventListener('mouseup', () => {
    isMouseDown = false;
});

canvas.addEventListener('mouseleave', () => {
    isMouseDown = false;
});

document.querySelectorAll('.material-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.material-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        selectedMaterial = getMaterial(btn.dataset.material);
        isErasing = false;
    });
});

document.querySelectorAll('.tool-btn[data-tool="eraser"]').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.material-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        isErasing = true;
    });
});

document.getElementById('clear-btn').addEventListener('click', () => {
    initGrid();
});

document.querySelectorAll('.speed-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.speed-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        speed = parseInt(btn.dataset.speed);
    });
});

document.getElementById('brush-size').addEventListener('input', (e) => {
    brushSize = parseInt(e.target.value);
    document.getElementById('brush-value').textContent = brushSize;
});

initGrid();
gameLoop();
