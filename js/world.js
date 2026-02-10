// js/world.js

class Food {
    constructor() {
        this.active = true;
        const geo = new THREE.DodecahedronGeometry(0.3);
        const mat = new THREE.MeshLambertMaterial({ color: 0x88ff88 });
        this.mesh = new THREE.Mesh(geo, mat);
        this.respawn();
        scene.add(this.mesh);
    }
    respawn() {
        this.active = true;
        this.mesh.visible = true;
        this.mesh.position.set((Math.random() - 0.5) * WORLD_SIZE * 0.8, 1.0, (Math.random() - 0.5) * WORLD_SIZE * 0.8);
        this.position = this.mesh.position;
    }
}

let grassMesh;
let treeGroup;

function initWorld() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xaaccff);
    scene.fog = new THREE.Fog(0xaaccff, 20, 150);

    // Lighting
    const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.6);
    scene.add(hemi);

    const dir = new THREE.DirectionalLight(0xffffff, 0.8);
    dir.position.set(50, 100, 50);
    dir.castShadow = true;
    dir.shadow.mapSize.width = 2048;
    dir.shadow.mapSize.height = 2048;
    scene.add(dir);

    // Ground
    const groundGeo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x55aa55 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Grass
    const grassGeo = new THREE.ConeGeometry(0.2, 0.8, 3);
    const grassMat = new THREE.MeshLambertMaterial({ color: 0x339933 });
    grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, GRASS_COUNT);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < GRASS_COUNT; i++) {
        dummy.position.set((Math.random() - 0.5) * WORLD_SIZE, 0.4, (Math.random() - 0.5) * WORLD_SIZE);
        dummy.rotation.y = Math.random() * Math.PI;
        dummy.rotation.z = (Math.random() - 0.5) * 0.2;
        dummy.scale.set(1, 0.5 + Math.random(), 1);
        dummy.updateMatrix();
        grassMesh.setMatrixAt(i, dummy.matrix);
    }
    scene.add(grassMesh);

    // Trees (Decoration)
    createTrees();
}

function createTrees() {
    treeGroup = new THREE.Group();

    const trunkGeo = new THREE.CylinderGeometry(0.5, 0.8, 3, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8b4513 });

    const leavesGeo = new THREE.ConeGeometry(2.5, 5, 8);
    const leavesMat = new THREE.MeshStandardMaterial({ color: 0x228b22 });

    for (let i = 0; i < TREE_COUNT; i++) {
        const tree = new THREE.Group();

        const trunk = new THREE.Mesh(trunkGeo, trunkMat);
        trunk.position.y = 1.5;
        trunk.castShadow = true;
        trunk.receiveShadow = true;

        const leaves = new THREE.Mesh(leavesGeo, leavesMat);
        leaves.position.y = 4.5; // 1.5 + 3/2 + overlap
        leaves.castShadow = true;
        leaves.receiveShadow = true;

        tree.add(trunk);
        tree.add(leaves);

        const x = (Math.random() - 0.5) * WORLD_SIZE * 0.9;
        const z = (Math.random() - 0.5) * WORLD_SIZE * 0.9;

        // Simple scaling variance
        const s = 0.8 + Math.random() * 0.6;
        tree.scale.set(s, s, s);

        tree.position.set(x, 0, z);
        treeGroup.add(tree);
    }
    scene.add(treeGroup);
}
