// js/utils.js

// --- Constants & Types ---
const WORLD_SIZE = 300;
const CREATURE_COUNT = 12;
const GRASS_COUNT = 800;
const TREE_COUNT = 50; // New: Number of trees
const TYPES = { TENTACLE: 0, SLIME: 1, HUMANOID: 2, ANIMAL: 3 };
const TYPE_NAMES = ["触手型", "スライム型", "人型", "動物型"];
const PERSONALITY = { PASSIVE: 0, ACTIVE: 1, AGGRESSIVE: 2 };
const PERSONALITY_NAMES = ["消極的", "積極的", "攻撃的"];

// --- Random Name Generation ---
const KATAKANA = "アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン";

function getRandomName() {
    const len = 2 + Math.floor(Math.random() * 4);
    let name = "";
    for (let i = 0; i < len; i++) name += KATAKANA.charAt(Math.floor(Math.random() * KATAKANA.length));
    return name;
}

// --- Image Processing & Shape Analysis ---
function processImageValues(imageData) {
    const width = imageData.width; const height = imageData.height; const data = imageData.data;
    const grid = new Uint8Array(width * height);
    for (let i = 0; i < data.length; i += 4) { grid[i / 4] = data[i] < 128 ? 1 : 0; }

    const dilated = new Uint8Array(width * height);
    const kernel = 2; // Dilation
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            if (grid[y * width + x] === 1) {
                for (let ky = -kernel; ky <= kernel; ky++) {
                    for (let kx = -kernel; kx <= kernel; kx++) {
                        const ny = y + ky, nx = x + kx;
                        if (ny >= 0 && ny < height && nx >= 0 && nx < width) dilated[ny * width + nx] = 1;
                    }
                }
            }
        }
    }

    // Largest Component Extraction
    const visited = new Uint8Array(width * height);
    const queue = []; const blobs = [];
    for (let i = 0; i < dilated.length; i++) {
        if (dilated[i] === 1 && visited[i] === 0) {
            const blobPixels = [];
            queue.push(i); visited[i] = 1;
            while (queue.length > 0) {
                const idx = queue.pop();
                blobPixels.push(idx);
                const bx = idx % width; const by = Math.floor(idx / width);
                [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([dx, dy]) => {
                    const nx = bx + dx, ny = by + dy;
                    if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
                        const nIdx = ny * width + nx;
                        if (dilated[nIdx] === 1 && visited[nIdx] === 0) { visited[nIdx] = 1; queue.push(nIdx); }
                    }
                });
            }
            blobs.push({ size: blobPixels.length, pixels: blobPixels });
        }
    }
    if (blobs.length === 0) return null;
    blobs.sort((a, b) => b.size - a.size);

    const finalGrid = new Uint8Array(width * height);
    blobs[0].pixels.forEach(idx => finalGrid[idx] = 1);

    // FloodFill (Hole Filling)
    const fillQueue = [0];
    const filledVisited = new Uint8Array(width * height);
    if (finalGrid[0] === 0) filledVisited[0] = 1;
    while (fillQueue.length > 0) {
        const idx = fillQueue.pop();
        const bx = idx % width; const by = Math.floor(idx / width);
        [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([dx, dy]) => {
            const nx = bx + dx, ny = by + dy;
            if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
                const nIdx = ny * width + nx;
                if (finalGrid[nIdx] === 0 && filledVisited[nIdx] === 0) { filledVisited[nIdx] = 1; fillQueue.push(nIdx); }
            }
        });
    }
    for (let i = 0; i < finalGrid.length; i++) finalGrid[i] = (filledVisited[i] === 1) ? 0 : 1;
    return { grid: finalGrid, width, height };
}

function getContours(grid, width, height) {
    const resolution = 4;
    const w = Math.floor(width / resolution); const h = Math.floor(height / resolution);
    const vals = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) vals[y * w + x] = grid[(y * resolution) * width + (x * resolution)];

    const boundaryNodes = [];
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        if (vals[y * w + x] === 1) {
            if (vals[y * w + (x + 1)] === 0 || vals[y * w + (x - 1)] === 0 || vals[(y + 1) * w + x] === 0 || vals[(y - 1) * w + x] === 0) {
                boundaryNodes.push({ x: x * resolution, y: y * resolution });
            }
        }
    }
    if (boundaryNodes.length === 0) return [];

    let currIdx = 0; const path = [boundaryNodes[0]]; const used = new Uint8Array(boundaryNodes.length); used[0] = 1;
    for (let i = 0; i < boundaryNodes.length - 1; i++) {
        let minDist = 999999; let nextIdx = -1; const cp = boundaryNodes[currIdx];
        for (let j = 0; j < boundaryNodes.length; j++) {
            if (used[j]) continue;
            const tp = boundaryNodes[j]; const d = (cp.x - tp.x) ** 2 + (cp.y - tp.y) ** 2;
            if (d < 4) { used[j] = 1; continue; }
            if (d < minDist) { minDist = d; nextIdx = j; }
        }
        if (nextIdx !== -1) { path.push(boundaryNodes[nextIdx]); used[nextIdx] = 1; currIdx = nextIdx; } else { break; }
    }
    path.forEach(p => { p.x -= width / 2; p.y -= height / 2; p.y *= -1; });
    return path;
}

function classifyShape(points) {
    if (!points || points.length < 10) return TYPES.SLIME;
    let minX = 1000, maxX = -1000, minY = 1000, maxY = -1000;
    let cx = 0, cy = 0;
    points.forEach(p => {
        if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y;
        cx += p.x; cy += p.y;
    });
    cx /= points.length; cy /= points.length;
    const w = maxX - minX; const h = maxY - minY;
    const aspect = w / h;

    const dists = points.map(p => Math.sqrt((p.x - cx) ** 2 + (p.y - cy) ** 2));
    const smoothedDists = []; const K = 5;
    for (let i = 0; i < dists.length; i++) {
        let sum = 0;
        for (let k = -K; k <= K; k++) { let idx = (i + k + dists.length) % dists.length; sum += dists[idx]; }
        smoothedDists.push(sum / (2 * K + 1));
    }

    let peaks = [];
    for (let i = 0; i < smoothedDists.length; i++) {
        const prev = smoothedDists[(i - 1 + smoothedDists.length) % smoothedDists.length];
        const curr = smoothedDists[i];
        const next = smoothedDists[(i + 1) % smoothedDists.length];
        if (curr > prev && curr > next && curr > Math.max(w, h) * 0.3) peaks.push(points[i]);
    }

    let top = 0, bottom = 0, left = 0, right = 0;
    peaks.forEach(p => {
        if (p.y > maxY * 0.5) top++; if (p.y < minY * 0.5) bottom++;
        if (p.x < minX * 0.5) left++; if (p.x > maxX * 0.5) right++;
    });

    if (aspect > 1.2 && bottom >= 2 && (left >= 1 || right >= 1)) return TYPES.ANIMAL;
    if (aspect < 1.3 && top === 1 && bottom >= 2) return TYPES.HUMANOID;
    if (aspect < 1.3 && top === 1 && (left >= 1 && right >= 1)) return TYPES.HUMANOID;
    if (peaks.length >= 5) return TYPES.TENTACLE;
    if (aspect > 3.0 || aspect < 0.3) return TYPES.TENTACLE;
    return TYPES.SLIME;
}

// --- Mesh Generation ---
function generateCreatureMesh(imageData, predefinedType, colorOverride) {
    const proc = processImageValues(imageData);
    let meshGroup = new THREE.Group();
    let finalType = TYPES.SLIME;
    let finalColor = colorOverride || new THREE.Color().setHSL(Math.random(), 0.7, 0.6);

    if (proc) {
        const points = getContours(proc.grid, proc.width, proc.height);
        finalType = (predefinedType !== undefined) ? predefinedType : classifyShape(points);

        meshGroup.userData.points = points;
        meshGroup.userData.origType = finalType;
        meshGroup.userData.imageData = imageData;

        const shape = new THREE.Shape();
        if (points.length > 2) {
            shape.moveTo(points[0].x * 0.15, points[0].y * 0.15);
            for (let i = 1; i < points.length; i++) shape.lineTo(points[i].x * 0.15, points[i].y * 0.15);
            shape.closePath();
        } else { shape.absarc(0, 0, 10, 0, Math.PI * 2); }

        const extrudeSettings = { steps: 2, depth: 4, bevelEnabled: true, bevelThickness: 3, bevelSize: 2, bevelSegments: 5 };
        if (finalType === TYPES.SLIME) { extrudeSettings.depth = 8; extrudeSettings.bevelThickness = 5; extrudeSettings.bevelSize = 4; }
        else if (finalType === TYPES.HUMANOID) { extrudeSettings.depth = 4; }
        else if (finalType === TYPES.TENTACLE) { extrudeSettings.depth = 1; extrudeSettings.bevelThickness = 1; }
        else if (finalType === TYPES.ANIMAL) { extrudeSettings.depth = 5; }

        const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
        geometry.computeBoundingBox();
        const center = new THREE.Vector3();
        geometry.boundingBox.getCenter(center);
        geometry.translate(-center.x, -center.y, -center.z);

        const material = new THREE.MeshStandardMaterial({ color: finalColor, roughness: 0.4, metalness: 0.1, emissive: 0x000000, emissiveIntensity: 0.5 });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = true; mesh.receiveShadow = true;

        if (finalType === TYPES.TENTACLE) { mesh.rotation.x = -Math.PI / 2; mesh.position.y = 0.5; }
        else if (finalType === TYPES.ANIMAL) { mesh.position.y = 4; }
        else { mesh.position.y = (geometry.boundingBox.max.y - geometry.boundingBox.min.y) / 2 + 0.5; }

        meshGroup.add(mesh);
        meshGroup.scale.set(0.2, 0.2, 0.2);
        const box = new THREE.Box3().setFromObject(meshGroup);
        const sizeY = box.max.y - box.min.y;
        meshGroup.userData.sizeY = sizeY;
        meshGroup.position.y = sizeY / 2;
    } else {
        const geo = new THREE.SphereGeometry(2, 8, 8);
        const mat = new THREE.MeshStandardMaterial({ color: finalColor });
        meshGroup.add(new THREE.Mesh(geo, mat));
        meshGroup.position.y = 2;
    }
    return { mesh: meshGroup, type: finalType, color: finalColor };
}
