// js/main.js

// --- Global Variables ---
let scene, camera, renderer, controls;
let creatures = [];
let foods = [];
let playerCreature = null;
let targetCreature = null;
let isGameRunning = false;
let raycaster = new THREE.Raycaster();
let mouse = new THREE.Vector2();
let clock = new THREE.Clock();
let spawnTimer = 0;

// --- Canvas Drawing Logic ---
const canvas = document.getElementById('draw-canvas');
const ctx = canvas.getContext('2d');
let isDrawing = false;
ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.lineWidth = 15; ctx.strokeStyle = "#000";

function getPos(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.touches ? e.touches[0].clientX : e.clientX) - r.left, y: (e.touches ? e.touches[0].clientY : e.clientY) - r.top };
}
function startDraw(e) { isDrawing = true; ctx.beginPath(); ctx.moveTo(getPos(e).x, getPos(e).y); e.preventDefault(); }
function draw(e) { if (!isDrawing) return; ctx.lineTo(getPos(e).x, getPos(e).y); ctx.stroke(); e.preventDefault(); }
function endDraw() { isDrawing = false; }
canvas.addEventListener('mousedown', startDraw); canvas.addEventListener('mousemove', draw); canvas.addEventListener('mouseup', endDraw);
canvas.addEventListener('touchstart', startDraw); canvas.addEventListener('touchmove', draw); canvas.addEventListener('touchend', endDraw);
document.getElementById('clear-btn').addEventListener('click', () => { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height); });

document.getElementById('start-btn').addEventListener('click', () => {
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const name = document.getElementById('name-input').value;
    initGame(imageData, name);
});

// --- Game Initialization ---
function initGame(playerImage, playerName) {
    document.getElementById('canvas-container').style.display = 'none';
    document.getElementById('game-ui').style.display = 'block';

    // Init World (Scene, Light, Global Objects)
    initWorld();

    camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 500);
    camera.position.set(0, 40, 60);

    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    document.body.appendChild(renderer.domElement);

    isGameRunning = true;

    // Create Player
    const pInfo = generateCreatureMesh(playerImage);
    showNotif("あなたの生物は「" + TYPE_NAMES[pInfo.type] + "」です！");

    playerCreature = new Creature(true, pInfo, 0, 0, playerName);
    creatures.push(playerCreature);
    targetCreature = playerCreature;
    showStats(playerCreature);

    // Initial Spawns
    for (let i = 0; i < CREATURE_COUNT; i++) spawnRandomCreature();
    for (let i = 0; i < 40; i++) foods.push(new Food());

    // Controls
    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true; controls.dampingFactor = 0.05;

    // Updated Controls: Left/One = PAN, Right/Two = ROTATE
    controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
    controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };

    controls.maxPolarAngle = Math.PI / 2 - 0.1; controls.minDistance = 10; controls.maxDistance = 100;

    // Events
    window.addEventListener('resize', onResize);
    document.addEventListener('click', onInput); // Changed from mousedown to click for better PC experience
    document.addEventListener('touchstart', (e) => onInput(e.touches[0]));

    // Start Loop
    renderer.setAnimationLoop(animate);

    // Register PWA Service Worker (Keep logic here or move to separate file if needed)
    registerServiceWorker();
}

function spawnRandomCreature(x, z, p1, p2) {
    const size = 64;
    const c = document.createElement('canvas'); c.width = size; c.height = size;
    const cx = c.getContext('2d'); cx.fillStyle = "#fff"; cx.fillRect(0, 0, size, size); cx.fillStyle = "#000";
    cx.beginPath();
    const points = []; const vertCount = 5 + Math.floor(Math.random() * 5);
    for (let i = 0; i < vertCount; i++) {
        const ang = (i / vertCount) * Math.PI * 2; const rad = 10 + Math.random() * 20;
        points.push({ x: size / 2 + Math.cos(ang) * rad, y: size / 2 + Math.sin(ang) * rad });
    }
    cx.moveTo(points[0].x, points[0].y); points.forEach(p => cx.lineTo(p.x, p.y)); cx.closePath(); cx.fill();
    const imgData = cx.getImageData(0, 0, size, size);

    let color; let forceType = undefined;
    if (p1 && p2) { forceType = Math.random() > 0.5 ? p1.type : p2.type; color = p1.color.clone().lerp(p2.color, 0.5); }
    else { color = new THREE.Color().setHSL(Math.random(), 0.6, 0.5); }

    const info = generateCreatureMesh(imgData, forceType, color);
    const px = x !== undefined ? x : (Math.random() - 0.5) * WORLD_SIZE * 0.8;
    const pz = z !== undefined ? z : (Math.random() - 0.5) * WORLD_SIZE * 0.8;

    const creature = new Creature(false, info, px, pz);
    if (p1 && p2) {
        const inheritFrom = Math.random() < 0.5 ? p1 : p2;
        creature.maxHp = inheritFrom.maxHp; creature.hp = creature.maxHp;
        creature.atk = inheritFrom.atk; creature.def = inheritFrom.def;
        creature.rep = Math.floor((p1.rep + p2.rep) / 2);
        if ((p1.personality === PERSONALITY.ACTIVE && p2.personality === PERSONALITY.PASSIVE) || (p2.personality === PERSONALITY.ACTIVE && p1.personality === PERSONALITY.PASSIVE)) { creature.personality = PERSONALITY.ACTIVE; }
        else { creature.personality = Math.random() > 0.5 ? p1.personality : p2.personality; }
        showNotif("新しい命「" + creature.name + "」が誕生！");
        // Removed auto-targeting here so camera doesn't jump
    }
    creatures.push(creature);
}

function onInput(e) {
    if (!isGameRunning) return;
    // Check if UI was clicked
    if (e.target.closest('.ui-panel') || e.target.closest('.interactive')) return;

    mouse.x = (e.clientX / window.innerWidth) * 2 - 1; mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(scene.children, true);
    let hit = null;
    for (let i = 0; i < intersects.length; i++) {
        let obj = intersects[i].object; let found = null;
        while (obj) { found = creatures.find(cr => cr.mesh === obj); if (found) break; obj = obj.parent; }
        if (found) { hit = found; break; }
    }
    if (hit) { targetCreature = hit; showStats(hit); }
    else {
        // Deselect if clicking on empty space (optional)
        // targetCreature = null; hideStats(); 
    }
}

function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

function animate() {
    if (!isGameRunning) return;
    const delta = clock.getDelta();

    spawnTimer += delta;
    if (spawnTimer >= 60) {
        spawnTimer = 0; for (let i = 0; i < 3; i++) spawnRandomCreature();
        showNotif("新たな生物たちが流れ着いたようだ...");
    }

    for (let i = creatures.length - 1; i >= 0; i--) {
        const c = creatures[i];
        if (c.hp <= 0) {
            scene.remove(c.mesh); creatures.splice(i, 1);
            if (c === targetCreature) {
                targetCreature = null;
                hideStats();
                showNotif("観察していた生物は死んでしまった...");
            }
            continue;
        }
        c.update(delta);
    }

    updateStatsPanel(targetCreature);

    if (targetCreature && targetCreature.mesh) { const tPos = targetCreature.mesh.position.clone(); controls.target.lerp(tPos, 0.1); }
    controls.update(); renderer.render(scene, camera);
}

function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('./sw.js')
            .then((reg) => console.log('SW registered', reg))
            .catch((err) => console.log('SW failed', err));
    }
}

// Camera Reset Button
document.getElementById('camera-reset-btn').addEventListener('click', () => {
    if (playerCreature && playerCreature.hp > 0) { targetCreature = playerCreature; showStats(playerCreature); showNotif("自分の生物に戻ったよ"); }
    else { showNotif("もういないみたい..."); }
});
