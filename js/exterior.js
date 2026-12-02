/* js/exterior.js — Walkable 3D Cena 2 Exterior (Estrada, Carro HB20, Muro, Morro & HGP Pacujá) */
(function (global) {
  'use strict';

  function buildCena2(engine, callbacks) {
    const state = {
      headlightsOn: true,
      trunkOpen: false,
      ballKicks: 0,
      collected: new Set(),
      areas: [
        { id: 'porch',   name: 'Varanda da Casa',      x1: -3.5, x2: 3.5,  z1: 11.0,  z2: 15.6, spawn: [0, 0, 12.6, 0] },
        { id: 'wall',    name: 'Muro & Bola',          x1: -6.5, x2: -1.5, z1: 6.0,   z2: 11.0, spawn: [-2.2, 0, 11.4, 0.45] },
        { id: 'car',     name: 'Carro (HB20)',         x1: 0.0,  x2: 5.5,  z1: 3.0,   z2: 9.5,  spawn: [0.3, 0, 6.8, -0.85] },
        { id: 'clearing',name: 'Terreiro & Poste',     x1: -5.5, x2: 4.5,  z1: -5.5,  z2: 3.0,  spawn: [-0.8, 0, 0.5, 0.1] },
        { id: 'guarita', name: 'Guarita do HGP',       x1: -2.0, x2: 4.5,  z1: -7.2,  z2: -3.0, spawn: [0.6, 0, -2.5, -0.15] },
        { id: 'hgp',     name: 'Portão do HGP',        x1: 4.5,  x2: 12.5, z1: -7.2,  z2: -3.0, spawn: [7.5, 0, -4.5, 0] }
      ]
    };

    function box(x, y, z, w, h, d, tex, opts = {}) {
      const m = engine.box(w, h, d, opts.stretchUV);
      const node = engine.addNode({
        pos: [x, y, z],
        rot: opts.rot || [0, 0, 0],
        scale: opts.scale || [1, 1, 1],
        mesh: m,
        tex,
        color: opts.color || [1, 1, 1],
        uvScale: opts.uvScale || [1, 1],
        emissive: opts.emissive || 0,
        visible: opts.visible !== undefined ? opts.visible : true,
        noDraw: !!opts.noDraw,
        interactable: opts.interactable || null
      }, opts.parent);

      if (opts.collide) {
        engine.addCollider(x - w / 2, x + w / 2, z - d / 2, z + d / 2, {
          minY: y - h / 2,
          maxY: y + h / 2,
          active: true
        });
      }
      return node;
    }

    function markFound(key, label) {
      state.collected.add(key);
      if (callbacks.onSubtitle) callbacks.onSubtitle(label);
    }

    // =========================================================================
    // 1. GROUND, DIRT PATH, CLEARING & BOUNDARIES
    // =========================================================================
    // Main grassy terrain
    box(0, -0.08, -2, 58, 0.16, 48, 'grassDark', { uvScale: [20, 18] });

    // Dirt path from house porch (z=14) to clearing (z=-2)
    box(0.0, 0.006, 8.2, 2.2, 0.02, 12.5, 'dirtPath', { uvScale: [2, 6] });
    // Dirt clearing around streetlight & road to HGP gate
    box(2.2, 0.007, -3.6, 13.5, 0.02, 7.6, 'dirtPath', { uvScale: [6, 4] });
    // Paved approach in front of HGP gate
    box(7.5, 0.012, -9.8, 16.5, 0.03, 5.2, 'concrete', { uvScale: [6, 3] });

    // Outer walkable perimeter colliders (keep player smoothly inside playable yard)
    engine.addCollider(-17, -15.5, -20, 18); // West limit
    engine.addCollider(15.0, 17, -20, 18);   // East limit
    engine.addCollider(-17, 17, 15.2, 17);   // South limit (house front)
    engine.addCollider(-17, 17, -19, -17);   // Far North limit

    // =========================================================================
    // 2. HOUSE PORCH (BEHIND SPAWN AT z = +15.0) — RETURN TO HOUSE
    // =========================================================================
    box(0, 0.05, 14.9, 4.4, 0.12, 1.8, 'woodFloor', { uvScale: [3, 1] });
    box(0, 1.65, 15.9, 6.2, 3.3, 0.35, 'wallpaperDark', { collide: true });
    // House front door back inside (cannot be opened from outside if locked from inside!)
    box(0, 1.15, 15.68, 1.12, 2.22, 0.08, 'frontDoor', {
      stretchUV: true,
      interactable: {
        getLabel: () => (callbacks.isHouseLocked && callbacks.isHouseLocked())
          ? '🔒 Porta da Casa — Trancada por dentro'
          : 'Porta da Casa — Entrar de volta na casa',
        onInteract: () => {
          if (callbacks.isHouseLocked && callbacks.isHouseLocked()) {
            global.SoundEngine.playLockedRattle();
            callbacks.onSubtitle && callbacks.onSubtitle('🔒 Trancada por dentro! Não é possível abrir pelo lado de fora.');
            return;
          }
          callbacks.onReturnHouse && callbacks.onReturnHouse();
        }
      }
    });

    // 3D Visitor standing outside the door when someone knocks (visible through live 3D peephole!)
    const porchVisitor = engine.addNode({ pos: [0, 0.11, 14.05], visible: false });
    box(-0.10, 0.38, 0, 0.14, 0.76, 0.16, 'woodDark', { color: [0.25, 0.3, 0.28], parent: porchVisitor });
    box( 0.10, 0.38, 0, 0.14, 0.76, 0.16, 'woodDark', { color: [0.25, 0.3, 0.28], parent: porchVisitor });
    box(0, 1.02, 0, 0.42, 0.58, 0.24, 'pillow', { color: [0.72, 0.85, 0.78], parent: porchVisitor });
    box(-0.26, 0.98, 0, 0.11, 0.52, 0.14, 'pillow', { color: [0.68, 0.80, 0.74], parent: porchVisitor });
    box( 0.26, 0.98, 0, 0.11, 0.52, 0.14, 'pillow', { color: [0.68, 0.80, 0.74], parent: porchVisitor });
    box(0, 1.44, 0, 0.22, 0.26, 0.22, 'pillow', { color: [0.65, 0.78, 0.70], parent: porchVisitor }); // face
    box(0, 1.56, 0.04, 0.25, 0.09, 0.30, 'metal', { color: [0.42, 0.55, 0.48], parent: porchVisitor }); // cap
    state.porchVisitor = porchVisitor;
    // Porch warm window glow
    box(-1.6, 1.5, 15.7, 0.85, 1.15, 0.05, 'windowGlowGreen', { emissive: 0.45, stretchUV: true });
    box( 1.6, 1.5, 15.7, 0.85, 1.15, 0.05, 'windowGlowGreen', { emissive: 0.45, stretchUV: true });
    engine.addLight([0, 2.3, 14.6], [0.5, 0.85, 0.65], 6.5, true);

    // =========================================================================
    // 3. LEFT FOREGROUND: MURO COM GRAFITE ("CV") + BOLA DE BASQUETE + MATO
    // =========================================================================
    // Graffiti wall
    box(-4.2, 0.92, 8.2, 0.44, 1.84, 2.9, 'wallGraffiti', {
      stretchUV: true,
      collide: true,
      interactable: {
        getLabel: () => 'Vasculhar Muro Pichado',
        onInteract: () => {
          markFound('muro', 'Muro de tijolos');
          callbacks.onShowNote && callbacks.onShowNote(
            'MURO PICHADO',
            'Marcações recentes feitas às pressas com tinta preta (“CV”).\nNo pé do muro você encontra duas latas de spray vazias e uma página arrancada de receituário do HGP:\n“Pacientes da ala III não respondem a sedativos. Evacuar imediatamente.”'
          );
        }
      }
    });
    box(-4.2, 1.88, 8.2, 0.56, 0.1, 3.05, 'concrete'); // wall coping

    // Basketball in grass on the left
    const ballNode = box(-2.25, 0.17, 9.6, 0.34, 0.34, 0.34, 'basketball', {
      stretchUV: true,
      interactable: {
        getLabel: () => 'Examinar / Chutar Bola de Basquete',
        onInteract: () => {
          state.ballKicks++;
          global.SoundEngine.playFootstep('concrete');
          ballNode.pos[2] -= 0.45;
          ballNode.pos[0] += (state.ballKicks % 2 === 0 ? 0.25 : -0.2);
          ballNode.rot[0] -= 1.2;
          if (ballNode.pos[2] < 3.5) {
            ballNode.pos[0] = -2.25;
            ballNode.pos[2] = 9.6;
          }
          callbacks.onSubtitle && callbacks.onSubtitle('Você chutou a bola de basquete no mato. Ela rola pesada pela grama úmida.');
        }
      }
    });

    // Tall Grass & Bush Clusters around path and wall
    const bushCoords = [
      [-2.8, 11.2, 1.2, 0.65], [-3.2, 6.2, 1.4, 0.8], [-1.7, 5.2, 0.9, 0.55],
      [ 3.8, 10.6, 1.3, 0.7],  [ 4.4, 8.5, 1.5, 0.85], [-2.5, 2.2, 1.5, 0.9],
      [ 4.6, 3.6, 1.6, 0.85],  [-4.8, 1.2, 1.8, 0.9]
    ];
    bushCoords.forEach(([bx, bz, bw, bh]) => {
      box(bx, bh * 0.45, bz, bw, bh, bw * 0.9, 'grassDark', {
        color: [0.85, 1.15, 0.9],
        rot: [0, bx * 0.4, 0]
      });
    });

    // Searchable bright-lit bushes in front of the car headlights
    box(-1.8, 0.52, 2.2, 1.3, 1.0, 1.2, 'grassDark', {
      color: [1.1, 1.4, 1.15],
      interactable: {
        getLabel: () => 'Vasculhar Mato Iluminado pelos Faróis',
        onInteract: () => {
          markFound('arbusto', 'Pegadas no mato');
          callbacks.onShowNote && callbacks.onShowNote(
            'MATO ILUMINADO PELOS FARÓIS',
            'Pegadas fundas na lama saem da porta do carro em direção à estrada do hospital.\nPreso num galho você encontra um chaveiro com etiqueta: “Portaria HGP - Reserva”.'
          );
        }
      }
    });

    // =========================================================================
    // 4. CARRO 3D REAL IMPORTADO (MODELO EXTERNO GLTF + FARÓIS + VASCULHA)
    // =========================================================================
    const carRoot = engine.addNode({ pos: [2.5, 0, 6.1], rot: [0, 0.42, 0] });
    const headlightNodes = [];

    if (global.CarModelAsset) {
      const carParts = global.CarModelAsset.buildMeshes(engine);
      for (const part of carParts) {
        const node = engine.addNode({
          pos: [0, 0, 0],
          mesh: part.mesh,
          tex: part.tex,
          color: part.color,
          emissive: part.emissive,
          doubleSided: true
        }, carRoot);
        if (part.mat === 'right_front_light') {
          headlightNodes.push(node);
        }
      }
    }

    const carHeadlight = engine.addLight([0.2, 0.85, 2.2], [0.75, 1.0, 0.82], 13.5, true);
    const carBeamPatch = box(0.4, 0.02, 2.3, 2.4, 0.01, 4.4, 'dirtPath', {
      emissive: 0.35,
      color: [0.7, 1.0, 0.82],
      rot: [0, 0.42, 0]
    });

    // Clickable Car Headlights / Hood
    box(0, 0.68, -1.45, 1.65, 0.55, 1.05, 'carPaint', {
      parent: carRoot,
      noDraw: true,
      interactable: {
        getLabel: () => state.headlightsOn ? 'Desligar Faróis / Examinar Capô' : 'Ligar Faróis do Carro',
        onInteract: () => {
          state.headlightsOn = !state.headlightsOn;
          carHeadlight.enabled = state.headlightsOn;
          for (const hn of headlightNodes) {
            hn.emissive = state.headlightsOn ? 0.95 : 0.0;
          }
          carBeamPatch.visible = state.headlightsOn;
          global.SoundEngine.playSwitchClick();
          callbacks.onSubtitle && callbacks.onSubtitle(
            state.headlightsOn ? 'Os faróis iluminam o mato à frente.' : 'Você apagou os faróis. O motor ainda estala de quente.'
          );
        }
      }
    });

    // Clickable Driver Door / Interior Search
    box(-0.90, 0.72, -0.05, 0.25, 0.85, 1.35, 'carPaint', {
      parent: carRoot,
      noDraw: true,
      interactable: {
        getLabel: () => 'Vasculhar Interior do Carro (Porta do Motorista)',
        onInteract: () => {
          markFound('carro-interior', 'Interior do carro');
          callbacks.onShowNote && callbacks.onShowNote(
            'INTERIOR DO CARRO',
            'A porta está destrancada e a chave ainda está na ignição.\nNo banco do passageiro você encontra um crachá manchado:\n“HGP PACUJÁ — Dr. Marcos — Setor de Triagem”.\nNo painel há um bilhete: “Não volte para o hospital depois das 23h.”'
          );
        }
      }
    });

    // Clickable Rear Trunk / Boot Search
    box(0, 0.72, 1.85, 1.55, 0.85, 0.38, 'carPaint', {
      parent: carRoot,
      noDraw: true,
      interactable: {
        getLabel: () => 'Vasculhar Porta-Malas do Carro',
        onInteract: () => {
          state.trunkOpen = !state.trunkOpen;
          global.SoundEngine.playDoorCreak(true);
          markFound('porta-malas', 'Porta-malas');
          callbacks.onShowNote && callbacks.onShowNote(
            'PORTA-MALAS DO CARRO',
            'Você destrancou e vasculhou o porta-malas:\n- 1 caixa de primeiros socorros aberta\n- 1 lanterna reserva sem pilhas\n- 1 jaleco branco rasgado com marcas de terra.'
          );
        }
      }
    });

    // Car collider (aligned around rotated car footprint)
    engine.addCollider(1.0, 4.0, 4.1, 8.1);

    // =========================================================================
    // 5. POSTE DE LUZ + FIAÇÃO + MORRO / FAVELA (EXATAMENTE COMO NA CENA 2)
    // =========================================================================
    // Utility Pole in clearing
    box(-1.6, 3.6, -3.8, 0.24, 7.2, 0.24, 'concrete', { collide: true });
    box(-1.2, 6.8, -3.8, 1.1, 0.14, 0.14, 'metal');
    const poleBulb = box(-0.65, 6.65, -3.8, 0.36, 0.14, 0.22, 'lampGlow', { emissive: 0.95 });
    const poleLight = engine.addLight([-0.6, 5.8, -3.6], [0.65, 1.0, 0.78], 16.5, true);

    // Poster on utility pole
    box(-1.46, 1.5, -3.8, 0.04, 0.48, 0.36, 'warningSign', {
      stretchUV: true,
      interactable: {
        getLabel: () => 'Ler Cartaz Colado no Poste',
        onInteract: () => callbacks.onShowNote && callbacks.onShowNote(
          'AVISO DA PREFEITURA / HGP',
          '“TOQUE DE RECOLHER EM PACUJÁ.\nMantenha portas trancadas e cortinas fechadas.\nQualquer pessoa encontrada vagando à noite deverá ser encaminhada à triagem do Porte III.”'
        )
      }
    });

    // Power lines stretching toward hill & hospital
    box(-6.0, 6.6, -5.6, 9.2, 0.03, 0.03, 'metal', { rot: [0, -0.35, 0] });
    box(3.2, 6.6, -6.2, 10.5, 0.03, 0.03, 'metal', { rot: [0, 0.44, 0] });

    // Lower Hill House ("Casebre" near road)
    box(-7.5, 1.4, -7.2, 4.2, 2.8, 3.6, 'favelaWall', { collide: true });
    box(-6.2, 1.6, -5.38, 0.65, 0.55, 0.05, 'windowGlowGreen', { emissive: 0.8, stretchUV: true });
    box(-7.8, 1.6, -5.38, 0.65, 0.55, 0.05, 'windowGlowGreen', { emissive: 0.8, stretchUV: true });

    // Morro / Favela Hillside (Upper-Left background climbing up like Cena 2.jpg)
    box(-15.5, 1.5, -14.5, 18, 3.5, 11, 'grassDark', { color: [0.55, 0.75, 0.6] });
    box(-17.5, 4.0, -17.5, 16, 4.5, 9,  'grassDark', { color: [0.45, 0.65, 0.5] });

    const favelaHouses = [
      [-10.5, 3.6, -12.5, 2.8, 2.2, 2.6, true],
      [-13.8, 4.2, -13.2, 3.2, 2.6, 2.8, false],
      [-17.2, 4.8, -12.8, 3.0, 2.8, 2.6, true],
      [-11.8, 5.6, -15.5, 3.0, 2.4, 2.6, true],
      [-15.2, 6.4, -16.0, 3.4, 2.8, 2.8, true],
      [-18.8, 6.8, -15.8, 3.0, 2.6, 2.6, false],
      [-13.2, 7.6, -18.2, 3.2, 2.6, 2.6, true],
      [-16.8, 8.2, -18.6, 3.4, 3.0, 2.8, true],
      [-20.4, 8.0, -17.5, 3.0, 2.6, 2.6, true]
    ];
    favelaHouses.forEach(([hx, hy, hz, hw, hh, hd, lit]) => {
      box(hx, hy, hz, hw, hh, hd, 'favelaWall');
      if (lit) {
        box(hx - 0.3, hy + 0.2, hz + hd / 2 + 0.04, 0.52, 0.44, 0.04, 'windowGlowGreen', {
          emissive: 0.85,
          stretchUV: true
        });
      }
    });

    // =========================================================================
    // 6. GUARITA, GRADE DE FERRO, PORTÃO COM CORRENTE & HGP (PORTE III)
    // =========================================================================
    // Tall Iron Fence along z = -7.5 (split at Gate x in [6.0..9.0])
    box(-0.5, 0.25, -7.5, 3.2, 0.5, 0.24, 'concrete', { collide: true });
    box(3.8,  0.25, -7.5, 4.4, 0.5, 0.24, 'concrete', { collide: true });
    box(12.2, 0.25, -7.5, 6.4, 0.5, 0.24, 'concrete', { collide: true });
    // Fence top & bottom horizontal bars
    box(2.0,  2.15, -7.5, 8.0, 0.08, 0.08, 'metal', { collide: true });
    box(12.2, 2.15, -7.5, 6.4, 0.08, 0.08, 'metal', { collide: true });
    // Vertical iron bars
    for (let fx = -1.8; fx <= 15.2; fx += 0.34) {
      if (fx > 6.05 && fx < 8.95) continue; // Gate opening
      box(fx, 1.35, -7.5, 0.05, 2.2, 0.05, 'metal', { color: [0.3, 0.35, 0.32] });
    }

    // Padlocked Double Gate at x = 7.5, z = -7.5
    for (let gx = 6.2; gx <= 8.8; gx += 0.28) {
      box(gx, 1.35, -7.5, 0.05, 2.25, 0.05, 'metal', { color: [0.35, 0.4, 0.38] });
    }
    box(7.5, 2.15, -7.5, 3.0, 0.09, 0.09, 'metal');
    box(7.5, 1.05, -7.5, 3.0, 0.08, 0.08, 'metal', { collide: true });
    // Full double-gate interaction hitbox so aiming anywhere on the gate triggers inspection
    box(7.5, 1.25, -7.5, 2.9, 2.2, 0.24, 'metal', {
      noDraw: true,
      interactable: {
        getLabel: () => 'Examinar Portão do HGP (Corrente e Cadeado)',
        onInteract: () => {
          global.SoundEngine.playLockedRattle();
          callbacks.onShowNote && callbacks.onShowNote(
            'PORTÃO DO HGP — TRANCADO COM CORRENTE',
            'Uma corrente grossa e um cadeado travam os dois portões de ferro.\nPelas grades você vê a entrada da recepção do Hospital Geral de Pacujá vazia, com as luzes verdes piscando lá dentro.'
          );
        }
      }
    });
    // Chain & padlock visual
    box(7.5, 1.05, -7.42, 0.36, 0.16, 0.1, 'metal', { color: [0.7, 0.78, 0.72] });

    // Guarita / Security Booth (x = 2.0, z = -6.0, just like 1.png!)
    box(2.0, 1.35, -6.0, 2.6, 2.7, 2.3, 'concrete', { collide: true });
    box(2.0, 2.78, -6.0, 3.2, 0.18, 2.8, 'concrete'); // flat roof overhang
    // Guarita glowing windows
    box(2.0, 1.55, -4.83, 1.5, 0.95, 0.05, 'windowGlowGreen', {
      emissive: 0.75,
      stretchUV: true,
      interactable: {
        getLabel: () => 'Vasculhar Janela / Balcão da Guarita',
        onInteract: () => {
          markFound('guarita', 'Guarita do HGP');
          callbacks.onShowNote && callbacks.onShowNote(
            'GUARITA DA PORTARIA (HGP)',
            'Sobre o balcão há um Livro de Ocorrências aberto na última página:\n“02:14 — Portão III lacrado. Ninguém sai, ninguém entra.\n02:40 — O vigia abandonou o posto após ouvir batidas no vidro.”'
          );
        }
      }
    });
    box(3.32, 1.55, -6.0, 0.05, 0.95, 1.2, 'windowGlowGreen', { emissive: 0.7, stretchUV: true });
    // Security wall lamp on Guarita
    box(3.35, 2.45, -5.0, 0.18, 0.12, 0.18, 'lampGlow', { emissive: 0.95 });
    engine.addLight([3.5, 2.4, -4.6], [0.55, 1.0, 0.75], 9.0, true);

    // Plastic Chair + Guy sitting by the gate (1.png / 2.png homage!)
    box(3.8, 0.25, -5.2, 0.5, 0.5, 0.5, 'whitePorcelain', { color: [0.45, 0.58, 0.5], collide: true });
    box(3.8, 0.65, -5.44, 0.5, 0.55, 0.08, 'whitePorcelain', { color: [0.45, 0.58, 0.5] });
    // Figure sitting on chair
    box(3.8, 0.85, -5.2, 0.42, 0.58, 0.32, 'pillow', {
      color: [0.65, 0.78, 0.7],
      interactable: {
        getLabel: () => 'Conversar com o Homem na Cadeira (Portão do HGP)',
        onInteract: () => callbacks.onTalkGateGuy && callbacks.onTalkGateGuy()
      }
    });
    box(3.8, 1.28, -5.2, 0.24, 0.26, 0.24, 'pillow', { color: [0.58, 0.72, 0.64] }); // head + cap

    // Searchable Hospital Bin & Warning Stand
    box(0.15, 0.42, -6.4, 0.58, 0.84, 0.58, 'metal', {
      collide: true,
      interactable: {
        getLabel: () => 'Vasculhar Lixeira ao lado da Guarita',
        onInteract: () => {
          markFound('lixeira', 'Lixeira da portaria');
          callbacks.onShowNote && callbacks.onShowNote(
            'LIXEIRA DA PORTARIA',
            'Luvas descartáveis, máscaras rasgadas e uma pulseira de triagem amarela com o código “PORTE-III-09”.'
          );
        }
      }
    });

    box(5.3, 0.55, -6.4, 0.68, 1.1, 0.08, 'warningSign', {
      stretchUV: true,
      collide: true,
      interactable: {
        getLabel: () => 'Ler Cavalete de Interdição',
        onInteract: () => callbacks.onShowNote && callbacks.onShowNote(
          'CAVALETE DE INTERDIÇÃO',
          '“ÁREA INTERDITADA — HOSPITAL GERAL DE PACUJÁ (PORTE III).\nProibida a aproximação sem autorização.”'
        )
      }
    });

    // Main HGP Hospital Building behind the fence (x = 7.6, z = -14.2)
    box(7.6, 3.8, -14.5, 14.8, 7.6, 6.2, 'concrete', { color: [0.42, 0.48, 0.44] });
    // Glowing "+ HGP HOSPITAL GERAL DE PACUJA PORTE III" Sign on upper facade!
    box(7.6, 5.75, -11.35, 8.8, 3.5, 0.12, 'hgpSign', { emissive: 0.9, stretchUV: true });

    // Entrance Canopy (Marquise) + Pillars + Glowing Green Lights underneath
    box(7.6, 3.1, -9.9, 6.6, 0.28, 3.0, 'concrete');
    box(4.6, 1.55, -8.8, 0.38, 3.1, 0.38, 'concrete');
    box(10.6, 1.55, -8.8, 0.38, 3.1, 0.38, 'concrete');
    for (let lx = 5.4; lx <= 9.8; lx += 1.1) {
      box(lx, 2.94, -9.6, 0.65, 0.05, 0.4, 'lampGlow', { emissive: 0.95 });
    }
    engine.addLight([7.6, 2.7, -9.6], [0.45, 1.0, 0.72], 14.0, true);

    // Reception Glass Doors inside HGP
    box(7.6, 1.4, -11.32, 4.4, 2.7, 0.08, 'windowGlowGreen', { emissive: 0.75, stretchUV: true });

    // 2nd Floor Glowing Hospital Windows (Right & Left wings)
    box(13.2, 4.9, -11.34, 1.3, 1.05, 0.08, 'windowGlowGreen', { emissive: 0.85, stretchUV: true });
    box(14.7, 4.9, -11.34, 0.9, 1.05, 0.08, 'windowGlowGreen', { emissive: 0.85, stretchUV: true });
    box(1.8,  4.9, -11.34, 1.6, 0.9,  0.08, 'windowGlowGreen', { emissive: 0.7,  stretchUV: true });

    // Radio Tower behind Hospital with 2 green beacon lights
    box(11.6, 9.2, -16.8, 0.25, 6.2, 0.25, 'metal');
    box(11.6, 12.2, -16.8, 0.2, 0.2, 0.2, 'lampGlow', { emissive: 1.0 });
    box(11.6, 11.4, -16.8, 0.2, 0.2, 0.2, 'lampGlow', { emissive: 1.0 });

    // Animation updater for Cena 2 (flickering streetlight)
    let poleTimer = 0;
    function update(dt) {
      poleTimer += dt;
      const cycle = poleTimer % 4.2;
      let level = 1.0;
      if (cycle > 1.80 && cycle < 1.92) level = 0.0;
      else if (cycle > 2.02 && cycle < 2.12) level = 0.15;
      else if (cycle > 2.20 && cycle < 2.34) level = 0.0;
      else if (cycle > 3.15 && cycle < 3.45) {
        level = Math.sin(poleTimer * 48) > 0 ? 0.85 : 0.05;
      }
      poleLight.enabled = level > 0.08;
      poleLight.range = 16.5 * level;
      poleBulb.emissive = 0.95 * level;
      poleBulb.color = level > 0.08 ? [1, 1, 1] : [0.18, 0.22, 0.20];
    }

    return { state, update };
  }

  global.ExteriorBuilder = { buildCena2 };
})(window);
