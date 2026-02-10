// js/storage.js

const STORAGE_KEY = 'micro_ecosystem_collection';

function getCollection() {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
}

function saveToCollection() {
    if (!targetCreature) return;
    const list = getCollection();
    if (list.length >= 20) {
        showNotif("コレクションがいっぱいです (最大20体)");
        return;
    }
    const data = targetCreature.toJSON();
    data.id = Date.now().toString(36) + Math.random().toString(36).substr(2); // unique ID
    data.savedAt = new Date().toLocaleString();

    list.push(data);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    showNotif("コレクションに保存しました！");
}

function deleteFromCollection(id) {
    let list = getCollection();
    list = list.filter(item => item.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    renderCollectionList(); // UI update function to be defined in main/ui or here
}

function summonCreature(id) {
    const list = getCollection();
    const data = list.find(item => item.id === id);
    if (!data) return;

    if (data.imageData) {
        const img = new Image();
        img.src = data.imageData;
        img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = img.width;
            canvas.height = img.height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0);
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);

            // Re-generate mesh
            const proc = processImageValues(imgData);
            let info;
            if (proc) {
                // Force type and color from saved data
                info = generateCreatureMesh(imgData, data.type, new THREE.Color(data.color));
            } else {
                // Fallback if image processing fails (shouldn't happen if saved correctly)
                info = generateCreatureMesh(imgData, data.type, new THREE.Color(data.color));
            }

            finishSummon(info, data);
        };
    } else {
        showNotif("画像データが破損しています");
    }

    document.getElementById('collection-modal').style.display = 'none';
}

function finishSummon(info, data) {
    // Random position near center
    const x = (Math.random() - 0.5) * 10;
    const z = (Math.random() - 0.5) * 10;

    const creature = new Creature(false, info, x, z, data.name);

    // Override stats with saved values
    creature.maxHp = data.maxHp;
    creature.hp = data.hp;
    creature.atk = data.atk;
    creature.def = data.def;
    creature.rep = data.rep;
    creature.personality = data.personality;

    // New stats
    creature.friendship = data.friendship || 40;
    creature.courtship = data.courtship || 20;
    creature.groupId = data.groupId || 0;

    creatures.push(creature);
    showNotif(data.name + " を呼び出した！");

    // Auto-target and track the summoned creature
    targetCreature = creature;
    showStats(creature);
}

// Function to render the list in the modal
function renderCollectionList() {
    const list = getCollection();
    const container = document.getElementById('collection-list');
    container.innerHTML = '';

    if (list.length === 0) {
        container.innerHTML = '<p style="text-align:center; color:#ccc;">保存された生物はいません</p>';
        return;
    }

    list.forEach(item => {
        const row = document.createElement('div');
        row.className = 'collection-item';
        row.style.cssText = 'display:flex; justify-content:space-between; align-items:center; background:rgba(255,255,255,0.1); padding:8px; margin-bottom:5px; border-radius:4px;';

        const info = document.createElement('div');
        info.innerHTML = `<span style="font-weight:bold;">${item.name}</span> <span style="font-size:0.8em; color:#aaa;">(${TYPE_NAMES[item.type]})</span>`;

        const actions = document.createElement('div');

        const summonBtn = document.createElement('button');
        summonBtn.innerText = '召喚';
        summonBtn.style.cssText = 'padding:4px 8px; font-size:0.8em; margin-right:5px; background:#4CAF50; border:none; border-radius:3px; color:white; cursor:pointer;';
        summonBtn.onclick = () => summonCreature(item.id);

        const delBtn = document.createElement('button');
        delBtn.innerText = '削除';
        delBtn.style.cssText = 'padding:4px 8px; font-size:0.8em; background:#f44336; border:none; border-radius:3px; color:white; cursor:pointer;';
        delBtn.onclick = () => {
            if (confirm('本当に削除しますか？')) deleteFromCollection(item.id);
        };

        actions.appendChild(summonBtn);
        actions.appendChild(delBtn);


        row.appendChild(info);
        row.appendChild(actions);
        container.appendChild(row);
    });
}

function openCollectionModal() {
    document.getElementById('collection-modal').style.display = 'flex';
    renderCollectionList();
}

function closeCollectionModal() {
    document.getElementById('collection-modal').style.display = 'none';
}

