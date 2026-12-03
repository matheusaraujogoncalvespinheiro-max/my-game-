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

  const inventoryPanel = document.getElementById('inventory-panel');
  const invPotinhoCountEl = document.getElementById('inv-potinho-count');
  const invEmptyEl = document.getElementById('inventory-empty');
  const btnEatPotinho = document.getElementById('btn-eat-potinho');
  const btnStorePotinho = document.getElementById('btn-store-potinho');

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

  const vitals = {
    health: 3,
    maxHealth: 5,
    hunger: 65,
    maxHunger: 100,
    starveTimer: 0
  };
  const inventory = {
    potinhos: 0
  };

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

    invBadgeCountEl.textContent = String(inventory.potinhos);
    invPotinhoCountEl.textContent = `x${inventory.potinhos}`;
    btnEatPotinho.disabled = inventory.potinhos <= 0;
    btnStorePotinho.disabled = inventory.potinhos <= 0;
    invEmptyEl.classList.toggle('hidden', inventory.potinhos > 0);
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
  const house = window.HouseBuilder.buildHouse(engine, {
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
    onTakePotinho: () => {
      inventory.potinhos++;
      Sound.playSwitchClick();
      updateVitalsAndInventoryUI();
      showSubtitle(`🎒 Pegou 1 Potinho "Sabores" (Extrato de Alma). No inventário: x${inventory.potinhos}.`);
      return true;
    },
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
    onMirror: () => openMirrorModal(),
    onPhone: () => openPhoneModal()
  });

  // Build Exterior (Enclosed Perimeter Service Corridor, 3D Power Generator & Live Fuel Gauge Panel)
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
    onPowerChange: (on) => house.setPowerEnabled(on)
  });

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
    openModal({
      title: 'PORTÃO DO HGP — HOMEM SENTADO NA CADEIRA',
      desc: '“Não tenta passar dessa grade. O Porte III foi lacrado por dentro... e tem gente lá no pátio que não devia estar andando.”',
      visualHTML: '<img src="2.png" alt="Homem no portão do HGP">',
      fullscreen: true,
      choices: [
        {
          label: 'Perguntar sobre o carro parado',
          onClick: () => openModal({
            title: 'HOMEM NO PORTÃO DO HGP',
            desc: '“Aquele HB20 chegou com os faróis acesos faz meia hora. O motorista desceu correndo pro mato e nunca mais voltou.”',
            visualHTML: '<img src="1.png" alt="Portão do HGP">',
            fullscreen: true,
            choices: [{ label: 'Afastar-se', onClick: closeModal }]
          })
        },
        { label: 'Voltar a explorar', onClick: closeModal }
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
        '“Eu vim do HGP — Hospital Geral de Pacujá. Estão fechando tudo lá embaixo...”',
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
      : 'Lá fora, o morro e o Hospital Geral de Pacujá brilham sob a luz verde noturna.';
    openModal({
      title: `ESPIANDO PELA JANELA — ${cfg.name.toUpperCase()}`,
      desc,
      visualHTML: `<img src="${imgSrc}" alt="Vista da janela">`,
      fullscreen: true,
      choices: [{ label: 'Recuar da janela', onClick: closeModal }]
    });
  }

  function openTVModal() {
    const channels = [
      {
        tag: 'CANAL 03 — ALERTA HGP PACUJÁ',
        text: 'COMUNICADO OFICIAL: Evitem contato visual prolongado.\nFechem todas as cortinas ao anoitecer.\nSintomas suspeitos: olhos vermelhos, dentes impecáveis, sujeira sob as unhas.'
      },
      {
        tag: 'CANAL 07 — REDE LOCAL',
        text: '...transmissão interrompida...\n“Se baterem na sua porta depois da meia-noite, pergunte de onde vieram.”'
      },
      {
        tag: 'CANAL 12 — ESTÁTICA',
        text: '▓▓▓ CHIADO CONSTANTE ▓▓▓\n(Você sente que alguém está observando atrás das cortinas.)'
      }
    ];
    const ch = channels[house.state.tvChannel % channels.length];

    openModal({
      title: 'TELEVISÃO DE TUBO (SALA DE ESTAR)',
      desc: house.state.tvOn ? ch.text : 'A TV está desligada. A tela preta reflete apenas a sala escura.',
      visualHTML: house.state.tvOn
        ? `<div class="tv-screen-sim"><div class="tv-channel-tag">${ch.tag}</div><div class="glow-text">${ch.text.replace(/\n/g, '<br>')}</div></div>`
        : `<div class="tv-screen-sim"><div class="glow-text-soft">[ TELA DESLIGADA ]</div></div>`,
      choices: [
        {
          label: 'Trocar de Canal',
          onClick: () => {
            house.state.tvOn = true;
            house.state.tvChannel = (house.state.tvChannel + 1) % channels.length;
            house.state.tvScreen.tex = 'tvAlert';
            house.state.tvScreen.emissive = 0.7;
            house.state.tvLight.enabled = true;
            Sound.playStatic();
            openTVModal();
          }
        },
        {
          label: house.state.tvOn ? 'Desligar TV' : 'Ligar TV',
          onClick: () => {
            house.state.tvOn = !house.state.tvOn;
            house.state.tvScreen.tex = house.state.tvOn ? 'tvAlert' : 'tvOff';
            house.state.tvScreen.emissive = house.state.tvOn ? 0.7 : 0.0;
            house.state.tvLight.enabled = house.state.tvOn;
            Sound.playSwitchClick();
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
          label: 'Ligar para o HGP Pacujá',
          onClick: () => {
            Sound.playStatic();
            closeModal();
            showSubtitle('📞 “O número discado do Hospital Geral de Pacujá não está recebendo chamadas...”');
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

  function eatPotinho() {
    if (inventory.potinhos <= 0) {
      showSubtitle('Você não tem nenhum Potinho "Sabores" no inventário. Pegue na geladeira da cozinha!');
      return;
    }
    if (vitals.health >= vitals.maxHealth && vitals.hunger >= 99) {
      showSubtitle('Você já está satisfeito e com a vida cheia (5/5).');
      return;
    }
    inventory.potinhos--;
    vitals.health = Math.min(vitals.maxHealth, vitals.health + 1);
    vitals.hunger = Math.min(vitals.maxHunger, vitals.hunger + 35);
    vitals.starveTimer = 0;
    Sound.playSwitchClick();
    updateVitalsAndInventoryUI();
    showSubtitle(`🍽 Você comeu 1 Potinho "Sabores" (300g). +1 Vida (${vitals.health}/5) | Fome: ${Math.round(vitals.hunger)}%`);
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

  btnEatPotinho.addEventListener('click', () => {
    Sound.unlock();
    eatPotinho();
  });
  btnStorePotinho.addEventListener('click', () => {
    Sound.unlock();
    storePotinhoInFridge(-1, false);
  });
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
    if (!engine.isNight && house.state.frontDoor && house.state.frontDoor.open) {
      house.state.frontDoor.open = false;
      house.state.frontDoor.targetAngle = 0;
    }
    if (fromBed) {
      vitals.hunger = Math.max(5, vitals.hunger - 18);
      updateVitalsAndInventoryUI();
    }
    Sound.playSwitchClick();
    showSubtitle(
      engine.isNight
        ? 'A noite caiu lá fora. Vigie a porta da frente e as janelas.'
        : '☀ Amanheceu! Durante o dia você NÃO pode abrir as cortinas nem a porta principal.'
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
        if (px >= a.x1 - 0.5 && px <= a.x2 + 0.5 && pz >= a.z1 - 0.5 && pz <= a.z2 + 0.5) {
          return a;
        }
      }
      return { id: 'clearing', name: 'Estrada / Pátio HGP', floor: 'concrete' };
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
      // Enclosed Perimeter Corridor + House + Generator Map: X in [-10.2, 9.8], Z in [-13.0, 9.6]
      const scale = 10.6;
      const ox = w * 0.52;
      const oz = 152;
      const tx = (x) => ox + x * scale;
      const tz = (z) => oz + z * scale;

      // Enclosed Concrete Service Corridor perimeter
      ctx.fillStyle = 'rgba(42, 62, 50, 0.45)';
      ctx.fillRect(tx(-9.6), tz(-12.4), 18.6 * scale, 21.3 * scale);
      ctx.strokeStyle = 'rgba(110, 185, 145, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(tx(-9.6), tz(-12.4), 18.6 * scale, 21.3 * scale);

      // House interior rooms inside corridor
      for (const r of house.state.rooms) {
        if (r.id === 'basement') continue;
        ctx.fillStyle = 'rgba(12, 26, 20, 0.85)';
        ctx.fillRect(tx(r.x1), tz(r.z1), (r.x2 - r.x1) * scale, (r.z2 - r.z1) * scale);
        ctx.strokeStyle = 'rgba(74, 214, 152, 0.45)';
        ctx.strokeRect(tx(r.x1), tz(r.z1), (r.x2 - r.x1) * scale, (r.z2 - r.z1) * scale);
      }

      // Power Generator Engine marker (pulses amber/red when fuel is low/out!)
      const genColor = !exterior.state.powerOn ? '#ff3b30' : (exterior.state.fuel <= 22 ? '#ffaa2b' : '#45f59c');
      ctx.fillStyle = genColor;
      ctx.fillRect(tx(-4.65), tz(4.15), 1.4 * scale, 1.0 * scale);

      // Player dot & look cone
      const px = tx(engine.player.x);
      const pz = tz(engine.player.z);
      const fwd = engine.getForwardDir();
      const ang = Math.atan2(fwd[2], fwd[0]);
      ctx.fillStyle = 'rgba(127, 255, 224, 0.28)';
      ctx.beginPath();
      ctx.moveTo(px, pz);
      ctx.arc(px, pz, 16, ang - 0.45, ang + 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#7fffe0';
      ctx.beginPath();
      ctx.arc(px, pz, 3.8, 0, Math.PI * 2);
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

  // Main Animation Loop
  let lastT = performance.now();
  let stepAccum = 0;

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

    // Hunger drain & starvation check
    if (modalOverlay.classList.contains('hidden')) {
      const moving = keys['w'] || keys['s'] || keys['a'] || keys['d'] ||
        keys['arrowup'] || keys['arrowdown'] || keys['arrowleft'] || keys['arrowright'];
      const prevRounded = Math.round(vitals.hunger);
      vitals.hunger = Math.max(0, vitals.hunger - dt * (moving ? 0.45 : 0.15));
      if (vitals.hunger <= 0) {
        vitals.starveTimer += dt;
        if (vitals.starveTimer >= 8.0) {
          vitals.starveTimer = 0;
          vitals.health = Math.max(0, vitals.health - 1);
          if (vitals.health === 0) {
            engine.player.x = 0; engine.player.y = 0; engine.player.z = -6.2; engine.player.yaw = 0;
            vitals.health = 3;
            vitals.hunger = 55;
            showSubtitle('💀 Você desmaiou de fome e acordou fraco no quarto. Coma potinhos da geladeira!');
          } else {
            showSubtitle(`⚠ Fome em 0%! Você perdeu 1 de Vida (${vitals.health}/5). Coma um Potinho "Sabores"!`);
          }
          updateVitalsAndInventoryUI();
        }
      } else {
        vitals.starveTimer = 0;
      }
      if (Math.round(vitals.hunger) !== prevRounded) {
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
    const targetFogNight = (nowOutside || (house.state.frontDoor && house.state.frontDoor.open && engine.player.z > 2.2)) ? 0.021 : 0.065;
    const targetFogDay = nowOutside ? 0.014 : 0.040;
    const targetAmbient = nowOutside ? 0.036 : 0.0;
    engine.worldMeta.fogNight += (targetFogNight - engine.worldMeta.fogNight) * Math.min(1, dt * 3.5);
    engine.worldMeta.fogDay += (targetFogDay - engine.worldMeta.fogDay) * Math.min(1, dt * 3.5);
    engine.worldMeta.ambientBoost += (targetAmbient - engine.worldMeta.ambientBoost) * Math.min(1, dt * 3.5);

    // Pause indoor continuous appliances automatically when walking far out, and respect house power state!
    const farOutside = engine.player.z > 7.5 || engine.player.x < -8.0 || engine.player.x > 7.5 || engine.player.z < -10.8;
    if (house.state.fridgeOpen) Sound.setFreezerMotor(house.state.powerOn && !farOutside);
    if (house.state.showerOn) Sound.setShowerWater(!farOutside);
    if (house.state.sinkOn) Sound.setSinkWater(!farOutside);

    // Update HUD Fuel Gauge bar live
    if (fuelFillEl && fuelValEl) {
      const fp = Math.max(0, Math.min(100, Math.round(exterior.state.fuel)));
      fuelFillEl.style.width = `${fp}%`;
      fuelFillEl.classList.toggle('low', fp <= 22);
      fuelValEl.textContent = exterior.state.powerOn ? `${fp}%` : 'OFF';
    }

    house.update(dt);
    exterior.update(dt);
    engine.render();

    // Update raycast interaction prompt
    const reach = activeScene === 'cena2' ? 3.8 : 3.2;
    const hit = (modalOverlay.classList.contains('hidden') && !peepholeActive)
      ? engine.pickCenterInteractable(reach)
      : null;
    engine.hoveredTarget = hit;
    if (hit && hit.interactable) {
      crosshairEl.classList.add('hovering');
      promptEl.classList.remove('hidden');
      promptTextEl.textContent = hit.interactable.getLabel();
    } else {
      crosshairEl.classList.remove('hovering');
      promptEl.classList.add('hidden');
    }

    // Room HUD + Minimap
    if (!peepholeActive) {
      const room = getCurrentRoom();
      if (room) {
        roomNameEl.textContent = room.name.toUpperCase();
        pillMap.forEach((btn, id) => btn.classList.toggle('current', id === room.id));
        drawMinimap(room.id);
      }
    }

    requestAnimationFrame(tick);
  }

  showSubtitle('Explore a casa: use WASD para andar, arraste o mouse para olhar e clique nas portas, cortinas e objetos.');
  requestAnimationFrame(tick);
})();
