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
  const btnMap = document.getElementById('btn-map');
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

  const minimapPanel = document.getElementById('minimap-panel');
  const minimapCanvas = document.getElementById('minimap-canvas');
  const minimapCtx = minimapCanvas.getContext('2d');
  const roomPillsEl = document.getElementById('room-pills');

  const modalOverlay = document.getElementById('modal-overlay');
  const modalClose = document.getElementById('modal-close');
  const modalVisual = document.getElementById('modal-visual');
  const modalTitle = document.getElementById('modal-title');
  const modalDesc = document.getElementById('modal-desc');
  const modalChoices = document.getElementById('modal-choices');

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

  function closeModal() {
    modalOverlay.classList.add('hidden');
    modalOverlay.classList.remove('fullscreen-view');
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
      vitals.daysWithoutShower = 0;
      vitals.unwashedSeconds = 0;
      vitals.showeredToday = true;
      updateVitalsAndInventoryUI();
    },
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
    onTVInteract: () => openTVModal(),
    onRemoteInteract: () => openRemoteModal(),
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
    if (py < -1.5) return false; // Basement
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

  function applyTVChannel() {
    if (!house || !house.state) return;
    const ch = TV_CHANNELS[house.state.tvChannel % TV_CHANNELS.length];
    const cams = (exterior && exterior.state && exterior.state.cameras) ? exterior.state.cameras : [];
    const poweredOn = house.state.powerOn && house.state.tvOn;
    if (!poweredOn) {
      if (engine.setCCTVCam) engine.setCCTVCam(null);
      if (engine.setCCTVEnabled) engine.setCCTVEnabled(false);
      house.state.tvScreen.tex = 'tvOff';
      house.state.tvScreen.emissive = 0.0;
      house.state.tvLight.enabled = false;
      return;
    }
    if (ch.camIdx >= 0 && cams[ch.camIdx] && engine.setCCTVCam) {
      engine.setCCTVCam(cams[ch.camIdx]);
      if (engine.setCCTVEnabled) engine.setCCTVEnabled(true);
      house.state.tvScreen.tex = 'tvLiveFeed';
      house.state.tvScreen.emissive = 0.85;
      house.state.tvLight.enabled = true;
    } else {
      if (engine.setCCTVCam) engine.setCCTVCam(null);
      if (engine.setCCTVEnabled) engine.setCCTVEnabled(false);
      house.state.tvScreen.tex = 'tvAlert';
      house.state.tvScreen.emissive = 0.72;
      house.state.tvLight.enabled = true;
    }
  }
  applyTVChannel();

  function openRemoteModal() {
    const ch = TV_CHANNELS[house.state.tvChannel % TV_CHANNELS.length];
    const powered = house.state.powerOn;
    const statusLine = !powered
      ? '⚡ SEM ENERGIA: Abasteça o motor atrás da casa para ligar a TV e as câmeras.'
      : (house.state.tvOn ? `${ch.tag} — Visível ao vivo na TV da sala (0.5W)` : 'TV desligada pelo controle (0.0W).');

    const choices = [
      {
        label: house.state.tvOn ? '⏻ DESLIGAR TV [POWER]' : '⏻ LIGAR TV [POWER]',
        onClick: () => {
          if (!house.state.powerOn) {
            Sound.playLockedRattle();
            showSubtitle('⚡ Sem energia na casa! Abasteça o motor atrás da casa primeiro.');
            return;
          }
          house.state.tvOn = !house.state.tvOn;
          Sound.playSwitchClick();
          applyTVChannel();
          openRemoteModal();
        }
      },
      {
        label: '◀ CANAL ANTERIOR [CH-]',
        onClick: () => {
          if (!house.state.powerOn) return;
          house.state.tvOn = true;
          house.state.tvChannel = (house.state.tvChannel - 1 + TV_CHANNELS.length) % TV_CHANNELS.length;
          Sound.playSwitchClick();
          applyTVChannel();
          openRemoteModal();
        }
      },
      {
        label: 'PRÓXIMO CANAL [CH+] ▶',
        onClick: () => {
          if (!house.state.powerOn) return;
          house.state.tvOn = true;
          house.state.tvChannel = (house.state.tvChannel + 1) % TV_CHANNELS.length;
          Sound.playSwitchClick();
          applyTVChannel();
          openRemoteModal();
        }
      }
    ];
    TV_CHANNELS.forEach((entry, idx) => {
      choices.push({
        label: (house.state.tvOn && house.state.tvChannel === idx ? '▶ ' : '') + entry.tag.replace(' (AO VIVO)', ''),
        onClick: () => {
          if (!house.state.powerOn) return;
          house.state.tvOn = true;
          house.state.tvChannel = idx;
          Sound.playSwitchClick();
          applyTVChannel();
          openRemoteModal();
        }
      });
    });
    choices.push({ label: 'Soltar Controle [ESC]', onClick: closeModal });

    openModal({
      title: 'CONTROLE REMOTO DA TV (CÂMERAS & CANAIS)',
      desc: statusLine,
      visualHTML: `<div class="tv-screen-sim"><div class="tv-channel-tag">${house.state.tvOn && powered ? ch.tag : 'TV DESLIGADA'}</div><div class="glow-text">${house.state.tvOn && powered ? ch.text : 'Pressione [POWER] ou escolha uma Câmera para assistir ao vivo na tela da TV 3D.'}</div></div>`,
      choices
    });
  }

  function openTVModal() {
    const ch = TV_CHANNELS[house.state.tvChannel % TV_CHANNELS.length];
    openModal({
      title: 'TELEVISÃO DA SALA (USE O CONTROLE NA MESA P/ CÂMERAS)',
      desc: (house.state.powerOn && house.state.tvOn) ? ch.text : 'A TV está desligada.',
      visualHTML: (house.state.powerOn && house.state.tvOn)
        ? `<div class="tv-screen-sim"><div class="tv-channel-tag">${ch.tag}</div><div class="glow-text">${ch.text.replace(/\n/g, '<br>')}</div></div>`
        : `<div class="tv-screen-sim"><div class="glow-text-soft">[ TELA DESLIGADA ]</div></div>`,
      choices: [
        {
          label: '🎮 Pegar Controle Remoto (Trocar Câmeras / Canais)',
          onClick: () => openRemoteModal()
        },
        {
          label: house.state.tvOn ? '⏻ Desligar TV' : '⏻ Ligar TV',
          onClick: () => {
            if (!house.state.powerOn) return;
            house.state.tvOn = !house.state.tvOn;
            Sound.playSwitchClick();
            applyTVChannel();
            openTVModal();
          }
        },
        { label: 'Fechar', onClick: closeModal }
      ]
    });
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
    } else if (k === 'm') {
      minimapPanel.classList.toggle('hidden');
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
    } else if (k === 'c') {
      engine.player.crouch = !engine.player.crouch;
    }
  });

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
  btnMap.addEventListener('click', () => minimapPanel.classList.toggle('hidden'));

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
    if (py < -1.5) return house.state.rooms.find((r) => r.id === 'basement');
    for (const r of house.state.rooms) {
      if (r.id === 'basement') continue;
      if (px >= r.x1 - 0.15 && px <= r.x2 + 0.15 && pz >= r.z1 - 0.15 && pz <= r.z2 + 0.15) {
        return r;
      }
    }
    return house.state.rooms[0];
  }

  let pillMap = new Map();
  function rebuildRoomPills() {
    roomPillsEl.innerHTML = '';
    pillMap = new Map();
    const list = activeScene === 'cena2' ? exterior.state.areas : house.state.rooms;
    list.forEach((r) => {
      const btn = document.createElement('button');
      btn.className = 'room-pill';
      btn.textContent = r.name.replace(' Principal', '');
      btn.addEventListener('click', () => {
        Sound.unlock();
        engine.player.x = r.spawn[0];
        engine.player.y = r.spawn[1];
        engine.player.z = r.spawn[2];
        engine.player.yaw = r.spawn[3];
        engine.player.pitch = -0.04;
        if (activeScene === 'house' && r.id === 'basement') {
          house.state.rugMoved = true;
          house.state.trapdoorOpen = true;
        }
        showSubtitle(`Movido para: ${r.name}.`);
      });
      roomPillsEl.appendChild(btn);
      pillMap.set(r.id, btn);
    });

    if (activeScene === 'cena2') {
      const backBtn = document.createElement('button');
      backBtn.className = 'room-pill';
      backBtn.style.flex = '1 1 100%';
      backBtn.textContent = '🏠 Ir para o Corredor';
      backBtn.addEventListener('click', () => {
        Sound.unlock();
        engine.player.x = 0;
        engine.player.y = 0;
        engine.player.z = 3.2;
        engine.player.yaw = 0;
        engine.player.pitch = -0.04;
        showSubtitle('Movido para: Corredor Principal.');
      });
      roomPillsEl.appendChild(backBtn);
    }
  }
  rebuildRoomPills();

  function drawMinimap(currentRoomId) {
    const ctx = minimapCtx;
    const w = minimapCanvas.width;
    const h = minimapCanvas.height;
    ctx.clearRect(0, 0, w, h);

    if (activeScene === 'cena2') {
      // Full Unified Outdoor Map: X in [-20, +20], Z in [-14, +39]
      const scale = Math.min((w - 16) / 38, (h - 16) / 54);
      const ox = w * 0.50;
      const oz = 14 * scale + 8;
      const tx = (x) => ox + x * scale;
      const tz = (z) => oz + z * scale;

      // Exterior grass grounds & dirt road
      ctx.fillStyle = 'rgba(22, 42, 26, 0.55)';
      ctx.fillRect(tx(-19.5), tz(-14), 39 * scale, 52 * scale);
      ctx.fillStyle = 'rgba(92, 74, 52, 0.65)';
      ctx.fillRect(tx(-1.8), tz(7.4), 3.6 * scale, 22.0 * scale);

      // House concrete sidewalk perimeter
      ctx.fillStyle = 'rgba(60, 82, 70, 0.55)';
      ctx.fillRect(tx(-9.8), tz(-12.6), 19.0 * scale, 21.6 * scale);

      // House interior rooms
      for (const r of house.state.rooms) {
        if (r.id === 'basement') continue;
        ctx.fillStyle = 'rgba(12, 26, 20, 0.90)';
        ctx.fillRect(tx(r.x1), tz(r.z1), (r.x2 - r.x1) * scale, (r.z2 - r.z1) * scale);
        ctx.strokeStyle = 'rgba(74, 214, 152, 0.45)';
        ctx.lineWidth = 1;
        ctx.strokeRect(tx(r.x1), tz(r.z1), (r.x2 - r.x1) * scale, (r.z2 - r.z1) * scale);
      }

      // Power Generator marker (at back of house: x = 0, z = -10.82)
      const genColor = !exterior.state.powerOn ? '#ff3b30' : (exterior.state.fuel <= 22 ? '#ffaa2b' : '#45f59c');
      ctx.fillStyle = genColor;
      ctx.fillRect(tx(-0.85), tz(-11.35), 1.7 * scale, 1.05 * scale);

      // 200L Gasoline Drum marker
      ctx.fillStyle = '#e24438';
      ctx.beginPath();
      ctx.arc(tx(-4.4), tz(11.8), 2.6, 0, Math.PI * 2);
      ctx.fill();

      // Parked 3D Car, Graffiti Wall, Flickering Streetlight, Guarita & HGP Hospital
      ctx.fillStyle = '#3c8dc2';
      ctx.fillRect(tx(-3.5), tz(14.5), 1.9 * scale, 4.0 * scale);
      ctx.fillStyle = '#d14b3c';
      ctx.fillRect(tx(2.8), tz(12.2), 3.2 * scale, 1.0 * scale);
      ctx.fillStyle = '#d8ff9c';
      ctx.beginPath();
      ctx.arc(tx(1.6), tz(24.5), 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8b9990';
      ctx.fillRect(tx(-4.4), tz(26.5), 2.3 * scale, 2.2 * scale);
      ctx.fillStyle = 'rgba(69, 245, 156, 0.35)';
      ctx.fillRect(tx(-8.7), tz(33.5), 13.8 * scale, 5.4 * scale);
      ctx.strokeStyle = '#45f59c';
      ctx.strokeRect(tx(-8.7), tz(33.5), 13.8 * scale, 5.4 * scale);

      // Player dot & look cone
      const px = tx(engine.player.x);
      const pz = tz(engine.player.z);
      const fwd = engine.getForwardDir();
      const ang = Math.atan2(fwd[2], fwd[0]);
      ctx.fillStyle = 'rgba(127, 255, 224, 0.28)';
      ctx.beginPath();
      ctx.moveTo(px, pz);
      ctx.arc(px, pz, 14, ang - 0.45, ang + 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#7fffe0';
      ctx.beginPath();
      ctx.arc(px, pz, 3.6, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    // Map world X [-7.6, 7.0] -> [10, w-10], Z [-10.4, 6.6] -> [10, h-10]
    const scale = 14.5;
    const ox = w * 0.52;
    const oz = 160;
    const tx = (x) => ox + x * scale;
    const tz = (z) => oz + z * scale;

    // Rooms
    for (const r of house.state.rooms) {
      if (r.id === 'basement' && engine.player.y > -1.5) continue;
      const rx = tx(r.x1);
      const rz = tz(r.z1);
      const rw = (r.x2 - r.x1) * scale;
      const rh = (r.z2 - r.z1) * scale;
      ctx.fillStyle = r.id === currentRoomId ? 'rgba(62, 224, 143, 0.22)' : 'rgba(18, 44, 31, 0.45)';
      ctx.fillRect(rx, rz, rw, rh);
      ctx.strokeStyle = r.id === currentRoomId ? '#7fffe0' : 'rgba(74, 214, 152, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(rx, rz, rw, rh);
    }

    // Doors indicator dots
    for (const d of house.state.doors) {
      const p = d.pivot.pos;
      ctx.fillStyle = d.open ? '#3ee08f' : '#e9a84a';
      ctx.beginPath();
      ctx.arc(tx(p[0]), tz(p[2]), 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player dot & look cone
    const px = tx(engine.player.x);
    const pz = tz(engine.player.z);
    const fwd = engine.getForwardDir();
    const ang = Math.atan2(fwd[2], fwd[0]);

    ctx.fillStyle = 'rgba(127, 255, 224, 0.25)';
    ctx.beginPath();
    ctx.moveTo(px, pz);
    ctx.arc(px, pz, 18, ang - 0.45, ang + 0.45);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#7fffe0';
    ctx.beginPath();
    ctx.arc(px, pz, 3.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Main Animation Loop (with cached DOM state & throttled minimap to prevent layout/paint overhead!)
  let lastT = performance.now();
  let stepAccum = 0;
  let lastFuelStr = '';
  let lastFuelPct = -1;
  let lastCanStr = '';
  let lastPromptStr = '';
  let lastPromptVis = false;
  let lastRoomId = '';
  let lastMinimapMs = 0;
  let lastMinimapX = -999, lastMinimapZ = -999, lastMinimapYaw = -999;

  function tick(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;

    // Movement when no modal or peephole is open
    if (modalOverlay.classList.contains('hidden') && !peepholeActive) {
      let fwdInput = 0;
      let strafeInput = 0;
      if (keys['w'] || keys['arrowup']) fwdInput += 1;
      if (keys['s'] || keys['arrowdown']) fwdInput -= 1;
      if (keys['d'] || keys['arrowright']) strafeInput += 1;
      if (keys['a'] || keys['arrowleft']) strafeInput -= 1;

      if (fwdInput !== 0 || strafeInput !== 0) {
        const yaw = engine.player.yaw;
        const fx = -Math.sin(yaw);
        const fz = -Math.cos(yaw);
        const rx = Math.cos(yaw);
        const rz = -Math.sin(yaw);

        let mx = fx * fwdInput + rx * strafeInput;
        let mz = fz * fwdInput + rz * strafeInput;
        const len = Math.hypot(mx, mz) || 1;
        const speed = (keys['shift'] ? 4.2 : 2.75) * (engine.player.crouch ? 0.6 : 1.0);
        mx = (mx / len) * speed * dt;
        mz = (mz / len) * speed * dt;

        engine.movePlayer(mx, mz);
        engine.bobPhase += dt * (keys['shift'] ? 12 : 8.5);
        stepAccum += dt * (keys['shift'] ? 2.5 : 1.8);
        if (stepAccum >= 0.85) {
          stepAccum = 0;
          const room = getCurrentRoom();
          Sound.playFootstep(room ? room.floor : 'wood');
        }
      }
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
      rebuildRoomPills();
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
      if (house.state.powerOn) {
        const L = house.state.lights || {};
        const roomChecks = [
          ['Luz Corredor',  (L.hall1 && L.hall1.enabled) || (L.hall2 && L.hall2.enabled), 0.1],
          ['Luz Quarto',    (L.bedroom && L.bedroom.enabled) || (L.bedLamp && L.bedLamp.enabled), 0.1],
          ['Luz Sala',      (L.livingCeil && L.livingCeil.enabled) || (L.living && L.living.enabled), 0.1],
          ['Luz Banheiro',  (L.bath && L.bath.enabled), 0.1],
          ['Luz Escritório',(L.office && L.office.enabled), 0.1],
          ['Luz Cozinha',   (L.kitchen && L.kitchen.enabled), 0.1],
          ['Luz Despensa',  (L.storage && L.storage.enabled), 0.1],
          ['Luz Porão',     (L.basement && L.basement.enabled), 0.1]
        ];
        for (const [name, isOn, watts] of roomChecks) {
          if (isOn) {
            items.push({ name, watts });
            totalWatts += watts;
          }
        }
        if (house.state.tvOn) {
          items.push({ name: 'TV / Câmeras CCTV', watts: 0.5 });
          totalWatts += 0.5;
        }
        if (house.state.fridgeOpen) {
          items.push({ name: 'Geladeira Aberta', watts: 0.4 });
          totalWatts += 0.4;
        }
      }
      const unwashed = vitals.daysWithoutShower >= 1 || vitals.unwashedSeconds >= 180;
      return { totalWatts: Math.round(totalWatts * 100) / 100, items, unwashed };
    }

    const loadInfo = computePowerLoad();
    house.update(dt);
    exterior.update(dt, loadInfo);
    engine.render();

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

    // Room HUD + Throttled Minimap (~15fps or when player actually moves/turns)
    if (!peepholeActive) {
      const room = getCurrentRoom();
      if (room) {
        const roomChanged = room.id !== lastRoomId;
        if (roomChanged) {
          lastRoomId = room.id;
          roomNameEl.textContent = room.name.toUpperCase();
          pillMap.forEach((btn, id) => btn.classList.toggle('current', id === room.id));
        }
        const moved = (
          Math.abs(engine.player.x - lastMinimapX) > 0.04 ||
          Math.abs(engine.player.z - lastMinimapZ) > 0.04 ||
          Math.abs(engine.player.yaw - lastMinimapYaw) > 0.03
        );
        if (roomChanged || ((now - lastMinimapMs >= 75) && (moved || now - lastMinimapMs >= 400))) {
          lastMinimapMs = now;
          lastMinimapX = engine.player.x;
          lastMinimapZ = engine.player.z;
          lastMinimapYaw = engine.player.yaw;
          drawMinimap(room.id);
        }
      }
    }

    requestAnimationFrame(tick);
  }

  showSubtitle('Explore a casa: use WASD para andar, arraste o mouse para olhar e clique nas portas, cortinas e objetos.');
  requestAnimationFrame(tick);
})();
