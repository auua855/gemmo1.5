// js/creature.js

class Creature {
    constructor(isPlayer, meshInfo, x, z, name) {
        this.isPlayer = isPlayer;
        this.name = name || getRandomName();
        this.mesh = meshInfo.mesh;
        this.type = meshInfo.type;
        this.color = meshInfo.color;
        this.meshInner = this.mesh.children[0];

        this.maxHp = 100; this.hp = this.maxHp;
        this.atk = Math.floor(Math.random() * 80) + 20;
        this.def = Math.floor(Math.random() * 80) + 10;
        this.rep = Math.floor(Math.random() * 80) + 20;
        this.personality = Math.floor(Math.random() * 3);

        // New Stats
        this.friendship = 40; // Default 40, Max 200
        this.courtship = 20;  // Default 20, Max 200
        this.groupId = 0;     // 0 = none

        this.mesh.position.set(x, this.mesh.position.y, z);
        scene.add(this.mesh);

        this.target = null;
        this.state = 'WANDER';
        this.speed = 0.1 + Math.random() * 0.05;
        this.animTime = Math.random() * 100;
        this.actionCooldown = 0;
        this.peacefulTimer = 0;
    }

    update(delta) {
        this.animTime += delta;
        if (this.actionCooldown > 0) this.actionCooldown -= delta;
        if (this.peacefulTimer > 0) this.peacefulTimer -= delta;

        this.decideAction();
        this.move(delta);
        this.animateDisplay(this.animTime);

        let targetEmissive = new THREE.Color(0x000000);
        if (this.state === 'FRIENDLY') targetEmissive.setHex(0xffff00);
        else if (this.state === 'COURTSHIP') targetEmissive.setHex(0xff69b4);
        else if (this.groupId !== 0) {
            // Slight tint for group members? (Optional)
            // targetEmissive.setHex(0x004400); 
        }
        this.meshInner.material.emissive.lerp(targetEmissive, 0.1);
    }

    decideAction() {
        if (this.actionCooldown > 0) return;
        if (this.state !== 'MERGING') {
            if ((this.state !== 'WANDER' && this.state !== 'EAT' && this.state !== 'FIGHT' && this.state !== 'FRIENDLY' && this.state !== 'COURTSHIP') || !this.target) {
                this.state = 'WANDER';
            }
        }
        if (this.target && this.target instanceof Creature && this.target.hp > 0) return;
        if (this.target && this.target instanceof Food && this.target.active) return;

        this.state = 'WANDER';

        // Group Logic: Check if anyone in my group has a target
        if (this.groupId !== 0) {
            const groupMates = creatures.filter(c => c !== this && c.groupId === this.groupId && c.hp > 0);
            const fightingMate = groupMates.find(c => c.state === 'FIGHT' && c.target instanceof Creature && c.target.groupId !== this.groupId);
            if (fightingMate) {
                // Assist group mate
                this.setTarget('FIGHT', fightingMate.target);
                return;
            }
        }

        let nearestFood = null, distFood = 50;
        let nearestCreature = null, distCreature = 50;
        const myPos = this.mesh.position;

        foods.forEach(f => {
            if (!f.active) return;
            const d = myPos.distanceTo(f.mesh.position);
            if (d < distFood) { distFood = d; nearestFood = f; }
        });
        creatures.forEach(c => {
            if (c === this || c.hp <= 0) return;
            const d = myPos.distanceTo(c.mesh.position);
            if (d < distCreature) { distCreature = d; nearestCreature = c; }
        });

        const r = Math.random();
        if (nearestCreature) {
            // Determine relationship
            const isGroupMate = this.groupId !== 0 && this.groupId === nearestCreature.groupId;

            // If group mate, do friendly things or nothing (don't fight)
            if (isGroupMate) {
                if (r < 0.3) this.setTarget('FRIENDLY', nearestCreature);
                // Group mates can still court? Yes.
                else if (r < 0.5) this.setTarget('COURTSHIP', nearestCreature);
                else {
                    // Follow logic (if leader system existed) or just wander nearby
                    if (nearestFood) this.setTarget('EAT', nearestFood);
                }
                return;
            }

            if (this.personality === PERSONALITY.PASSIVE) {
                if (r < 0.2) this.setTarget('COURTSHIP', nearestCreature);
                else if (r < 0.4 && nearestFood) this.setTarget('EAT', nearestFood);
                else if (r < 0.6) this.setTarget('FRIENDLY', nearestCreature);
                else if (r < 0.8) this.setTarget('FIGHT', nearestCreature);
            } else if (this.personality === PERSONALITY.ACTIVE) {
                if (r < 0.4) this.setTarget('COURTSHIP', nearestCreature);
                else if (r < 0.7) this.setTarget('FRIENDLY', nearestCreature);
                else this.setTarget('FIGHT', nearestCreature);
            } else if (this.personality === PERSONALITY.AGGRESSIVE) {
                if (this.peacefulTimer > 0) {
                    if (r < 0.5) this.setTarget('COURTSHIP', nearestCreature);
                    else this.setTarget('FRIENDLY', nearestCreature);
                } else {
                    if (r < 0.2) this.setTarget('COURTSHIP', nearestCreature);
                    else if (r < 0.25) this.setTarget('FRIENDLY', nearestCreature);
                    else this.setTarget('FIGHT', nearestCreature);
                }
            }
        } else if (nearestFood) this.setTarget('EAT', nearestFood);
    }

    setTarget(state, target) {
        // Safety check for Friendly Fire
        if (state === 'FIGHT' && target instanceof Creature && this.groupId !== 0 && target.groupId === this.groupId) {
            return; // Cancel fight if target is friend
        }
        this.state = state; this.target = target;
    }

    move(delta) {
        if (this.state === 'MERGING') return;
        let dest = new THREE.Vector3();
        let isMoving = true;

        if (this.target) {
            if ((this.target instanceof Creature && this.target.hp <= 0) || (this.target instanceof Food && !this.target.active)) {
                this.target = null; this.state = 'WANDER';
            } else {
                dest.copy(this.target.mesh ? this.target.mesh.position : this.target.position);
                const d = this.mesh.position.distanceTo(dest);
                if (d < 4) { this.interact(); isMoving = false; }
            }
        }
        if (!this.target && this.state === 'WANDER') {
            // If in group, maybe bias movement towards other group members?
            // Simple bias:
            let bias = new THREE.Vector3(0, 0, 0);
            if (this.groupId !== 0) {
                const mates = creatures.filter(c => c !== this && c.groupId === this.groupId);
                if (mates.length > 0) {
                    // Find center
                    let cx = 0, cz = 0; mates.forEach(m => { cx += m.mesh.position.x; cz += m.mesh.position.z; });
                    cx /= mates.length; cz /= mates.length;
                    bias.set(cx - this.mesh.position.x, 0, cz - this.mesh.position.z).normalize().multiplyScalar(5);
                }
            }

            const t = Date.now() * 0.0002 + this.mesh.id;
            const wanderDest = new THREE.Vector3(this.mesh.position.x + Math.sin(t) * 15, 0, this.mesh.position.z + Math.cos(t * 0.7) * 15);

            dest.copy(wanderDest).add(bias);

            if (this.personality === PERSONALITY.PASSIVE) dest.multiplyScalar(1.2);
        }
        if (isMoving) {
            const dir = new THREE.Vector3().subVectors(dest, this.mesh.position).normalize();
            let spd = this.speed;
            if (this.personality === PERSONALITY.AGGRESSIVE && this.state === 'FIGHT') spd *= 1.5;
            if (this.personality === PERSONALITY.PASSIVE) spd *= 0.8;
            this.mesh.position.add(dir.multiplyScalar(spd));
            const targetAngle = Math.atan2(dir.x, dir.z);
            const currentRot = this.mesh.rotation.y;
            let diff = targetAngle - currentRot;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            this.mesh.rotation.y += diff * 0.1;
        }
    }

    interact() {
        if (!this.target) return;
        this.actionCooldown = 1.0;

        if (this.state === 'EAT') {
            const food = this.target; food.active = false; food.mesh.visible = false;
            this.growRandomStat(5);
            setTimeout(() => { if (food && food.respawn) food.respawn(); }, 5000);
            this.target = null;

        } else if (this.state === 'FRIENDLY') {
            const partner = this.target;

            // Interaction effect
            this.friendship = Math.min(this.friendship + 40, 200);
            partner.friendship = Math.min(partner.friendship + 20, 200);

            if (this === targetCreature || partner === targetCreature) {
                showNotif(this.name + "が" + partner.name + "と仲良くしている");
                updateStatsPanel(targetCreature); // Refresh UI
            }

            // Group Formation Logic
            if (this.friendship > 80 && partner.friendship > 80) {
                // Try create/merge group
                const maxGroupSize = 8;

                if (this.groupId === 0 && partner.groupId === 0) {
                    // New group
                    const newId = Math.floor(1000 + Math.random() * 9000); // Simple 4-digit ID
                    this.groupId = newId;
                    partner.groupId = newId;
                    if (this === targetCreature || partner === targetCreature) showNotif("新しい仲間グループ(" + newId + ")が結成された！");
                } else if (this.groupId !== 0 && partner.groupId === 0) {
                    // Partner joins this
                    const size = creatures.filter(c => c.groupId === this.groupId).length;
                    if (size < maxGroupSize) {
                        partner.groupId = this.groupId;
                        if (this === targetCreature || partner === targetCreature) showNotif(partner.name + "が仲間(" + this.groupId + ")に入った！");
                    }
                } else if (this.groupId === 0 && partner.groupId !== 0) {
                    // This joins partner
                    const size = creatures.filter(c => c.groupId === partner.groupId).length;
                    if (size < maxGroupSize) {
                        this.groupId = partner.groupId;
                        if (this === targetCreature || partner === targetCreature) showNotif(this.name + "が仲間(" + partner.groupId + ")に入った！");
                    }
                } else if (this.groupId !== partner.groupId) {
                    // Merge groups?
                    const size1 = creatures.filter(c => c.groupId === this.groupId).length;
                    const size2 = creatures.filter(c => c.groupId === partner.groupId).length;
                    if (size1 + size2 <= maxGroupSize) {
                        const oldId = partner.groupId;
                        const newId = this.groupId;
                        creatures.filter(c => c.groupId === oldId).forEach(c => c.groupId = newId);
                        if (this === targetCreature || partner === targetCreature) showNotif("グループ(" + oldId + ")が(" + newId + ")に合流した！");
                    }
                }
            }

            if (partner.personality === PERSONALITY.AGGRESSIVE) {
                if (Math.random() < 0.6) { partner.peacefulTimer = 180; }
            } else if (partner.state === 'FIGHT' && partner.target === this) {
                if (Math.random() < 0.4) { partner.state = 'WANDER'; partner.target = null; }
            }
            this.state = 'WANDER'; this.target = null;

        } else if (this.state === 'COURTSHIP') {
            const partner = this.target;

            // Interaction Update
            this.courtship = Math.min(this.courtship + 80, 200);
            partner.courtship = Math.min(partner.courtship + 100, 200);
            if (this === targetCreature || partner === targetCreature) {
                updateStatsPanel(targetCreature); // Refresh UI
            }

            let successRate = 0;

            // Logic Update: If both > 100, 100% success
            if (this.courtship > 100 && partner.courtship > 100) {
                successRate = 1.0;
            } else {
                // Fallback to integrity (rep) based
                if (this.rep >= 300 && partner.rep >= 300) successRate = 1.0;
                else if (this.rep >= 200 && partner.rep >= 200) successRate = 0.8;
                else if (this.rep >= 150 && partner.rep >= 150) successRate = 0.5;
            }

            if (Math.random() < successRate) {
                if (this === targetCreature || partner === targetCreature) showNotif("カップル成立！合体！");
                this.state = 'MERGING'; partner.state = 'MERGING';
                mergeCreatures(this, partner);
            } else {
                if (this === targetCreature || partner === targetCreature) showNotif("求愛失敗... まだ愛が足りない？");
                this.actionCooldown = 3.0;
            }
            if (this.hp > 0) this.state = 'WANDER';
            this.target = null;

        } else if (this.state === 'FIGHT') {
            const enemy = this.target;
            const dmg = Math.max(5, this.atk - enemy.def);
            enemy.hp -= dmg;
            if (enemy.personality === PERSONALITY.ACTIVE && Math.random() < 0.8) { if (enemy.hp > 0) enemy.setTarget('FIGHT', this); }
            const bump = new THREE.Vector3().subVectors(enemy.mesh.position, this.mesh.position).normalize().multiplyScalar(0.5);
            this.mesh.position.add(bump);
            if (enemy.hp <= 0) {
                scene.remove(enemy.mesh);
                this.growRandomStat(5);
                if (this === targetCreature) showNotif(enemy.name + "を食べた！");
                if (enemy === targetCreature) { targetCreature = null; hideStats(); }
            }
        }
    }

    growRandomStat(amount) {
        const r = Math.random();
        if (r < 0.25) { this.maxHp += amount; this.hp += amount; }
        else if (r < 0.5) this.atk += amount;
        else if (r < 0.75) this.def += amount;
        else this.rep += amount;
        this.hp = Math.min(this.hp + 20, this.maxHp);
    }

    animateDisplay(t) {
        if (this.type === TYPES.HUMANOID) {
            const walkCycle = Math.sin(t * 10);
            this.meshInner.rotation.z = walkCycle * 0.1;
            this.meshInner.position.y = Math.abs(Math.sin(t * 20)) * 0.5;
        } else if (this.type === TYPES.ANIMAL) {
            const runCycle = Math.sin(t * 15);
            this.meshInner.rotation.x = runCycle * 0.1;
            this.meshInner.position.y = Math.abs(Math.cos(t * 15)) * 0.5;
        } else if (this.type === TYPES.SLIME) {
            const s = 1 + Math.sin(t * 5) * 0.2;
            this.meshInner.scale.set(1 / s, s, 1 / s);
        } else if (this.type === TYPES.TENTACLE) {
            const wave = Math.sin(t * 8);
            this.meshInner.scale.x = 1 + wave * 0.2;
            this.meshInner.scale.y = 1 - wave * 0.2;
        }
    }

    toJSON() {
        return {
            name: this.name,
            type: this.type,
            color: this.color.getHex(),
            maxHp: this.maxHp,
            hp: this.hp,
            atk: this.atk,
            def: this.def,
            rep: this.rep,
            personality: this.personality,
            // Save new stats
            friendship: this.friendship,
            courtship: this.courtship,
            groupId: this.groupId,
            imageData: this.mesh.userData.imageData ? canvasToDataURL(this.mesh.userData.imageData) : null
        };
    }
}

// Helper
function canvasToDataURL(imageData) {
    const canvas = document.createElement('canvas');
    canvas.width = imageData.width;
    canvas.height = imageData.height;
    const ctx = canvas.getContext('2d');
    ctx.putImageData(imageData, 0, 0);
    return canvas.toDataURL();
}

// Global Interaction Logic
function mergeCreatures(c1, c2) {
    const midX = (c1.mesh.position.x + c2.mesh.position.x) / 2;
    const midZ = (c1.mesh.position.z + c2.mesh.position.z) / 2;
    scene.remove(c1.mesh); scene.remove(c2.mesh);
    creatures = creatures.filter(c => c !== c1 && c !== c2);
    if (targetCreature === c1 || targetCreature === c2) targetCreature = null;

    const maxRep = Math.max(c1.rep, c2.rep);
    let numChildren = 1;
    if (maxRep >= 100) numChildren = 10;
    else if (maxRep >= 80) numChildren = 5;
    else if (maxRep >= 50) numChildren = 2;

    showNotif(`${c1.name}と${c2.name}のカップルが成立！ ${numChildren}体の子供が誕生！`);

    for (let i = 0; i < numChildren; i++) {
        const parentForShape = Math.random() < 0.5 ? c1 : c2;
        const imgData = parentForShape.mesh.userData.imageData || null;
        const newColor = c1.color.clone().lerp(c2.color, 0.5);
        const offsetX = (Math.random() - 0.5) * 5;
        const offsetZ = (Math.random() - 0.5) * 5;

        let baby;
        if (imgData) {
            const info = generateCreatureMesh(imgData, parentForShape.type, newColor);
            baby = new Creature(false, info, midX + offsetX, midZ + offsetZ);
            baby.maxHp = 100; baby.hp = baby.maxHp;
            baby.atk = Math.floor(Math.random() * 80) + 20;
            baby.def = Math.floor(Math.random() * 80) + 10;
            baby.rep = Math.floor(Math.random() * 80) + 20;

            const statType = Math.floor(Math.random() * 4);
            const inheritFrom = Math.random() < 0.5 ? c1 : c2;
            if (statType === 0) { baby.maxHp = inheritFrom.maxHp + 10; baby.hp = baby.maxHp; }
            else if (statType === 1) { baby.atk = inheritFrom.atk + 5; }
            else if (statType === 2) { baby.def = inheritFrom.def + 5; }
            else { baby.rep = inheritFrom.rep + 5; }

            baby.personality = Math.floor(Math.random() * 3);

            // New: Inherit Group ID? Or start fresh? Often start fresh or inherit one.
            // Let's settle on fresh for now unless we want families.
            // Reset friendship/courtship for babies
            baby.friendship = 40;
            baby.courtship = 20;

            creatures.push(baby);
            // Removed auto-target
            // if (!targetCreature && i === 0) { targetCreature = baby; showStats(baby); }
        } else {
            spawnRandomCreature(midX + offsetX, midZ + offsetZ);
        }
    }
}
