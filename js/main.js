/* js/main.js — Game loop, controls, minimap, and No, I'm Not a Human / HGP interactions */
(function () {
  'use strict';

  const { clamp } = window.Math3D;
  const Sound = window.SoundEngine;

  const canvas = document.getElementById('gl-canvas');
  const roomNameEl = document.getElementById('room-name');
  const timeLabelEl = document.getElementById('time-label');
  const timeDotEl = document.getElementById('time-dot');
  const crosshairEl = document.getElementById('crosshair');
  const promptEl = document.getElementById('interact-prompt');
  const promptTextEl = document.getElementById('prompt-text');
  const subtitleBoxEl = document.getElementById('subtitle-box');
  const subtitleTextEl = document.getElementById('subtitle-text');
  const peepholeOverlay = document.getElementById('peephole-overlay');
  const peepholeDialogEl = document.getElementById('peephole-dialog');
  const peepholeActionsEl = document.getElementById('peephole-actions');

  const btnCycle = document.getElementById('btn-cycle');
  const btnCycleText = document.getElementById('btn-cycle-text');
  const btnFlashlight = document.getElementById('btn-flashlight');
  const btnKnock = document.getElementById('btn-knock');
  const btnInventory = document.getElementById('btn-inventory');
  const invBadgeCountEl = document.getElementById('inv-badge-count');
  const btnCharacter = document.getElementById('btn-character');
  const btnCharText = document.getElementById('btn-char-text');
  const btnSound = document.getElementById('btn-sound');
  const btnLock = document.getElementById('btn-lock');

  const healthPipsEl = document.getElementById('health-pips');
  const healthValEl = document.getElementById('health-val');
  const hungerFillEl = document.getElementById('hunger-fill');
  const hungerValEl = document.getElementById('hunger-val');
  const fuelFillEl = document.getElementById('fuel-fill');
  const fuelValEl = document.getElementById('fuel-val');
  const thirstFillEl = document.getElementById('thirst-fill');
  const thirstValEl = document.getElementById('thirst-val');
  const batteryStatusEl = document.getElementById('battery-status');
  const hygieneStatusEl = document.getElementById('hygiene-status');
  const jerrycanStatusEl = document.getElementById('jerrycan-status');

  const inventoryPanel = document.getElementById('inventory-panel');
  const invSlotTotalEl = document.getElementById('inv-slot-total');
  const backpackSlotsEl = document.getElementById('backpack-slots');
  const backpackActionsEl = document.getElementById('backpack-actions');
  const invEmptyEl = document.getElementById('inventory-empty');
  const gamepadBadgeEl = document.getElementById('gamepad-badge');
  const mobileControlsEl = document.getElementById('mobile-controls');

  const modalOverlay = document.getElementById('modal-overlay');
  const modalCard = document.getElementById('modal-card');
  const modalClose = document.getElementById('modal-close');
  const modalVisual = document.getElementById('modal-visual');
  const modalTitle = document.getElementById('modal-title');
  const modalDesc = document.getElementById('modal-desc');
  const modalChoices = document.getElementById('modal-choices');

  const remoteHudBar = document.getElementById('remote-hud-bar');
  const remoteHudLabel = document.getElementById('remote-hud-label');
  const btnTvPrev = document.getElementById('btn-tv-prev');
  const btnTvNext = document.getElementById('btn-tv-next');
  const btnTvPower = document.getElementById('btn-tv-power');
  const showerHudBar = document.getElementById('shower-hud-bar');
  const showerHudLabel = document.getElementById('shower-hud-label');
  const btnScrubArms = document.getElementById('btn-scrub-arms');
  const btnScrubHead = document.getElementById('btn-scrub-head');
  const btnExitTub = document.getElementById('btn-exit-tub');

  let engine;
  try {
    engine = new window.Engine3D(canvas);
  } catch (err) {
    document.body.innerHTML = `<div style="padding:40px;font-family:monospace;color:#7fffe0;background:#030705">
      <h2>Erro ao iniciar WebGL 3D</h2><p>${err.message}</p></div>`;
    return;
  }

  let subtitleTimer = null;
  function showSubtitle(text, ms = 4200) {
    subtitleTextEl.textContent = text;
    subtitleBoxEl.classList.remove('hidden');
    clearTimeout(subtitleTimer);
    subtitleTimer = setTimeout(() => {
      subtitleBoxEl.classList.add('hidden');
    }, ms);
  }

  let visitorAtDoor = false;
  let visitorDialogStep = 0;

  const BATTERY_DEFS = {
    green: { id: 'green', name: 'Pilha Alcalina (Verde)', short: 'Verde 100W', maxW: 100, color: [0.95, 1.0, 0.90] },
    red:   { id: 'red',   name: 'Pilha Pro (Vermelha)',  short: 'Verm. 250W', maxW: 250, color: [1.0, 0.94, 0.88] },
    blue:  { id: 'blue',  name: 'Pilha Max (Azul)',      short: 'Azul 500W',  maxW: 500, color: [0.88, 0.96, 1.0] }
  };
  const FLASHLIGHT_DEFS = {
    1: { id: 1, name: 'Lanterna Tática', powerMult: 1.0 },
    2: { id: 2, name: 'Lanterna Militar', powerMult: 1.18 },
    3: { id: 3, name: 'Lanterna Industrial', powerMult: 1.48 }
  };

  const vitals = {
    health: 3,
    maxHealth: 5,
    hunger: 65,
    maxHunger: 100,
    starveTimer: 0,
    thirst: 75,
    maxThirst: 100,
    thirstTimer: 0,
    dayCount: 1,
    sleepiness: 15,
    unwashedSeconds: 0,
    daysWithoutShower: 0,
    showeredToday: true
  };
  const MAX_BACKPACK = 5;
  const inventory = {
    potinhos: 0,
    waterBottles: 0,
    hasFlashlight: false,
    flashlights: [], // 1=Tatica, 2=Militar, 3=Industrial
    activeFlashlightId: 1,
    batteries: { green: 0, red: 0, blue: 0 },
    activeBattery: null, // { type, currentW, maxW }
    hasGateKey: false
  };
  const chestStorage = {
    flashlight: true,
    flashlight2: true,
    potinhos: 0,
    gateKey: false
  };
  let basementFoodCount = 0;

  function getBackpackItemsList() {
    const items = [];
    if (inventory.hasFlashlight) {
      const fDef = FLASHLIGHT_DEFS[inventory.activeFlashlightId] || FLASHLIGHT_DEFS[1];
      const fCount = inventory.flashlights.length > 1 ? ` (${inventory.flashlights.length}x)` : '';
      items.push({ id: 'flashlight', icon: '🔦', name: `${fDef.name}${fCount}`, sub: engine.player.flashlight ? 'Ligada na mão' : 'Desligada [F]' });
    }
    const totBats = inventory.batteries.green + inventory.batteries.red + inventory.batteries.blue;
    if (totBats > 0) {
      items.push({
        id: 'batteries',
        icon: '🔋',
        name: `Pilhas x${totBats}`,
        sub: `Vd:${inventory.batteries.green} Vm:${inventory.batteries.red} Az:${inventory.batteries.blue} [R]`
      });
    }
    if (inventory.waterBottles > 0) {
      items.push({ id: 'water', icon: '💧', name: `Água x${inventory.waterBottles}`, sub: '+45% Sede [2]' });
    }
    if (inventory.hasGateKey) {
      items.push({ id: 'gateKey', icon: '🔑', name: 'Chave HGP', sub: 'Abre portão' });
    }
    if (exterior && exterior.state && exterior.state.heldCan && exterior.state.heldCan.hasCan) {
      const f = Math.round(exterior.state.heldCan.fuel);
      items.push({ id: 'jerrycan', icon: '⛽', name: f > 1 ? `Galão ${f}%` : 'Galão 0%', sub: f > 1 ? 'Pronto p/ motor' : 'Encha no tambor' });
    }
    if (inventory.potinhos > 0) {
      items.push({ id: 'potinho', icon: '🥣', name: `Comida x${inventory.potinhos}`, sub: '+35% Fome [1]' });
    }
    return items;
  }

  function getBackpackCount() {
    return getBackpackItemsList().length;
  }

  function hasBackpackRoom(stackKey) {
    // Allow stacking into existing backpack slot cleanly while respecting MAX_BACKPACK=5 unique categories!
    if (stackKey && getBackpackItemsList().some((it) => it.id === stackKey)) {
      return true;
    }
    if (getBackpackCount() >= MAX_BACKPACK) {
      showSubtitle(`🎒 Mochila cheia (${MAX_BACKPACK}/${MAX_BACKPACK} slots)! Beba água, coma ou guarde itens no baú.`);
      return false;
    }
    return true;
  }

  function updateVitalsAndInventoryUI() {
    healthPipsEl.innerHTML = '';
    for (let i = 0; i < vitals.maxHealth; i++) {
      const pip = document.createElement('div');
      pip.className = 'hp-pip' + (i < vitals.health ? ' filled' : '');
      healthPipsEl.appendChild(pip);
    }
    healthValEl.textContent = `${vitals.health}/${vitals.maxHealth}`;
    const pct = Math.max(0, Math.min(100, Math.round(vitals.hunger)));
    hungerFillEl.style.width = `${pct}%`;
    hungerFillEl.classList.toggle('low', pct < 30);
    hungerValEl.textContent = `${pct}%`;

    if (thirstFillEl && thirstValEl) {
      const tp = Math.max(0, Math.min(100, Math.round(vitals.thirst)));
      thirstFillEl.style.width = `${tp}%`;
      thirstFillEl.classList.toggle('low', tp < 30);
      thirstValEl.textContent = `${tp}%`;
    }
    if (batteryStatusEl) {
      if (inventory.activeBattery && inventory.activeBattery.currentW > 0.05) {
        const b = inventory.activeBattery;
        const bp = Math.round((b.currentW / b.maxW) * 100);
        const def = BATTERY_DEFS[b.type];
        batteryStatusEl.textContent = `${def ? def.short : b.type} (${bp}%)`;
        batteryStatusEl.classList.toggle('empty', bp <= 15);
      } else {
        batteryStatusEl.textContent = 'Sem Pilha (0%)';
        batteryStatusEl.classList.add('empty');
      }
    }
    if (hygieneStatusEl) {
      const dirty = vitals.daysWithoutShower >= 1 || vitals.unwashedSeconds >= 180;
      hygieneStatusEl.textContent = dirty
        ? `🤢 Sujo (>1d! Monstro Fareja)`
        : `Limpo | Dia ${vitals.dayCount}`;
      hygieneStatusEl.classList.toggle('empty', dirty);
    }

    const items = getBackpackItemsList();
    const total = items.length;
    invBadgeCountEl.textContent = `${total}/${MAX_BACKPACK}`;
    if (invSlotTotalEl) invSlotTotalEl.textContent = String(total);

    if (backpackSlotsEl) {
      backpackSlotsEl.innerHTML = '';
      for (let i = 0; i < MAX_BACKPACK; i++) {
        const slot = document.createElement('div');
        const it = items[i];
        slot.className = 'bp-slot' + (it ? ' filled' : '');
        if (it) {
          slot.title = `${it.name} — ${it.sub}`;
          slot.innerHTML = `<span class="bp-slot-icon">${it.icon}</span><span class="bp-slot-name">${it.name}</span>`;
        } else {
          slot.innerHTML = `<span style="opacity:0.35">•</span>`;
        }
        backpackSlotsEl.appendChild(slot);
      }
    }

    if (backpackActionsEl) {
      backpackActionsEl.innerHTML = '';
      const addAct = (label, fn) => {
        const b = document.createElement('button');
        b.className = 'inv-btn';
        b.textContent = label;
        b.addEventListener('click', () => { Sound.unlock(); fn(); });
        backpackActionsEl.appendChild(b);
      };
      if (inventory.hasFlashlight) {
        addAct(engine.player.flashlight ? '🔦 Apagar [F]' : '🔦 Ligar [F]', toggleFlashlight);
        if (inventory.flashlights.length > 1) {
          addAct('🔄 Trocar Lanterna [T]', cycleFlashlightType);
        }
      }
      if (inventory.batteries.green + inventory.batteries.red + inventory.batteries.blue > 0) {
        addAct('🔋 Trocar Pilha [R]', () => equipNextBattery(true));
      }
      if (inventory.potinhos > 0) {
        addAct(`🍽 Comer (${inventory.potinhos}) [1]`, eatPotinho);
        addAct('❄ Geladeira', () => storePotinhoInFridge(-1, false));
      }
      if (inventory.waterBottles > 0) {
        addAct(`💧 Beber Água (${inventory.waterBottles}) [2]`, drinkWaterBottle);
      }
      if (exterior && exterior.state && exterior.state.heldCan && exterior.state.heldCan.hasCan) {
        addAct('⬇ Largar Galão', () => {
          exterior.dropHeldCan();
          updateVitalsAndInventoryUI();
          showSubtitle('Você devolveu o galão ao chão.');
        });
      }
    }
    invEmptyEl.classList.toggle('hidden', total > 0);
  }

  function openModal({ title, desc, visualHTML, fullscreen, choices }) {
    if (document.pointerLockElement === canvas) {
      document.exitPointerLock();
    }
    modalOverlay.classList.toggle('fullscreen-view', !!fullscreen);
    modalTitle.textContent = title || '';
    modalDesc.textContent = desc || '';
    modalVisual.innerHTML = visualHTML || '';
    modalVisual.style.display = visualHTML ? 'flex' : 'none';

    modalChoices.innerHTML = '';
    (choices || []).forEach((ch) => {
      const btn = document.createElement('button');
      btn.className = 'modal-choice-btn';
      btn.textContent = ch.label;
      btn.addEventListener('click', () => ch.onClick());
      modalChoices.appendChild(btn);
    });

    modalOverlay.classList.remove('hidden');
  }

  let activeWin7Cleanup = null;

  function closeModal() {
    if (activeWin7Cleanup) {
      activeWin7Cleanup();
      activeWin7Cleanup = null;
    }
    if (modalCard) modalCard.classList.remove('win7-mode');
    modalOverlay.classList.add('hidden');
    modalOverlay.classList.remove('fullscreen-view');
    if (exterior && exterior.setGuardTalking) exterior.setGuardTalking(false);
  }

  modalClose.addEventListener('click', closeModal);
  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) closeModal();
  });

  let activeScene = 'house'; // Dynamically tracks 'house' vs 'cena2' (exterior) in ONE unified seamless 3D world!

  // Build ONE Unified Continuous 3D World (House Interior + Seamless Exterior Porch, Car & HGP — ZERO Teleport!)
  const unifiedWorld = engine.createWorld({ fogNight: 0.065, fogDay: 0.040, ambientBoost: 0 });
  engine.useWorld(unifiedWorld);
  if (engine.initCCTVMonitor) engine.initCCTVMonitor('tvLiveFeed', 256);

  const house = window.HouseBuilder.buildHouse(engine, {
    isOutside: () => isPlayerOutside(engine.player.x, engine.player.y, engine.player.z),
    onSubtitle: (msg) => showSubtitle(msg),
    onShowNote: (title, text) => {
      openModal({
        title,
        desc: text,
        visualHTML: '',
        choices: [{ label: 'Guardar / Fechar', onClick: closeModal }]
      });
    },
    onToggleDayNight: () => toggleDayNight(true),
    onSleep: (spot) => handlePlayerSleep(spot),
    onTakeShower: () => {
      updateShowerHud();
    },
    onBreakerChange: () => {
      applyTVChannel();
      updateRemoteHud();
      updateShowerHud();
    },
    onRemotePickup: () => {
      updateRemoteHud();
      showSubtitle('📺 Controle Remoto na mão! Use [Q] Canal Anterior | [X] Próximo Canal | [G] Ligar/Desligar TV | [V] Guardar/Sacar.');
    },
    onRemoteDrop: () => {
      updateRemoteHud();
      showSubtitle('📺 Você colocou o Controle Remoto de volta em cima da mesa.');
    },
    onPutPotinhoOnPlate: () => {
      if (inventory.potinhos <= 0) {
        Sound.playLockedRattle();
        showSubtitle('🥣 Você precisa ter pelo menos 1 Potinho na mochila! Pegue na geladeira.');
        return false;
      }
      inventory.potinhos--;
      updateVitalsAndInventoryUI();
      return true;
    },
    onEatHotMeal: () => {
      vitals.health = Math.min(vitals.maxHealth, vitals.health + 2);
      vitals.hunger = Math.min(vitals.maxHunger, vitals.hunger + 55);
      vitals.starveTimer = 0;
      updateVitalsAndInventoryUI();
    },
    onPCInteract: () => openPCModal(),
    onNoise: (x, y, z, r) => {
      if (exterior && exterior.triggerSoundEvent) exterior.triggerSoundEvent(x, y, z, r);
    },
    canUseBattery: () => ensureBatteryLoaded(),
    onTakeBattery: (type) => takeBattery(type),
    onTakeIndustrialFlashlight: () => giveFlashlightType(3),
    onTakeWaterBottle: () => takeWaterBottle(),
    onBasementFoodInteract: (slotIdx) => handleBasementFood(slotIdx),
    onTakePotinho: () => {
      if (!hasBackpackRoom('potinho')) return false;
      inventory.potinhos++;
      Sound.playSwitchClick();
      updateVitalsAndInventoryUI();
      showSubtitle(`🎒 Pegou 1 Potinho de comida. Na mochila: ${getBackpackCount()}/${MAX_BACKPACK}.`);
      return true;
    },
    onTakeFlashlightFromChest: (slotId) => takeFlashlightFromChest(slotId),
    onTakePotinhoFromChest: () => {
      if (!chestStorage.potinhos || !hasBackpackRoom('potinho')) return;
      chestStorage.potinhos--;
      inventory.potinhos++;
      Sound.playSwitchClick();
      house.syncChestVisuals && house.syncChestVisuals(chestStorage);
      updateVitalsAndInventoryUI();
    },
    onTakeKeyFromChest: () => {
      if (!chestStorage.gateKey || !hasBackpackRoom('gateKey')) return;
      chestStorage.gateKey = false;
      inventory.hasGateKey = true;
      Sound.playSwitchClick();
      house.syncChestVisuals && house.syncChestVisuals(chestStorage);
      updateVitalsAndInventoryUI();
    },
    onDepositChestItem: () => depositOneItemToChest(),
    onPlacePotinhoInFridge: (shelfIdx) => storePotinhoInFridge(shelfIdx, true),
    onEnterBasement: () => {
      engine.player.x = 0;
      engine.player.y = -3.2;
      engine.player.z = -1.0;
      engine.player.yaw = Math.PI;
      Sound.playFootstep('concrete');
      showSubtitle('Você desceu pela escada para o porão úmido.');
    },
    onExitBasement: () => {
      engine.player.x = 0;
      engine.player.y = 0;
      engine.player.z = 1.65;
      engine.player.yaw = 0;
      Sound.playFootstep('wood');
      showSubtitle('Você subiu de volta para o corredor principal.');
    },
    onPeephole: () => enterPeephole3D(),
    onWindowPeek: (cfg) => openWindowPeekModal(cfg),
    onTVInteract: () => {
      if (!house.state.hasRemoteInHand) {
        showSubtitle('📺 Pegue o Controle Remoto na mesa de centro da sala para trocar de canal!');
        return;
      }
      stepTVChannel(1);
    },
    onRemoteInteract: () => {
      if (!house.state.hasRemoteInHand) {
        house.state.hasRemoteInHand = true;
      }
      updateRemoteHud();
    },
    onMirror: () => openMirrorModal(),
    onPhone: () => openPhoneModal()
  });

  // Build Exterior (Unified Open Yard: Porch, Generator, 3D Jerrycans, Car, Streetlight, Favela & HGP)
  const exterior = window.ExteriorBuilder.buildCena2(engine, {
    onSubtitle: (msg) => showSubtitle(msg),
    onShowNote: (title, text) => {
      openModal({
        title,
        desc: text,
        visualHTML: '',
        choices: [{ label: 'Guardar / Fechar', onClick: closeModal }]
      });
    },
    isHouseLocked: () => house.state.frontDoorLocked,
    onPowerChange: (on) => {
      house.setPowerEnabled(on);
      applyTVChannel();
    },
    onTalkGateGuy: () => openGateGuyModal(),
    canPickupItem: () => hasBackpackRoom(),
    onInventoryChanged: () => updateVitalsAndInventoryUI(),
    onTakeBattery: (type) => takeBattery(type),
    onTakeHospitalFood: () => {
      if (!hasBackpackRoom('potinho')) return false;
      inventory.potinhos++;
      Sound.playSwitchClick();
      updateVitalsAndInventoryUI();
      showSubtitle(`🥪 Alimento encontrado e guardado! Pode armazenar nas prateleiras do porão.`);
      return true;
    },
    onPickupElevatorPart: (partKey) => {
      const names = { gear1: 'Engrenagem 1', gear2: 'Engrenagem 2', spring: 'Mola de Aço', wiring: 'Fiação Elétrica' };
      showSubtitle(`🔧 Peça do Elevador encontrada: ${names[partKey] || partKey}!`);
    },
    onOpenElevatorUI: () => openElevatorModal(),
    onMonsterHit: () => {
      vitals.health = Math.max(0, vitals.health - 1);
      if (vitals.health <= 0) {
        engine.player.x = 0; engine.player.y = 0; engine.player.z = -6.2; engine.player.yaw = 0;
        vitals.health = 3;
        showSubtitle('💀 A criatura rasgou você no escuro! Você acordou ferido no quarto...');
      } else {
        showSubtitle(`🩸 A criatura atacou você! (-1 Vida | ${vitals.health}/5) Aponte a lanterna na cara dela!`);
      }
      updateVitalsAndInventoryUI();
    },
    onFindGateKey: () => {
      if (!hasBackpackRoom('gateKey')) return false;
      inventory.hasGateKey = true;
      Sound.playSwitchClick();
      updateVitalsAndInventoryUI();
      showSubtitle(`🔑 Você encontrou a Chave do Cadeado do Portão no mato! (${getBackpackCount()}/${MAX_BACKPACK} na mochila) — O vigia da guarita fechou a cortina.`);
      return true;
    },
    hasGateKey: () => inventory.hasGateKey,
    onUnlockGate: () => {
      inventory.hasGateKey = false;
      updateVitalsAndInventoryUI();
    }
  });
  if (house.syncChestVisuals) house.syncChestVisuals(chestStorage);
  if (engine.bakeStaticGeometry) engine.bakeStaticGeometry();

  // Character Model Selector (cycles through all 4 rigged 15-bone multiplayer-ready 3D models live!)
  let currentCharIdx = 0;
  if (btnCharacter && window.CharacterFactory) {
    btnCharacter.addEventListener('click', () => {
      Sound.unlock();
      Sound.playSwitchClick();
      const list = window.CharacterFactory.PRESETS;
      currentCharIdx = (currentCharIdx + 1) % list.length;
      const preset = list[currentCharIdx];
      if (house.setCharacterPreset) house.setCharacterPreset(preset.id);
      if (btnCharText) btnCharText.textContent = preset.name.split(' ')[0];
      showSubtitle(`👤 Personagem 3D alterado para: ${preset.name}. Olhe no espelho do banheiro para ver o modelo!`);
    });
  }

  let peepholeActive = false;
  let savedPeepholeCam = null;

  function isPlayerOutside(px, py, pz) {
    if (py < -1.5 && pz < 15.0) return false; // House Basement
    // Inside real rooms check
    for (const r of house.state.rooms) {
      if (r.id === 'basement') continue;
      if (px >= r.x1 - 0.12 && px <= r.x2 + 0.12 && pz >= r.z1 - 0.12 && pz <= r.z2 + 0.12) {
        return false;
      }
    }
    return true;
  }

  function openGateGuyModal() {
    if (exterior.state.keyFound) {
      openModal({
        title: 'GUARITA DO HOSPITAL GERAL DE URGÊNCIA',
        desc: 'A cortina da janela da guarita está fechada e a luz apagada. Assim que você encontrou a chave, o vigia trancou tudo e foi para casa.',
        choices: [{ label: 'Sair', onClick: closeModal }]
      });
      return;
    }
    if (exterior && exterior.setGuardTalking) exterior.setGuardTalking(true);
    openModal({
      title: 'VIGIA NA JANELA DA GUARITA',
      desc: 'O vigia espia pela janela iluminada da guarita:\n“Cara, que noite pesada... tá tudo quieto demais lá dentro do Hospital.”',
      choices: [
        {
          label: '🔑 “Ei, cadê a chave do portão?”',
          onClick: () => openModal({
            title: 'VIGIA DA GUARITA',
            desc: '“Ih rapaz... acho que perdi a chave por aí no mato perto da entrada. Nem tô ligando muito: é o meu último plantão hoje mesmo, o mundo tá acabando lá fora e já já eu tô indo pra casa.”',
            choices: [{ label: 'Voltar para procurar no mato', onClick: closeModal }]
          })
        },
        {
          label: '💬 “Tá tudo tranquilo por aqui hoje?”',
          onClick: () => openModal({
            title: 'VIGIA DA GUARITA',
            desc: '“Nada tranquilo... apagaram quase tudo e não deixam ninguém passar sem a chave do cadeado. Só quero bater meu ponto e sair antes do amanhecer.”',
            choices: [
              {
                label: '🔑 Perguntar onde está a chave',
                onClick: () => openModal({
                  title: 'VIGIA DA GUARITA',
                  desc: '“Devo ter deixado cair no mato perto da entrada quando corri pro posto. É meu último plantão — o mundo tá acabando e já já vou pra casa.”',
                  choices: [{ label: 'Fechar', onClick: closeModal }]
                })
              },
              { label: 'Voltar', onClick: closeModal }
            ]
          })
        },
        { label: 'Afastar-se', onClick: closeModal }
      ]
    });
  }

  function renderPeepholeOverlay() {
    peepholeActionsEl.innerHTML = '';
    const addBtn = (label, fn) => {
      const btn = document.createElement('button');
      btn.className = 'modal-choice-btn';
      btn.textContent = label;
      btn.addEventListener('click', fn);
      peepholeActionsEl.appendChild(btn);
    };

    if (visitorAtDoor) {
      const lines = [
        '“Me deixa entrar. Lá fora tá um inferno.”',
        '“Eu vim do HGP — Hospital Geral de Urgência. Estão fechando tudo lá embaixo...”',
        '“Não sou um deles. Olha pra minha cara... por favor, abre essa porta.”'
      ];
      peepholeDialogEl.textContent = lines[visitorDialogStep % lines.length];
      addBtn('💬 Continuar ouvindo', () => {
        visitorDialogStep++;
        renderPeepholeOverlay();
      });
      addBtn('🔒 Mandar embora', () => {
        visitorAtDoor = false;
        if (exterior.state.porchVisitor) exterior.state.porchVisitor.visible = false;
        Sound.playLockedRattle();
        renderPeepholeOverlay();
        showSubtitle('Os passos se afastaram da varanda.');
      });
    } else {
      peepholeDialogEl.textContent = 'Olhando pelo olho mágico em tempo real: você vê exatamente o que está lá fora agora.';
      addBtn('✊ Simular batida na porta', () => {
        triggerKnock();
        renderPeepholeOverlay();
      });
    }

    addBtn('🚪 Abrir Porta da Frente', () => {
      if (!engine.isNight) {
        Sound.playLockedRattle();
        showSubtitle('☀ Não pode abrir a porta principal durante o dia!');
        return;
      }
      if (house.state.frontDoorLocked) {
        Sound.playLockedRattle();
        showSubtitle('🔒 A porta está trancada por dentro! Afaste-se e destranque o ferrolho primeiro.');
        return;
      }
      exitPeephole3D();
      if (!house.state.frontDoor.open) {
        house.state.frontDoor.open = true;
        house.state.frontDoor.targetAngle = house.state.frontDoor.swingSign * 1.48;
        house.state.frontDoor.handleDip = 1.0;
        Sound.playDoorCreak(true, 'heavy');
      }
      showSubtitle('Você abriu a Porta da Frente. Caminhe para fora normalmente!');
    });
    addBtn('✕ Afastar [E / ESC]', () => exitPeephole3D());
  }

  function enterPeephole3D() {
    if (document.pointerLockElement === canvas) {
      document.exitPointerLock();
    }
    if (!peepholeActive) {
      savedPeepholeCam = {
        x: engine.player.x,
        y: engine.player.y,
        z: engine.player.z,
        yaw: engine.player.yaw,
        pitch: engine.player.pitch
      };
    }
    peepholeActive = true;
    if (exterior.state.porchVisitor) {
      exterior.state.porchVisitor.visible = visitorAtDoor;
    }
    // Position eye right outside the closed front door looking +Z out onto the real porch & yard!
    engine.player.x = 0;
    engine.player.y = 0.04;
    engine.player.z = 5.42;
    engine.player.yaw = Math.PI;
    engine.player.pitch = -0.04;
    peepholeOverlay.classList.remove('hidden');
    renderPeepholeOverlay();
  }

  function exitPeephole3D() {
    if (!peepholeActive) return;
    peepholeActive = false;
    peepholeOverlay.classList.add('hidden');
    if (savedPeepholeCam) {
      engine.player.x = savedPeepholeCam.x;
      engine.player.y = savedPeepholeCam.y;
      engine.player.z = savedPeepholeCam.z;
      engine.player.yaw = savedPeepholeCam.yaw;
      engine.player.pitch = savedPeepholeCam.pitch;
    }
  }

  function openWindowPeekModal(cfg) {
    if (cfg.videoSrc) {
      const src = (cfg.id === 'bed-left' && window.BedroomVideos && window.BedroomVideos.left)
        ? window.BedroomVideos.left
        : (cfg.id === 'bed-right' && window.BedroomVideos && window.BedroomVideos.right)
          ? window.BedroomVideos.right
          : cfg.videoSrc;
      const desc = cfg.id === 'bed-left'
        ? 'Você espia pela janela esquerda do quarto...'
        : 'Você espia pela janela direita do quarto...';
      openModal({
        title: `ESPIANDO PELA JANELA — ${cfg.name.toUpperCase()}`,
        desc,
        visualHTML: `<video src="${src}" autoplay loop muted playsinline></video>`,
        fullscreen: true,
        choices: [{ label: 'Recuar da janela', onClick: closeModal }]
      });
      return;
    }
    const imgSrc = cfg.id.includes('front') ? '1.png' : (cfg.id.includes('living') || cfg.id.includes('bed') ? 'Cena 2.jpg' : 'cena 1.jpg');
    const desc = cfg.id.includes('front')
      ? 'Pela janela da frente você vê alguém sentado numa cadeira diante do portão do HGP...'
      : 'Lá fora, o morro e o Hospital Geral de Urgência brilham sob a luz verde noturna.';
    openModal({
      title: `ESPIANDO PELA JANELA — ${cfg.name.toUpperCase()}`,
      desc,
      visualHTML: `<img src="${imgSrc}" alt="Vista da janela">`,
      fullscreen: true,
      choices: [{ label: 'Recuar da janela', onClick: closeModal }]
    });
  }

  const TV_CHANNELS = [
    {
      tag: 'CÂMERA 01 (AO VIVO) — VARANDA / FRENTE',
      camIdx: 0,
      text: 'CFTV EXTERNO 01: Monitoramento ao vivo da varanda e frente da casa na tela da TV.'
    },
    {
      tag: 'CÂMERA 02 (AO VIVO) — FUNDOS / MOTOR',
      camIdx: 1,
      text: 'CFTV EXTERNO 02: Monitoramento ao vivo dos fundos e motor gerador na tela da TV.'
    },
    {
      tag: 'CÂMERA 03 (AO VIVO) — ESTRADA / HOSPITAL',
      camIdx: 2,
      text: 'CFTV EXTERNO 03: Monitoramento ao vivo da estrada rumo à guarita e ao HGP.'
    },
    {
      tag: 'CÂMERA 04 (AO VIVO) — LATERAL OESTE / MATA',
      camIdx: 3,
      text: 'CFTV EXTERNO 04: Monitoramento ao vivo da mata fechada na lateral oeste da casa.'
    },
    {
      tag: 'CANAL 03 — ALERTA HGP URGÊNCIA',
      camIdx: -1,
      text: 'COMUNICADO OFICIAL: Evitem contato visual prolongado.\nFechem todas as cortinas ao anoitecer.\nSintomas suspeitos: olhos vermelhos, dentes impecáveis, sujeira sob as unhas.'
    },
    {
      tag: 'CANAL 07 — REDE LOCAL',
      camIdx: -1,
      text: '...transmissão interrompida...\n“Se baterem na sua porta depois da meia-noite, pergunte de onde vieram.”'
    }
  ];

  function updateRemoteHud() {
    if (!remoteHudBar || !house || !house.state) return;
    if (!house.state.hasRemoteInHand) {
      remoteHudBar.classList.add('hidden');
      return;
    }
    remoteHudBar.classList.remove('hidden');
    const ch = TV_CHANNELS[house.state.tvChannel % TV_CHANNELS.length];
    const powered = house.state.powerOn && house.state.breakers.appliances;
    if (!powered) {
      remoteHudLabel.textContent = '📺 TV SEM ENERGIA (Verifique Gerador / Disjuntor Eletro)';
    } else if (!house.state.tvOn) {
      remoteHudLabel.textContent = '📺 TV DESLIGADA — Pressione [G] para ligar (0.5W)';
    } else if (ch.camIdx >= 0 && !house.state.breakers.cameras) {
      remoteHudLabel.textContent = `📺 ${ch.tag} (DISJUNTOR CÂMERAS OFF!)`;
    } else {
      remoteHudLabel.textContent = `📺 ${ch.tag} (0.5W)`;
    }
  }

  function applyTVChannel() {
    if (!house || !house.state) return;
    const ch = TV_CHANNELS[house.state.tvChannel % TV_CHANNELS.length];
    const cams = (exterior && exterior.state && exterior.state.cameras) ? exterior.state.cameras : [];
    const poweredOn = house.state.powerOn && house.state.breakers.appliances && house.state.tvOn;
    if (!poweredOn) {
      if (engine.setCCTVCam) engine.setCCTVCam(null);
      if (engine.setCCTVEnabled) engine.setCCTVEnabled(false);
      house.state.tvScreen.visible = true;
      house.state.tvScreen.tex = 'tvOff';
      house.state.tvScreen.emissive = 0.0;
      if (house.state.tvScreenFbo) house.state.tvScreenFbo.visible = false;
      house.state.tvLight.enabled = false;
      updateRemoteHud();
      return;
    }
    if (ch.camIdx >= 0 && cams[ch.camIdx] && engine.setCCTVCam && house.state.breakers.cameras) {
      engine.setCCTVCam(cams[ch.camIdx]);
      if (engine.setCCTVEnabled) engine.setCCTVEnabled(true);
      house.state.tvScreen.visible = false;
      if (house.state.tvScreenFbo) house.state.tvScreenFbo.visible = true;
      house.state.tvLight.enabled = true;
    } else if (ch.camIdx >= 0 && !house.state.breakers.cameras) {
      if (engine.setCCTVCam) engine.setCCTVCam(null);
      if (engine.setCCTVEnabled) engine.setCCTVEnabled(false);
      if (house.state.tvScreenFbo) house.state.tvScreenFbo.visible = false;
      house.state.tvScreen.visible = true;
      house.state.tvScreen.tex = 'tvOff';
      house.state.tvScreen.emissive = 0.18;
      house.state.tvLight.enabled = true;
    } else {
      if (engine.setCCTVCam) engine.setCCTVCam(null);
      if (engine.setCCTVEnabled) engine.setCCTVEnabled(false);
      if (house.state.tvScreenFbo) house.state.tvScreenFbo.visible = false;
      house.state.tvScreen.visible = true;
      house.state.tvScreen.tex = 'tvAlert';
      house.state.tvScreen.emissive = 0.72;
      house.state.tvLight.enabled = true;
    }
    updateRemoteHud();
  }
  applyTVChannel();

  function stepTVChannel(dir) {
    if (!house.state.hasRemoteInHand) return;
    if (!house.state.powerOn || !house.state.breakers.appliances) {
      Sound.playLockedRattle();
      showSubtitle('⚡ TV sem energia! Verifique o gerador e o disjuntor de Eletrodomésticos.');
      updateRemoteHud();
      return;
    }
    house.state.tvOn = true;
    house.state.tvChannel = (house.state.tvChannel + dir + TV_CHANNELS.length) % TV_CHANNELS.length;
    Sound.playSwitchClick();
    applyTVChannel();
    const ch = TV_CHANNELS[house.state.tvChannel];
    showSubtitle(`📺 Canal alterado: ${ch.tag}`);
  }

  function toggleTVPower() {
    if (!house.state.hasRemoteInHand) return;
    if (!house.state.powerOn || !house.state.breakers.appliances) {
      Sound.playLockedRattle();
      showSubtitle('⚡ TV sem energia! Verifique o gerador e o disjuntor de Eletrodomésticos.');
      updateRemoteHud();
      return;
    }
    house.state.tvOn = !house.state.tvOn;
    Sound.playSwitchClick();
    applyTVChannel();
    showSubtitle(house.state.tvOn ? '📺 TV ligada (0.5W).' : '📺 TV desligada.');
  }

  function updateShowerHud() {
    if (!showerHudBar || !house || !house.state) return;
    if (!house.state.inBathtub) {
      showerHudBar.classList.add('hidden');
      return;
    }
    showerHudBar.classList.remove('hidden');
    const armsOk = house.state.showerWashArms >= 1;
    const headOk = house.state.showerWashHead >= 1;
    if (btnScrubArms) btnScrubArms.textContent = armsOk ? '✅ Braços Limpos [K]' : '🧴 Esfregar Braços [K]';
    if (btnScrubHead) btnScrubHead.textContent = headOk ? '✅ Cabeça Limpa [L]' : '🫧 Limpar Cabeça [L]';
    if (!house.state.showerOn) {
      showerHudLabel.textContent = '🛁 NA BANHEIRA — Clique na ducha/registro para ligar (0.8W)';
    } else if (armsOk && headOk) {
      showerHudLabel.textContent = '✨ BANHO COMPLETO! (0.8W consumindo enquanto ligado)';
    } else {
      showerHudLabel.textContent = '🚿 CHUVEIRO LIGADO (0.8W) — Esfregue os braços e limpe a cabeça!';
    }
  }

  let bathScrubTimer = 0;

  function scrubShowerPart(part) {
    if (!house.state.inBathtub) return;
    if (!house.state.showerOn) {
      Sound.playLockedRattle();
      showSubtitle('🚿 Ligue o chuveiro primeiro (clique no registro da banheira) para se ensaboar!');
      return;
    }
    Sound.playCurtainSwish();
    bathScrubTimer = 2.2;
    engine.player.bathAnimActive = true;
    engine.player.bathAnimMode = part === 'head' ? 'head' : 'arms';
    engine.player.pitch = clamp(engine.player.pitch + (part === 'head' ? 0.14 : -0.14), -1.1, 1.1);
    if (part === 'arms') {
      house.state.showerWashArms = 1;
      showSubtitle('🧴 Você esfregou bem os braços sob a água quente!');
    } else {
      house.state.showerWashHead = 1;
      showSubtitle('🫧 Você lavou e enxaguou a cabeça!');
    }
    if (house.state.showerWashArms >= 1 && house.state.showerWashHead >= 1) {
      vitals.daysWithoutShower = 0;
      vitals.unwashedSeconds = 0;
      vitals.showeredToday = true;
      updateVitalsAndInventoryUI();
      showSubtitle('✨ Banho completo! Braços e cabeça limpos — seu odor sumiu totalmente.');
    }
    updateShowerHud();
  }

  if (btnTvPrev) btnTvPrev.addEventListener('click', () => { Sound.unlock(); stepTVChannel(-1); });
  if (btnTvNext) btnTvNext.addEventListener('click', () => { Sound.unlock(); stepTVChannel(1); });
  if (btnTvPower) btnTvPower.addEventListener('click', () => { Sound.unlock(); toggleTVPower(); });
  if (btnScrubArms) btnScrubArms.addEventListener('click', () => { Sound.unlock(); scrubShowerPart('arms'); });
  if (btnScrubHead) btnScrubHead.addEventListener('click', () => { Sound.unlock(); scrubShowerPart('head'); });
  if (btnExitTub) btnExitTub.addEventListener('click', () => {
    Sound.unlock();
    house.exitBathtub();
    updateShowerHud();
    showSubtitle('🛁 Você saiu da banheira.');
  });

  // =========================================================================
  // INTERACTIVE WINDOWS 7 DESKTOP (CHROME OFFLINE, CAMPO MINADO, SNAKE, SHUTDOWN)
  // =========================================================================
  function openPCModal() {
    if (!house.state.pcOn || !house.state.powerOn || !house.state.breakers.appliances) {
      Sound.playLockedRattle();
      showSubtitle('🖥 O PC está desligado. Clique no botão da CPU ao lado para ligar!');
      return;
    }
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    if (activeWin7Cleanup) { activeWin7Cleanup(); activeWin7Cleanup = null; }
    if (modalCard) modalCard.classList.add('win7-mode');
    modalOverlay.classList.remove('fullscreen-view');
    modalTitle.textContent = '';
    modalDesc.textContent = '';
    modalChoices.innerHTML = '';

    let activeApp = null; // 'computer' | 'chrome' | 'mines' | 'snake' | 'notepad'
    let isMaximized = false;
    let startMenuOpen = false;
    let gameLoopId = null;
    let clockIntervalId = null;
    let keyListener = null;

    const cleanupApps = () => {
      if (gameLoopId) { clearInterval(gameLoopId); cancelAnimationFrame(gameLoopId); gameLoopId = null; }
      if (clockIntervalId) { clearInterval(clockIntervalId); clockIntervalId = null; }
      if (keyListener) { window.removeEventListener('keydown', keyListener); keyListener = null; }
    };
    activeWin7Cleanup = cleanupApps;

    const WIN_FLAG_SVG = `<svg viewBox="0 0 24 24" width="20" height="20"><path fill="#f25022" d="M2 4c3-1 6-1 9 1v7c-3-2-6-2-9-1V4z"/><path fill="#7fba00" d="M13 5c3 1 6 1 9 0v7c-3 1-6 1-9 0V5z"/><path fill="#00a4ef" d="M2 13c3-1 6-1 9 1v7c-3-2-6-2-9-1v-7z"/><path fill="#ffb900" d="M13 14c3 1 6 1 9 0v7c-3 1-6 1-9 0v-7z"/></svg>`;

    const updateWin7Clock = () => {
      const d = new Date();
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      const trayClk = document.getElementById('win7-tray-clock');
      if (trayClk) trayClk.innerHTML = `<div>${hh}:${mm}</div><div style="font-size:9px;opacity:0.85">${d.toLocaleDateString('pt-BR')}</div>`;
      const gad = document.getElementById('win7-gadget-time');
      if (gad) gad.textContent = `${hh}:${mm}:${String(d.getSeconds()).padStart(2, '0')}`;
    };

    const APP_TITLES = {
      computer: '💻 Computador (Propriedades do Sistema)',
      chrome:   '🌐 Google Chrome — Sem conexão',
      mines:    '💣 Campo Minado',
      snake:    '🐍 Snake Clássico',
      notepad:  '📝 Bloco de Notas — relatorio_hgp.txt'
    };

    const renderDesktop = () => {
      cleanupApps();
      modalVisual.style.display = 'block';
      modalVisual.innerHTML = `
        <div class="win7-desktop">
          <div class="win7-pixel-overlay"></div>
          <svg class="win7-wallpaper-flag" shape-rendering="crispEdges" viewBox="0 0 24 24">
            <path fill="#f25022" d="M2 4c3-1 6-1 9 1v7c-3-2-6-2-9-1V4z"/>
            <path fill="#7fba00" d="M13 5c3 1 6 1 9 0v7c-3 1-6 1-9 0V5z"/>
            <path fill="#00a4ef" d="M2 13c3-1 6-1 9 1v7c-3-2-6-2-9-1v-7z"/>
            <path fill="#ffb900" d="M13 14c3 1 6 1 9 0v7c-3 1-6 1-9 0v-7z"/>
          </svg>
          <div class="win7-clock-gadget">
            <div style="font-size:10px;opacity:0.8;letter-spacing:0.5px">RELÓGIO</div>
            <div id="win7-gadget-time" style="font-size:16px;font-weight:700;margin-top:2px">--:--:--</div>
          </div>
          <div class="win7-build-watermark">Windows 7 Professional<br>Compilação 7601 • 1.5W</div>
          <div class="win7-stage">
            <div class="win7-icons">
              <button class="win7-icon" data-app="computer"><span class="win7-icon-glyph">💻</span><span>Computador</span></button>
              <button class="win7-icon" data-app="chrome"><span class="win7-icon-glyph">🌐</span><span>Google Chrome</span></button>
              <button class="win7-icon" data-app="mines"><span class="win7-icon-glyph">💣</span><span>Campo Minado</span></button>
              <button class="win7-icon" data-app="snake"><span class="win7-icon-glyph">🐍</span><span>Snake Clássico</span></button>
              <button class="win7-icon" data-app="notepad"><span class="win7-icon-glyph">📝</span><span>relatorio_hgp.txt</span></button>
            </div>
            <div id="win7-app-host"></div>
          </div>
          <div id="win7-start-menu" class="win7-start-menu ${startMenuOpen ? '' : 'hidden'}">
            <div class="win7-sm-left">
              <div id="win7-sm-prog-list" style="display:flex;flex-direction:column;gap:2px">
                <button class="win7-sm-prog" data-app="chrome">🌐 Google Chrome</button>
                <button class="win7-sm-prog" data-app="mines">💣 Campo Minado</button>
                <button class="win7-sm-prog" data-app="snake">🐍 Snake Clássico</button>
                <button class="win7-sm-prog" data-app="notepad">📝 Bloco de Notas</button>
                <button class="win7-sm-prog" data-app="computer">💻 Sistema / Meu Computador</button>
              </div>
              <input id="win7-sm-search" class="win7-sm-search" type="text" placeholder="Pesquisar programas e arquivos">
            </div>
            <div class="win7-sm-right">
              <div style="display:flex;flex-direction:column;gap:3px">
                <div style="font-weight:700;font-size:13px;padding:4px 8px;border-bottom:1px solid rgba(255,255,255,0.2)">👤 Lucas</div>
                <button class="win7-sm-place" data-app="notepad">Documentos</button>
                <button class="win7-sm-place" data-app="computer">Computador</button>
                <button class="win7-sm-place" data-app="computer">Painel de Controle</button>
                <button class="win7-sm-place" data-app="chrome">Rede (Desconectado)</button>
              </div>
              <button class="win7-shutdown-btn" id="win7-btn-shutdown">⏻ Desligar</button>
            </div>
          </div>
          <div class="win7-taskbar">
            <div class="win7-tb-left">
              <button id="win7-start-orb" class="win7-start-orb" title="Iniciar">${WIN_FLAG_SVG}</button>
              <button class="win7-tb-app" data-app="chrome">🌐</button>
              <button class="win7-tb-app" data-app="mines">💣</button>
              ${activeApp ? `<button class="win7-tb-app" style="background:rgba(195,232,255,0.42)">${APP_TITLES[activeApp]}</button>` : ''}
            </div>
            <div class="win7-tb-tray">
              <span title="Sem conexão com a rede">🖥️❌</span>
              <span title="Alto-falantes: 85%">🔊</span>
              <div id="win7-tray-clock" style="text-align:center;line-height:1.15"></div>
              <div id="win7-show-desktop" class="win7-show-desktop" title="Mostrar área de trabalho"></div>
            </div>
          </div>
        </div>
      `;

      updateWin7Clock();
      clockIntervalId = setInterval(updateWin7Clock, 1000);

      modalVisual.querySelectorAll('[data-app]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeApp = btn.getAttribute('data-app');
          startMenuOpen = false;
          renderDesktop();
        });
      });

      const smSearch = document.getElementById('win7-sm-search');
      if (smSearch) {
        smSearch.addEventListener('input', () => {
          const q = smSearch.value.trim().toLowerCase();
          document.querySelectorAll('#win7-sm-prog-list .win7-sm-prog').forEach((b) => {
            b.style.display = (!q || b.textContent.toLowerCase().includes(q)) ? 'block' : 'none';
          });
        });
      }

      const showDesk = document.getElementById('win7-show-desktop');
      if (showDesk) showDesk.addEventListener('click', () => { activeApp = null; startMenuOpen = false; renderDesktop(); });

      const orbBtn = document.getElementById('win7-start-orb');
      if (orbBtn) {
        orbBtn.addEventListener('click', () => {
          startMenuOpen = !startMenuOpen;
          document.getElementById('win7-start-menu').classList.toggle('hidden', !startMenuOpen);
        });
      }
      const sdBtn = document.getElementById('win7-btn-shutdown');
      if (sdBtn) {
        sdBtn.addEventListener('click', () => {
          house.togglePC(false);
          closeModal();
        });
      }

      const host = document.getElementById('win7-app-host');
      if (!activeApp || !host) return;

      const wrapWindow = (title, bodyHTML) => {
        host.innerHTML = `
          <div class="win7-window ${isMaximized ? 'maximized' : ''}">
            <div class="win7-titlebar">
              <span>${title}</span>
              <div class="win7-cap-btns">
                <button class="win7-cap-btn" data-cap="min" title="Minimizar">—</button>
                <button class="win7-cap-btn" data-cap="max" title="Maximizar / Restaurar">□</button>
                <button class="win7-win-close" title="Fechar">✕</button>
              </div>
            </div>
            <div class="win7-win-body">${bodyHTML}</div>
          </div>
        `;
        host.querySelector('.win7-win-close').addEventListener('click', () => { activeApp = null; renderDesktop(); });
        host.querySelector('[data-cap="min"]').addEventListener('click', () => { activeApp = null; renderDesktop(); });
        host.querySelector('[data-cap="max"]').addEventListener('click', () => { isMaximized = !isMaximized; renderDesktop(); });
      };

      if (activeApp === 'chrome') {
        wrapWindow('Google Chrome', `
          <div style="margin:-10px -14px 10px">
            <div class="win7-chrome-tabs"><div class="win7-chrome-tab">Sem conexão com a Internet ✕</div></div>
            <div class="win7-chrome-bar">
              <span>◀ ▶ ↻</span>
              <div class="win7-chrome-url">https://www.google.com/search?q=hospital+geral+hgp</div>
            </div>
          </div>
          <div class="win7-offline-box">
            <h3>Sem conexão com a Internet</h3>
            <p>Não há rede disponível — <b>ERR_INTERNET_DISCONNECTED</b>. Verifique o cabo Ethernet ou o roteador.<br>Pressione [Espaço] ou clique abaixo para jogar Dino Offline:</p>
            <canvas id="win7-dino-canvas" width="520" height="155" style="background:#fff;border:1px solid #cbd5e1;border-radius:4px"></canvas>
          </div>
        `);
        const dCv = document.getElementById('win7-dino-canvas');
        const dCtx = dCv.getContext('2d');
        let dinoY = 115, dinoVy = 0, cactusX = 520, score = 0, dead = false;
        const jump = () => {
          if (dead) { dinoY = 115; dinoVy = 0; cactusX = 520; score = 0; dead = false; }
          else if (dinoY >= 114) dinoVy = -8.6;
        };
        dCv.addEventListener('click', jump);
        keyListener = (ev) => { if (ev.code === 'Space' || ev.key === 'ArrowUp') { ev.preventDefault(); jump(); } };
        window.addEventListener('keydown', keyListener);
        gameLoopId = setInterval(() => {
          if (!dead) {
            dinoVy += 0.45;
            dinoY = Math.min(115, dinoY + dinoVy);
            cactusX -= 5.2;
            if (cactusX < -16) { cactusX = 520 + Math.random() * 140; score++; }
            if (cactusX < 74 && cactusX + 14 > 50 && dinoY + 26 > 111) dead = true;
          }
          dCtx.fillStyle = '#fff';
          dCtx.fillRect(0, 0, 520, 155);
          dCtx.strokeStyle = '#535353';
          dCtx.beginPath(); dCtx.moveTo(0, 141); dCtx.lineTo(520, 141); dCtx.stroke();
          dCtx.fillStyle = '#535353';
          dCtx.fillRect(50, dinoY, 22, 26);
          dCtx.fillRect(cactusX, 113, 14, 28);
          dCtx.font = 'bold 13px monospace';
          dCtx.fillText(`HI ${String(score).padStart(4, '0')}`, 430, 22);
          if (dead) dCtx.fillText('FIM DE JOGO — Clique ou [Espaço] p/ reiniciar', 110, 78);
        }, 24);
      } else if (activeApp === 'mines') {
        const SIZE = 8, MINES = 9;
        const board = Array.from({ length: SIZE * SIZE }, () => ({ mine: false, rev: false, flag: false, n: 0 }));
        let placed = 0;
        while (placed < MINES) {
          const i = Math.floor(Math.random() * board.length);
          if (!board[i].mine) { board[i].mine = true; placed++; }
        }
        for (let r = 0; r < SIZE; r++) {
          for (let c = 0; c < SIZE; c++) {
            if (board[r * SIZE + c].mine) continue;
            let cnt = 0;
            for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
              const nr = r + dr, nc = c + dc;
              if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE && board[nr * SIZE + nc].mine) cnt++;
            }
            board[r * SIZE + c].n = cnt;
          }
        }
        let mineOver = false;
        wrapWindow('💣 Campo Minado — Windows 7 Games', `
          <div style="text-align:center">
            <div id="mines-status" style="font-weight:700;font-size:13px">Minas: 9 • Clique p/ abrir • Botão direito p/ bandeira 🚩</div>
            <div id="mines-grid" class="win7-mines-grid"></div>
            <button id="mines-reset" class="win7-cap-btn" style="padding:5px 12px;margin-top:6px">🔄 Novo Jogo</button>
          </div>
        `);
        host.querySelector('#mines-reset').addEventListener('click', () => renderDesktop());
        const gridEl = document.getElementById('mines-grid');
        const stEl = document.getElementById('mines-status');
        const reveal = (idx) => {
          const cell = board[idx];
          if (mineOver || cell.rev || cell.flag) return;
          cell.rev = true;
          if (cell.mine) {
            mineOver = true;
            board.forEach((b) => { if (b.mine) b.rev = true; });
            stEl.textContent = '💥 BOOM! Você acertou uma mina.';
          } else if (cell.n === 0) {
            const r = Math.floor(idx / SIZE), c = idx % SIZE;
            for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
              const nr = r + dr, nc = c + dc;
              if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE) reveal(nr * SIZE + nc);
            }
          }
          if (!mineOver && board.every((b) => b.mine || b.rev)) {
            mineOver = true;
            stEl.textContent = '🏆 VITÓRIA! Campo minado limpo!';
          }
          drawGrid();
        };
        const drawGrid = () => {
          gridEl.innerHTML = '';
          board.forEach((cell, idx) => {
            const btn = document.createElement('button');
            btn.className = 'win7-mine-cell' + (cell.rev ? ' revealed' : '');
            btn.textContent = cell.rev ? (cell.mine ? '💣' : (cell.n > 0 ? cell.n : '')) : (cell.flag ? '🚩' : '');
            btn.addEventListener('click', () => reveal(idx));
            btn.addEventListener('contextmenu', (e) => {
              e.preventDefault();
              if (!mineOver && !cell.rev) { cell.flag = !cell.flag; drawGrid(); }
            });
            gridEl.appendChild(btn);
          });
        };
        drawGrid();
      } else if (activeApp === 'snake') {
        wrapWindow('🐍 Snake Clássico (Setas / WASD)', `
          <div style="text-align:center">
            <div id="snake-score" style="font-weight:700;margin-bottom:6px">Pontos: 0</div>
            <canvas id="win7-snake-canvas" width="280" height="280" style="background:#0c1c14;border:2px solid #2b4c3d"></canvas>
          </div>
        `);
        const sCv = document.getElementById('win7-snake-canvas');
        const sCtx = sCv.getContext('2d');
        const G = 14, CELL = 20;
        let snake = [[7, 7], [6, 7], [5, 7]], dir = [1, 0], food = [10, 7], pts = 0, alive = true;
        keyListener = (ev) => {
          const k = ev.key.toLowerCase();
          if ((k === 'arrowup' || k === 'w') && dir[1] !== 1) dir = [0, -1];
          else if ((k === 'arrowdown' || k === 's') && dir[1] !== -1) dir = [0, 1];
          else if ((k === 'arrowleft' || k === 'a') && dir[0] !== 1) dir = [-1, 0];
          else if ((k === 'arrowright' || k === 'd') && dir[0] !== -1) dir = [1, 0];
        };
        window.addEventListener('keydown', keyListener);
        gameLoopId = setInterval(() => {
          if (alive) {
            const nx = (snake[0][0] + dir[0] + G) % G;
            const ny = (snake[0][1] + dir[1] + G) % G;
            if (snake.some((s) => s[0] === nx && s[1] === ny)) {
              alive = false;
              document.getElementById('snake-score').textContent = `💥 Game Over! Pontos: ${pts}`;
            } else {
              snake.unshift([nx, ny]);
              if (nx === food[0] && ny === food[1]) {
                pts += 10;
                document.getElementById('snake-score').textContent = `Pontos: ${pts}`;
                food = [Math.floor(Math.random() * G), Math.floor(Math.random() * G)];
              } else {
                snake.pop();
              }
            }
          }
          sCtx.fillStyle = '#0c1c14';
          sCtx.fillRect(0, 0, 280, 280);
          sCtx.fillStyle = '#ff5c5c';
          sCtx.fillRect(food[0] * CELL + 2, food[1] * CELL + 2, CELL - 4, CELL - 4);
          sCtx.fillStyle = '#4be88d';
          snake.forEach((s) => sCtx.fillRect(s[0] * CELL + 1, s[1] * CELL + 1, CELL - 2, CELL - 2));
        }, 145);
      } else if (activeApp === 'notepad') {
        wrapWindow('📝 relatorio_hgp.txt — Bloco de Notas', `
          <pre style="margin:0;font-family:Consolas,monospace;font-size:12px;line-height:1.5;white-space:pre-wrap;color:#111">
MEMORANDO INTERNO — HOSPITAL GERAL DE URGÊNCIA (HGP)
Data do último backup: 14/11/2009
------------------------------------------------------------
• O gerador do HGP precisa das 4 peças de reparo e gasolina.
• A criatura permanece confinada dentro do prédio principal do hospital.
• Ela congela diante de feixe direto da lanterna nos olhos.
• Use os disjuntores do corredor para economizar watts da casa:
  - PC Windows 7 consome 1.50W
  - Chuveiro Elétrico: 0.80W | TV: 0.50W | Geladeira: 0.40W
  - Câmeras externas: 0.10W cada | Lâmpadas/Abajurs: 0.05W
          </pre>
        `);
      } else if (activeApp === 'computer') {
        wrapWindow('💻 Computador — Sistema Windows 7', `
          <div style="font-size:12px;line-height:1.6">
            <div style="display:flex;align-items:center;gap:12px;padding:10px;background:#eef5fc;border:1px solid #bcd4ee;border-radius:5px;margin-bottom:12px">
              ${WIN_FLAG_SVG}
              <div><b>Windows 7 Professional</b> (Service Pack 1 • 64 bits)<br><span style="color:#4a607a">Processador: Intel Core 2 Duo 2.66GHz • RAM: 4,00 GB</span></div>
            </div>
            <div><b>Unidades de Disco Rígido:</b></div>
            <div style="margin:6px 0;padding:8px;border:1px solid #d5dfe9;border-radius:4px">
              💾 <b>Disco Local (C:)</b> — 112 GB livres de 250 GB
            </div>
            <div style="margin:6px 0;padding:8px;border:1px solid #d5dfe9;border-radius:4px">
              💿 <b>Unidade de DVD-RW (D:)</b> — Vazia
            </div>
            <div style="margin-top:10px;color:#99221b"><b>Status da Rede:</b> Sem conexão (Cabo de rede desconectado)</div>
          </div>
        `);
      }
    };

    renderDesktop();
    modalOverlay.classList.remove('hidden');
  }

  function openMirrorModal() {
    openModal({
      title: 'ESPELHO DO BANHEIRO',
      desc: 'Você encara o próprio rosto sob a luz fria do banheiro.\nO que deseja verificar?',
      choices: [
        {
          label: 'Verificar Olhos',
          onClick: () => {
            closeModal();
            showSubtitle('Cansados e com olheiras... mas não estão vermelhos. Ainda humano.');
          }
        },
        {
          label: 'Verificar Dentes',
          onClick: () => {
            closeModal();
            showSubtitle('Dentes comuns, levemente amarelados. Nada perfeitamente simétrico.');
          }
        },
        {
          label: 'Verificar Unhas',
          onClick: () => {
            closeModal();
            showSubtitle('Limpas. Sem terra escura debaixo delas.');
          }
        }
      ]
    });
  }

  function openPhoneModal() {
    openModal({
      title: 'TELEFONE FIXO DO ESCRITÓRIO',
      desc: 'Você tira o gancho do telefone. A linha chia suavemente.',
      choices: [
        {
          label: 'Ligar para o HGP Urgência',
          onClick: () => {
            Sound.playStatic();
            closeModal();
            showSubtitle('📞 “O número discado do Hospital Geral de Urgência não está recebendo chamadas...”');
          }
        },
        {
          label: 'Ligar para Emergência (190)',
          onClick: () => {
            Sound.playStatic();
            closeModal();
            showSubtitle('📞 Apenas estática... e uma respiração lenta do outro lado da linha.');
          }
        },
        { label: 'Colocar no gancho', onClick: closeModal }
      ]
    });
  }

  function ensureBatteryLoaded() {
    if (inventory.activeBattery && inventory.activeBattery.currentW > 0.05) return true;
    // Priority: green -> red -> blue (or next available)
    const order = ['green', 'red', 'blue'];
    for (const t of order) {
      if (inventory.batteries[t] > 0) {
        inventory.batteries[t]--;
        const def = BATTERY_DEFS[t];
        inventory.activeBattery = { type: t, currentW: def.maxW, maxW: def.maxW };
        Sound.playSwitchClick();
        updateVitalsAndInventoryUI();
        showSubtitle(`🔋 Instalada: ${def.name} (${def.maxW}W).`);
        return true;
      }
    }
    return false;
  }

  function equipNextBattery(notify = false) {
    const order = ['green', 'red', 'blue'];
    const curType = inventory.activeBattery ? inventory.activeBattery.type : null;
    for (let i = 0; i < order.length; i++) {
      const t = order[(order.indexOf(curType) + 1 + i) % order.length];
      if (inventory.batteries[t] > 0) {
        inventory.batteries[t]--;
        const def = BATTERY_DEFS[t];
        inventory.activeBattery = { type: t, currentW: def.maxW, maxW: def.maxW };
        Sound.playSwitchClick();
        updateVitalsAndInventoryUI();
        if (notify) showSubtitle(`🔋 Pilha trocada para ${def.name} (${def.maxW}W)!`);
        return true;
      }
    }
    if (notify) showSubtitle('Sem pilhas reservas na mochila! Procure na gaveta do escritório (4 verdes) ou no Hospital.');
    return false;
  }

  function takeBattery(type) {
    if (!hasBackpackRoom('batteries')) return false;
    inventory.batteries[type] = (inventory.batteries[type] || 0) + 1;
    const def = BATTERY_DEFS[type];
    Sound.playSwitchClick();
    if (!inventory.activeBattery || inventory.activeBattery.currentW <= 0) {
      ensureBatteryLoaded();
    } else {
      updateVitalsAndInventoryUI();
      showSubtitle(`🔋 Pegou ${def.name} (${def.maxW}W).`);
    }
    return true;
  }

  function giveFlashlightType(fId) {
    if (!hasBackpackRoom('flashlight')) return false;
    inventory.hasFlashlight = true;
    engine.player.hasFlashlight = true;
    if (!inventory.flashlights.includes(fId)) inventory.flashlights.push(fId);
    inventory.activeFlashlightId = fId;
    Sound.playSwitchClick();
    updateVitalsAndInventoryUI();
    showSubtitle(`🔦 Pegou: ${FLASHLIGHT_DEFS[fId].name}! Pressione [T] para alternar entre lanternas.`);
    return true;
  }

  function cycleFlashlightType() {
    if (inventory.flashlights.length <= 1) return;
    const idx = inventory.flashlights.indexOf(inventory.activeFlashlightId);
    inventory.activeFlashlightId = inventory.flashlights[(idx + 1) % inventory.flashlights.length];
    Sound.playSwitchClick();
    updateVitalsAndInventoryUI();
    showSubtitle(`🔦 Equipado: ${FLASHLIGHT_DEFS[inventory.activeFlashlightId].name}`);
  }

  function takeWaterBottle() {
    if (!hasBackpackRoom('water')) return false;
    inventory.waterBottles++;
    Sound.playSwitchClick();
    updateVitalsAndInventoryUI();
    showSubtitle(`💧 Pegou Garrafa de Água (${inventory.waterBottles} na mochila). Pressione [2] para beber.`);
    return true;
  }

  function drinkWaterBottle() {
    if (inventory.waterBottles <= 0) {
      showSubtitle('Você não tem garrafas de água! Há 12 garrafas nas prateleiras do porão.');
      return;
    }
    inventory.waterBottles--;
    vitals.thirst = Math.min(vitals.maxThirst, vitals.thirst + 45);
    vitals.thirstTimer = 0;
    if (Sound.playDrinkWater) Sound.playDrinkWater();
    updateVitalsAndInventoryUI();
    showSubtitle(`💧 Você bebeu 1 garrafa de água pura. Sede: ${Math.round(vitals.thirst)}%.`);
  }

  function handleBasementFood(slotIdx) {
    if (slotIdx >= 0 && slotIdx < basementFoodCount) {
      if (!hasBackpackRoom('potinho')) return;
      basementFoodCount--;
      inventory.potinhos++;
      Sound.playSwitchClick();
      house.syncBasementFoodVisuals && house.syncBasementFoodVisuals(basementFoodCount);
      updateVitalsAndInventoryUI();
      showSubtitle(`🥪 Pegou 1 comida guardada da prateleira do porão (${basementFoodCount} restantes).`);
      return;
    }
    if (inventory.potinhos > 0 && basementFoodCount < 6) {
      inventory.potinhos--;
      basementFoodCount++;
      Sound.playSwitchClick();
      house.syncBasementFoodVisuals && house.syncBasementFoodVisuals(basementFoodCount);
      updateVitalsAndInventoryUI();
      showSubtitle(`🥪 Guardou 1 comida na prateleira do porão (${basementFoodCount}/6).`);
    } else if (inventory.potinhos <= 0) {
      showSubtitle(`Prateleira do porão (${basementFoodCount}/6 comidas armazenadas). Traga comidas encontradas pela casa ou hospital para guardar aqui!`);
    } else {
      showSubtitle('A prateleira de comidas do porão está cheia (6/6).');
    }
  }

  function handlePlayerSleep(spot) {
    if (engine.isNight) {
      showSubtitle('☀ Você deve explorar durante a NOITE e dormir apenas durante o DIA (na cama ou no sofá)!');
      return;
    }
    vitals.sleepiness = 0;
    toggleDayNight(true);
    showSubtitle(`😴 Você dormiu no(a) ${spot === 'bed' ? 'cama do quarto' : 'sofá da sala'} durante o dia. Agora é noite — hora de explorar!`);
  }

  function openElevatorModal() {
    const st = exterior.state;
    const labels = ['1º Andar — Recepção / Saída', '2º Andar — Recuperação / UTI', '3º Andar — Preparo / Necrotério', '4º Andar — Centro Cirúrgico (PERIGO!)'];
    openModal({
      title: `ELEVADOR DO HOSPITAL (ATUAL: ${st.elevatorFloor + 1}º ANDAR)`,
      desc: 'Gerador gigante ativo e peças reparadas! Escolha o andar desejado:',
      choices: labels.map((lbl, fl) => ({
        label: (st.elevatorFloor === fl ? '● ' : '') + lbl,
        onClick: () => {
          st.elevatorTargetFloor = fl;
          closeModal();
          Sound.playSwitchClick();
          showSubtitle(`🛗 Elevador indo para o ${fl + 1}º Andar...`);
        }
      })).concat([{ label: 'Sair', onClick: closeModal }])
    });
  }

  function eatPotinho() {
    if (inventory.potinhos <= 0) {
      showSubtitle('Você não tem nenhum Potinho ou alimento no inventário!');
      return;
    }
    inventory.potinhos--;
    const newHunger = vitals.hunger + 35;
    let extraHpMsg = '';
    if (newHunger > 100) {
      vitals.hunger = 100;
      if (vitals.health < vitals.maxHealth) {
        vitals.health = Math.min(vitals.maxHealth, vitals.health + 1);
        extraHpMsg = ` +1 Vida por saciedade máxima (${vitals.health}/5)!`;
      }
    } else {
      vitals.hunger = newHunger;
    }
    vitals.starveTimer = 0;
    Sound.playSwitchClick();
    updateVitalsAndInventoryUI();
    showSubtitle(`🍽 Você comeu 1 alimento. Fome: ${Math.round(vitals.hunger)}%${extraHpMsg}`);
  }

  function storePotinhoInFridge(preferredShelf = -1, fromRaycast = false) {
    if (inventory.potinhos <= 0) {
      showSubtitle('Você não tem potinhos no inventário para guardar.');
      return;
    }
    if (activeScene !== 'house' || !house.state.fridgeOpen) {
      showSubtitle('Abra a geladeira na cozinha para guardar o potinho!');
      return;
    }
    if (!fromRaycast) {
      const dist = Math.hypot(engine.player.x - 5.4, engine.player.z - 0.18);
      if (dist > 2.8) {
        showSubtitle('Chegue perto da geladeira aberta na cozinha para guardar o potinho!');
        return;
      }
    }
    const slots = house.state.potinhos;
    let target = preferredShelf >= 0
      ? slots.find((s) => !s.present && s.shelf === preferredShelf)
      : null;
    if (!target) {
      target = slots.find((s) => !s.present);
    }
    if (!target) {
      showSubtitle('A geladeira já está cheia (6/6 potinhos).');
      return;
    }
    target.present = true;
    if (target.node) target.node.visible = true;
    inventory.potinhos--;
    Sound.playSwitchClick();
    updateVitalsAndInventoryUI();
    showSubtitle(`❄ Você guardou 1 Potinho "Sabores" de volta na geladeira. No inventário: x${inventory.potinhos}.`);
  }

  function takeFlashlightFromChest(slotId = 1) {
    if (slotId === 2) {
      if (!chestStorage.flashlight2) return;
      if (!giveFlashlightType(2)) return;
      chestStorage.flashlight2 = false;
    } else {
      if (!chestStorage.flashlight) return;
      if (!giveFlashlightType(1)) return;
      chestStorage.flashlight = false;
    }
    if (house.syncChestVisuals) house.syncChestVisuals(chestStorage);
  if (engine.bakeStaticGeometry) engine.bakeStaticGeometry();
    else house.setChestFlashlightVisible(false, slotId);
    updateVitalsAndInventoryUI();
  }

  function depositOneItemToChest() {
    if (inventory.potinhos > 0) {
      inventory.potinhos--;
      chestStorage.potinhos++;
    } else if (inventory.hasGateKey) {
      inventory.hasGateKey = false;
      chestStorage.gateKey = true;
    } else if (inventory.hasFlashlight) {
      inventory.hasFlashlight = false;
      inventory.flashlights = [];
      engine.player.hasFlashlight = false;
      engine.player.flashlight = false;
      btnFlashlight.classList.remove('active');
      chestStorage.flashlight = true;
    } else {
      return;
    }
    Sound.playSwitchClick();
    if (house.syncChestVisuals) house.syncChestVisuals(chestStorage);
  if (engine.bakeStaticGeometry) engine.bakeStaticGeometry();
    updateVitalsAndInventoryUI();
  }

  function openChestModal() {
    // Kept unused for normal chest open/close (lid opens silently without interrupting gameplay!)
  }
  btnInventory.addEventListener('click', () => {
    inventoryPanel.classList.toggle('hidden');
    btnInventory.classList.toggle('active', !inventoryPanel.classList.contains('hidden'));
  });
  updateVitalsAndInventoryUI();

  function toggleDayNight(fromBed = false) {
    engine.isNight = !engine.isNight;
    timeLabelEl.textContent = engine.isNight ? 'NOITE' : 'DIA';
    btnCycleText.textContent = engine.isNight ? 'Modo: Noite' : 'Modo: Dia';
    timeDotEl.classList.toggle('day', !engine.isNight);
    if (!engine.isNight) {
      // Dawn: automatically close front door and close ALL open house curtains!
      if (house.state.frontDoor && house.state.frontDoor.open) {
        house.state.frontDoor.open = false;
        house.state.frontDoor.targetAngle = 0;
      }
      if (house.closeAllCurtains) house.closeAllCurtains();
      vitals.dayCount++;
      if (!vitals.showeredToday) vitals.daysWithoutShower++;
      vitals.showeredToday = false;
      if (exterior && exterior.advanceDay) exterior.advanceDay();
    }
    if (fromBed) {
      vitals.hunger = Math.max(5, vitals.hunger - 10);
      vitals.thirst = Math.max(5, vitals.thirst - 12);
    }
    updateVitalsAndInventoryUI();
    Sound.playSwitchClick();
    showSubtitle(
      engine.isNight
        ? `🌙 Anoiteceu (Dia ${vitals.dayCount}). Agora é hora de sair e explorar!`
        : '☀ Amanheceu! Todas as cortinas se fecharam automaticamente. Durma na cama ou no sofá!'
    );
  }

  function triggerKnock() {
    visitorAtDoor = true;
    visitorDialogStep = 0;
    if (exterior.state.porchVisitor) {
      exterior.state.porchVisitor.visible = true;
    }
    Sound.playKnock();
    showSubtitle('✊ *TOC TOC TOC* — Alguém está batendo na Porta da Frente!');
  }

  // Controls state
  const keys = Object.create(null);
  let isDragging = false;
  let dragMoved = 0;
  let lastMouseX = 0;
  let lastMouseY = 0;

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    keys[k] = true;

    if (peepholeActive) {
      if (k === 'escape' || k === 'e') {
        exitPeephole3D();
      }
      return;
    }
    if (k === 'escape' && !modalOverlay.classList.contains('hidden')) {
      closeModal();
      return;
    }
    if (!modalOverlay.classList.contains('hidden')) return;

    if (k === 'e') {
      Sound.unlock();
      if (engine.hoveredTarget && engine.hoveredTarget.interactable) {
        engine.hoveredTarget.interactable.onInteract();
      }
    } else if (k === 'f') {
      toggleFlashlight();
    } else if (k === 'b') {
      triggerKnock();
    } else if (k === 'i') {
      inventoryPanel.classList.toggle('hidden');
      btnInventory.classList.toggle('active', !inventoryPanel.classList.contains('hidden'));
    } else if (k === '1') {
      Sound.unlock();
      eatPotinho();
    } else if (k === '2') {
      Sound.unlock();
      drinkWaterBottle();
    } else if (k === 'r') {
      Sound.unlock();
      equipNextBattery(true);
    } else if (k === 't') {
      Sound.unlock();
      cycleFlashlightType();
    } else if (k === 'q' && !engine.player.noclip) {
      Sound.unlock();
      stepTVChannel(-1);
    } else if (k === 'x') {
      Sound.unlock();
      stepTVChannel(1);
    } else if (k === 'g') {
      Sound.unlock();
      toggleTVPower();
    } else if (k === 'v' && house.state.hasRemoteInHand) {
      Sound.unlock();
      engine.player.holdingRemote = !engine.player.holdingRemote;
      Sound.playSwitchClick();
      updateRemoteHud();
    } else if (e.key === 'F9') {
      e.preventDefault();
      toggleDevPanel();
    } else if (k === 'n' && devModeUnlocked) {
      toggleNoclip();
    } else if (e.code === 'Space' && engine.player.noclip) {
      e.preventDefault();
    } else if (e.key === 'Control' && engine.player.noclip) {
      e.preventDefault();
    } else if (e.code === 'Space' && !house.state.inBathtub && !engine.player.noclip && Math.abs(engine.player.vy || 0) < 0.05) {
      e.preventDefault();
      engine.player.vy = 5.6;
    } else if (k === 'k') {
      Sound.unlock();
      scrubShowerPart('arms');
    } else if (k === 'l') {
      Sound.unlock();
      scrubShowerPart('head');
    } else if (k === 'h' && house.state.inBathtub) {
      Sound.unlock();
      house.exitBathtub();
      updateShowerHud();
      showSubtitle('🛁 Você saiu da banheira.');
    } else if (k === 'c' && !engine.player.noclip) {
      engine.player.crouch = !engine.player.crouch;
    }
  });

  // --- DEVELOPER MODE PANEL (Noclip, Day/Night, Skip +1 Day, Scarecrow Controls & Quick Teleports) ---
  let devModeUnlocked = false;
  const devPanel = document.getElementById('dev-panel');
  const devStatusEl = document.getElementById('dev-status');
  const btnDev = document.getElementById('btn-dev');
  const btnDevClose = document.getElementById('dev-close');
  const btnDevNoclip = document.getElementById('dev-noclip');
  const btnDevFullbright = document.getElementById('dev-fullbright');
  const btnDevGhost = document.getElementById('dev-ghost');
  const btnDevDayNight = document.getElementById('dev-daynight');
  const btnDevNextDay = document.getElementById('dev-nextday');
  const btnDevWater = document.getElementById('dev-water');
  const btnDevScNext = document.getElementById('dev-sc-next');
  const btnDevMaxPower = document.getElementById('dev-maxpower');
  const btnDevUnlockAll = document.getElementById('dev-unlock-all');

  function devUnlockAllAndGiveItems(silent) {
    // Give all keys, flashlights, batteries, food, water, jerrycan & elevator parts!
    inventory.hasGateKey = true;
    inventory.hasFlashlight = true;
    engine.player.hasFlashlight = true;
    inventory.flashlights = [1, 2, 3];
    inventory.activeFlashlightId = 3;
    inventory.batteries.green = Math.max(inventory.batteries.green, 5);
    inventory.batteries.red = Math.max(inventory.batteries.red, 5);
    inventory.batteries.blue = Math.max(inventory.batteries.blue, 5);
    inventory.activeBattery = { type: 'blue', currentW: 100, maxW: 100 };
    inventory.potinhos = Math.max(inventory.potinhos, 3);
    inventory.waterBottles = Math.max(inventory.waterBottles, 3);
    vitals.health = vitals.maxHealth;
    vitals.hunger = 100;
    vitals.thirst = 100;
    vitals.battery = 100;
    if (house && house.state) {
      house.state.frontDoorLocked = false;
      house.state.bathroomDoorLocked = false;
      if (house.setPowerEnabled) house.setPowerEnabled(true);
    }
    if (exterior && exterior.unlockAllDev) exterior.unlockAllDev();
    updateVitalsAndInventoryUI();
    updateDevPanelUI();
    if (!silent) {
      showSubtitle('🔓 [DEV] Tudo desbloqueado! Chave, 2 Engrenagens, Mola, Fiação, Lanternas, Pilhas, Galão 100% e Elevador prontos!');
    }
  }

  function updateDevPanelUI() {
    if (!devStatusEl) return;
    const sc = exterior && exterior.state ? exterior.state.scarecrow : { phase: 1, awake: false, wateredToday: false };
    const scTxt = sc.awake ? 'FASE 4 (ANDANDO!)' : (sc.phase === 2 ? 'Fase 2 (SECO)' : (sc.wateredToday ? 'Fase 1 (Aguado)' : 'Fase 1 (Sem água)'));
    devStatusEl.textContent = `Dia ${vitals.dayCount} | ${engine.isNight ? 'Noite' : 'Dia'} | Espantalho: ${scTxt}`;
    if (btnDevNoclip) {
      btnDevNoclip.textContent = `👻 Noclip [N]: ${engine.player.noclip ? 'ON' : 'OFF'}`;
      btnDevNoclip.classList.toggle('active', !!engine.player.noclip);
    }
    if (btnDevFullbright) {
      btnDevFullbright.textContent = `💡 Visão Nítida: ${engine.player.devFullbright ? 'ON' : 'OFF'}`;
      btnDevFullbright.classList.toggle('active', !!engine.player.devFullbright);
    }
    if (btnDevGhost) {
      btnDevGhost.textContent = `🛡️ Mobs Ignoram: ${engine.player.devGhost ? 'ON' : 'OFF'}`;
      btnDevGhost.classList.toggle('active', !!engine.player.devGhost);
    }
  }

  function toggleDevPanel() {
    if (!devPanel) return;
    devModeUnlocked = true;
    const willOpen = devPanel.classList.contains('hidden');
    devPanel.classList.toggle('hidden');
    if (btnDev) btnDev.classList.toggle('active', willOpen);
    // Automatically enable crystal-clear vision, mob immunity & unlock all items/doors/elevator when entering Dev Mode!
    engine.player.devFullbright = willOpen;
    engine.player.devGhost = willOpen;
    if (willOpen) {
      devUnlockAllAndGiveItems(true);
    } else if (engine.player.noclip) {
      engine.player.noclip = false;
      engine.player.vy = 0;
    }
    updateDevPanelUI();
    showSubtitle(willOpen
      ? '🛠️ Modo Desenvolvedor ATIVO: Visão nítida, mobs ignoram, tudo desbloqueado + chave, molas, engrenagens, fiação e itens na mão!'
      : '🛠️ Modo Desenvolvedor fechado (iluminação e IA dos mobs restauradas).'
    );
    if (willOpen && document.pointerLockElement) document.exitPointerLock();
  }

  function toggleNoclip() {
    engine.player.noclip = !engine.player.noclip;
    engine.player.vy = 0;
    updateDevPanelUI();
    showSubtitle(engine.player.noclip
      ? '👻 Modo Desenvolvedor: NOCLIP ATIVADO (atravesse paredes, Espaço sobe, C/Ctrl desce)!'
      : '🚶 Noclip desativado (colisões e gravidade restauradas).'
    );
  }

  function devSkipOneDay() {
    vitals.dayCount++;
    if (!vitals.showeredToday) vitals.daysWithoutShower++;
    vitals.showeredToday = false;
    if (exterior && exterior.advanceDay) exterior.advanceDay();
    updateVitalsAndInventoryUI();
    updateDevPanelUI();
    if (exterior && exterior.state && exterior.state.scarecrow && exterior.state.scarecrow.phase === 1) {
      showSubtitle(`⏭️ [DEV] Avançado para o Dia ${vitals.dayCount}!`);
    }
  }

  if (btnDev) btnDev.addEventListener('click', toggleDevPanel);
  if (btnDevClose) btnDevClose.addEventListener('click', toggleDevPanel);
  if (btnDevNoclip) btnDevNoclip.addEventListener('click', toggleNoclip);
  if (btnDevFullbright) btnDevFullbright.addEventListener('click', () => {
    engine.player.devFullbright = !engine.player.devFullbright;
    updateDevPanelUI();
  });
  if (btnDevGhost) btnDevGhost.addEventListener('click', () => {
    engine.player.devGhost = !engine.player.devGhost;
    updateDevPanelUI();
  });
  if (btnDevDayNight) btnDevDayNight.addEventListener('click', () => { toggleDayNight(false); updateDevPanelUI(); });
  if (btnDevNextDay) btnDevNextDay.addEventListener('click', devSkipOneDay);
  if (btnDevWater) btnDevWater.addEventListener('click', () => {
    if (exterior && exterior.waterScarecrow) exterior.waterScarecrow();
    updateDevPanelUI();
  });
  if (btnDevScNext) btnDevScNext.addEventListener('click', () => {
    if (exterior && exterior.setScarecrowPhase) {
      const sc = exterior.state.scarecrow;
      const next = sc.awake ? 1 : (sc.phase === 1 ? 2 : 4);
      exterior.setScarecrowPhase(next);
      showSubtitle(next === 4
        ? '🎃 [DEV] Espantalho na FASE 4! Só ficou o crucifixo nos fundos e ele está andando!'
        : (next === 2 ? '🥀 [DEV] Espantalho na Fase 2 (Seco).' : '🌱 [DEV] Espantalho resetado para Fase 1 (Saudável).')
      );
      updateDevPanelUI();
    }
  });
  if (btnDevMaxPower) btnDevMaxPower.addEventListener('click', () => {
    exterior.state.energy = exterior.state.maxEnergy;
    exterior.state.fuel = 100;
    exterior.state.powerOn = true;
    exterior.state.hospitalFuel = 100;
    exterior.state.hospitalPowerOn = true;
    if (house.setPowerEnabled) house.setPowerEnabled(true);
    vitals.health = vitals.maxHealth;
    vitals.hunger = 100;
    vitals.thirst = 100;
    vitals.battery = 100;
    updateVitalsAndInventoryUI();
    showSubtitle('⚡ [DEV] Geradores da Casa e HGP, Lanterna e Vida em 100%!');
  });
  if (btnDevUnlockAll) btnDevUnlockAll.addEventListener('click', () => devUnlockAllAndGiveItems(false));
  const bindTp = (id, x, y, z, yaw, msg) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', () => {
      engine.player.x = x; engine.player.y = y; engine.player.z = z; engine.player.yaw = yaw; engine.player.vy = 0;
      showSubtitle(`📍 [DEV] Teleportado: ${msg}`);
    });
  };
  bindTp('dev-tp-scarecrow', 3.2, 0.0, -10.5, 0.0, 'Fundos da Casa (Espantalho)');
  bindTp('dev-tp-house',     0.0, 0.0,   1.5, Math.PI, 'Corredor da Casa');
  bindTp('dev-tp-hgp',       0.0, 0.0,  31.5, Math.PI, 'Entrada do Hospital HGP');
  bindTp('dev-tp-hgp4',      0.0, 10.8, 45.5, Math.PI, '4º Andar do Hospital HGP');

  window.addEventListener('keyup', (e) => {
    keys[e.key.toLowerCase()] = false;
  });

  // Mouse Look (Both Click-and-Drag AND PointerLock supported seamlessly!)
  canvas.addEventListener('mousedown', (e) => {
    Sound.unlock();
    if (!modalOverlay.classList.contains('hidden')) return;
    isDragging = true;
    dragMoved = 0;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
  });

  window.addEventListener('mousemove', (e) => {
    if (!modalOverlay.classList.contains('hidden')) return;

    if (document.pointerLockElement === canvas) {
      engine.player.yaw -= e.movementX * 0.0024;
      engine.player.pitch = clamp(engine.player.pitch - e.movementY * 0.0022, -1.35, 1.35);
    } else if (isDragging) {
      const dx = e.clientX - lastMouseX;
      const dy = e.clientY - lastMouseY;
      dragMoved += Math.hypot(dx, dy);
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      if (peepholeActive) {
        engine.player.yaw = clamp(engine.player.yaw - dx * 0.0032, Math.PI - 0.58, Math.PI + 0.58);
        engine.player.pitch = clamp(engine.player.pitch - dy * 0.0028, -0.45, 0.35);
      } else {
        engine.player.yaw -= dx * 0.0042;
        engine.player.pitch = clamp(engine.player.pitch - dy * 0.0038, -1.35, 1.35);
      }
    }
  });

  window.addEventListener('mouseup', () => {
    if (!isDragging) return;
    isDragging = false;
    if (!modalOverlay.classList.contains('hidden')) return;
    // Quick click without drag triggers interaction
    if (dragMoved < 6 && document.pointerLockElement !== canvas) {
      if (engine.hoveredTarget && engine.hoveredTarget.interactable) {
        engine.hoveredTarget.interactable.onInteract();
      }
    }
  });

  canvas.addEventListener('click', () => {
    if (document.pointerLockElement === canvas && modalOverlay.classList.contains('hidden')) {
      if (engine.hoveredTarget && engine.hoveredTarget.interactable) {
        engine.hoveredTarget.interactable.onInteract();
      }
    }
  });

  function toggleFlashlight() {
    if (!inventory.hasFlashlight) {
      engine.player.flashlight = false;
      btnFlashlight.classList.remove('active');
      showSubtitle('🔦 Você ainda não tem lanterna! Há 2 lanternas no baú da cozinha e 1 no escritório.');
      return;
    }
    if (!engine.player.flashlight) {
      if (!ensureBatteryLoaded()) {
        engine.player.flashlight = false;
        btnFlashlight.classList.remove('active');
        showSubtitle('🔋 Lanterna sem pilha! Pegue 4 pares de pilhas na gaveta do escritório ou no Hospital.');
        return;
      }
    }
    engine.player.hasFlashlight = true;
    engine.player.flashlight = !engine.player.flashlight;
    btnFlashlight.classList.toggle('active', engine.player.flashlight);
    Sound.playSwitchClick();
  }

  btnCycle.addEventListener('click', toggleDayNight);
  btnFlashlight.addEventListener('click', toggleFlashlight);
  btnKnock.addEventListener('click', triggerKnock);

  btnSound.addEventListener('click', () => {
    Sound.setMuted(!Sound.muted);
    btnSound.textContent = Sound.muted ? '🔇 Mudo' : '🔊 Som';
  });

  btnLock.addEventListener('click', () => {
    Sound.unlock();
    if (document.pointerLockElement === canvas) {
      document.exitPointerLock();
    } else if (canvas.requestPointerLock) {
      canvas.requestPointerLock();
    }
  });

  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === canvas;
    btnLock.classList.toggle('active', locked);
    btnLock.textContent = locked ? '🎯 FPS Ativo (ESC sai)' : '🎯 Modo FPS';
  });

  // Room / Area detection & Minimap quick teleport pills
  function getCurrentRoom() {
    const px = engine.player.x;
    const py = engine.player.y;
    const pz = engine.player.z;
    if (activeScene === 'cena2') {
      for (const a of exterior.state.areas) {
        if (a.id === 'clearing') continue;
        if (px >= a.x1 - 0.35 && px <= a.x2 + 0.35 && pz >= a.z1 - 0.35 && pz <= a.z2 + 0.35) {
          return a;
        }
      }
      return exterior.state.areas.find((a) => a.id === 'clearing') || { id: 'clearing', name: 'Estrada / Pátio HGP', floor: 'dirt' };
    }
    if (py < -1.5 && pz < 15.0) return house.state.rooms.find((r) => r.id === 'basement');
    for (const r of house.state.rooms) {
      if (r.id === 'basement') continue;
      if (px >= r.x1 - 0.15 && px <= r.x2 + 0.15 && pz >= r.z1 - 0.15 && pz <= r.z2 + 0.15) {
        return r;
      }
    }
    return house.state.rooms[0];
  }

  // --- MOBILE TOUCH CONTROLS (Virtual Thumbstick + Right-Side Look + Action Buttons) ---
  const touchInput = { fwd: 0, strafe: 0, sprint: false };
  const isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) ||
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  if (isTouchDevice && mobileControlsEl) {
    mobileControlsEl.classList.remove('hidden');
    const joyZone = document.getElementById('touch-joy-zone');
    const joyKnob = document.getElementById('touch-joy-knob');
    const mobInteract = document.getElementById('mob-interact');
    const mobFlash = document.getElementById('mob-flash');
    const mobSprint = document.getElementById('mob-sprint');
    const mobCrouch = document.getElementById('mob-crouch');
    const mobInv = document.getElementById('mob-inv');

    let joyTouchId = null;
    let joyCenterX = 0, joyCenterY = 0;
    const JOY_MAX_R = 44;

    if (joyZone && joyKnob) {
      joyZone.addEventListener('touchstart', (e) => {
        if (joyTouchId !== null) return;
        const t = e.changedTouches[0];
        if (!t) return;
        e.preventDefault();
        Sound.unlock();
        joyTouchId = t.identifier;
        const r = joyZone.getBoundingClientRect();
        joyCenterX = r.left + r.width * 0.5;
        joyCenterY = r.top + r.height * 0.5;
      }, { passive: false });

      window.addEventListener('touchmove', (e) => {
        if (joyTouchId === null) return;
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier !== joyTouchId) continue;
          let dx = t.clientX - joyCenterX;
          let dy = t.clientY - joyCenterY;
          const dist = Math.hypot(dx, dy);
          if (dist > JOY_MAX_R) {
            dx = (dx / dist) * JOY_MAX_R;
            dy = (dy / dist) * JOY_MAX_R;
          }
          joyKnob.style.transform = `translate(calc(-50% + ${dx.toFixed(1)}px), calc(-50% + ${dy.toFixed(1)}px))`;
          touchInput.strafe = Math.abs(dx) > 5 ? (dx / JOY_MAX_R) : 0;
          touchInput.fwd = Math.abs(dy) > 5 ? (-dy / JOY_MAX_R) : 0;
        }
      }, { passive: true });

      const endJoy = (e) => {
        if (joyTouchId === null) return;
        for (let i = 0; i < e.changedTouches.length; i++) {
          if (e.changedTouches[i].identifier === joyTouchId) {
            joyTouchId = null;
            touchInput.fwd = 0;
            touchInput.strafe = 0;
            joyKnob.style.transform = 'translate(-50%, -50%)';
          }
        }
      };
      window.addEventListener('touchend', endJoy);
      window.addEventListener('touchcancel', endJoy);
    }

    // Touch camera look on canvas (supports simultaneous multi-touch with left thumbstick + quick tap to interact!)
    let lookTouchId = null, lookLastX = 0, lookLastY = 0, lookStartT = 0, lookMoved = 0;
    canvas.addEventListener('touchstart', (e) => {
      if (!modalOverlay.classList.contains('hidden')) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === joyTouchId || lookTouchId !== null) continue;
        Sound.unlock();
        lookTouchId = t.identifier;
        lookLastX = t.clientX;
        lookLastY = t.clientY;
        lookStartT = performance.now();
        lookMoved = 0;
        break;
      }
    }, { passive: true });

    canvas.addEventListener('touchmove', (e) => {
      if (lookTouchId === null || !modalOverlay.classList.contains('hidden')) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier !== lookTouchId) continue;
        e.preventDefault();
        const dx = t.clientX - lookLastX;
        const dy = t.clientY - lookLastY;
        lookLastX = t.clientX;
        lookLastY = t.clientY;
        lookMoved += Math.hypot(dx, dy);
        engine.player.yaw -= dx * 0.0052;
        engine.player.pitch = clamp(engine.player.pitch - dy * 0.0046, -1.35, 1.35);
      }
    }, { passive: false });

    const endLook = (e) => {
      if (lookTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === lookTouchId) {
          const quickTap = lookMoved < 12 && (performance.now() - lookStartT) < 260;
          lookTouchId = null;
          if (quickTap && modalOverlay.classList.contains('hidden') && engine.hoveredTarget && engine.hoveredTarget.interactable) {
            engine.hoveredTarget.interactable.onInteract();
          }
        }
      }
    };
    canvas.addEventListener('touchend', endLook);
    canvas.addEventListener('touchcancel', endLook);

    if (mobInteract) mobInteract.addEventListener('click', () => {
      Sound.unlock();
      if (engine.hoveredTarget && engine.hoveredTarget.interactable) {
        engine.hoveredTarget.interactable.onInteract();
      }
    });
    if (mobFlash) mobFlash.addEventListener('click', () => { Sound.unlock(); toggleFlashlight(); });
    if (mobSprint) mobSprint.addEventListener('click', () => {
      touchInput.sprint = !touchInput.sprint;
      mobSprint.classList.toggle('active', touchInput.sprint);
    });
    if (mobCrouch) mobCrouch.addEventListener('click', () => {
      engine.player.crouch = !engine.player.crouch;
      mobCrouch.classList.toggle('active', engine.player.crouch);
    });
    if (mobInv) mobInv.addEventListener('click', () => {
      inventoryPanel.classList.toggle('hidden');
      btnInventory.classList.toggle('active', !inventoryPanel.classList.contains('hidden'));
      mobInv.classList.toggle('active', !inventoryPanel.classList.contains('hidden'));
    });
  }

  // --- XBOX & PLAYSTATION 4 (DUALSHOCK 4 / DUALSENSE) GAMEPAD API SUPPORT ---
  const gpInput = { fwd: 0, strafe: 0, sprint: false, up: false, down: false };
  const gpPrevBtns = {};
  let gpModalIdx = 0;
  let activeGamepadType = null;

  function detectGamepadBrand(idStr) {
    const s = (idStr || '').toLowerCase();
    if (/dualshock|dualsense|wireless controller|054c|playstation|ps4|ps5/.test(s)) return 'PS4';
    if (/xbox|xinput|045e|microsoft/.test(s)) return 'Xbox';
    return 'Controle';
  }

  function refreshGamepadBadge(gp) {
    if (!gamepadBadgeEl) return;
    if (gp) {
      activeGamepadType = detectGamepadBrand(gp.id);
      gamepadBadgeEl.textContent = activeGamepadType === 'PS4' ? '🎮 PS4' : (activeGamepadType === 'Xbox' ? '🎮 XBOX' : '🎮 CONTROLE');
      gamepadBadgeEl.classList.remove('hidden');
    } else {
      activeGamepadType = null;
      gamepadBadgeEl.classList.add('hidden');
    }
  }

  window.addEventListener('gamepadconnected', (e) => {
    refreshGamepadBadge(e.gamepad);
    const brand = detectGamepadBrand(e.gamepad.id);
    const hint = brand === 'PS4'
      ? '✕ Interagir • ○ Agachar/Voltar • □ Lanterna • △ Mochila • L3/L2 Correr'
      : 'A Interagir • B Agachar/Voltar • X Lanterna • Y Mochila • L3/LT Correr';
    showSubtitle(`🎮 Controle ${brand} conectado! (${hint})`);
  });
  window.addEventListener('gamepaddisconnected', () => {
    refreshGamepadBadge(null);
    gpInput.fwd = 0; gpInput.strafe = 0; gpInput.sprint = false; gpInput.up = false; gpInput.down = false;
    showSubtitle('🎮 Controle desconectado.');
  });

  function getActiveGamepad() {
    if (!navigator.getGamepads) return null;
    const list = navigator.getGamepads();
    if (!list) return null;
    for (let i = 0; i < list.length; i++) {
      if (list[i] && list[i].connected) return list[i];
    }
    return null;
  }

  function pollGamepad(dt) {
    const gp = getActiveGamepad();
    if (!gp) {
      gpInput.fwd = 0; gpInput.strafe = 0; gpInput.sprint = false; gpInput.up = false; gpInput.down = false;
      return;
    }
    if (!activeGamepadType) refreshGamepadBadge(gp);

    const btnPressed = (idx) => !!(gp.buttons[idx] && (gp.buttons[idx].pressed || gp.buttons[idx].value > 0.5));
    const btnJustPressed = (idx) => {
      const nowP = btnPressed(idx);
      const wasP = !!gpPrevBtns[idx];
      gpPrevBtns[idx] = nowP;
      return nowP && !wasP;
    };

    const dz = (v, d = 0.16) => (Math.abs(v) < d ? 0 : ((Math.abs(v) - d) / (1 - d)) * Math.sign(v));
    const lx = dz(gp.axes[0] || 0, 0.16);
    const ly = dz(gp.axes[1] || 0, 0.16);
    const rx = dz(gp.axes[2] || 0, 0.15);
    const ry = dz(gp.axes[3] || 0, 0.15);

    const modalOpen = !modalOverlay.classList.contains('hidden');
    if (modalOpen) {
      gpInput.fwd = 0; gpInput.strafe = 0; gpInput.sprint = false;
      const choiceBtns = modalChoices ? Array.from(modalChoices.querySelectorAll('button')) : [];
      if (choiceBtns.length > 0) {
        if (btnJustPressed(12)) gpModalIdx = (gpModalIdx - 1 + choiceBtns.length) % choiceBtns.length;
        if (btnJustPressed(13)) gpModalIdx = (gpModalIdx + 1) % choiceBtns.length;
        gpModalIdx = Math.max(0, Math.min(choiceBtns.length - 1, gpModalIdx));
        choiceBtns.forEach((b, i) => b.classList.toggle('gp-selected', i === gpModalIdx));
        if (btnJustPressed(0)) { Sound.unlock(); choiceBtns[gpModalIdx].click(); }
      }
      if (btnJustPressed(1) || btnJustPressed(9)) closeModal();
      [2, 3, 4, 5, 7, 14, 15].forEach(btnJustPressed);
      return;
    }

    gpInput.strafe = lx;
    gpInput.fwd = -ly;
    gpInput.sprint = btnPressed(10) || btnPressed(6); // L3 or LT/L2
    gpInput.up = btnPressed(12);
    gpInput.down = btnPressed(13);

    if (rx !== 0 || ry !== 0) {
      const rxCurve = rx * Math.abs(rx) * 0.6 + rx * 0.4;
      const ryCurve = ry * Math.abs(ry) * 0.6 + ry * 0.4;
      engine.player.yaw -= rxCurve * 2.45 * dt;
      engine.player.pitch = clamp(engine.player.pitch - ryCurve * 1.95 * dt, -1.35, 1.35);
    }

    if (btnJustPressed(0) || btnJustPressed(7)) {
      Sound.unlock();
      if (engine.hoveredTarget && engine.hoveredTarget.interactable) {
        engine.hoveredTarget.interactable.onInteract();
      }
    }
    if (btnJustPressed(1)) {
      if (house.state.inBathtub && house.exitBathtub) house.exitBathtub();
      else if (peepholeActive) exitPeephole();
      else engine.player.crouch = !engine.player.crouch;
    }
    if (btnJustPressed(2)) { Sound.unlock(); toggleFlashlight(); }
    if (btnJustPressed(3)) {
      inventoryPanel.classList.toggle('hidden');
      btnInventory.classList.toggle('active', !inventoryPanel.classList.contains('hidden'));
    }
    if (btnJustPressed(4)) {
      Sound.unlock();
      if (house.state.hasRemoteInHand && house.changeTVChannel) house.changeTVChannel(-1);
      else cycleFlashlightType();
    }
    if (btnJustPressed(5)) {
      Sound.unlock();
      if (house.state.hasRemoteInHand && house.changeTVChannel) house.changeTVChannel(1);
      else equipNextBattery(true);
    }
    if (btnJustPressed(14)) { Sound.unlock(); eatPotinho(); }
    if (btnJustPressed(15)) { Sound.unlock(); drinkWaterBottle(); }
    if (btnJustPressed(9)) { Sound.unlock(); toggleDayNight(false); }
  }

  // Main Animation Loop (with cached DOM state for smooth high-FPS rendering!)
  let lastT = performance.now();
  let stepAccum = 0;
  let lastFuelStr = '';
  let lastFuelPct = -1;
  let lastCanStr = '';
  let lastPromptStr = '';
  let lastPromptVis = false;
  let lastRoomId = '';

  function tick(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;

    // Poll connected Xbox / PS4 controller every frame
    pollGamepad(dt);

    // Movement when no modal or peephole is open
    if (modalOverlay.classList.contains('hidden') && !peepholeActive) {
      let fwdInput = touchInput.fwd + gpInput.fwd;
      let strafeInput = touchInput.strafe + gpInput.strafe;
      if (keys['w'] || keys['arrowup']) fwdInput += 1;
      if (keys['s'] || keys['arrowdown']) fwdInput -= 1;
      if (keys['d'] || keys['arrowright']) strafeInput += 1;
      if (keys['a'] || keys['arrowleft']) strafeInput -= 1;
      fwdInput = clamp(fwdInput, -1, 1);
      strafeInput = clamp(strafeInput, -1, 1);
      const isSprinting = !!(keys['shift'] || touchInput.sprint || gpInput.sprint);

      if (house.state.inBathtub) {
        // Keep player inside bathtub until pressing [H] or clicking Sair / Banheira
        engine.player.x = -3.45;
        engine.player.y = 0.16;
        engine.player.vy = 0;
        engine.player.z = 3.16;
      } else {
        if (Math.abs(fwdInput) > 0.01 || Math.abs(strafeInput) > 0.01) {
          const yaw = engine.player.yaw;
          const fx = -Math.sin(yaw);
          const fz = -Math.cos(yaw);
          const rx = Math.cos(yaw);
          const rz = -Math.sin(yaw);

          let mx = fx * fwdInput + rx * strafeInput;
          let mz = fz * fwdInput + rz * strafeInput;
          const rawMag = Math.min(1, Math.hypot(fwdInput, strafeInput));
          const len = Math.hypot(mx, mz) || 1;
          const speed = (engine.player.noclip
            ? (isSprinting ? 10.5 : 5.6)
            : (isSprinting ? 4.2 : 2.75) * (engine.player.crouch ? 0.6 : 1.0)) * rawMag;
          mx = (mx / len) * speed * dt;
          mz = (mz / len) * speed * dt;

          engine.movePlayer(mx, mz);

          if (!engine.player.noclip) {
            engine.bobPhase += dt * (isSprinting ? 12 : 8.5) * rawMag;
            stepAccum += dt * (isSprinting ? 2.5 : 1.8) * rawMag;
            if (stepAccum >= 0.85) {
              stepAccum = 0;
              const room = getCurrentRoom();
              Sound.playFootstep(room ? room.floor : 'wood');
            }
          }
        }

        // Developer Mode Noclip 3D free-flight (W/S flies along camera pitch too, Space/D-Up rises, Q/C/Z/Ctrl/Alt/D-Down descends!)
        if (engine.player.noclip) {
          const vSpd = isSprinting ? 9.5 : 5.4;
          if (fwdInput !== 0) {
            engine.player.y += Math.sin(engine.player.pitch || 0) * fwdInput * vSpd * dt;
          }
          if (keys[' '] || gpInput.up) engine.player.y += vSpd * dt;
          if (keys['c'] || keys['q'] || keys['z'] || keys['control'] || keys['alt'] || gpInput.down) {
            engine.player.y -= vSpd * dt;
          }
          engine.player.vy = 0;
        } else {
        // Real continuous vertical physics, discrete stair steps & gravity across House, Basement Stairs, Yard & Hospital!
        const px = engine.player.x, py = engine.player.y, pz = engine.player.z;
        let floorY = 0.0;
        if (px >= -2.7 && px <= 2.7 && pz >= -2.6 && pz <= 2.7 && py < 1.8) {
          if (Math.abs(px) <= 0.54 && pz >= -0.15 && pz <= 2.25) {
            if (!house.state.trapdoorOpen && py >= -0.15) {
              floorY = 0.0;
            } else if (pz > 2.15) {
              floorY = 0.0;
              tick._lastStairStep = -1;
            } else if (pz < -0.05) {
              floorY = -3.2;
              tick._lastStairStep = -1;
            } else {
              // Quantized 11 wooden stair treads (each step ~0.291m rise, 0.20m run!)
              const st = clamp(Math.floor((pz + 0.05) / 0.20), 0, 10);
              floorY = -3.2 + (st + 1) * (3.2 / 11);
              if (tick._lastStairStep !== undefined && tick._lastStairStep !== st && Math.abs(py - floorY) < 0.55) {
                Sound.playFootstep('wood');
                engine.bobPhase += 0.85;
              }
              tick._lastStairStep = st;
            }
          } else if (py < -0.45) {
            floorY = -3.2;
          } else {
            floorY = 0.0;
          }
        } else if (pz >= 33.0) {
          if (exterior && exterior.getSupportY) {
            floorY = exterior.getSupportY(px, py, pz);
          } else {
            floorY = 0.0;
          }
        }

        // Tactile step-up climb onto each tread + real gravity drop onto steps/floors!
        const prevVy = engine.player.vy || 0;
        if (py < floorY && (floorY - py) <= 0.58 && prevVy <= 0.5) {
          engine.player.y += (floorY - py) * Math.min(1, dt * 24);
          if (Math.abs(floorY - engine.player.y) < 0.005) engine.player.y = floorY;
          engine.player.vy = 0;
        } else {
          engine.player.vy = prevVy - 18.0 * dt;
          engine.player.y += engine.player.vy * dt;
          if (engine.player.y <= floorY) {
            if (prevVy < -3.2) {
              const room = getCurrentRoom();
              Sound.playFootstep(room ? room.floor : 'concrete');
            }
            engine.player.y = floorY;
            engine.player.vy = 0;
          }
        }
        // Keep mid-stairwell body inside stair rails when descending open stairwell
        if (house.state.trapdoorOpen && engine.player.y < -0.35 && engine.player.y > -2.85 && pz >= -0.08 && pz <= 2.22) {
          engine.player.x = clamp(engine.player.x, -0.44, 0.44);
        }
        }
      }
    }

    // Advance 3D Bathing Arms Animation when scrubbing arms/head in shower (works while sitting/standing in tub!)
    if (bathScrubTimer > 0 && house.state.showerOn && house.state.inBathtub) {
      bathScrubTimer = Math.max(0, bathScrubTimer - dt);
      engine.player.bathAnimActive = true;
      engine.player.bathAnimPhase = (engine.player.bathAnimPhase || 0) + dt * 11.5;
    } else {
      bathScrubTimer = 0;
      engine.player.bathAnimActive = false;
    }

    // Hunger (slowed), Thirst, Hygiene & Battery Drain Mechanics
    if (modalOverlay.classList.contains('hidden')) {
      const moving = keys['w'] || keys['s'] || keys['a'] || keys['d'] ||
        keys['arrowup'] || keys['arrowdown'] || keys['arrowleft'] || keys['arrowright'];
      const prevH = Math.round(vitals.hunger);
      const prevT = Math.round(vitals.thirst);

      vitals.hunger = Math.max(0, vitals.hunger - dt * (moving ? 0.045 : 0.018));
      vitals.thirst = Math.max(0, vitals.thirst - dt * (moving ? 0.055 : 0.022));
      vitals.unwashedSeconds += dt;
      if (vitals.unwashedSeconds >= 180 && vitals.daysWithoutShower < 1) {
        vitals.daysWithoutShower = 1;
        updateVitalsAndInventoryUI();
        showSubtitle('🤢 Você passou muito tempo sem tomar banho! A criatura pode sentir seu cheiro!');
      }

      if (vitals.hunger <= 0) {
        vitals.starveTimer += dt;
        if (vitals.starveTimer >= 8.0) {
          vitals.starveTimer = 0;
          vitals.health = Math.max(0, vitals.health - 1);
          if (vitals.health === 0) {
            engine.player.x = 0; engine.player.y = 0; engine.player.z = -6.2; engine.player.yaw = 0;
            vitals.health = 3; vitals.hunger = 55; vitals.thirst = 65;
            showSubtitle('💀 Você desmaiou de fome e acordou fraco no quarto. Coma potinhos!');
          } else {
            showSubtitle(`⚠ Fome em 0%! Você perdeu 1 de Vida (${vitals.health}/5).`);
          }
          updateVitalsAndInventoryUI();
        }
      } else {
        vitals.starveTimer = 0;
      }

      if (vitals.thirst <= 0) {
        vitals.thirstTimer += dt;
        if (vitals.thirstTimer >= 10.0) {
          vitals.thirstTimer = 0;
          vitals.health = Math.max(0, vitals.health - 1);
          if (vitals.health === 0) {
            engine.player.x = 0; engine.player.y = 0; engine.player.z = -6.2; engine.player.yaw = 0;
            vitals.health = 3; vitals.hunger = 55; vitals.thirst = 65;
          } else {
            showSubtitle(`🏜 Sede em 0%! Beba água (12 garrafas no porão) — -1 Vida (${vitals.health}/5).`);
          }
          updateVitalsAndInventoryUI();
        }
      } else {
        vitals.thirstTimer = 0;
      }

      // Flashlight (0.5W/s) & Radio (0.2W/s) Battery Drain + <=15% Dim + <=5% Heavy 2.2x Drain & Flicker!
      let bDrain = 0;
      if (engine.player.flashlight) bDrain += 0.5;
      if (house.state.radioOn) bDrain += 0.2;

      if (bDrain > 0) {
        if (!inventory.activeBattery || inventory.activeBattery.currentW <= 0) {
          if (!ensureBatteryLoaded()) {
            if (engine.player.flashlight) {
              engine.player.flashlight = false;
              btnFlashlight.classList.remove('active');
              showSubtitle('🔋 Pilha descarregada! A lanterna apagou!');
            }
            house.state.radioOn = false;
          }
        }
        if (inventory.activeBattery && inventory.activeBattery.currentW > 0) {
          const b = inventory.activeBattery;
          const bPct = b.currentW / b.maxW;
          const stressMult = bPct <= 0.05 ? 2.2 : 1.0;
          b.currentW = Math.max(0, b.currentW - bDrain * stressMult * dt);
          const newPct = b.currentW / b.maxW;
          const fDef = FLASHLIGHT_DEFS[inventory.activeFlashlightId] || FLASHLIGHT_DEFS[1];
          const bDef = BATTERY_DEFS[b.type] || BATTERY_DEFS.green;
          engine.player.flashlightColor = bDef.color;

          if (newPct <= 0.05 && newPct > 0) {
            // <= 5%: heavy drain & strong irregular flicker!
            const flick = (Math.sin(now * 0.038) + Math.sin(now * 0.091) > -0.15) ? 0.35 : 0.03;
            engine.player.flashlightPower = flick * fDef.powerMult;
          } else if (newPct <= 0.15) {
            // <= 15%: noticeably weaker flashlight beam!
            engine.player.flashlightPower = 0.42 * fDef.powerMult;
          } else {
            engine.player.flashlightPower = fDef.powerMult;
          }
          if (b.currentW <= 0) {
            b.currentW = 0;
            if (!ensureBatteryLoaded()) {
              engine.player.flashlight = false;
              btnFlashlight.classList.remove('active');
              house.state.radioOn = false;
              showSubtitle('🔋 Acabaram as pilhas! Procure pilhas verdes no escritório ou vermelhas/azuis no HGP!');
            }
          }
        }
      }
      if (Math.round(vitals.hunger) !== prevH || Math.round(vitals.thirst) !== prevT || bDrain > 0) {
        updateVitalsAndInventoryUI();
      }
    }

    // Seamless interior <-> exterior atmosphere & UI detection (NO teleporting!)
    const nowOutside = peepholeActive || isPlayerOutside(engine.player.x, engine.player.y, engine.player.z);
    const nextScene = nowOutside ? 'cena2' : 'house';
    if (!peepholeActive && nextScene !== activeScene) {
      activeScene = nextScene;
    }
    const targetFogNight = (nowOutside || (house.state.frontDoor && house.state.frontDoor.open && engine.player.z > 2.2)) ? 0.022 : 0.044;
    const targetFogDay = nowOutside ? 0.014 : 0.026;
    const targetAmbient = nowOutside ? 0.008 : (house.state.powerOn ? 0.018 : 0.0);
    engine.worldMeta.fogNight += (targetFogNight - engine.worldMeta.fogNight) * Math.min(1, dt * 3.5);
    engine.worldMeta.fogDay += (targetFogDay - engine.worldMeta.fogDay) * Math.min(1, dt * 3.5);
    engine.worldMeta.ambientBoost += (targetAmbient - engine.worldMeta.ambientBoost) * Math.min(1, dt * 3.5);

    // Pause indoor continuous appliances automatically when walking far out, and respect house power state!
    const farOutside = engine.player.z > 7.5 || engine.player.x < -8.0 || engine.player.x > 7.5 || engine.player.z < -10.8;
    if (house.state.fridgeOpen) Sound.setFreezerMotor(house.state.powerOn && !farOutside);
    if (house.state.showerOn) Sound.setShowerWater(!farOutside);
    if (house.state.sinkOn || house.state.kitchenSinkOn) Sound.setSinkWater(!farOutside);

    function computePowerLoad() {
      const items = [];
      let totalWatts = 0;
      const brk = house.state.breakers || { appliances: true, lights: true, cameras: true, bathroom: true };
      if (house.state.powerOn) {
        const L = house.state.lights || {};
        const lampEntries = [
          ['Lamp. Corredor S',   L.hall1],
          ['Lamp. Corredor N',   L.hall2],
          ['Lamp. Quarto',       L.bedroom],
          ['Abajur Quarto',      L.bedLamp],
          ['Lamp. Sala',         L.livingCeil],
          ['Abajur Sala',        L.living],
          ['Lamp. Banheiro',     L.bath],
          ['Lamp. Escritorio',   L.office],
          ['Lamp. Cozinha',      L.kitchen],
          ['Lamp. Despensa',     L.storage],
          ['Lamp. Porao',        L.basement]
        ];
        for (const [name, entry] of lampEntries) {
          if (entry && entry.light && entry.light.enabled) {
            items.push({ name, watts: 0.05 });
            totalWatts += 0.05;
          }
        }
        if (brk.appliances && house.state.tvOn) {
          items.push({ name: 'Televisao', watts: 0.5 });
          totalWatts += 0.5;
        }
        if (brk.appliances) {
          items.push({ name: 'Geladeira', watts: 0.4 });
          totalWatts += 0.4;
        }
        if (brk.appliances && house.state.pcOn) {
          items.push({ name: 'PC Escritorio', watts: 1.5 });
          totalWatts += 1.5;
        }
        if (brk.appliances && house.state.microwaveOn) {
          items.push({ name: 'Micro-ondas', watts: 1.2 });
          totalWatts += 1.2;
        }
        if (brk.bathroom && house.state.showerOn) {
          items.push({ name: 'Chuveiro Eletrico', watts: 0.8 });
          totalWatts += 0.8;
        }
        if (brk.cameras) {
          for (let ci = 1; ci <= 4; ci++) {
            items.push({ name: `Camera 0${ci}`, watts: 0.1 });
            totalWatts += 0.1;
          }
        }
      }
      const unwashed = vitals.daysWithoutShower >= 1 || vitals.unwashedSeconds >= 180;
      return { totalWatts: Math.round(totalWatts * 100) / 100, items, unwashed, breakers: { ...brk } };
    }

    const loadInfo = computePowerLoad();
    house.update(dt);
    exterior.update(dt, loadInfo);
    engine.render();

    const br = house.state.breakers;
    const hudSig = `${house.state.inBathtub?1:0}${house.state.showerOn?1:0}${house.state.showerWashArms}${house.state.showerWashHead}|${house.state.hasRemoteInHand?1:0}${house.state.tvOn?1:0}${house.state.tvChannel}${house.state.powerOn?1:0}|${br.appliances?1:0}${br.cameras?1:0}${br.bathroom?1:0}`;
    if (tick._lastHudSig !== hudSig) {
      tick._lastHudSig = hudSig;
      updateShowerHud();
      updateRemoteHud();
    }

    // Update HUD 5000W Energy bar & Held Jerrycan status only when values actually change
    if (fuelFillEl && fuelValEl) {
      const pct = Math.round(Math.max(0, Math.min(100, (exterior.state.energy / exterior.state.maxEnergy) * 100)));
      const fStr = exterior.state.powerOn
        ? `${Math.round(exterior.state.energy)}W (${exterior.state.currentWatts.toFixed(1)}W)`
        : '0W (OFF)';
      if (pct !== lastFuelPct) {
        lastFuelPct = pct;
        fuelFillEl.style.width = `${pct}%`;
        fuelFillEl.classList.toggle('low', pct <= 22);
      }
      if (fStr !== lastFuelStr) {
        lastFuelStr = fStr;
        fuelValEl.textContent = fStr;
      }
    }
    if (jerrycanStatusEl && exterior.state.heldCan) {
      const can = exterior.state.heldCan;
      const cState = !can.hasCan ? 'Nenhum' : (can.fuel > 1 ? `Cheio (${Math.round(can.fuel)}%)` : 'Vazio (0%)');
      if (cState !== lastCanStr) {
        lastCanStr = cState;
        jerrycanStatusEl.classList.remove('filled', 'empty');
        jerrycanStatusEl.textContent = cState;
        if (can.hasCan) jerrycanStatusEl.classList.add(can.fuel > 1 ? 'filled' : 'empty');
      }
    }

    // Update raycast interaction prompt only on target/label change
    const reach = activeScene === 'cena2' ? 3.8 : 3.2;
    const hit = (modalOverlay.classList.contains('hidden') && !peepholeActive)
      ? engine.pickCenterInteractable(reach)
      : null;
    engine.hoveredTarget = hit;
    if (hit && hit.interactable) {
      const lbl = hit.interactable.getLabel();
      if (!lastPromptVis) {
        lastPromptVis = true;
        crosshairEl.classList.add('hovering');
        promptEl.classList.remove('hidden');
      }
      if (lbl !== lastPromptStr) {
        lastPromptStr = lbl;
        promptTextEl.textContent = lbl;
      }
    } else if (lastPromptVis) {
      lastPromptVis = false;
      lastPromptStr = '';
      crosshairEl.classList.remove('hovering');
      promptEl.classList.add('hidden');
    }

    // Room HUD update
    if (!peepholeActive) {
      const room = getCurrentRoom();
      if (room && room.id !== lastRoomId) {
        lastRoomId = room.id;
        roomNameEl.textContent = room.name.toUpperCase();
      }
    }

    requestAnimationFrame(tick);
  }

  showSubtitle('Explore a casa: use WASD para andar, arraste o mouse para olhar e clique nas portas, cortinas e objetos.');
  requestAnimationFrame(tick);
})();
