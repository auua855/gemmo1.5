// js/ui.js

function showStats(c) {
    const p = document.getElementById('stats-panel'); p.classList.add('visible');
    document.getElementById('save-btn').style.display = 'block'; // Ensure save button is visible
    document.getElementById('st-name').innerText = c.name;
    document.getElementById('st-type').innerText = TYPE_NAMES[c.type];
    document.getElementById('st-pers').innerText = PERSONALITY_NAMES[c.personality];
    // Changed "HP" to "生命力" logic if needed, but the label is in HTML.
    // The value logic remains the same.
    document.getElementById('st-hp').innerText = Math.floor(c.hp) + " / " + Math.floor(c.maxHp);
    let hpPct = (c.hp / c.maxHp) * 100; if (hpPct > 100) hpPct = 100;
    document.getElementById('bar-hp').style.width = hpPct + "%";

    // New Stats
    document.getElementById('st-group').innerText = c.groupId === 0 ? "なし" : c.groupId;

    document.getElementById('st-friend').innerText = Math.floor(c.friendship);
    let frPct = (c.friendship / 200) * 100;
    document.getElementById('bar-friend').style.width = Math.min(frPct, 100) + "%";

    document.getElementById('st-love').innerText = Math.floor(c.courtship);
    let lvPct = (c.courtship / 200) * 100;
    document.getElementById('bar-love').style.width = Math.min(lvPct, 100) + "%";

    document.getElementById('st-atk').innerText = c.atk; document.getElementById('st-def').innerText = c.def; document.getElementById('st-rep').innerText = c.rep;
}


function hideStats() { document.getElementById('stats-panel').classList.remove('visible'); }

function showNotif(msg) {
    const el = document.getElementById('notification');
    el.innerText = msg;
    el.style.opacity = 1;

    // Reset any previous timeout to avoid premature fading
    if (el.hideTimeout) clearTimeout(el.hideTimeout);

    el.hideTimeout = setTimeout(() => {
        el.style.opacity = 0;
    }, 3000);
}

function updateStatsPanel(targetCreature) {
    if (targetCreature && document.getElementById('stats-panel').classList.contains('visible')) {
        document.getElementById('st-hp').innerText = Math.floor(targetCreature.hp) + " / " + Math.floor(targetCreature.maxHp);
        let hpPct = (targetCreature.hp / targetCreature.maxHp) * 100;
        document.getElementById('bar-hp').style.width = Math.min(hpPct, 100) + "%";

        document.getElementById('st-group').innerText = targetCreature.groupId === 0 ? "なし" : targetCreature.groupId;

        document.getElementById('st-friend').innerText = Math.floor(targetCreature.friendship);
        document.getElementById('bar-friend').style.width = Math.min((targetCreature.friendship / 200) * 100, 100) + "%";

        document.getElementById('st-love').innerText = Math.floor(targetCreature.courtship);
        document.getElementById('bar-love').style.width = Math.min((targetCreature.courtship / 200) * 100, 100) + "%";

        document.getElementById('st-atk').innerText = targetCreature.atk;
        document.getElementById('st-def').innerText = targetCreature.def;
        document.getElementById('st-rep').innerText = targetCreature.rep;
    }
}
