/* js/house.js — Full House Structure (No, I'm Not a Human / Eu Não Sou Um HGP) */
(function (global) {
  'use strict';

  const H = 2.9;     // Ceiling height
  const WT = 0.2;    // Wall thickness

  function buildHouse(engine, callbacks) {
    const state = {
      doors: [],
      curtains: [],
      animations: [],
      rooms: [
        { id: 'hallway',  name: 'Corredor Principal', x1: -1.8, x2: 1.8, z1: -5.0, z2: 5.0, spawn: [0, 0, 2.8, Math.PI], floor: 'wood' },
        { id: 'bedroom',  name: 'Quarto',             x1: -2.6, x2: 2.6, z1: -9.8, z2: -5.2, spawn: [0, 0, -6.2, 0], floor: 'wood' },
        { id: 'living',   name: 'Sala de Estar',      x1: -7.0, x2: -2.0, z1: -4.8, z2: -0.4, spawn: [-3.1, 0, -2.6, Math.PI * 0.5], floor: 'wood' },
        { id: 'bathroom', name: 'Banheiro',           x1: -5.4, x2: -2.0, z1: 0.2,  z2: 3.6, spawn: [-3.0, 0, 1.9, Math.PI * 0.5], floor: 'tile' },
        { id: 'office',   name: 'Escritório',         x1: 2.0,  x2: 6.4,  z1: -4.8, z2: -1.0, spawn: [3.1, 0, -2.9, -Math.PI * 0.5], floor: 'wood' },
        { id: 'kitchen',  name: 'Cozinha',            x1: 2.0,  x2: 6.4,  z1: -0.4, z2: 3.0, spawn: [3.1, 0, 1.3, -Math.PI * 0.5], floor: 'tile' },
        { id: 'storage',  name: 'Despensa',           x1: 2.0,  x2: 5.0,  z1: 3.5,  z2: 6.0, spawn: [3.0, 0, 4.4, -Math.PI * 0.5], floor: 'wood' },
        { id: 'basement', name: 'Porão',              x1: -2.6, x2: 2.6,  z1: -2.4, z2: 2.6, spawn: [0, -3.2, -1.0, Math.PI], floor: 'concrete', yFloor: -3.2 }
      ],
      tvOn: true,
      tvChannel: 0,
      radioOn: false,
      rugMoved: false,
      trapdoorOpen: false,
      fridgeOpen: false,
      wardrobeOpen: false,
      nightstandDrawerOpen: false,
      cabinetOpen: false,
      drawerOpen: false,
      chestOpen: false,
      kitchenSinkOn: false,
      kitchenSinkCabOpen: false,
      flashlightInChest: true,
      switches: [],
      breakers: {
        appliances: true,
        lights: true,
        cameras: true,
        bathroom: true
      },
      breakerDoorOpen: false,
      breakerLevers: [],
      hangers: [],
      potinhos: [],
      frontDoorLocked: false,
      frontDoor: null,
      bathroomDoorLocked: false,
      bathroomLockBolt: null,
      bathroomDoor: null,
      inBathtub: false,
      showerWashArms: 0,
      showerWashHead: 0,
      pcOn: false,
      pcBooting: false,
      pcBootTimer: 0,
      pcScreenTex: null,
      hasRemoteInHand: false,
      tvScreenFbo: null,
      rackPlatesLeft: 3, // Total of ONLY 3 plates in the entire house (starting in dish rack!)
      heldPlate: null,   // null | 'clean' | 'raw' | 'hot' | 'dirty'
      tablePlate: null,  // null | 'clean' | 'raw' | 'hot' | 'dirty'
      mwPlate: null,     // null | 'cooking' | 'hot'
      sinkPlate: null,   // null | 'dirty' | 'washing'
      plateState: 'shelf',
      microwaveOn: false,
      microwaveTimer: 0,
      microwaveDoorOpen: false,
      plateWashTimer: 0,
      powerOn: true,
      lights: {},
      vanityGlobes: []
    };
    const playerIsOutside = () => (callbacks.isOutside ? callbacks.isOutside() : false);

    // Pixelated looping video textures for Bedroom Windows (CORS-safe via data URIs on file://)
    const videoUpdaters = [];
    function createVideoTexture(texKey, src) {
      const gl = engine.gl;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([8, 28, 18, 255]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      engine.textures[texKey] = tex;

      if (typeof document === 'undefined' || !document.createElement) return;
      const vid = document.createElement('video');
      if (!vid || typeof vid.play !== 'function') return;
      vid.src = src;
      vid.loop = true;
      vid.muted = true;
      vid.playsInline = true;
      vid.autoplay = true;
      vid.preload = 'auto';

      // Downscale each video frame onto a 96x64 canvas for authentic pixelated look
      const pCanvas = document.createElement('canvas');
      pCanvas.width = 96;
      pCanvas.height = 64;
      const pCtx = pCanvas.getContext('2d');
      if (pCtx) pCtx.imageSmoothingEnabled = false;

      const tryPlay = () => {
        if (vid.paused) vid.play().catch(() => {});
      };
      vid.addEventListener('canplay', tryPlay);
      tryPlay();
      if (typeof window !== 'undefined' && window.addEventListener) {
        window.addEventListener('pointerdown', tryPlay);
        window.addEventListener('keydown', tryPlay);
      }

      let tainted = false;
      let lastTime = -1;
      let lastUploadMs = 0;
      videoUpdaters.push((nowMs) => {
        if (tainted || vid.readyState < 2 || !pCtx) return;
        if (vid.paused) vid.play().catch(() => {});
        if (vid.currentTime === lastTime && lastTime >= 0) return;
        if (nowMs - lastUploadMs < 66) return;
        lastUploadMs = nowMs;
        lastTime = vid.currentTime;
        try {
          pCtx.drawImage(vid, 0, 0, pCanvas.width, pCanvas.height);
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pCanvas);
        } catch (_) {
          tainted = true;
          engine.textures[texKey] = engine.textures.exteriorNight;
        }
      });
    }

    const leftVidSrc = (global.BedroomVideos && global.BedroomVideos.left) || 'video janela quarto lado esquerdo.mp4';
    const rightVidSrc = (global.BedroomVideos && global.BedroomVideos.right) || 'video janela quarto lado direito.mp4';
    createVideoTexture('bedLeftVideo', leftVidSrc);
    createVideoTexture('bedRightVideo', rightVidSrc);

    // Helper: create a static box & optional collider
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
        dynamic: !!opts.dynamic,
        interactable: opts.interactable || null
      }, opts.parent);

      if (opts.collide) {
        engine.addCollider(x - w / 2, x + w / 2, z - d / 2, z + d / 2, {
          minY: y - h / 2,
          maxY: y + h / 2,
          active: opts.collideActive !== undefined ? opts.collideActive : true
        });
      }
      return node;
    }

    // Helper: build wall cleanly partitioned around doorways/windows (zero overlap, exact colliders)
    function buildWall(axis, centerCoord, thickness, start, end, baseY, height, openings, tex, color) {
      const sorted = (openings || []).slice().sort((a, b) => a.from - b.from);
      const segments = [];
      let cursor = start;

      for (const op of sorted) {
        if (op.from > cursor + 0.005) {
          segments.push({ from: cursor, to: op.from, bottom: 0, top: height, solid: true });
        }
        if (op.bottom > 0.005) {
          segments.push({ from: op.from, to: op.to, bottom: 0, top: op.bottom, solid: true });
        }
        if (op.top < height - 0.005) {
          segments.push({ from: op.from, to: op.to, bottom: op.top, top: height, solid: true });
        }
        cursor = op.to;
      }
      if (cursor < end - 0.005) {
        segments.push({ from: cursor, to: end, bottom: 0, top: height, solid: true });
      }

      for (const seg of segments) {
        const len = seg.to - seg.from;
        const h = seg.top - seg.bottom;
        const mid = (seg.from + seg.to) * 0.5;
        const midY = baseY + (seg.bottom + seg.top) * 0.5;
        const isFullHeight = seg.bottom < 0.2;

        if (axis === 'z') {
          // Wall spans X from seg.from..seg.to at Z = centerCoord
          box(mid, midY, centerCoord, len, h, thickness, tex, {
            color: color || [1, 1, 1],
            collide: isFullHeight && seg.top > 1.2
          });
          if (isFullHeight && seg.top > 0.4 && seg.top <= 1.25) {
            engine.addCollider(seg.from, seg.to, centerCoord - thickness * 0.5, centerCoord + thickness * 0.5, { minY: baseY, maxY: baseY + height, active: true });
          }
        } else {
          // Wall spans Z from seg.from..seg.to at X = centerCoord
          box(centerCoord, midY, mid, thickness, h, len, tex, {
            color: color || [1, 1, 1],
            collide: isFullHeight && seg.top > 1.2
          });
          if (isFullHeight && seg.top > 0.4 && seg.top <= 1.25) {
            engine.addCollider(centerCoord - thickness * 0.5, centerCoord + thickness * 0.5, seg.from, seg.to, { minY: baseY, maxY: baseY + height, active: true });
          }
        }

        // Architectural 3D Baseboards (Rodapés) & Crown Moldings for grounded realistic walls
        if (baseY === 0 && isFullHeight && seg.top > 1.8 && tex !== 'concrete' && len > 0.14) {
          const trimTex = tex === 'tileBath' ? 'concrete' : 'woodDark';
          const trimCol = tex === 'tileBath' ? [0.42, 0.48, 0.46] : [0.85, 0.78, 0.72];
          if (axis === 'z') {
            box(mid, 0.055, centerCoord, len, 0.11, thickness + 0.024, trimTex, { color: trimCol });
            box(mid, height - 0.032, centerCoord, len, 0.064, thickness + 0.024, trimTex, { color: trimCol });
          } else {
            box(centerCoord, 0.055, mid, thickness + 0.024, 0.11, len, trimTex, { color: trimCol });
            box(centerCoord, height - 0.032, mid, thickness + 0.024, 0.064, len, trimTex, { color: trimCol });
          }
        }
      }
    }

    // Shared sculpted 3D Lathe meshes for realistic vintage ceiling pendant lamps & pear-shaped glass bulbs!
    const lampCanopyMesh = engine.lathe([
      [0.095, 0.000], [0.092, 0.014], [0.072, 0.026], [0.032, 0.036], [0.016, 0.048]
    ], 22);
    const lampCollarMesh = engine.lathe([
      [0.018, 0.000], [0.028, 0.016], [0.032, 0.038], [0.046, 0.052], [0.034, 0.062]
    ], 20);
    const lampShadeMesh = engine.lathe([
      [0.044, 0.145], [0.078, 0.132], [0.132, 0.098], [0.184, 0.048], [0.212, 0.006], [0.206, 0.000]
    ], 28);
    const lampRimMesh = engine.lathe([
      [0.205, 0.000], [0.216, 0.006], [0.214, 0.014], [0.204, 0.012]
    ], 28);
    const lampBulbMesh = engine.lathe([
      [0.018, 0.095], [0.020, 0.076], [0.034, 0.056], [0.044, 0.036],
      [0.041, 0.018], [0.026, 0.005], [0.001, 0.000]
    ], 20);

    // Helper: build realistic 3D vintage pendant ceiling lamp with sculpted canopy, cord, brass collar, flared dome shade & pear bulb
    function buildCeilingLamp(id, x, y, z, color, range, initialOn = true) {
      const lampRoot = engine.addNode({ pos: [x, y, z] });
      // Decorative bronze/brass ceiling rosette canopy flush against ceiling
      engine.addNode({ pos: [0, 0.21, 0], mesh: lampCanopyMesh, tex: 'brassPolished', color: [0.68, 0.56, 0.36] }, lampRoot);
      // Slender dark braided suspension cord
      engine.addNode({ pos: [0, 0.145, 0], mesh: engine.cylinder(0.008, 0.008, 0.19, 10), tex: 'metal', color: [0.12, 0.12, 0.13] }, lampRoot);
      // Turned aged-brass socket collar above dome
      engine.addNode({ pos: [0, 0.055, 0], mesh: lampCollarMesh, tex: 'brassPolished', color: [0.78, 0.64, 0.40] }, lampRoot);
      // Sculpted vintage enamel/bronze dome shade (doubleSided so underside reflects warm glow cleanly!)
      const shade = engine.addNode({
        pos: [0, -0.055, 0],
        mesh: lampShadeMesh,
        tex: 'metal',
        color: [0.24, 0.28, 0.27],
        emissive: initialOn ? 0.06 : 0.0,
        doubleSided: true,
        dynamic: true
      }, lampRoot);
      // Thin polished-brass decorative trim ring on bottom lip of shade
      engine.addNode({ pos: [0, -0.058, 0], mesh: lampRimMesh, tex: 'brassPolished', color: [0.85, 0.72, 0.44], doubleSided: true }, lampRoot);
      // Classic pear-shaped glowing tungsten Edison glass bulb tucked naturally inside dome
      const bulb = engine.addNode({
        pos: [0, -0.095, 0],
        mesh: lampBulbMesh,
        tex: 'lampGlow',
        color: [1.0, 0.94, 0.78],
        emissive: initialOn ? 0.92 : 0.0,
        dynamic: true
      }, lampRoot);
      const balColor = [color[0] * 1.05, color[1] * 1.05, color[2] * 1.05];
      const balRange = Math.max(range * 1.42, 9.2);
      const light = engine.addLight([x, y - 0.22, z], balColor, balRange, initialOn);
      state.lights[id] = { light, bulb, shade, on: initialOn };
      return state.lights[id];
    }

    // Helper: Functional 3D Wall Light Switch ('Interruptor') per Room
    function buildWallSwitch(id, roomLabel, lightIds, cfg) {
      const root = engine.addNode({
        pos: [cfg.x, cfg.y, cfg.z],
        rot: [0, cfg.axis === 'x' ? (cfg.dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5) : (cfg.dir > 0 ? 0 : Math.PI), 0],
        dynamic: true
      });
      const toggleSwitch = () => {
        const entries = lightIds.map((lid) => state.lights[lid]).filter(Boolean);
        const curOn = entries.some((e) => e.on);
        const nextOn = !curOn;
        entries.forEach((entry) => {
          entry.on = nextOn;
        });
        applyPowerRules();
        global.SoundEngine.playSwitchClick();
        if (!state.powerOn) {
          callbacks.onSubtitle && callbacks.onSubtitle(`Interruptor (${roomLabel}): cliquei, mas a casa está sem energia do gerador!`);
        } else if (!state.breakers.lights) {
          callbacks.onSubtitle && callbacks.onSubtitle(`⚡ Disjuntor LUZES desligado! Ligue-o no Quadro de Disjuntores do corredor.`);
        } else {
          callbacks.onSubtitle && callbacks.onSubtitle(`💡 Luz — ${roomLabel}: ${nextOn ? 'LIGADA' : 'DESLIGADA'}.`);
        }
      };
      const swInteract = {
        getLabel: () => {
          const isOn = lightIds.some((lid) => state.lights[lid] && state.lights[lid].on);
          return `💡 Interruptor (${roomLabel}) — ${isOn ? 'Desligar' : 'Ligar'}`;
        },
        onInteract: toggleSwitch
      };
      box(0, 0, 0.008, 0.095, 0.145, 0.016, 'whitePorcelain', { color: [0.92, 0.90, 0.86], parent: root, interactable: swInteract });
      box(0, 0, 0.017, 0.044, 0.068, 0.008, 'whitePorcelain', { color: [0.76, 0.74, 0.70], parent: root });
      const leverPivot = engine.addNode({ pos: [0, 0, 0.021] }, root);
      box(0, 0, 0.006, 0.032, 0.048, 0.014, 'whitePorcelain', { color: [0.96, 0.95, 0.92], parent: leverPivot, interactable: swInteract });
      const pilotLed = box(0, 0.052, 0.018, 0.014, 0.008, 0.005, 'lampGlow', { color: [1.0, 0.55, 0.18], emissive: 0.0, parent: root });
      state.switches.push({ id, lightIds, lever: leverPivot, pilotLed });
      return root;
    }

    // Helper: Detailed 3D Tactical Flashlight Model (placed in Kitchen Chest & held in right hand when active!)
    function build3DFlashlight(parent, interactable = null) {
      const fl = engine.addNode({ pos: [0, 0, 0] }, parent);
      engine.addNode({ pos: [0, 0, 0.05], rot: [Math.PI * 0.5, 0, 0], mesh: engine.cylinder(0.022, 0.022, 0.16, 16), tex: 'metal', color: [0.14, 0.16, 0.18], interactable }, fl);
      engine.addNode({ pos: [0, 0, 0.06], rot: [Math.PI * 0.5, 0, 0], mesh: engine.cylinder(0.024, 0.024, 0.09, 16), tex: 'metal', color: [0.09, 0.10, 0.11], interactable }, fl);
      engine.addNode({ pos: [0, 0, 0.135], rot: [Math.PI * 0.5, 0, 0], mesh: engine.cylinder(0.024, 0.020, 0.022, 16), tex: 'chromePolished', color: [0.48, 0.52, 0.54], interactable }, fl);
      engine.addNode({ pos: [0, 0, -0.055], rot: [Math.PI * 0.5, 0, 0], mesh: engine.cylinder(0.022, 0.036, 0.055, 18), tex: 'metal', color: [0.18, 0.20, 0.22], interactable }, fl);
      engine.addNode({ pos: [0, 0, -0.082], mesh: engine.torus(0.035, 0.005, 18, 8), tex: 'chromePolished', color: [0.75, 0.78, 0.78] }, fl);
      const lens = engine.addNode({ pos: [0, 0, -0.084], rot: [Math.PI * 0.5, 0, 0], mesh: engine.cylinder(0.031, 0.031, 0.006, 18), tex: 'lampGlow', color: [0.95, 1.0, 0.88], emissive: 0.75, interactable }, fl);
      box(0, 0.025, -0.005, 0.014, 0.009, 0.022, 'clothesFabric', { color: [0.85, 0.16, 0.14], parent: fl });
      return { root: fl, lens };
    }

    const handFlash = build3DFlashlight(null, null);
    // Attach realistic 3D right hand, thumb, curled fingers, wrist & jacket forearm sleeve so flashlight never floats!
    const handCol = [0.88, 0.75, 0.64];
    const sleeveCol = [0.20, 0.28, 0.25];
    box(0.012, -0.012, 0.055, 0.042, 0.046, 0.088, 'whitePorcelain', { color: handCol, parent: handFlash.root }); // Palm gripping barrel
    box(-0.016, 0.012, 0.032, 0.024, 0.022, 0.048, 'whitePorcelain', { color: handCol, rot: [0.25, 0.3, 0], parent: handFlash.root }); // Thumb
    [-0.012, 0.010, 0.032].forEach((fz) => {
      box(-0.008, -0.026, 0.055 + fz, 0.048, 0.020, 0.018, 'whitePorcelain', { color: handCol, parent: handFlash.root }); // Curled fingers
    });
    engine.addNode({ pos: [0.022, -0.032, 0.19], rot: [Math.PI * 0.5 - 0.16, -0.18, 0], mesh: engine.cylinder(0.034, 0.046, 0.22, 12), tex: 'clothesFabric', color: sleeveCol }, handFlash.root);
    engine.addNode({ pos: [0.048, -0.068, 0.34], rot: [Math.PI * 0.5 - 0.18, -0.20, 0], mesh: engine.cylinder(0.046, 0.056, 0.22, 12), tex: 'clothesFabric', color: sleeveCol }, handFlash.root);
    handFlash.root.visible = false;
    engine.handFlashlight = handFlash.root;

    // Helper: Detailed 3D TV Remote Control Model (sits on Coffee Table OR gripped in left hand when picked up!)
    function build3DRemote(parent, interactable = null) {
      const rm = engine.addNode({ pos: [0, 0, 0] }, parent);
      box(0, 0, 0, 0.060, 0.018, 0.195, 'metal', { color: [0.10, 0.11, 0.13], parent: rm, interactable });
      box(0, 0.008, -0.02, 0.052, 0.006, 0.145, 'metal', { color: [0.16, 0.17, 0.19], parent: rm, interactable });
      // Red Power button & glowing IR transmitter bulb at front tip (-Z)
      box(-0.015, 0.013, -0.072, 0.014, 0.007, 0.014, 'clothesFabric', { color: [0.88, 0.16, 0.12], parent: rm, interactable });
      const irLed = box(0, 0.002, -0.098, 0.014, 0.010, 0.008, 'lampGlow', { color: [0.95, 0.15, 0.15], emissive: 0.25, parent: rm });
      // CH+/CH- & directional keypad buttons
      [-0.014, 0, 0.014].forEach((rx) => {
        [-0.042, -0.014, 0.014, 0.042].forEach((rz) => {
          box(rx, 0.013, rz, 0.010, 0.005, 0.012, 'whitePorcelain', { color: [0.78, 0.80, 0.84], parent: rm, interactable });
        });
      });
      return { root: rm, irLed };
    }

    const handRemote = build3DRemote(null, null);
    box(-0.012, -0.012, 0.042, 0.040, 0.042, 0.082, 'whitePorcelain', { color: handCol, parent: handRemote.root }); // Left palm
    box(0.014, 0.012, 0.022, 0.022, 0.020, 0.042, 'whitePorcelain', { color: handCol, rot: [0.25, -0.25, 0], parent: handRemote.root }); // Thumb
    [-0.010, 0.010, 0.030].forEach((fz) => {
      box(0.006, -0.024, 0.042 + fz, 0.044, 0.018, 0.016, 'whitePorcelain', { color: handCol, parent: handRemote.root }); // Fingers
    });
    engine.addNode({ pos: [-0.020, -0.032, 0.18], rot: [Math.PI * 0.5 - 0.16, 0.18, 0], mesh: engine.cylinder(0.032, 0.044, 0.22, 12), tex: 'clothesFabric', color: sleeveCol }, handRemote.root);
    engine.addNode({ pos: [-0.044, -0.068, 0.33], rot: [Math.PI * 0.5 - 0.18, 0.20, 0], mesh: engine.cylinder(0.044, 0.054, 0.22, 12), tex: 'clothesFabric', color: sleeveCol }, handRemote.root);
    handRemote.root.visible = false;
    engine.handRemote = handRemote.root;

    // Reusable 3D Ceramic Plate + Food (Cold/Hot) + Dirty Stains Builder
    function buildPlateModel(parent, interactable = null) {
      const root = engine.addNode({ pos: [0, 0, 0], dynamic: true }, parent);
      const base = engine.addNode({ pos: [0, 0.012, 0], mesh: engine.cylinder(0.118, 0.086, 0.022, 22), tex: 'porcelainGloss', color: [0.98, 0.98, 1.0], interactable }, root);
      const rim = engine.addNode({ pos: [0, 0.022, 0], rot: [Math.PI * 0.5, 0, 0], mesh: engine.torus(0.114, 0.008, 22, 10), tex: 'porcelainGloss', color: [0.96, 0.97, 1.0], interactable }, root);
      const rawFood = engine.addNode({ pos: [0, 0.028, 0], mesh: engine.cylinder(0.068, 0.082, 0.024, 16), tex: 'potinhoLabel', color: [0.78, 0.42, 0.30], visible: false, interactable }, root);
      const hotFood = engine.addNode({ pos: [0, 0.029, 0], mesh: engine.cylinder(0.070, 0.084, 0.026, 16), tex: 'potinhoLabel', color: [1.0, 0.52, 0.24], emissive: 0.28, visible: false, interactable }, root);
      const dirtyMarks = box(0, 0.024, 0, 0.13, 0.004, 0.12, 'bloodPool', { color: [0.55, 0.28, 0.18], visible: false, parent: root, interactable });
      return {
        root, base, rim, rawFood, hotFood, dirtyMarks,
        setVisual(mode) {
          // mode: 'clean' | 'raw' | 'hot' | 'dirty'
          this.rawFood.visible = mode === 'raw';
          this.hotFood.visible = mode === 'hot';
          this.dirtyMarks.visible = mode === 'dirty';
        }
      };
    }

    // 1st-Person Held Plate & Hand attached to Camera
    const handPlate = buildPlateModel(null, null);
    box(0.0, -0.022, 0.105, 0.048, 0.030, 0.085, 'whitePorcelain', { color: handCol, parent: handPlate.root });
    handPlate.root.visible = false;
    engine.handPlate = handPlate.root;

    // 1st-Person 3D Bathing Arms + Soap Bar & Foam Bubbles for Shower Washing Animation
    const handBath = engine.addNode({ pos: [0, 0, 0], dynamic: true });
    [-0.14, 0.14].forEach((sx, si) => {
      const sideRot = si === 0 ? -0.35 : 0.35;
      engine.addNode({ pos: [sx * 1.15, -0.06, 0.14], rot: [Math.PI * 0.42, 0, sideRot], mesh: engine.cylinder(0.032, 0.038, 0.24, 12), tex: 'whitePorcelain', color: handCol }, handBath);
      box(sx * 0.45, 0.01, -0.02, 0.056, 0.032, 0.072, 'whitePorcelain', { color: handCol, parent: handBath }); // Scrubbing hand
    });
    box(0.04, 0.022, -0.04, 0.058, 0.022, 0.038, 'porcelainGloss', { color: [0.96, 0.72, 0.80], emissive: 0.15, parent: handBath }); // Soap bar
    [-0.04, 0.0, 0.05].forEach((bx, bi) => {
      engine.addNode({ pos: [bx, 0.035, -0.03 + bi * 0.012], mesh: engine.cylinder(0.022, 0.022, 0.018, 12), tex: 'porcelainGloss', color: [0.98, 1.0, 1.0], emissive: 0.28 }, handBath);
    });
    handBath.visible = false;
    engine.handBath = handBath;

    // Helper: Bug-Free Elegant Architectural 3D Door (clean pivot, zero clipping, sculpted cylindrical brass hardware & silky spring-damper swing!)
    function buildDoor(cfg) {
      // cfg: { id, name, x, z, axis: 'x'|'z', width, height, hingeSide: -1|1, swingSign: -1|1, isFront }
      const w = cfg.width || 1.02;
      const h = cfg.height || 2.22;
      const thick = cfg.isFront ? 0.060 : 0.050;
      const tex = cfg.isFront ? 'frontDoor' : 'woodDoor';
      const trimColor = cfg.isFront ? [0.88, 0.80, 0.74] : [1.0, 0.94, 0.88];
      const brassColor = [1.0, 0.95, 0.84];

      // Exact wall center for symmetrical doorframe casing
      const frameX = cfg.x;
      const frameZ = cfg.isFront ? 5.10 : cfg.z;

      const frameBox = (u, y, v, su, sy, sv, fTex, fOpts = {}) => {
        if (cfg.axis === 'z') {
          return box(frameX + u, y, frameZ + v, su, sy, sv, fTex, fOpts);
        }
        return box(frameX + v, y, frameZ + u, sv, sy, su, fTex, fOpts);
      };

      // 1. Clean Inner Jamb (Batente) + Floor Threshold (Soleira)
      const jambD = WT + 0.016;
      frameBox(-w / 2 - 0.022, h / 2, 0, 0.044, h, jambD, 'doorTrim', { color: trimColor });
      frameBox( w / 2 + 0.022, h / 2, 0, 0.044, h, jambD, 'doorTrim', { color: trimColor });
      frameBox(0, h + 0.022, 0, w + 0.088, 0.044, jambD, 'doorTrim', { color: trimColor });
      frameBox(0, 0.007, 0, w + 0.02, 0.014, WT + 0.02, cfg.isFront ? 'brassPolished' : 'doorTrim', {
        color: cfg.isFront ? [0.84, 0.78, 0.64] : [0.74, 0.68, 0.62]
      });

      // 2. Stepped Architectural Architrave Casing, Plinth Blocks & Crown Cornice on BOTH faces
      const casingOff = WT * 0.5 + 0.015;
      [-1, 1].forEach((side) => {
        const v = side * casingOff;
        const vOuter = side * (WT * 0.5 + 0.023);
        frameBox(-w / 2 - 0.056, h / 2 + 0.04, v, 0.068, h - 0.06, 0.026, 'doorTrim', { color: trimColor });
        frameBox( w / 2 + 0.056, h / 2 + 0.04, v, 0.068, h - 0.06, 0.026, 'doorTrim', { color: trimColor });
        frameBox(-w / 2 - 0.058, 0.085, vOuter, 0.080, 0.17, 0.034, 'doorTrim', { color: [0.80, 0.74, 0.68] });
        frameBox( w / 2 + 0.058, 0.085, vOuter, 0.080, 0.17, 0.034, 'doorTrim', { color: [0.80, 0.74, 0.68] });
        frameBox(0, h + 0.052, v, w + 0.184, 0.068, 0.030, 'doorTrim', { color: trimColor });
        frameBox(0, h + 0.098, vOuter, w + 0.24, 0.038, 0.044, 'doorTrim', { color: [1.06, 0.98, 0.90] });
        if (cfg.isFront) {
          frameBox(0, h + 0.076, side * (WT * 0.5 + 0.030), w + 0.16, 0.010, 0.010, 'brassPolished', { color: brassColor });
        }
      });

      // 3. Exact Swing-Face Hinge Pivot (so door leaf NEVER clips through doorframe jamb or casing!)
      const swingFace = (cfg.axis === 'z')
        ? (cfg.hingeSide * (cfg.swingSign || 1))
        : (-cfg.hingeSide * (cfg.swingSign || 1));
      const pivotV = swingFace * (WT * 0.5 - 0.008);
      const leafW = w - 0.012;
      const leafH = h - 0.012;

      const pivotPos = cfg.axis === 'z'
        ? [frameX + cfg.hingeSide * (leafW * 0.5), 0, frameZ + pivotV]
        : [frameX + pivotV, 0, frameZ + cfg.hingeSide * (leafW * 0.5)];

      const pivot = engine.addNode({ pos: pivotPos, dynamic: true });

      const doorData = {
        id: cfg.id,
        name: cfg.name,
        axis: cfg.axis,
        hingeSide: cfg.hingeSide,
        isFront: !!cfg.isFront,
        open: false,
        angle: 0,
        vel: 0,
        delay: 0,
        targetAngle: 0,
        swingSign: cfg.swingSign || 1,
        handleDip: 0,
        handlePivots: [],
        pivot
      };

      // Leaf sits flush behind the swing-side hinge pin (recessed cleanly inside jamb!)
      const leafVOff = -swingFace * (thick * 0.5);
      const leafOffset = cfg.axis === 'z'
        ? [-cfg.hingeSide * (leafW * 0.5), leafH * 0.5 + 0.006, leafVOff]
        : [leafVOff, leafH * 0.5 + 0.006, -cfg.hingeSide * (leafW * 0.5)];

      const leafDims = cfg.axis === 'z' ? [leafW, leafH, thick] : [thick, leafH, leafW];

      const leafMesh = engine.box(leafDims[0], leafDims[1], leafDims[2], true);
      const leafNode = engine.addNode({
        pos: leafOffset,
        mesh: leafMesh,
        tex,
        interactable: {
          getLabel: () => {
            if (doorData.isFront) {
              const outsideFront = engine.player && engine.player.z > 5.18;
              if (!engine.isNight && !doorData.open && !outsideFront) return `☀ ${cfg.name} (Não pode abrir durante o dia)`;
              if (state.frontDoorLocked && !doorData.open) return `🔒 ${cfg.name} (Trancada por dentro)`;
              return doorData.open ? `Fechar ${cfg.name}` : `Abrir ${cfg.name}`;
            }
            if (cfg.id === 'bathroom' && state.bathroomDoorLocked && !doorData.open) {
              return '🔒 Porta do Banheiro (Trancada por dentro)';
            }
            return doorData.open ? `Fechar porta (${cfg.name})` : `Abrir porta (${cfg.name})`;
          },
          onInteract: () => {
            if (playerIsOutside()) {
              if (!cfg.isFront) {
                global.SoundEngine.playLockedRattle();
                callbacks.onSubtitle && callbacks.onSubtitle('🚪 Portas internas só podem ser abertas por dentro da casa.');
                return;
              }
            }
            doorData.handleDip = 1.0;
            const outsideFront = cfg.isFront && engine.player && engine.player.z > 5.18;
            if (cfg.isFront && !engine.isNight && !doorData.open && !outsideFront) {
              global.SoundEngine.playLockedRattle();
              callbacks.onSubtitle && callbacks.onSubtitle('☀ Não pode abrir a porta principal durante o dia!');
              return;
            }
            if (cfg.isFront && state.frontDoorLocked && !doorData.open) {
              global.SoundEngine.playLockedRattle();
              callbacks.onSubtitle && callbacks.onSubtitle(
                outsideFront
                  ? '🔒 A porta está trancada por dentro! Não é possível abrir pelo lado de fora.'
                  : '🔒 A porta está trancada por dentro! Destranque o ferrolho ao lado da maçaneta.'
              );
              return;
            }
            if (cfg.id === 'bathroom' && state.bathroomDoorLocked && !doorData.open) {
              const insideBath = engine.player && engine.player.x < -1.92;
              global.SoundEngine.playLockedRattle();
              callbacks.onSubtitle && callbacks.onSubtitle(
                insideBath
                  ? '🔒 Porta do banheiro trancada! Destranque o ferrolho interno ao lado da maçaneta.'
                  : '🔒 Alguém trancou o banheiro por dentro!'
              );
              return;
            }
            if (cfg.onSpecialClick && !doorData.open) {
              cfg.onSpecialClick(doorData);
              return;
            }
            doorData.open = !doorData.open;
            doorData.delay = doorData.open ? 0.055 : 0.0;
            doorData.targetAngle = doorData.open ? doorData.swingSign * 1.56 : 0;
            global.SoundEngine.playDoorCreak(doorData.open, cfg.isFront ? 'heavy' : 'wood');
            if (callbacks.onNoise) callbacks.onNoise(cfg.x, 1.0, cfg.z, 22);
            if (callbacks.onSubtitle) {
              if (cfg.isFront && doorData.open) {
                callbacks.onSubtitle('Você abriu a Porta da Frente. Pode caminhar livremente para o corredor do gerador.');
              } else {
                callbacks.onSubtitle(doorData.open ? `Você abriu: ${cfg.name}.` : `Você fechou: ${cfg.name}.`);
              }
            }
          }
        }
      }, pivot);

      // 4. Three Cylindrical Brushed-Brass Barrel Hinges right on the hinge pivot axis!
      const barrelMesh = engine.cylinder(0.011, 0.011, 0.092, 12);
      const pinCapMesh = engine.cylinder(0.013, 0.013, 0.014, 12);
      [0.30, h * 0.5, h - 0.30].forEach((hy) => {
        engine.addNode({ pos: [0, hy, 0], mesh: barrelMesh, tex: 'brassPolished', color: brassColor }, pivot);
        engine.addNode({ pos: [0, hy + 0.048, 0], mesh: pinCapMesh, tex: 'brassPolished', color: brassColor }, pivot);
        engine.addNode({ pos: [0, hy - 0.048, 0], mesh: pinCapMesh, tex: 'brassPolished', color: brassColor }, pivot);
      });

      // 5. Sleek Cylindrical Brushed-Brass Lever Handles + Escutcheon Backplates on BOTH sides (zero Z-fighting!)
      const latchU = -cfg.hingeSide * (leafW * 0.5 - 0.088);
      const handleY = 1.00 - (leafH * 0.5 + 0.006);
      const rosetteMesh = engine.cylinder(0.022, 0.024, 0.014, 14);
      const neckMesh = engine.cylinder(0.009, 0.010, 0.036, 12);
      const leverBarMesh = engine.cylinder(0.0095, 0.0115, 0.118, 12);
      const leverTipMesh = engine.cylinder(0.0115, 0.0095, 0.016, 12);

      [-1, 1].forEach((side) => {
        const plateV = side * (thick * 0.5 + 0.005);
        if (cfg.axis === 'z') {
          box(latchU, handleY - 0.018, plateV, 0.042, 0.195, 0.008, 'brassPolished', { color: brassColor, parent: leafNode });
          box(latchU, handleY - 0.068, side * (thick * 0.5 + 0.010), 0.010, 0.024, 0.004, 'metal', { color: [0.12, 0.12, 0.12], parent: leafNode });
          engine.addNode({ pos: [latchU, handleY + 0.020, side * (thick * 0.5 + 0.012)], rot: [Math.PI * 0.5, 0, 0], mesh: rosetteMesh, tex: 'brassPolished', color: brassColor }, leafNode);
        } else {
          box(plateV, handleY - 0.018, latchU, 0.008, 0.195, 0.042, 'brassPolished', { color: brassColor, parent: leafNode });
          box(side * (thick * 0.5 + 0.010), handleY - 0.068, latchU, 0.004, 0.024, 0.010, 'metal', { color: [0.12, 0.12, 0.12], parent: leafNode });
          engine.addNode({ pos: [side * (thick * 0.5 + 0.012), handleY + 0.020, latchU], rot: [0, 0, Math.PI * 0.5], mesh: rosetteMesh, tex: 'brassPolished', color: brassColor }, leafNode);
        }

        const hpPos = cfg.axis === 'z'
          ? [latchU, handleY + 0.020, side * (thick * 0.5 + 0.034)]
          : [side * (thick * 0.5 + 0.034), handleY + 0.020, latchU];
        const handlePivot = engine.addNode({ pos: hpPos }, leafNode);
        doorData.handlePivots.push({ node: handlePivot, side });

        const leverDir = cfg.hingeSide;
        if (cfg.axis === 'z') {
          engine.addNode({ pos: [0, 0, -side * 0.014], rot: [Math.PI * 0.5, 0, 0], mesh: neckMesh, tex: 'brassPolished', color: brassColor }, handlePivot);
          engine.addNode({ pos: [leverDir * 0.056, 0, 0], rot: [0, 0, Math.PI * 0.5], mesh: leverBarMesh, tex: 'brassPolished', color: [1.08, 1.02, 0.90] }, handlePivot);
          engine.addNode({ pos: [leverDir * 0.114, 0, -side * 0.004], rot: [Math.PI * 0.5, 0, 0], mesh: leverTipMesh, tex: 'brassPolished', color: brassColor }, handlePivot);
        } else {
          engine.addNode({ pos: [-side * 0.014, 0, 0], rot: [0, 0, Math.PI * 0.5], mesh: neckMesh, tex: 'brassPolished', color: brassColor }, handlePivot);
          engine.addNode({ pos: [0, 0, leverDir * 0.056], rot: [Math.PI * 0.5, 0, 0], mesh: leverBarMesh, tex: 'brassPolished', color: [1.08, 1.02, 0.90] }, handlePivot);
          engine.addNode({ pos: [-side * 0.004, 0, leverDir * 0.114], rot: [0, 0, Math.PI * 0.5], mesh: leverTipMesh, tex: 'brassPolished', color: brassColor }, handlePivot);
        }
      });

      // 6. Front Door Circular Brass Peephole, Circular Brass Door Knocker & Clean Deadbolt Lock
      if (cfg.isFront) {
        const peepY = 1.54 - (leafH * 0.5 + 0.006);
        engine.addNode({ pos: [0, peepY, -(thick * 0.5 + 0.008)], rot: [Math.PI * 0.5, 0, 0], mesh: engine.cylinder(0.032, 0.036, 0.016, 18), tex: 'brassPolished', color: [1.05, 0.98, 0.85] }, leafNode);
        engine.addNode({ pos: [0, peepY, -(thick * 0.5 + 0.014)], rot: [Math.PI * 0.5, 0, 0], mesh: engine.cylinder(0.015, 0.015, 0.010, 14), tex: 'metal', color: [0.06, 0.14, 0.10] }, leafNode);
        box(0, peepY, -(thick * 0.5 + 0.016), 0.14, 0.14, 0.03, 'brassPolished', {
          noDraw: true,
          parent: leafNode,
          interactable: {
            getLabel: () => '👁 Olhar pelo Olho Mágico (Ver lá fora)',
            onInteract: () => callbacks.onPeephole && callbacks.onPeephole()
          }
        });

        engine.addNode({ pos: [0, peepY, thick * 0.5 + 0.008], rot: [Math.PI * 0.5, 0, 0], mesh: engine.cylinder(0.028, 0.032, 0.014, 16), tex: 'brassPolished', color: brassColor }, leafNode);
        const knockY = 1.32 - (leafH * 0.5 + 0.006);
        engine.addNode({ pos: [0, knockY, thick * 0.5 + 0.008], rot: [Math.PI * 0.5, 0, 0], mesh: engine.cylinder(0.026, 0.030, 0.014, 16), tex: 'brassPolished', color: brassColor }, leafNode);
        engine.addNode({ pos: [0, knockY - 0.044, thick * 0.5 + 0.022], rot: [Math.PI * 0.5, 0, 0], mesh: engine.torus(0.042, 0.008, 18, 10), tex: 'brassPolished', color: [1.08, 1.0, 0.86] }, leafNode);

        const lockY = 1.24 - (leafH * 0.5 + 0.006);
        box(0.35, lockY, -(thick * 0.5 + 0.009), 0.15, 0.095, 0.018, 'metal', { color: [0.22, 0.24, 0.24], parent: leafNode });
        state.lockBolt = box(0.34, lockY, -(thick * 0.5 + 0.022), 0.145, 0.038, 0.022, 'brassPolished', {
          color: [0.45, 0.88, 0.65],
          parent: leafNode,
          interactable: {
            getLabel: () => state.frontDoorLocked
              ? '🔓 Destrancar Porta da Frente (Por dentro)'
              : '🔒 Trancar Porta da Frente (Só abre por dentro)',
            onInteract: () => {
              if (!state.frontDoorLocked && doorData.open) {
                doorData.open = false;
                doorData.targetAngle = 0;
                global.SoundEngine.playDoorCreak(false, 'heavy');
              }
              state.frontDoorLocked = !state.frontDoorLocked;
              state.lockBolt.color = state.frontDoorLocked ? [0.95, 0.42, 0.35] : [0.45, 0.88, 0.65];
              global.SoundEngine.playLockedRattle();
              callbacks.onSubtitle && callbacks.onSubtitle(
                state.frontDoorLocked
                  ? '🔒 Porta da Frente TRANCADA por dentro! Não é possível abrir pelo lado de fora.'
                  : '🔓 Você destrancou a Porta da Frente.'
              );
            }
          }
        });
      } else if (cfg.id === 'bathroom') {
        const bathLockY = 1.18 - (leafH * 0.5 + 0.006);
        const lockZ = latchU - 0.03;
        box(-(thick * 0.5 + 0.009), bathLockY, lockZ, 0.018, 0.085, 0.135, 'metal', { color: [0.22, 0.24, 0.25], parent: leafNode });
        state.bathroomLockBolt = box(-(thick * 0.5 + 0.022), bathLockY, lockZ, 0.022, 0.032, 0.13, 'chromePolished', {
          color: [0.45, 0.88, 0.65],
          parent: leafNode,
          interactable: {
            getLabel: () => state.bathroomDoorLocked
              ? '🔓 Destrancar Ferrolho do Banheiro'
              : '🔒 Trancar Banheiro por Dentro',
            onInteract: () => {
              if (engine.player.x >= -1.85 && !state.bathroomDoorLocked) {
                global.SoundEngine.playLockedRattle();
                callbacks.onSubtitle && callbacks.onSubtitle('Entre no banheiro para passar o ferrolho por dentro.');
                return;
              }
              if (!state.bathroomDoorLocked && doorData.open) {
                doorData.open = false;
                doorData.targetAngle = 0;
                global.SoundEngine.playDoorCreak(false, 'wood');
              }
              state.bathroomDoorLocked = !state.bathroomDoorLocked;
              state.bathroomLockBolt.color = state.bathroomDoorLocked ? [0.95, 0.42, 0.35] : [0.45, 0.88, 0.65];
              global.SoundEngine.playLockedRattle();
              callbacks.onSubtitle && callbacks.onSubtitle(
                state.bathroomDoorLocked
                  ? '🔒 Banheiro TRANCADO por dentro!'
                  : '🔓 Você destrancou a porta do banheiro.'
              );
            }
          }
        });
      }

      // Dynamic collider when door is closed
      const colPad = 0.05;
      if (cfg.axis === 'z') {
        engine.addCollider(frameX - w / 2, frameX + w / 2, frameZ - colPad, frameZ + colPad, {
          minY: 0, maxY: h,
          active: () => Math.abs(doorData.angle) < 0.65
        });
      } else {
        engine.addCollider(frameX - colPad, frameX + colPad, frameZ - w / 2, frameZ + w / 2, {
          minY: 0, maxY: h,
          active: () => Math.abs(doorData.angle) < 0.65
        });
      }

      state.doors.push(doorData);
      return doorData;
    }

    // Helper: Window with Wooden Frame, Exterior View & Animated Pleated Curtains
    function buildWindowWithCurtains(cfg) {
      // cfg: { id, name, axis: 'x'|'z', x, z, interiorSide: -1|1, width, bottomY, topY, doubleCurtain, isShower, specialNote }
      const w = cfg.width || 1.1;
      const h = (cfg.topY || 2.25) - (cfg.bottomY || 0.85);
      const cy = ((cfg.bottomY || 0.85) + (cfg.topY || 2.25)) * 0.5;
      const inward = cfg.interiorSide; // direction pointing into the room

      // Exterior night backdrop behind glass (skipped if realExterior: true so real 3D exterior is visible through window!)
      if (!cfg.isShower && !cfg.realExterior) {
        const bTex = cfg.backdropTex || 'exteriorNight';
        const peekAction = {
          getLabel: () => `Espiar pela janela (${cfg.name})`,
          onInteract: () => {
            if (playerIsOutside()) {
              callbacks.onSubtitle && callbacks.onSubtitle('Você só pode espiar por dentro da janela.');
              return;
            }
            callbacks.onWindowPeek && callbacks.onWindowPeek(cfg);
          }
        };
        const bw = cfg.videoSrc ? w - 0.04 : w + 0.4;
        const bh = cfg.videoSrc ? h - 0.04 : h + 0.35;
        const backDist = cfg.videoSrc ? 0.04 : 0.26;
        if (cfg.axis === 'z') {
          box(cfg.x, cy, cfg.z - inward * backDist, bw, bh, 0.02, bTex, {
            emissive: 0.78,
            stretchUV: true,
            interactable: peekAction
          });
        } else {
          box(cfg.x - inward * 0.26, cy, cfg.z, 0.03, h + 0.35, w + 0.4, bTex, {
            emissive: 0.72,
            stretchUV: true,
            interactable: peekAction
          });
        }
      }

      // Window sill, casing & muntins for ALL interior windows (including realExterior!)
      if (!cfg.isShower) {
        if (cfg.axis === 'z') {
          box(cfg.x, cfg.bottomY - 0.03, cfg.z + inward * 0.02, w + 0.16, 0.055, WT + 0.05, 'woodDark');
          box(cfg.x, cfg.topY + 0.03, cfg.z, w + 0.14, 0.06, WT + 0.04, 'woodDark');
          box(cfg.x - w / 2 - 0.03, cy, cfg.z, 0.06, h, WT + 0.04, 'woodDark');
          box(cfg.x + w / 2 + 0.03, cy, cfg.z, 0.06, h, WT + 0.04, 'woodDark');
          box(cfg.x, cy, cfg.z, 0.035, h, 0.04, 'woodDark');
          box(cfg.x, cy, cfg.z, w, 0.035, 0.04, 'woodDark');
        } else {
          box(cfg.x + inward * 0.02, cfg.bottomY - 0.03, cfg.z, WT + 0.05, 0.055, w + 0.16, 'woodDark');
          box(cfg.x, cfg.topY + 0.03, cfg.z, WT + 0.04, 0.06, w + 0.14, 'woodDark');
          box(cfg.x, cy, cfg.z - w / 2 - 0.03, WT + 0.04, h, 0.06, 'woodDark');
          box(cfg.x, cy, cfg.z + w / 2 + 0.03, WT + 0.04, h, 0.06, 'woodDark');
          box(cfg.x, cy, cfg.z, 0.04, h, 0.035, 'woodDark');
          box(cfg.x, cy, cfg.z, 0.04, 0.035, w, 'woodDark');
        }
      }

      // Cylindrical Curtain Rod + Decorative Finials + Clean Wall Mounting Brackets
      const rodY = cfg.isShower ? 2.18 : ((cfg.topY || 2.25) + 0.14);
      // Window rod sits cleanly clear of casing (or closer when cfg.rodOffset is specified, e.g. kitchen sink)
      const rodOff = cfg.isShower ? 0 : (cfg.rodOffset !== undefined ? cfg.rodOffset : (inward * 0.21));
      const rodLen = cfg.isShower ? (w + 0.08) : (w + 0.26);
      const rodTex = cfg.isShower ? 'chromePolished' : 'metal';
      const rodColor = cfg.isShower ? [0.96, 1.0, 1.0] : [0.22, 0.23, 0.26];
      const rodMesh = engine.cylinder(0.013, 0.013, rodLen, 14);
      const finialMesh = engine.lathe([
        [0.001, -0.024], [0.020, -0.014], [0.024, 0.0], [0.018, 0.016], [0.001, 0.024]
      ], 14);
      const wallFaceDist = Math.abs(rodOff) - 0.10;
      const bracketLen = Math.max(0.04, wallFaceDist);
      const bracketMesh = engine.cylinder(0.008, 0.010, bracketLen, 10);
      const bracketMid = inward * (0.10 + bracketLen * 0.5);

      if (cfg.axis === 'z') {
        engine.addNode({ pos: [cfg.x, rodY, cfg.z + rodOff], rot: [0, 0, Math.PI * 0.5], mesh: rodMesh, tex: rodTex, color: rodColor });
        [-1, 1].forEach((end) => {
          engine.addNode({ pos: [cfg.x + end * (rodLen * 0.5 + 0.015), rodY, cfg.z + rodOff], rot: [0, 0, Math.PI * 0.5], mesh: finialMesh, tex: rodTex, color: rodColor });
          if (cfg.isShower) {
            // Vertical chrome ceiling drop-rods & ceiling flanges supporting the shower curtain rail
            const dropH = H - rodY;
            const dropX = cfg.x + end * (rodLen * 0.46);
            engine.addNode({ pos: [dropX, rodY + dropH * 0.5, cfg.z + rodOff], mesh: engine.cylinder(0.008, 0.008, dropH, 10), tex: rodTex, color: rodColor });
            engine.addNode({ pos: [dropX, H - 0.012, cfg.z + rodOff], mesh: engine.cylinder(0.026, 0.026, 0.018, 14), tex: rodTex, color: rodColor });
          } else {
            engine.addNode({ pos: [cfg.x + end * (rodLen * 0.44), rodY, cfg.z + bracketMid], rot: [Math.PI * 0.5, 0, 0], mesh: bracketMesh, tex: rodTex, color: rodColor });
          }
        });
      } else {
        engine.addNode({ pos: [cfg.x + rodOff, rodY, cfg.z], rot: [Math.PI * 0.5, 0, 0], mesh: rodMesh, tex: rodTex, color: rodColor });
        [-1, 1].forEach((end) => {
          engine.addNode({ pos: [cfg.x + rodOff, rodY, cfg.z + end * (rodLen * 0.5 + 0.015)], rot: [Math.PI * 0.5, 0, 0], mesh: finialMesh, tex: rodTex, color: rodColor });
          if (!cfg.isShower) {
            engine.addNode({ pos: [cfg.x + bracketMid, rodY, cfg.z + end * (rodLen * 0.44)], rot: [0, 0, Math.PI * 0.5], mesh: bracketMesh, tex: rodTex, color: rodColor });
          }
        });
      }

      // Black Luxury Pleated Curtain Panels + Independent Non-Squashing Vertical Sliding Rings
      const topYCloth = rodY - 0.022;
      const cHeight = cfg.isShower ? 1.88 : (cfg.hemBottomY !== undefined ? Math.max(0.45, topYCloth - cfg.hemBottomY) : (h + 0.44));
      const cY = topYCloth - cHeight * 0.5;
      const startOpen = !!cfg.initialOpen;
      const curtainState = {
        id: cfg.id,
        name: cfg.name,
        open: startOpen,
        progress: startOpen ? 1 : 0, // 0 = closed, 1 = open
        target: startOpen ? 1 : 0,
        panels: []
      };

      const tex = cfg.isShower ? 'showerCurtain' : 'curtain';
      const tint = cfg.color || [1.0, 1.0, 1.0];
      const ringMesh = engine.torus(0.021, 0.0042, 14, 8);
      const ringTex = cfg.isShower ? 'chromePolished' : 'metal';
      const ringColor = cfg.isShower ? [0.95, 0.98, 1.0] : [0.36, 0.38, 0.42];
      // Vertical torus orientation cleanly encircling the horizontal curtain rod
      const ringRot = cfg.axis === 'z' ? [0, 0, Math.PI * 0.5] : [Math.PI * 0.5, 0, 0];

      const addPanel = (sideSign, panelW) => {
        const mesh = engine.curtainMesh(panelW, cHeight, cfg.isShower ? 0.044 : 0.056, 6);
        const closedCenterOffset = cfg.doubleCurtain ? sideSign * (panelW * 0.5) : 0;
        const openCenterOffset = sideSign * (w * 0.5 - panelW * 0.14);
        const initOffset = startOpen ? openCenterOffset : closedCenterOffset;
        const initScaleX = startOpen ? 0.28 : 1.0;

        const node = engine.addNode({
          pos: cfg.axis === 'z'
            ? [cfg.x + initOffset, cY, cfg.z + rodOff]
            : [cfg.x + rodOff, cY, cfg.z + initOffset],
          rot: cfg.axis === 'z' ? [0, 0, 0] : [0, Math.PI * 0.5, 0],
          scale: [initScaleX, 1, 1],
          mesh,
          tex,
          color: tint,
          dynamic: true,
          interactable: {
            getLabel: () => {
              if (!cfg.isShower && !engine.isNight && !curtainState.open) {
                return `☀ ${cfg.name} (Não pode abrir durante o dia)`;
              }
              return curtainState.open ? `Fechar ${cfg.name}` : `Abrir ${cfg.name}`;
            },
            onInteract: () => {
              if (!cfg.isShower && playerIsOutside()) {
                global.SoundEngine.playLockedRattle();
                callbacks.onSubtitle && callbacks.onSubtitle('As cortinas só podem ser abertas ou fechadas por dentro da casa.');
                return;
              }
              if (!cfg.isShower && !engine.isNight && !curtainState.open) {
                global.SoundEngine.playLockedRattle();
                callbacks.onSubtitle && callbacks.onSubtitle('☀ Não pode abrir a cortina durante o dia!');
                return;
              }
              curtainState.open = !curtainState.open;
              curtainState.target = curtainState.open ? 1 : 0;
              global.SoundEngine.playCurtainSwish();
              if (callbacks.onSubtitle) {
                if (cfg.specialNote && curtainState.open) {
                  callbacks.onSubtitle(cfg.specialNote);
                } else {
                  callbacks.onSubtitle(curtainState.open ? `Você puxou ${cfg.name}.` : `Você fechou ${cfg.name}.`);
                }
              }
            }
          }
        });

        // Independent round metal rings that slide smoothly along the rod without ever stretching!
        const rings = [];
        const ringCount = Math.max(4, Math.round(panelW * 5));
        for (let ri = 0; ri < ringCount; ri++) {
          const frac = (ri / (ringCount - 1)) - 0.5;
          const rOff = initOffset + frac * panelW * 0.90 * initScaleX;
          const rNode = engine.addNode({
            pos: cfg.axis === 'z'
              ? [cfg.x + rOff, rodY - 0.004, cfg.z + rodOff]
              : [cfg.x + rodOff, rodY - 0.004, cfg.z + rOff],
            dynamic: true,
            rot: ringRot,
            mesh: ringMesh,
            tex: ringTex,
            color: ringColor
          });
          rings.push({ node: rNode, frac });
        }

        curtainState.panels.push({
          node,
          rings,
          panelW,
          axis: cfg.axis,
          baseX: cfg.x,
          baseZ: cfg.z,
          rodOff,
          closedOffset: closedCenterOffset,
          openOffset: openCenterOffset
        });
      };

      if (cfg.doubleCurtain) {
        addPanel(-1, (w + 0.14) * 0.5);
        addPanel( 1, (w + 0.14) * 0.5);
      } else {
        addPanel(cfg.pullSide || -1, cfg.isShower ? w : (w + 0.16));
      }

      state.curtains.push(curtainState);
      return curtainState;
    }

    // =========================================================================
    // 1. CORREDOR PRINCIPAL (HALLWAY): x in [-1.8, 1.8], z in [-5.0, 5.0]
    // =========================================================================
    // Hallway Floor split cleanly around basement stair shaft [x: -0.54..0.54, z: -0.15..2.25]
    box(0, -0.05, 3.625, 3.6, 0.1, 2.75, 'woodFloor', { uvScale: [3, 2.5] });
    box(0, -0.05, -2.575, 3.6, 0.1, 4.85, 'woodFloor', { uvScale: [3, 4] });
    box(-1.17, -0.05, 1.05, 1.26, 0.1, 2.4, 'woodFloor');
    box( 1.17, -0.05, 1.05, 1.26, 0.1, 2.4, 'woodFloor');
    // Hallway Ceiling
    box(0, H + 0.05, 0, 3.8, 0.1, 10.4, 'ceiling', { uvScale: [3, 6] });

    // South Wall (Front Door + Flanking Curtained Windows)
    buildWall('z', 5.1, WT, -1.8, 1.8, 0, H, [
      { from: -1.58, to: -0.82, bottom: 0.85, top: 2.22 }, // Front Left Window
      { from: -0.55, to:  0.55, bottom: 0.0,  top: 2.24 }, // Front Door
      { from:  0.82, to:  1.58, bottom: 0.85, top: 2.22 }  // Front Right Window
    ], 'wallpaperDark');

    // North Wall (Bedroom Door)
    buildWall('z', -5.1, WT, -1.8, 1.8, 0, H, [
      { from: -0.55, to: 0.55, bottom: 0.0, top: 2.24 }
    ], 'wallpaperDark');

    // West Hallway Wall (Living Room Door, Bathroom Door, Hallway West Window clear of Bathroom wall!)
    buildWall('x', -1.9, WT, -5.0, 5.0, 0, H, [
      { from: -3.15, to: -2.05, bottom: 0.0,  top: 2.24 }, // Living Room Door
      { from:  1.38, to:  2.42, bottom: 0.0,  top: 2.24 }, // Bathroom Door
      { from:  3.94, to:  4.90, bottom: 0.85, top: 2.22 }  // Hallway West Window (south of bathroom)
    ], 'wallpaperDark');

    // East Hallway Wall (Office Door, Kitchen Door, Storage Door)
    buildWall('x', 1.9, WT, -5.0, 5.0, 0, H, [
      { from: -3.45, to: -2.35, bottom: 0.0, top: 2.24 }, // Office Door
      { from:  0.75, to:  1.85, bottom: 0.0, top: 2.24 }, // Kitchen Door
      { from:  3.85, to:  4.85, bottom: 0.0, top: 2.24 }  // Storage Door
    ], 'wallpaperDark');

    // Hallway Doors (Front Door opens directly into the real unified 3D exterior — ZERO teleport!)
    const frontDoor = buildDoor({
      id: 'front', name: 'Porta da Frente', axis: 'z', x: 0, z: 5.05,
      width: 1.08, height: 2.22, hingeSide: -1, swingSign: 1, isFront: true
    });
    state.frontDoor = frontDoor;
    buildDoor({ id: 'bedroom',  name: 'Quarto',        axis: 'z', x: 0,     z: -5.1, width: 1.08, height: 2.22, hingeSide: -1, swingSign: 1 });
    buildDoor({ id: 'living',   name: 'Sala de Estar', axis: 'x', x: -1.9,  z: -2.6, width: 1.08, height: 2.22, hingeSide: -1, swingSign: -1 });
    state.bathroomDoor = buildDoor({ id: 'bathroom', name: 'Banheiro', axis: 'x', x: -1.9, z: 1.9, width: 1.02, height: 2.22, hingeSide: -1, swingSign: -1 });
    buildDoor({ id: 'office',   name: 'Escritório',    axis: 'x', x: 1.9,   z: -2.9, width: 1.08, height: 2.22, hingeSide: -1, swingSign: 1 });
    buildDoor({ id: 'kitchen',  name: 'Cozinha',       axis: 'x', x: 1.9,   z: 1.3,  width: 1.08, height: 2.22, hingeSide: -1, swingSign: 1 });
    buildDoor({ id: 'storage',  name: 'Despensa',      axis: 'x', x: 1.9,   z: 4.35, width: 0.98, height: 2.22, hingeSide: -1, swingSign: 1 });

    // Hallway Curtains & Windows (front & hallway-west look out directly into the REAL 3D exterior!)
    buildWindowWithCurtains({
      id: 'hall-front-l', name: 'Cortina da Entrada (Esq.)', axis: 'z',
      x: -1.2, z: 5.05, interiorSide: -1, width: 0.74, bottomY: 0.85, topY: 2.22, pullSide: -1, realExterior: true
    });
    buildWindowWithCurtains({
      id: 'hall-front-r', name: 'Cortina da Entrada (Dir.)', axis: 'z',
      x: 1.2, z: 5.05, interiorSide: -1, width: 0.74, bottomY: 0.85, topY: 2.22, pullSide: 1, realExterior: true
    });
    buildWindowWithCurtains({
      id: 'hall-west', name: 'Cortina do Corredor', axis: 'x',
      x: -1.9, z: 4.42, interiorSide: 1, width: 0.94, bottomY: 0.85, topY: 2.22, doubleCurtain: false, pullSide: 1, realExterior: true
    });

    // Hallway Rug & Openable Basement Stair Hatch (NO black cover — real open staircase view!)
    const trapPivot = engine.addNode({ pos: [0, -0.01, -0.15], dynamic: true });
    const trapDoorMesh = engine.box(1.06, 0.05, 2.38, true);
    engine.addNode({
      pos: [0, 0, 1.19],
      mesh: trapDoorMesh,
      tex: 'trapdoor',
      interactable: {
        getLabel: () => state.trapdoorOpen ? '🚪 Fechar Alçapão do Porão' : '🕳 Abrir Alçapão do Porão',
        onInteract: () => {
          state.trapdoorOpen = !state.trapdoorOpen;
          global.SoundEngine.playDoorCreak(state.trapdoorOpen, 'wood');
          if (callbacks.onNoise) callbacks.onNoise(0, 0.2, 1.0, 24);
          callbacks.onSubtitle && callbacks.onSubtitle(
            state.trapdoorOpen
              ? 'O alçapão abriu! Agora você pode descer andando pelos degraus da escada até o porão.'
              : 'Você fechou o alçapão do porão.'
          );
        }
      }
    }, trapPivot);
    // Floor collider across stair shaft ONLY when trapdoor is CLOSED (zero invisible walls around open hole so player walks/falls cleanly onto stairs from any angle!)
    engine.addCollider(-0.54, 0.54, -0.15, 2.25, {
      minY: -0.10, maxY: 0.05,
      active: () => !state.trapdoorOpen
    });

    // Hallway 3D Circuit Breaker Panel (Quadro de Distribuição com Portinha e Etiquetas) flush on East Wall (x = 1.775)
    const breakerRoot = engine.addNode({ pos: [1.775, 1.44, -0.45] });
    const brkGl = engine.gl;
    const brkTex = brkGl.createTexture();
    brkGl.bindTexture(brkGl.TEXTURE_2D, brkTex);
    brkGl.texParameteri(brkGl.TEXTURE_2D, brkGl.TEXTURE_MIN_FILTER, brkGl.LINEAR);
    brkGl.texParameteri(brkGl.TEXTURE_2D, brkGl.TEXTURE_MAG_FILTER, brkGl.LINEAR);
    brkGl.texParameteri(brkGl.TEXTURE_2D, brkGl.TEXTURE_WRAP_S, brkGl.CLAMP_TO_EDGE);
    brkGl.texParameteri(brkGl.TEXTURE_2D, brkGl.TEXTURE_WRAP_T, brkGl.CLAMP_TO_EDGE);
    engine.textures.breakerFace = brkTex;
    const brkCanvas = (typeof document !== 'undefined' && document.createElement) ? document.createElement('canvas') : null;
    if (brkCanvas) { brkCanvas.width = 512; brkCanvas.height = 512; }
    const brkCtx = brkCanvas && brkCanvas.getContext ? brkCanvas.getContext('2d') : null;

    // Recessed steel box mounted cleanly in front of interior wall surface (1.79)
    box(0.010, 0, 0, 0.04, 0.62, 0.50, 'metal', { color: [0.34, 0.37, 0.40], parent: breakerRoot });
    box(-0.012, 0, 0, 0.012, 0.56, 0.44, 'metal', { color: [0.12, 0.14, 0.16], parent: breakerRoot });
    box(-0.022,  0.29, 0, 0.028, 0.04, 0.50, 'metal', { color: [0.46, 0.50, 0.54], parent: breakerRoot });
    box(-0.022, -0.29, 0, 0.028, 0.04, 0.50, 'metal', { color: [0.46, 0.50, 0.54], parent: breakerRoot });
    box(-0.022, 0, -0.23, 0.028, 0.56, 0.04, 'metal', { color: [0.46, 0.50, 0.54], parent: breakerRoot });
    box(-0.022, 0,  0.23, 0.028, 0.56, 0.04, 'metal', { color: [0.46, 0.50, 0.54], parent: breakerRoot });
    box(-0.020, 0, 0, 0.006, 0.52, 0.42, 'breakerFace', { stretchUV: true, emissive: 0.42, parent: breakerRoot });

    // Hinged Metal Breaker Cabinet Door ('Portinha do Disjuntor') on +Z hinge
    const breakerDoorPivot = engine.addNode({ pos: [-0.040, 0, 0.245], dynamic: true }, breakerRoot);
    const breakerDoorInteract = {
      getLabel: () => state.breakerDoorOpen
        ? '🚪 Fechar Portinha do Disjuntor'
        : '⚡ Abrir Portinha do Quadro de Disjuntores',
      onInteract: () => {
        state.breakerDoorOpen = !state.breakerDoorOpen;
        global.SoundEngine.playDoorCreak(state.breakerDoorOpen, 'metal');
      }
    };
    box(0, 0, -0.245, 0.016, 0.60, 0.49, 'metal', { color: [0.44, 0.48, 0.50], parent: breakerDoorPivot, interactable: breakerDoorInteract });
    box(-0.010, 0, -0.245, 0.006, 0.48, 0.37, 'metal', { color: [0.36, 0.40, 0.43], parent: breakerDoorPivot, interactable: breakerDoorInteract });
    box(-0.014, 0.12, -0.245, 0.004, 0.09, 0.18, 'clothesFabric', { color: [0.90, 0.68, 0.14], parent: breakerDoorPivot, interactable: breakerDoorInteract }); // Warning label
    box(-0.018, 0, -0.44, 0.018, 0.10, 0.028, 'chromePolished', { parent: breakerDoorPivot, interactable: breakerDoorInteract }); // Door latch handle

    const breakerDefs = [
      { key: 'appliances', title: 'ELETRODOMÉSTICOS', sub: 'TV • Geladeira • PC',   label: 'Eletrodomésticos (TV / Geladeira / PC)', y:  0.125 },
      { key: 'lights',     title: 'ILUMINAÇÃO',       sub: 'Lâmpadas e Abajurs',    label: 'Iluminação (Lâmpadas e Abajurs)',       y:  0.032 },
      { key: 'cameras',    title: 'CÂMERAS CFTV',     sub: '4x Segurança Externa',  label: 'Câmeras de Segurança',                   y: -0.061 },
      { key: 'bathroom',   title: 'BANHEIRO',         sub: 'Chuveiro 0.8W • Luz',   label: 'Banheiro e Chuveiro Elétrico',           y: -0.154 }
    ];

    function redrawBreakerFace() {
      if (!brkCtx || !brkCanvas) return;
      const w = brkCanvas.width, h = brkCanvas.height;
      brkCtx.fillStyle = '#1b2024';
      brkCtx.fillRect(0, 0, w, h);
      // Warning stripe + header
      brkCtx.fillStyle = '#e5a922';
      brkCtx.fillRect(14, 14, w - 28, 52);
      brkCtx.fillStyle = '#111416';
      brkCtx.font = 'bold 21px sans-serif';
      brkCtx.textAlign = 'center';
      brkCtx.fillText('⚡ QUADRO DE DISJUNTORES', w * 0.5, 39);
      brkCtx.font = 'bold 13px monospace';
      brkCtx.fillText('DISTRIBUIÇÃO ELÉTRICA • 127V / 220V', w * 0.5, 58);
      brkCtx.textAlign = 'left';

      // 4 horizontal labeled DIN-rail circuit rows matching the 3D switches on the right side
      const rowYs = [96, 188, 280, 372];
      breakerDefs.forEach((bDef, idx) => {
        const ry = rowYs[idx];
        const on = !!state.breakers[bDef.key];
        brkCtx.fillStyle = '#252c32';
        brkCtx.fillRect(16, ry, w - 32, 78);
        brkCtx.strokeStyle = on ? '#2fd473' : '#d9483b';
        brkCtx.lineWidth = 3;
        brkCtx.strokeRect(16, ry, w - 32, 78);

        // Dark DIN slot background behind 3D switch (-Z -> left side x=24..132)
        brkCtx.fillStyle = '#14181c';
        brkCtx.fillRect(24, ry + 10, 108, 58);

        // Circuit Label text cleanly to the right of 3D switch & LED (x=148..388)
        brkCtx.fillStyle = '#f2f7fa';
        brkCtx.font = 'bold 17px sans-serif';
        brkCtx.fillText(`${idx + 1}. ${bDef.title}`, 148, ry + 32);
        brkCtx.fillStyle = '#9bb0be';
        brkCtx.font = '13px monospace';
        brkCtx.fillText(bDef.sub, 148, ry + 56);

        // Status pill on far right (+Z -> right side x=392..490)
        brkCtx.fillStyle = on ? '#196f3d' : '#7b241c';
        brkCtx.fillRect(392, ry + 20, 96, 38);
        brkCtx.fillStyle = on ? '#6effa4' : '#ff998f';
        brkCtx.font = 'bold 15px monospace';
        brkCtx.textAlign = 'center';
        brkCtx.fillText(on ? 'LIGADO' : 'DESLIG.', 440, ry + 44);
        brkCtx.textAlign = 'left';
      });

      brkCtx.fillStyle = '#6c7c88';
      brkCtx.font = '13px monospace';
      brkCtx.textAlign = 'center';
      brkCtx.fillText('ALIMENTAÇÃO: GERADOR PRINCIPAL (FUNDOS)', w * 0.5, h - 18);
      brkCtx.textAlign = 'left';

      brkGl.bindTexture(brkGl.TEXTURE_2D, brkTex);
      brkGl.texImage2D(brkGl.TEXTURE_2D, 0, brkGl.RGBA, brkGl.RGBA, brkGl.UNSIGNED_BYTE, brkCanvas);
    }

    const breakerLevers = {};
    breakerDefs.forEach((bDef) => {
      const bInteract = {
        getLabel: () => state.breakers[bDef.key]
          ? `⚡ Desligar Disjuntor: ${bDef.label}`
          : `⚡ Ligar Disjuntor: ${bDef.label}`,
        onInteract: () => toggleBreaker(bDef.key)
      };
      // DIN-rail breaker housing mounted cleanly on left-right/vertical row (-Z end of each row)
      box(-0.036, bDef.y, -0.145, 0.028, 0.068, 0.078, 'whitePorcelain', { color: [0.85, 0.87, 0.89], parent: breakerRoot, interactable: bInteract });
      const lever = box(-0.056, bDef.y, -0.145, 0.030, 0.022, 0.044, 'metal', {
        color: [0.25, 0.88, 0.42],
        parent: breakerRoot,
        dynamic: true,
        interactable: bInteract
      });
      const led = box(-0.036, bDef.y, -0.095, 0.014, 0.018, 0.018, 'lampGlow', {
        color: [0.2, 0.95, 0.45],
        emissive: 0.85,
        parent: breakerRoot
      });
      // Clickable label strip spanning row width
      box(-0.030, bDef.y, 0.045, 0.016, 0.068, 0.25, 'metal', {
        noDraw: true,
        parent: breakerRoot,
        interactable: bInteract
      });
      breakerLevers[bDef.key] = { lever, led, baseY: bDef.y, label: bDef.label };
    });
    redrawBreakerFace();

    const hallwayRug = box(0, 0.025, 1.05, 1.7, 0.02, 2.7, 'rug', {
      stretchUV: true,
      dynamic: true,
      interactable: {
        getLabel: () => state.rugMoved ? '🧶 Cobrir Alçapão com o Tapete' : '🧶 Afastar Tapete do Corredor',
        onInteract: () => {
          if (state.rugMoved && state.trapdoorOpen) {
            callbacks.onSubtitle && callbacks.onSubtitle('Feche o alçapão primeiro antes de puxar o tapete por cima!');
            return;
          }
          state.rugMoved = !state.rugMoved;
          global.SoundEngine.playCurtainSwish();
          callbacks.onSubtitle && callbacks.onSubtitle(
            state.rugMoved
              ? 'Debaixo do tapete há um alçapão para o porão!'
              : 'Você cobriu o alçapão novamente com o tapete.'
          );
        }
      }
    });

    // Upgraded Realistic 3D Hallway Bookcase / Entryway Credenza ('Estante do Corredor Principal') at [1.54, 0, 3.05]
    const hallEstante = engine.addNode({ pos: [1.54, 0, 3.05] });
    box(0, 0.05, 0, 0.46, 0.10, 1.24, 'woodDark', { parent: hallEstante }); // Plinth base
    box(0.21, 1.02, 0, 0.03, 1.94, 1.20, 'woodDark', { parent: hallEstante }); // Back backboard
    box(0, 1.02, -0.59, 0.44, 1.94, 0.045, 'woodFurniture', { parent: hallEstante }); // North side wall
    box(0, 1.02,  0.59, 0.44, 1.94, 0.045, 'woodFurniture', { parent: hallEstante }); // South side wall
    box(0, 2.02, 0, 0.50, 0.075, 1.30, 'woodDark', { parent: hallEstante }); // Crown cornice top
    // Lower enclosed cabinet + paneled doors + brushed brass knobs
    box(-0.02, 0.42, 0, 0.40, 0.68, 1.12, 'woodDark', { parent: hallEstante });
    [-0.28, 0.28].forEach((dz) => {
      box(-0.225, 0.42, dz, 0.02, 0.58, 0.50, 'doorTrim', { color: [0.88, 0.78, 0.68], parent: hallEstante });
      engine.addNode({ pos: [-0.245, 0.52, dz * 0.35], rot: [0, 0, Math.PI * 0.5], mesh: engine.cylinder(0.012, 0.012, 0.022, 10), tex: 'brassPolished' }, hallEstante);
    });
    // Waist countertop & 2 upper display shelves + books + ceramic vase
    box(-0.01, 0.80, 0, 0.48, 0.045, 1.24, 'woodFurniture', { parent: hallEstante });
    [1.26, 1.66].forEach((sy, rIdx) => {
      box(0, sy, 0, 0.41, 0.034, 1.14, 'woodFurniture', { parent: hallEstante });
      for (let bi = 0; bi < 6; bi++) {
        const bCols = [[0.56, 0.20, 0.18], [0.18, 0.36, 0.54], [0.24, 0.46, 0.28], [0.70, 0.54, 0.22]];
        const bh = 0.21 + ((bi * 5 + rIdx * 3) % 4) * 0.024;
        box(-0.02, sy + bh * 0.5 + 0.017, -0.42 + bi * 0.13, 0.22, bh, 0.048, 'bookCover', {
          color: bCols[(bi + rIdx) % bCols.length], parent: hallEstante
        });
      }
    });
    // Decorative ceramic vase & stacked books on waist ledge next to the Emergency Newspaper
    engine.addNode({ pos: [-0.04, 0.825, 0.38], mesh: engine.lathe([[0.05, 0], [0.07, 0.08], [0.055, 0.16], [0.035, 0.22], [0.045, 0.25]], 16), tex: 'porcelainGloss', color: [0.35, 0.52, 0.48] }, hallEstante);
    engine.addCollider(1.26, 1.82, 2.40, 3.70, { minY: 0, maxY: 2.1, active: true });

    box(1.50, 0.84, 2.95, 0.30, 0.025, 0.40, 'corkboard', {
      stretchUV: true,
      interactable: {
        getLabel: () => 'Ler Jornal ("ALERTA HGP URGÊNCIA")',
        onInteract: () => callbacks.onShowNote && callbacks.onShowNote(
          'JORNAL — EDIÇÃO DE EMERGÊNCIA',
          '“O Hospital Geral de Urgência (HGP - Porte III) entrou em quarentena.\nRelatos de pessoas batendo às portas durante a madrugada.\nNão abra sem olhar pelo olho mágico. Verifique os dentes, os olhos e as mãos.”'
        )
      }
    });
    // Coat Rack
    box(-1.5, 0.85, 4.68, 0.14, 1.7, 0.14, 'woodDark', { collide: true });
    box(-1.5, 1.68, 4.68, 0.42, 0.12, 0.42, 'woodDark');
    // Crooked Hallway Paintings (positioned well away from Quadro de Disjuntores at z = -0.45!)
    box(-1.78, 1.62, -0.4, 0.04, 0.65, 0.5, 'painting1', { rot: [0.06, 0, 0] });
    box( 1.78, 1.62, -1.42, 0.04, 0.58, 0.68, 'painting1', { rot: [-0.04, 0, 0] });

    buildCeilingLamp('hall1', 0, H - 0.18, 2.2, [1.0, 0.94, 0.84], 6.5, true);
    buildCeilingLamp('hall2', 0, H - 0.18, -2.5, [1.0, 0.94, 0.84], 6.5, true);
    buildWallSwitch('sw_hallway', 'Corredor Principal', ['hall1', 'hall2'], { x: 1.79, y: 1.28, z: 3.35, axis: 'x', dir: -1 });

    // =========================================================================
    // 2. QUARTO DO PROTAGONISTA (BEDROOM): x in [-2.6, 2.6], z in [-9.8, -5.2]
    // =========================================================================
    box(0, -0.05, -7.5, 5.4, 0.1, 4.8, 'woodFloor', { uvScale: [4, 4] });
    box(0, H + 0.05, -7.5, 5.4, 0.1, 4.8, 'ceiling', { uvScale: [4, 4] });

    // South wall connects to Hallway (from -2.6 to -1.8 and +1.8 to +2.6 are solid; -1.8..1.8 covered by Hallway North Wall!)
    buildWall('z', -5.1, WT, -2.6, -1.8, 0, H, [], 'wallpaperRoom');
    buildWall('z', -5.1, WT,  1.8,  2.6, 0, H, [], 'wallpaperRoom');
    // North Wall with Left Curtain Window & Right Curtain Window (classic No, I'm Not a Human Bedroom!)
    buildWall('z', -9.9, WT, -2.6, 2.6, 0, H, [
      { from: -1.95, to: -0.75, bottom: 0.85, top: 2.25 }, // Left Window
      { from:  0.75, to:  1.95, bottom: 0.85, top: 2.25 }  // Right Window
    ], 'wallpaperRoom');
    buildWall('x', -2.7, WT, -9.8, -5.2, 0, H, [], 'wallpaperRoom');
    buildWall('x',  2.7, WT, -9.8, -5.2, 0, H, [], 'wallpaperRoom');

    // Left Curtain & Right Curtain in Bedroom (with looping side videos!)
    buildWindowWithCurtains({
      id: 'bed-left', name: 'Cortina Esquerda', axis: 'z',
      x: -1.35, z: -9.85, interiorSide: 1, width: 1.18, bottomY: 0.85, topY: 2.25, pullSide: -1,
      backdropTex: 'bedLeftVideo',
      videoSrc: 'video janela quarto lado esquerdo.mp4',
      specialNote: '“Não... eu não olho mais para aquele lado.”'
    });
    buildWindowWithCurtains({
      id: 'bed-right', name: 'Cortina Direita', axis: 'z',
      x: 1.35, z: -9.85, interiorSide: 1, width: 1.18, bottomY: 0.85, topY: 2.25, pullSide: 1,
      backdropTex: 'bedRightVideo',
      videoSrc: 'video janela quarto lado direito.mp4',
      specialNote: 'A cortina direita tremeu de leve. Lá fora, algo se move na janela...'
    });

    // =========================================================================
    // REALISTIC 3D MASTER BED (Sculpted Hardwood Frame, Padded Headboard, Quilted Duvet & Plush Pillows)
    // =========================================================================
    // Cozy bedroom rug beside & under foot of bed
    box(-1.35, 0.015, -6.95, 2.25, 0.018, 2.45, 'rug', { stretchUV: true });

    const bedRoot = engine.addNode({ pos: [-1.68, 0, -7.25] });
    const bedInteractable = {
      getLabel: () => '🛏 Cama — Dormir (Dia -> Noite)',
      onInteract: () => (callbacks.onSleep ? callbacks.onSleep('bed') : (callbacks.onToggleDayNight && callbacks.onToggleDayNight()))
    };

    // 4 Carved Hardwood Corner Posts + Turned Brass-Capped Finials
    const postFinial = engine.lathe([[0.036, 0], [0.044, 0.03], [0.022, 0.06], [0.038, 0.09], [0.001, 0.12]], 14);
    [[-0.73, -1.07, 1.24], [0.73, -1.07, 1.24], [-0.73, 1.07, 0.62], [0.73, 1.07, 0.62]].forEach(([px, pz, ph]) => {
      box(px, ph * 0.5, pz, 0.085, ph, 0.085, 'doorTrim', { color: [0.92, 0.85, 0.78], parent: bedRoot });
      engine.addNode({ pos: [px, ph, pz], mesh: postFinial, tex: 'doorTrim', color: [1.05, 0.96, 0.88] }, bedRoot);
    });
    // Tall Sculpted Paneled Headboard (North end z = -1.07) with Upholstered Cushioned Inset & Crown Rail
    box(0, 0.74, -1.07, 1.44, 0.96, 0.075, 'doorTrim', { color: [0.90, 0.82, 0.75], parent: bedRoot });
    box(0, 1.24, -1.07, 1.56, 0.075, 0.11, 'doorTrim', { color: [1.04, 0.95, 0.86], parent: bedRoot });
    box(0, 0.82, -1.025, 1.24, 0.64, 0.045, 'bedDuvet', { color: [0.82, 0.88, 0.92], parent: bedRoot });
    // Low Paneled Footboard (South end z = +1.07) & Beveled Hardwood Side Rails
    box(0, 0.38,  1.07, 1.44, 0.44, 0.068, 'doorTrim', { color: [0.90, 0.82, 0.75], parent: bedRoot });
    box(0, 0.61,  1.07, 1.54, 0.055, 0.095, 'doorTrim', { color: [1.04, 0.95, 0.86], parent: bedRoot });
    box(-0.73, 0.25, 0, 0.06, 0.20, 2.08, 'doorTrim', { color: [0.88, 0.80, 0.72], parent: bedRoot });
    box( 0.73, 0.25, 0, 0.06, 0.20, 2.08, 'doorTrim', { color: [0.88, 0.80, 0.72], parent: bedRoot });
    box(0, 0.22, 0, 1.40, 0.08, 2.06, 'woodDark', { parent: bedRoot }); // mattress slat platform

    // Plush Rounded-Edge 3D Mattress (superellipse lathe with crisp cotton sheet)
    const mattressMesh = engine.lathe([
      [0.98, 0.00], [1.00, 0.04], [1.00, 0.21], [0.97, 0.24], [0.001, 0.245]
    ], 32, { scaleX: 0.69, scaleZ: 1.01, superExp: 0.20 });
    engine.addNode({
      pos: [0, 0.26, 0],
      mesh: mattressMesh,
      tex: 'bedSheet',
      color: [0.98, 0.98, 0.96],
      interactable: bedInteractable
    }, bedRoot);

    // Thick 3D Quilted Duvet / Comforter Blanket + Folded Top Sheet Cuff + Draped Side Overhangs
    const duvetMesh = engine.lathe([
      [0.98, 0.00], [1.01, 0.03], [1.00, 0.085], [0.96, 0.105], [0.001, 0.11]
    ], 30, { scaleX: 0.72, scaleZ: 0.71, superExp: 0.22 });
    engine.addNode({
      pos: [0, 0.465, 0.30],
      mesh: duvetMesh,
      tex: 'bedDuvet',
      color: [0.95, 0.98, 1.0],
      interactable: bedInteractable
    }, bedRoot);
    // Draped quilted side overhangs & foot overhang hanging softly down the mattress sides
    box(-0.715, 0.42, 0.30, 0.045, 0.22, 1.38, 'bedDuvet', { color: [0.92, 0.96, 1.0], parent: bedRoot });
    box( 0.715, 0.42, 0.30, 0.045, 0.22, 1.38, 'bedDuvet', { color: [0.92, 0.96, 1.0], parent: bedRoot });
    box(0, 0.42, 1.005, 1.44, 0.22, 0.045, 'bedDuvet', { color: [0.92, 0.96, 1.0], parent: bedRoot });
    // Folded-back crisp cream sheet cuff at top edge of duvet
    engine.addNode({
      pos: [0, 0.535, -0.39],
      rot: [0, 0, Math.PI * 0.5],
      mesh: engine.cylinder(0.048, 0.048, 1.42, 16),
      tex: 'bedSheet',
      color: [1.0, 0.99, 0.96]
    }, bedRoot);

    // 2 Plush Sculpted 3D Sleeping Pillows + Decorative Accent Cushion propped against Headboard
    const pillowMesh = engine.lathe([
      [0.001, -0.06], [0.75, -0.055], [0.98, -0.025], [1.00, 0.0], [0.98, 0.025], [0.75, 0.055], [0.001, 0.06]
    ], 22, { scaleX: 0.29, scaleZ: 0.19, superExp: 0.42 });
    [-0.33, 0.33].forEach((px) => {
      engine.addNode({
        pos: [px, 0.585, -0.78],
        rot: [0.34, 0, 0],
        mesh: pillowMesh,
        tex: 'bedSheet',
        color: [1.0, 1.0, 0.98]
      }, bedRoot);
    });
    engine.addNode({
      pos: [0, 0.575, -0.59],
      rot: [0.58, 0, 0],
      scale: [0.72, 0.85, 0.78],
      mesh: pillowMesh,
      tex: 'bedDuvet',
      color: [0.85, 0.92, 0.98]
    }, bedRoot);

    engine.addCollider(-2.45, -0.92, -8.35, -6.15, { minY: 0, maxY: 1.2, active: true });

    // =========================================================================
    // REALISTIC 3D BEDROOM NIGHTSTAND + BEDSIDE LAMP + VINTAGE RADIO + SLIDING DRAWER
    // =========================================================================
    const nsRoot = engine.addNode({ pos: [-0.38, 0, -9.32] });
    // 4 Tapered Wooden Legs + Lower Open Shelf + Stacked Books
    [[-0.24, -0.19], [0.24, -0.19], [-0.24, 0.19], [0.24, 0.19]].forEach(([lx, lz]) => {
      engine.addNode({ pos: [lx, 0.14, lz], mesh: engine.cylinder(0.022, 0.014, 0.28, 12), tex: 'doorTrim', color: [0.85, 0.78, 0.70] }, nsRoot);
    });
    box(0, 0.16, 0, 0.54, 0.028, 0.44, 'doorTrim', { color: [0.88, 0.80, 0.72], parent: nsRoot });
    // Stacked hardcover books on lower shelf
    box(-0.08, 0.195, 0.02, 0.22, 0.036, 0.16, 'clothesFabric', { color: [0.46, 0.18, 0.18], rot: [0, 0.08, 0], parent: nsRoot });
    box(-0.07, 0.228, 0.01, 0.20, 0.030, 0.15, 'clothesFabric', { color: [0.20, 0.34, 0.28], rot: [0, -0.12, 0], parent: nsRoot });
    // Cabinet carcass & beveled overhanging tabletop
    box(0, 0.43, 0, 0.56, 0.32, 0.46, 'doorTrim', { color: [0.92, 0.84, 0.76], parent: nsRoot });
    box(0, 0.605, 0, 0.64, 0.038, 0.52, 'doorTrim', { color: [1.05, 0.96, 0.86], parent: nsRoot });
    // Lower fixed drawer front + brass knob
    box(0, 0.355, 0.236, 0.50, 0.13, 0.020, 'doorTrim', { color: [1.02, 0.92, 0.82], parent: nsRoot });
    engine.addNode({ pos: [0, 0.355, 0.258], rot: [Math.PI * 0.5, 0, 0], mesh: engine.cylinder(0.014, 0.010, 0.022, 12), tex: 'brassPolished' }, nsRoot);
    // Interactive Sliding Top Drawer!
    const nsDrawerNode = engine.addNode({ pos: [0, 0.505, 0.236], dynamic: true }, nsRoot);
    box(0, 0, 0, 0.50, 0.13, 0.022, 'doorTrim', {
      color: [1.04, 0.94, 0.84],
      parent: nsDrawerNode,
      interactable: {
        getLabel: () => state.nightstandDrawerOpen ? 'Fechar Gaveta do Criado-Mudo' : 'Abrir Gaveta do Criado-Mudo',
        onInteract: () => {
          state.nightstandDrawerOpen = !state.nightstandDrawerOpen;
          global.SoundEngine.playDoorCreak(state.nightstandDrawerOpen, 'wood');
          callbacks.onSubtitle && callbacks.onSubtitle(
            state.nightstandDrawerOpen
              ? 'Na gaveta há um caderno antigo e pilhas sobressalentes.'
              : 'Você fechou a gaveta do criado-mudo.'
          );
        }
      }
    });
    box(0, -0.02, -0.18, 0.46, 0.09, 0.34, 'woodFurniture', { parent: nsDrawerNode }); // drawer inner box
    engine.addNode({ pos: [0, 0, 0.022], rot: [Math.PI * 0.5, 0, 0], mesh: engine.cylinder(0.014, 0.010, 0.022, 12), tex: 'brassPolished' }, nsDrawerNode);

    // Detailed 3D Vintage Bedroom Radio (wood body, glowing tuning dial, speaker grille, knobs & chrome antenna)
    const radioRoot = engine.addNode({ pos: [-0.14, 0.705, -0.02], rot: [0, 0.14, 0] }, nsRoot);
    const radioInteractable = {
      getLabel: () => state.radioOn ? '📻 Desligar Rádio do Quarto' : '📻 Ligar Rádio do Quarto (Consome Pilha)',
      onInteract: () => {
        if (!state.radioOn && callbacks.canUseBattery && !callbacks.canUseBattery()) {
          global.SoundEngine.playLockedRattle();
          callbacks.onSubtitle && callbacks.onSubtitle('🔋 O rádio precisa de pilha! Pegue pilhas no escritório ou na mochila.');
          return;
        }
        state.radioOn = !state.radioOn;
        radioDialGlow.emissive = state.radioOn ? 0.65 : 0.05;
        global.SoundEngine.playStatic();
        if (state.radioOn && callbacks.onNoise) callbacks.onNoise(-0.5, 1.0, -9.3, 18);
        callbacks.onSubtitle && callbacks.onSubtitle(
          state.radioOn
            ? '📻 Rádio: "...chiado... fiquem dentro de casa... Hospital Geral de Urgência não responde..."'
            : '📻 Você desligou o rádio.'
        );
      }
    };
    box(0, 0, 0, 0.28, 0.165, 0.14, 'doorTrim', { color: [0.95, 0.85, 0.74], parent: radioRoot, interactable: radioInteractable });
    const radioDialGlow = box(0, 0, 0.072, 0.26, 0.145, 0.008, 'radioFront', {
      stretchUV: true,
      dynamic: true,
      emissive: 0.05,
      parent: radioRoot,
      interactable: radioInteractable
    });
    // Telescoping chrome antenna angled gracefully upward
    engine.addNode({ pos: [0.10, 0.22, -0.04], rot: [0, 0, -0.28], mesh: engine.cylinder(0.003, 0.005, 0.32, 10), tex: 'chromePolished' }, radioRoot);
    engine.addNode({ pos: [0.145, 0.37, -0.04], mesh: engine.cylinder(0.007, 0.007, 0.012, 10), tex: 'chromePolished' }, radioRoot);

    // Warm 3D Bedside Table Lamp (Sculpted ceramic base, brass neck, tapered pleated shade + toggleable warm light!)
    const lampBaseMesh = engine.lathe([
      [0.058, 0.00], [0.062, 0.018], [0.042, 0.045], [0.064, 0.105], [0.052, 0.155], [0.022, 0.185]
    ], 18);
    const bedLampInteract = {
      getLabel: () => (state.lights.bedLamp && state.lights.bedLamp.on) ? '💡 Desligar Abajur do Quarto' : '💡 Ligar Abajur do Quarto',
      onInteract: () => {
        const l = state.lights.bedLamp;
        l.on = !l.on;
        applyPowerRules();
        global.SoundEngine.playSwitchClick();
      }
    };
    engine.addNode({ pos: [0.18, 0.625, -0.06], mesh: lampBaseMesh, tex: 'porcelainGloss', color: [0.32, 0.38, 0.36], interactable: bedLampInteract }, nsRoot);
    engine.addNode({ pos: [0.18, 0.835, -0.06], mesh: engine.cylinder(0.009, 0.011, 0.06, 12), tex: 'brassPolished' }, nsRoot);
    const bedLampBulb = engine.addNode({ pos: [0.18, 0.885, -0.06], mesh: engine.cylinder(0.026, 0.022, 0.055, 14), tex: 'lampGlow', color: [1.0, 0.92, 0.72], emissive: 0.92, dynamic: true }, nsRoot);
    const bedLampShade = engine.addNode({
      pos: [0.18, 0.925, -0.06],
      mesh: engine.cylinder(0.088, 0.132, 0.175, 20, false),
      tex: 'bedSheet',
      dynamic: true,
      color: [0.98, 0.90, 0.74],
      emissive: 0.32,
      doubleSided: true,
      interactable: bedLampInteract
    }, nsRoot);
    const bedLampLight = engine.addLight([-0.20, 1.05, -9.20], [0.95, 0.78, 0.54], 5.2, true);
    state.lights.bedLamp = { light: bedLampLight, bulb: bedLampBulb, shade: bedLampShade, on: true };

    // Small Retro Alarm Clock on nightstand tabletop
    engine.addNode({ pos: [0.05, 0.662, 0.14], rot: [Math.PI * 0.5, 0.25, 0], mesh: engine.cylinder(0.038, 0.038, 0.032, 16), tex: 'brassPolished' }, nsRoot);
    engine.addNode({ pos: [0.05, 0.662, 0.158], rot: [Math.PI * 0.5, 0.25, 0], mesh: engine.cylinder(0.031, 0.031, 0.004, 16), tex: 'porcelainGloss', emissive: 0.18 }, nsRoot);

    engine.addCollider(-0.72, -0.04, -9.62, -9.02, { minY: 0, maxY: 0.9, active: true });

    // =========================================================================
    // HOLLOW 3D DOUBLE-DOOR WARDROBE + 6 REALISTIC 3D HANGING CLOTHES ON HANGERS (FLUID SWAY!)
    // =========================================================================
    const wardRoot = engine.addNode({ pos: [2.18, 0, -7.20], dynamic: true });
    // Solid Back, Left, Right, Roof, Crown Cornice, Plinth Base, Bottom Drawers & Upper Shelf (TRULY HOLLOW INSIDE!)
    box( 0.36, 1.08,  0.00, 0.05, 2.16, 1.62, 'doorTrim', { color: [0.78, 0.70, 0.62], parent: wardRoot }); // Back wall
    box( 0.00, 1.08, -0.79, 0.76, 2.16, 0.05, 'doorTrim', { color: [0.88, 0.80, 0.72], parent: wardRoot }); // Left wall (-Z)
    box( 0.00, 1.08,  0.79, 0.76, 2.16, 0.05, 'doorTrim', { color: [0.88, 0.80, 0.72], parent: wardRoot }); // Right wall (+Z)
    box( 0.00, 2.15,  0.00, 0.78, 0.06, 1.64, 'doorTrim', { color: [0.92, 0.84, 0.76], parent: wardRoot }); // Top roof
    box(-0.02, 2.21,  0.00, 0.84, 0.065, 1.72, 'doorTrim', { color: [1.02, 0.94, 0.86], parent: wardRoot }); // Crown cornice
    box( 0.00, 0.04,  0.00, 0.76, 0.08, 1.62, 'doorTrim', { color: [0.76, 0.68, 0.60], parent: wardRoot }); // Plinth base
    // Built-in bottom drawer cabinet (y = 0.08..0.44) with twin sculpted drawer fronts & brass pulls
    box( 0.01, 0.26,  0.00, 0.72, 0.36, 1.54, 'doorTrim', { color: [0.84, 0.76, 0.68], parent: wardRoot });
    [-0.38, 0.38].forEach((dz) => {
      box(-0.365, 0.26, dz, 0.024, 0.28, 0.72, 'doorTrim', { color: [1.0, 0.92, 0.82], parent: wardRoot });
      engine.addNode({ pos: [-0.385, 0.28, dz], rot: [0, 0, Math.PI * 0.5], mesh: engine.cylinder(0.012, 0.012, 0.024, 12), tex: 'brassPolished' }, wardRoot);
    });
    // Upper interior shelf (y = 1.82) + neatly folded stacked sweaters/clothes on top shelf!
    box( 0.02, 1.82, 0.00, 0.68, 0.036, 1.54, 'doorTrim', { color: [0.90, 0.82, 0.74], parent: wardRoot });
    [
      { z: -0.45, y: 1.87, c: [0.24, 0.32, 0.44] },
      { z: -0.45, y: 1.93, c: [0.76, 0.72, 0.64] },
      { z:  0.42, y: 1.87, c: [0.48, 0.22, 0.22] },
      { z:  0.42, y: 1.93, c: [0.22, 0.36, 0.28] },
      { z:  0.42, y: 1.99, c: [0.86, 0.86, 0.84] }
    ].forEach((st) => {
      box(0.05, st.y, st.z, 0.36, 0.055, 0.38, 'clothesFabric', { color: st.c, parent: wardRoot });
    });

    // Gleaming Chrome Closet Hanging Rod spanning inside the hollow wardrobe!
    const closetRodY = 1.70;
    const closetRodX = -0.02;
    engine.addNode({ pos: [closetRodX, closetRodY, 0], rot: [Math.PI * 0.5, 0, 0], mesh: engine.cylinder(0.014, 0.014, 1.54, 14), tex: 'chromePolished' }, wardRoot);
    [-0.76, 0.76].forEach((rz) => {
      engine.addNode({ pos: [closetRodX, closetRodY, rz], rot: [Math.PI * 0.5, 0, 0], mesh: engine.cylinder(0.028, 0.028, 0.018, 12), tex: 'chromePolished' }, wardRoot);
    });

    // Helper: Inject fluid spring-pendulum sway velocity into hanging clothes
    const nudgeHangers = (centerIdx, strength) => {
      state.hangers.forEach((hg, idx) => {
        const dist = centerIdx >= 0 ? Math.abs(idx - centerIdx) : 0;
        const falloff = centerIdx >= 0 ? Math.exp(-dist * 0.65) : (0.75 + 0.45 * Math.sin(idx * 1.7 + 0.5));
        hg.velZ += strength * falloff * (idx % 2 === 0 ? 1 : -0.82);
        hg.velX += strength * 0.85 * falloff * (0.7 + 0.3 * Math.cos(idx * 2.1));
      });
    };

    // 6 Individual Sculpted 3D Garments on Wooden Hangers with Independent Fluid Pendulum Physics!
    const garments = [
      { z: -0.60, name: 'Casaco Azul-Marinho', color: [0.16, 0.22, 0.36], collar: [0.12, 0.17, 0.28], len: 0.92, sleeve: 0.64, wide: 0.46 },
      { z: -0.36, name: 'Camisa Social Branca', color: [0.92, 0.94, 0.96], collar: [0.98, 0.99, 1.00], len: 0.72, sleeve: 0.58, wide: 0.42 },
      { z: -0.12, name: 'Jaqueta Bordô',       color: [0.50, 0.15, 0.19], collar: [0.36, 0.10, 0.13], len: 0.76, sleeve: 0.60, wide: 0.44 },
      { z:  0.12, name: 'Moletom Verde Musgo', color: [0.18, 0.36, 0.26], collar: [0.14, 0.28, 0.20], len: 0.74, sleeve: 0.59, wide: 0.45 },
      { z:  0.36, name: 'Blazer Grafite',      color: [0.22, 0.24, 0.28], collar: [0.16, 0.18, 0.21], len: 0.80, sleeve: 0.61, wide: 0.45 },
      { z:  0.60, name: 'Sobretudo Bege',      color: [0.68, 0.56, 0.40], collar: [0.54, 0.44, 0.30], len: 0.88, sleeve: 0.62, wide: 0.46 }
    ];

    garments.forEach((gm, gIdx) => {
      // Pendulum pivot right at the chrome closet rod (swings smoothly around both X and Z!)
      const hPivot = engine.addNode({ pos: [closetRodX, closetRodY, gm.z] }, wardRoot);
      const clothInteract = {
        getLabel: () => `🧥 Mexer em: ${gm.name}`,
        onInteract: () => {
          nudgeHangers(gIdx, 1.45);
          global.SoundEngine.playCurtainSwish();
          callbacks.onSubtitle && callbacks.onSubtitle(`Você mexeu nos cabides (${gm.name}) — as roupas balançam suavemente.`);
        }
      };

      // 3D Chrome Hook gripping the rod + Wooden Triangular Hanger Frame
      engine.addNode({ pos: [0, 0.005, 0], rot: [Math.PI * 0.5, 0, 0], mesh: engine.torus(0.020, 0.004, 12, 8), tex: 'chromePolished' }, hPivot);
      engine.addNode({ pos: [0, -0.032, 0], mesh: engine.cylinder(0.004, 0.004, 0.048, 8), tex: 'chromePolished' }, hPivot);
      // Angled wooden hanger shoulders (along X, front-to-back of closet!)
      box(-0.10, -0.088, 0, 0.22, 0.016, 0.018, 'doorTrim', { rot: [0, 0,  0.34], parent: hPivot });
      box( 0.10, -0.088, 0, 0.22, 0.016, 0.018, 'doorTrim', { rot: [0, 0, -0.34], parent: hPivot });
      box( 0.00, -0.125, 0, 0.38, 0.012, 0.012, 'doorTrim', { parent: hPivot });

      // Sculpted 3D Garment draped naturally on the hanger:
      // 1. Rounded shoulder yoke & collar
      engine.addNode({
        pos: [0, -0.115, 0],
        rot: [0, 0, Math.PI * 0.5],
        scale: [1, 1, 0.65],
        mesh: engine.cylinder(0.048, 0.048, gm.wide, 14),
        tex: 'clothesFabric',
        color: gm.color,
        interactable: clothInteract
      }, hPivot);
      engine.addNode({
        pos: [0, -0.072, 0],
        mesh: engine.cylinder(0.056, 0.068, 0.055, 14),
        tex: 'clothesFabric',
        color: gm.collar
      }, hPivot);
      // 2. Sculpted draped garment torso body (tapered cylinder/box with natural fabric thickness)
      box(0, -0.115 - gm.len * 0.5, 0, gm.wide * 0.84, gm.len, 0.078, 'clothesFabric', {
        color: gm.color,
        parent: hPivot,
        interactable: clothInteract
      });
      // Center seam / lapel detail facing both sides
      box(0, -0.115 - gm.len * 0.48, 0, 0.032, gm.len * 0.94, 0.086, 'clothesFabric', { color: gm.collar, parent: hPivot });
      // 3. Left & Right draped tubular hanging sleeves!
      [-1, 1].forEach((side) => {
        engine.addNode({
          pos: [side * (gm.wide * 0.47), -0.135 - gm.sleeve * 0.48, 0],
          rot: [0, 0, side * 0.06],
          mesh: engine.cylinder(0.044, 0.034, gm.sleeve, 12),
          tex: 'clothesFabric',
          color: gm.color,
          interactable: clothInteract
        }, hPivot);
      });

      state.hangers.push({
        pivot: hPivot,
        angX: 0,
        angZ: 0,
        velX: 0,
        velZ: 0,
        freq: 3.1 + (gIdx % 3) * 0.28,
        phase: gIdx * 1.15
      });
    });

    // Smoothly Animated Double French Wardrobe Doors (Left & Right swinging open outward!)
    const wardLeftPivot  = engine.addNode({ pos: [-0.39, 0.45, -0.78] }, wardRoot);
    const wardRightPivot = engine.addNode({ pos: [-0.39, 0.45,  0.78] }, wardRoot);
    const toggleWardrobe = () => {
      state.wardrobeOpen = !state.wardrobeOpen;
      global.SoundEngine.playDoorCreak(state.wardrobeOpen, 'wood');
      nudgeHangers(-1, state.wardrobeOpen ? 0.95 : -0.65);
      callbacks.onSubtitle && callbacks.onSubtitle(
        state.wardrobeOpen
          ? 'Você abriu o guarda-roupa. Os casacos e camisas nos cabides balançam suavemente com o ar.'
          : 'Você fechou o guarda-roupa.'
      );
    };
    const wardDoorInteract = {
      getLabel: () => state.wardrobeOpen ? 'Fechar Guarda-Roupa' : 'Abrir Guarda-Roupa',
      onInteract: toggleWardrobe
    };

    // Left Wardrobe Door (-Z hinge, extends toward +Z by 0.77m)
    const wLeafL = engine.addNode({
      pos: [0, 0.835, 0.385],
      mesh: engine.box(0.044, 1.66, 0.76, true),
      tex: 'woodDoor',
      interactable: wardDoorInteract
    }, wardLeftPivot);
    box(-0.032, 0.02, 0.31, 0.024, 0.22, 0.028, 'brassPolished', { color: [1.0, 0.96, 0.85], parent: wLeafL });
    [-0.56, 0.56].forEach((hy) => box(-0.010, hy, -0.375, 0.036, 0.08, 0.022, 'brassPolished', { parent: wLeafL }));

    // Right Wardrobe Door (+Z hinge, extends toward -Z by 0.77m)
    const wLeafR = engine.addNode({
      pos: [0, 0.835, -0.385],
      mesh: engine.box(0.044, 1.66, 0.76, true),
      tex: 'woodDoor',
      interactable: wardDoorInteract
    }, wardRightPivot);
    box(-0.032, 0.02, -0.31, 0.024, 0.22, 0.028, 'brassPolished', { color: [1.0, 0.96, 0.85], parent: wLeafR });
    [-0.56, 0.56].forEach((hy) => box(-0.010, hy,  0.375, 0.036, 0.08, 0.022, 'brassPolished', { parent: wLeafR }));

    engine.addCollider(1.80, 2.58, -8.04, -6.36, { minY: 0, maxY: 2.25, active: true });

    buildCeilingLamp('bedroom', 0, H - 0.18, -7.5, [0.95, 0.85, 0.65], 6.5, true);
    buildWallSwitch('sw_bedroom', 'Quarto', ['bedroom', 'bedLamp'], { x: -0.78, y: 1.28, z: -5.21, axis: 'z', dir: -1 });

    // =========================================================================
    // 3. SALA DE ESTAR (LIVING ROOM): x in [-7.0, -2.0], z in [-4.8, -0.4]
    // =========================================================================
    box(-4.5, -0.05, -2.6, 5.2, 0.1, 4.6, 'woodFloor', { uvScale: [4, 4] });
    box(-4.5, H + 0.05, -2.6, 5.2, 0.1, 4.6, 'ceiling', { uvScale: [4, 4] });

    // Living Room Perimeter (East wall at -1.9 already built by Hallway!)
    buildWall('z', -4.9, WT, -7.0, -2.0, 0, H, [], 'wallpaperRoom');
    buildWall('z', -0.3, WT, -7.0, -2.0, 0, H, [], 'wallpaperRoom');
    buildWall('x', -7.1, WT, -4.8, -0.4, 0, H, [
      { from: -3.5, to: -1.7, bottom: 0.78, top: 2.28 } // Large Living Room Double Curtain Window
    ], 'wallpaperRoom');

    buildWindowWithCurtains({
      id: 'living-win', name: 'Cortinas da Sala', axis: 'x',
      x: -7.05, z: -2.6, interiorSide: 1, width: 1.76, bottomY: 0.78, topY: 2.28, doubleCurtain: true, realExterior: true
    });

    // Realistic 3D Living Room Sofa (South side facing North TV, sculpted cushions, rolled arms & wooden base — Sleepable!)
    const sofaInteract = {
      getLabel: () => '🛋 Sofá — Dormir / Descansar (Dia -> Noite)',
      onInteract: () => (callbacks.onSleep ? callbacks.onSleep('sofa') : (callbacks.onToggleDayNight && callbacks.onToggleDayNight()))
    };
    const sofaRoot = engine.addNode({ pos: [-4.5, 0, -0.95] });
    box(0, 0.12, 0, 2.34, 0.12, 0.92, 'woodDark', { parent: sofaRoot, interactable: sofaInteract });
    [[-1.08, -0.38], [1.08, -0.38], [-1.08, 0.38], [1.08, 0.38]].forEach(([lx, lz]) => {
      engine.addNode({ pos: [lx, 0.04, lz], mesh: engine.cylinder(0.036, 0.025, 0.08, 10), tex: 'woodDark' }, sofaRoot);
    });
    // Backrest structure & 3 plush angled backrest pillows
    box(0, 0.56, 0.36, 2.30, 0.76, 0.22, 'fabricSofa', { color: [0.85, 0.82, 0.78], parent: sofaRoot, interactable: sofaInteract });
    [-0.72, 0, 0.72].forEach((cx) => {
      box(cx, 0.31, -0.05, 0.68, 0.22, 0.72, 'fabricSofa', { color: [0.98, 0.96, 0.92], parent: sofaRoot, interactable: sofaInteract }); // Seat cushion
      box(cx, 0.64,  0.20, 0.66, 0.48, 0.18, 'fabricSofa', { color: [1.0, 0.97, 0.94], rot: [0.16, 0, 0], parent: sofaRoot, interactable: sofaInteract }); // Back pillow
    });
    // Rounded padded armrests & accent throw pillow
    [-1.12, 1.12].forEach((ax) => {
      box(ax, 0.42, 0, 0.22, 0.48, 0.88, 'fabricSofa', { color: [0.92, 0.88, 0.84], parent: sofaRoot });
      engine.addNode({ pos: [ax, 0.66, 0], rot: [Math.PI * 0.5, 0, 0], mesh: engine.cylinder(0.11, 0.11, 0.88, 14), tex: 'fabricSofa', color: [0.95, 0.92, 0.88] }, sofaRoot);
    });
    box(-0.84, 0.48, 0.05, 0.32, 0.28, 0.14, 'clothesFabric', { color: [0.58, 0.24, 0.22], rot: [0.2, 0.45, 0.15], parent: sofaRoot });
    engine.addCollider(-5.70, -3.30, -1.44, -0.46, { minY: 0, maxY: 1.0, active: true });

    // Living Room Rug, Coffee Table & Detailed 3D TV Remote Control!
    box(-4.5, 0.015, -2.4, 2.4, 0.018, 1.6, 'rug', { stretchUV: true });
    const coffeeTbl = engine.addNode({ pos: [-4.5, 0, -2.4] });
    box(0, 0.41, 0, 1.18, 0.045, 0.68, 'woodFurniture', { parent: coffeeTbl });
    box(0, 0.16, 0, 1.02, 0.03, 0.54, 'woodDark', { parent: coffeeTbl });
    [[-0.52, -0.28], [0.52, -0.28], [-0.52, 0.28], [0.52, 0.28]].forEach(([lx, lz]) => {
      engine.addNode({ pos: [lx, 0.20, lz], mesh: engine.cylinder(0.028, 0.020, 0.40, 10), tex: 'woodDark' }, coffeeTbl);
    });
    engine.addCollider(-5.10, -3.90, -2.76, -2.04, { minY: 0, maxY: 0.6, active: true });

    // 3D TV Remote Control sitting on the Coffee Table! (Pick up / Put back down like the Flashlight!)
    const remoteRoot = engine.addNode({ pos: [-4.15, 0.445, -2.35], rot: [0, -0.35, 0], dynamic: true });
    let remotePlacePad = null;
    const remoteInteract = {
      getLabel: () => '📺 Pegar Controle Remoto (Segurar na Mão)',
      onInteract: () => {
        if (state.hasRemoteInHand) return;
        state.hasRemoteInHand = true;
        engine.player.holdingRemote = true;
        remoteRoot.visible = false;
        if (remotePlacePad) remotePlacePad.visible = true;
        global.SoundEngine.playSwitchClick();
        callbacks.onRemotePickup && callbacks.onRemotePickup();
      }
    };
    build3DRemote(remoteRoot, remoteInteract);
    // Spot on coffee table to set the remote control neatly back down on the table
    remotePlacePad = box(-4.15, 0.445, -2.35, 0.16, 0.04, 0.24, 'metal', {
      noDraw: true,
      dynamic: true,
      visible: false,
      interactable: {
        getLabel: () => '📺 Colocar Controle Remoto em cima da Mesa',
        onInteract: () => {
          if (!state.hasRemoteInHand) return;
          state.hasRemoteInHand = false;
          engine.player.holdingRemote = false;
          remoteRoot.visible = true;
          remotePlacePad.visible = false;
          global.SoundEngine.playSwitchClick();
          callbacks.onRemoteDrop && callbacks.onRemoteDrop();
        }
      }
    });

    // Detailed 3D TV Media Stand & Realistic Television + Twin Antennas + Speaker Grilles (North wall facing South)
    const tvStand = engine.addNode({ pos: [-4.5, 0, -4.35] });
    box(0, 0.32, 0, 1.48, 0.62, 0.56, 'woodDark', { parent: tvStand });
    box(0, 0.645, 0, 1.54, 0.04, 0.60, 'woodFurniture', { parent: tvStand });
    [-0.36, 0.36].forEach((dx) => {
      box(dx, 0.28, 0.285, 0.66, 0.44, 0.02, 'doorTrim', { color: [0.85, 0.78, 0.70], parent: tvStand });
      engine.addNode({ pos: [dx * 0.25, 0.30, 0.305], rot: [Math.PI * 0.5, 0, 0], mesh: engine.cylinder(0.012, 0.012, 0.02, 10), tex: 'brassPolished' }, tvStand);
    });
    engine.addCollider(-5.26, -3.74, -4.66, -4.04, { minY: 0, maxY: 0.7, active: true });

    const tvInteract = {
      getLabel: () => !state.hasRemoteInHand
        ? '📺 TV (Pegue o Controle Remoto na mesa de centro primeiro)'
        : '📺 TV — [Q] Canal Anterior | [X] Próximo Canal | [G] Ligar/Desligar',
      onInteract: () => (callbacks.onTVInteract && callbacks.onTVInteract())
    };
    const tvChassis = engine.addNode({ pos: [-4.5, 0.99, -4.35] });
    box(0, 0, 0, 1.12, 0.66, 0.36, 'metal', { color: [0.16, 0.18, 0.18], parent: tvChassis, interactable: tvInteract }); // Main cabinet
    box(0, -0.32, 0, 0.46, 0.05, 0.28, 'metal', { color: [0.10, 0.11, 0.11], parent: tvChassis }); // Stand base
    // Beveled screen frame, side stereo speaker grilles & channel indicator dials
    box(-0.47, 0, 0.185, 0.12, 0.56, 0.02, 'metal', { color: [0.09, 0.10, 0.10], parent: tvChassis });
    box( 0.47, 0, 0.185, 0.12, 0.56, 0.02, 'metal', { color: [0.09, 0.10, 0.10], parent: tvChassis });
    box(0.47, -0.22, 0.195, 0.03, 0.02, 0.01, 'lampGlow', { color: [0.95, 0.25, 0.20], emissive: 0.8, parent: tvChassis });
    // Rabbit-ear telescopic chrome antennas on top of TV
    engine.addNode({ pos: [-0.08, 0.52, -0.04], rot: [0.15, 0, 0.42], mesh: engine.cylinder(0.004, 0.007, 0.44, 8), tex: 'chromePolished' }, tvChassis);
    engine.addNode({ pos: [ 0.08, 0.52, -0.04], rot: [0.15, 0, -0.42], mesh: engine.cylinder(0.004, 0.007, 0.44, 8), tex: 'chromePolished' }, tvChassis);

    const tvScreen = box(-4.5, 1.00, -4.155, 0.78, 0.54, 0.025, 'tvAlert', {
      stretchUV: true,
      dynamic: true,
      emissive: 0.78,
      interactable: tvInteract
    });
    // Upright UV quad strictly for WebGL FBO CCTV feeds (fixes upside-down camera rendering!)
    const fboHW = 0.39, fboHH = 0.27;
    const tvFboMesh = engine.customMesh(
      [-fboHW, -fboHH, 0,  fboHW, -fboHH, 0,  fboHW, fboHH, 0,  -fboHW, fboHH, 0],
      [0, 0, 1,            0, 0, 1,           0, 0, 1,          0, 0, 1],
      [0, 0,               1, 0,              1, 1,             0, 1],
      [0, 1, 2, 0, 2, 3],
      [-fboHW, -fboHH, -0.02], [fboHW, fboHH, 0.02]
    );
    const tvScreenFbo = engine.addNode({
      pos: [-4.5, 1.00, -4.140],
      mesh: tvFboMesh,
      tex: 'tvLiveFeed',
      emissive: 0.84,
      dynamic: true,
      visible: false,
      interactable: tvInteract
    });
    const tvLight = engine.addLight([-4.5, 1.0, -3.5], [0.72, 0.84, 0.96], 4.6, true);

    // Realistic 3D Living Room Bookshelf + Varied Books
    const livingShelf = engine.addNode({ pos: [-2.55, 0, -4.48] });
    box(0, 0.04, 0, 1.12, 0.08, 0.44, 'woodDark', { parent: livingShelf });
    box(0, 1.02, -0.20, 1.10, 1.94, 0.03, 'woodDark', { parent: livingShelf });
    box(-0.53, 1.02, 0, 0.04, 1.94, 0.42, 'woodFurniture', { parent: livingShelf });
    box( 0.53, 1.02, 0, 0.04, 1.94, 0.42, 'woodFurniture', { parent: livingShelf });
    box(0, 2.00, 0, 1.14, 0.06, 0.45, 'woodDark', { parent: livingShelf });
    [0.44, 0.92, 1.42, 1.94].forEach((sy) => {
      box(0, sy, 0, 1.04, 0.035, 0.39, 'woodFurniture', { parent: livingShelf });
    });
    const livColors = [[0.58, 0.22, 0.18], [0.18, 0.34, 0.52], [0.22, 0.44, 0.28], [0.68, 0.54, 0.26], [0.36, 0.24, 0.46]];
    [0.46, 0.94, 1.44].forEach((sy, row) => {
      for (let bi = 0; bi < 8; bi++) {
        const bh = 0.22 + ((bi * 7 + row * 3) % 5) * 0.025;
        box(-0.38 + bi * 0.095, sy + bh * 0.5 + 0.015, 0.02, 0.042, bh, 0.22, 'bookCover', {
          color: livColors[(bi + row) % livColors.length],
          parent: livingShelf
        });
      }
    });
    engine.addCollider(-3.12, -1.98, -4.72, -4.24, { minY: 0, maxY: 2.05, active: true });

    // Sculpted 3D Vintage Floor Lamp ('Abajur da Sala') with turned brass pedestal, tapered linen drum shade & Edison bulb
    const floorLampInteract = {
      getLabel: () => (state.lights.living && state.lights.living.on) ? '💡 Desligar Abajur da Sala' : '💡 Ligar Abajur da Sala',
      onInteract: () => {
        const l = state.lights.living;
        l.on = !l.on;
        applyPowerRules();
        global.SoundEngine.playSwitchClick();
      }
    };
    const floorLampRoot = engine.addNode({ pos: [-6.4, 0, -4.3] });
    const flBaseMesh = engine.lathe([[0.21, 0.0], [0.20, 0.024], [0.14, 0.048], [0.055, 0.072], [0.022, 0.095]], 24);
    const flShadeMesh = engine.lathe([[0.22, 0.0], [0.195, 0.14], [0.165, 0.28], [0.150, 0.34]], 26);
    engine.addNode({ pos: [0, 0, 0], mesh: flBaseMesh, tex: 'brassPolished', color: [0.76, 0.62, 0.36] }, floorLampRoot);
    engine.addNode({ pos: [0, 0.78, 0], mesh: engine.cylinder(0.017, 0.020, 1.48, 14), tex: 'brassPolished', color: [0.80, 0.66, 0.38] }, floorLampRoot);
    engine.addNode({ pos: [0, 0.88, 0], mesh: lampCollarMesh, tex: 'brassPolished', color: [0.84, 0.70, 0.42] }, floorLampRoot);
    engine.addNode({ pos: [0, 1.50, 0], mesh: lampCollarMesh, tex: 'brassPolished', color: [0.84, 0.70, 0.42] }, floorLampRoot);
    const floorLampShade = engine.addNode({
      pos: [0, 1.48, 0],
      mesh: flShadeMesh,
      tex: 'clothesFabric',
      color: [0.94, 0.88, 0.74],
      emissive: 0.42,
      doubleSided: true,
      dynamic: true,
      interactable: floorLampInteract
    }, floorLampRoot);
    const floorLampBulb = engine.addNode({
      pos: [0, 1.57, 0],
      mesh: lampBulbMesh,
      tex: 'lampGlow',
      color: [1.0, 0.94, 0.76],
      emissive: 0.88,
      dynamic: true,
      interactable: floorLampInteract
    }, floorLampRoot);
    engine.addCollider(-6.58, -6.22, -4.48, -4.12, { minY: 0, maxY: 1.85, active: true });
    const livingLight = engine.addLight([-6.4, 1.65, -4.1], [0.92, 0.84, 0.62], 7.8, true);
    buildCeilingLamp('livingCeil', -4.5, H - 0.18, -2.5, [0.92, 0.86, 0.72], 7.0, true);
    buildWallSwitch('sw_living', 'Sala de Estar', ['livingCeil', 'living'], { x: -2.01, y: 1.28, z: -1.78, axis: 'x', dir: -1 });
    state.lights.living = { light: livingLight, bulb: floorLampBulb, shade: floorLampShade, on: true };
    state.tvScreen = tvScreen;
    state.tvScreenFbo = tvScreenFbo;
    state.tvLight = tvLight;

    // =========================================================================
    // 4. BANHEIRO (BATHROOM): x in [-5.4, -2.0], z in [0.2, 3.6]
    // =========================================================================
    box(-3.7, -0.05, 1.9, 3.6, 0.1, 3.6, 'tileBath', { uvScale: [3, 3] });
    box(-3.7, H + 0.05, 1.9, 3.6, 0.1, 3.6, 'ceiling', { uvScale: [3, 3] });

    buildWall('z', 0.1, WT, -5.4, -2.0, 0, H, [], 'tileBath');
    buildWall('z', 3.7, WT, -5.4, -2.0, 0, H, [], 'tileBath');
    buildWall('x', -5.5, WT, 0.2, 3.6, 0, H, [
      { from: 2.35, to: 3.25, bottom: 1.15, top: 2.25 } // Frosted Bathroom Window
    ], 'tileBath');

    buildWindowWithCurtains({
      id: 'bath-win', name: 'Cortina do Banheiro', axis: 'x',
      x: -5.50, z: 2.8, interiorSide: 1, width: 0.88, bottomY: 1.15, topY: 2.25, pullSide: -1, realExterior: true
    });

    // =========================================================================
    // REALISTIC 3D FUNCTIONAL BATHROOM SINK & VANITY + LIVE REFLECTIVE MIRROR
    // =========================================================================
    state.sinkOn = false;
    const sinkRoot = engine.addNode({ pos: [-5.39, 0, 1.75], dynamic: true });
    const toggleSink = () => {
      state.sinkOn = !state.sinkOn;
      if (global.SoundEngine.setSinkWater) {
        global.SoundEngine.setSinkWater(state.sinkOn);
      }
      global.SoundEngine.playSwitchClick();
      callbacks.onSubtitle && callbacks.onSubtitle(
        state.sinkOn
          ? '🚰 Você abriu a torneira da pia. A água gelada corre pela cuba.'
          : '🚰 Você fechou a torneira da pia.'
      );
    };
    const sinkInteractable = {
      getLabel: () => state.sinkOn ? '🚰 Desligar Torneira da Pia' : '🚰 Ligar Torneira da Pia (Lavar Mãos)',
      onInteract: toggleSink
    };

    // Modern Floating Dark-Wood Vanity Cabinet with twin raised doors, brushed chrome handles & lower towel shelf
    box(0.27, 0.56, 0, 0.50, 0.52, 0.78, 'doorTrim', { color: [0.92, 0.86, 0.80], parent: sinkRoot });
    // Sculpted vanity doors + brushed chrome vertical pulls
    [-0.19, 0.19].forEach((dz) => {
      box(0.525, 0.56, dz, 0.022, 0.44, 0.34, 'doorTrim', { color: [1.05, 0.96, 0.88], parent: sinkRoot });
      box(0.545, 0.62, dz * 0.32, 0.014, 0.14, 0.016, 'chromePolished', { parent: sinkRoot });
    });
    // Lower wooden shelf & 4 slim dark legs
    box(0.27, 0.18, 0, 0.46, 0.032, 0.74, 'doorTrim', { color: [0.85, 0.78, 0.72], parent: sinkRoot });
    [[-0.36, 0.04], [-0.36, 0.48], [0.36, 0.04], [0.36, 0.48]].forEach(([lz, lx]) => {
      box(lx, 0.15, lz, 0.036, 0.30, 0.036, 'metal', { color: [0.22, 0.24, 0.24], parent: sinkRoot });
    });
    // Chrome P-trap plumbing pipe visibly curving under cabinet into West wall
    engine.addNode({ pos: [0.29, 0.46, 0], mesh: engine.cylinder(0.020, 0.020, 0.58, 12), tex: 'chromePolished' }, sinkRoot);
    engine.addNode({ pos: [0.15, 0.26, 0], rot: [0, 0, Math.PI * 0.5], mesh: engine.cylinder(0.019, 0.019, 0.28, 12), tex: 'chromePolished' }, sinkRoot);

    // Polished Porcelain/Stone Countertop + Wall Backsplash
    box(0.28, 0.84, 0, 0.56, 0.044, 0.84, 'porcelainGloss', { color: [0.92, 0.96, 0.95], parent: sinkRoot });
    box(0.022, 0.91, 0, 0.032, 0.11, 0.84, 'porcelainGloss', { color: [0.92, 0.96, 0.95], parent: sinkRoot });

    // Seamless Sculpted Hollow 3D Oval Porcelain Sink Basin (Cuba 3D Oca!)
    const basinX = 0.31;
    const sinkBasinMesh = engine.lathe([
      // Outer sculpted oval vessel curve (countertop -> rim)
      [0.72, 0.000],
      [0.88, 0.035],
      [0.98, 0.085],
      [1.00, 0.125],
      // Rounded glossy porcelain rim (outer -> inner)
      [0.96, 0.140],
      [0.88, 0.136],
      // Deep hollow inner basin curve (rim -> chrome drain!)
      [0.82, 0.095],
      [0.68, 0.042],
      [0.42, 0.016],
      [0.001, 0.012]
    ], 30, { scaleX: 0.19, scaleZ: 0.27 });
    engine.addNode({
      pos: [basinX, 0.845, 0],
      mesh: sinkBasinMesh,
      tex: 'porcelainGloss',
      color: [1.0, 1.0, 1.0],
      interactable: sinkInteractable
    }, sinkRoot);

    // Chrome sink drain ring & dark strainer at bottom of hollow basin
    engine.addNode({ pos: [basinX, 0.861, 0], mesh: engine.cylinder(0.026, 0.026, 0.008, 16), tex: 'chromePolished' }, sinkRoot);
    engine.addNode({ pos: [basinX, 0.864, 0], mesh: engine.cylinder(0.016, 0.016, 0.006, 12), tex: 'metal', color: [0.10, 0.14, 0.14] }, sinkRoot);

    // Realistic 3D Curved Gooseneck Chrome Faucet + Animated Mixer Lever
    const faucetBaseX = 0.09;
    engine.addNode({
      pos: [faucetBaseX, 0.915, 0],
      mesh: engine.cylinder(0.020, 0.024, 0.11, 16),
      tex: 'chromePolished',
      interactable: sinkInteractable
    }, sinkRoot);
    // Curved gooseneck segments arcing forward over the center of the sink basin
    const faucetPts = [
      [faucetBaseX, 0.96, 0],
      [faucetBaseX + 0.02, 1.05, 0],
      [faucetBaseX + 0.08, 1.11, 0],
      [faucetBaseX + 0.16, 1.115, 0],
      [faucetBaseX + 0.21, 1.075, 0],
      [faucetBaseX + 0.22, 1.035, 0]
    ];
    for (let fi = 0; fi < faucetPts.length - 1; fi++) {
      const a = faucetPts[fi], b = faucetPts[fi + 1];
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const segL = Math.hypot(dx, dy);
      engine.addNode({
        pos: [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, 0],
        rot: [0, 0, -Math.atan2(dx, dy)],
        mesh: engine.cylinder(0.011, 0.011, segL + 0.008, 12),
        tex: 'chromePolished',
        interactable: sinkInteractable
      }, sinkRoot);
    }
    // Chrome faucet aerator tip
    const spoutX = faucetBaseX + 0.22;
    engine.addNode({ pos: [spoutX, 1.030, 0], mesh: engine.cylinder(0.013, 0.014, 0.018, 14), tex: 'chromePolished' }, sinkRoot);
    // Animated chrome side mixer lever
    const sinkLeverPivot = engine.addNode({ pos: [faucetBaseX, 0.935, 0.024] }, sinkRoot);
    engine.addNode({
      pos: [0.022, 0.018, 0.016],
      rot: [0, 0, -0.55],
      mesh: engine.cylinder(0.006, 0.008, 0.068, 10),
      tex: 'chromePolished',
      interactable: sinkInteractable
    }, sinkLeverPivot);

    // Liquid Soap Dispenser & Ceramic Cup on Countertop
    engine.addNode({ pos: [0.16, 0.915, -0.32], mesh: engine.cylinder(0.028, 0.032, 0.11, 14), tex: 'porcelainGloss', color: [0.32, 0.56, 0.54] }, sinkRoot);
    engine.addNode({ pos: [0.16, 0.985, -0.32], mesh: engine.cylinder(0.006, 0.008, 0.035, 10), tex: 'chromePolished' }, sinkRoot);
    engine.addNode({ pos: [0.18, 1.000, -0.32], rot: [0, 0, Math.PI * 0.5], mesh: engine.cylinder(0.005, 0.005, 0.035, 8), tex: 'chromePolished' }, sinkRoot);
    engine.addNode({ pos: [0.17, 0.905,  0.32], mesh: engine.cylinder(0.026, 0.024, 0.085, 14), tex: 'porcelainGloss', color: [0.92, 0.95, 0.94] }, sinkRoot);

    // Animated Running Sink Water Stream + Rising Basin Water Pool & Splash Ripple!
    const sinkStream = engine.addNode({
      pos: [spoutX, 0.942, 0],
      mesh: engine.cylinder(0.008, 0.012, 0.172, 12, false),
      tex: 'waterStream',
      color: [0.92, 1.0, 1.0],
      uvScale: [1, 2],
      emissive: 0.42,
      doubleSided: true,
      visible: false
    }, sinkRoot);
    const sinkWaterHolder = engine.addNode({ pos: [basinX, 0, 0], scale: [0.155, 1, 0.22] }, sinkRoot);
    const sinkWater = engine.addNode({
      pos: [0, 0.870, 0],
      mesh: engine.cylinder(0.76, 0.72, 0.010, 22),
      tex: 'waterSwirl',
      color: [0.88, 0.99, 1.0],
      emissive: 0.28,
      visible: false
    }, sinkWaterHolder);
    const sinkSplash = engine.addNode({
      pos: [spoutX, 0.876, 0],
      mesh: engine.cylinder(0.048, 0.042, 0.006, 16),
      tex: 'waterSwirl',
      color: [0.98, 1.0, 1.0],
      emissive: 0.45,
      visible: false
    }, sinkRoot);

    engine.addCollider(-5.39, -4.82, 1.32, 2.18, { minY: 0, maxY: 1.0, active: true });

    // Real-Time Reflective Bathroom Mirror (FBO Planar Reflection!) + Sculpted Frame + Vanity Sconce
    const mirrorX = -5.365, mirrorY = 1.54, mirrorZ = 1.75, mirrorW = 0.68, mirrorH = 0.88;
    if (engine.addPlanarMirror) {
      engine.addPlanarMirror({
        texKey: 'mirrorLive',
        x: mirrorX, y: mirrorY, z: mirrorZ,
        width: mirrorW, height: mirrorH, size: 512,
        interactable: {
          getLabel: () => '🪞 Olhar no Espelho (Verificar Sinais)',
          onInteract: () => callbacks.onMirror && callbacks.onMirror()
        }
      });
    } else {
      box(mirrorX, mirrorY, mirrorZ, 0.04, mirrorH, mirrorW, 'mirror', {
        emissive: 0.18,
        interactable: {
          getLabel: () => '🪞 Olhar no Espelho (Verificar Sinais)',
          onInteract: () => callbacks.onMirror && callbacks.onMirror()
        }
      });
    }
    // Elegant 3D Beveled Dark-Wood & Chrome Mirror Frame
    const mfX = mirrorX - 0.008;
    box(mfX, mirrorY + mirrorH * 0.5 + 0.028, mirrorZ, 0.046, 0.056, mirrorW + 0.11, 'doorTrim', { color: [0.95, 0.88, 0.82] });
    box(mfX, mirrorY - mirrorH * 0.5 - 0.028, mirrorZ, 0.046, 0.056, mirrorW + 0.11, 'doorTrim', { color: [0.95, 0.88, 0.82] });
    box(mfX, mirrorY, mirrorZ - mirrorW * 0.5 - 0.028, 0.046, mirrorH, 0.056, 'doorTrim', { color: [0.95, 0.88, 0.82] });
    box(mfX, mirrorY, mirrorZ + mirrorW * 0.5 + 0.028, 0.046, mirrorH, 0.056, 'doorTrim', { color: [0.95, 0.88, 0.82] });
    // Slim chrome inner trim edge around glass
    box(mirrorX + 0.004, mirrorY + mirrorH * 0.5 + 0.004, mirrorZ, 0.016, 0.010, mirrorW + 0.01, 'chromePolished');
    box(mirrorX + 0.004, mirrorY - mirrorH * 0.5 - 0.004, mirrorZ, 0.016, 0.010, mirrorW + 0.01, 'chromePolished');
    box(mirrorX + 0.004, mirrorY, mirrorZ - mirrorW * 0.5 - 0.004, 0.016, mirrorH, 0.010, 'chromePolished');
    box(mirrorX + 0.004, mirrorY, mirrorZ + mirrorW * 0.5 + 0.004, 0.016, mirrorH, 0.010, 'chromePolished');
    // Chrome Vanity Sconce Light Bar above mirror
    box(-5.37, 2.08, mirrorZ, 0.04, 0.06, 0.52, 'chromePolished');
    [-0.16, 0.16].forEach((gz) => {
      const globe = engine.addNode({ pos: [-5.30, 2.06, mirrorZ + gz], mesh: engine.cylinder(0.042, 0.036, 0.08, 14), tex: 'lampGlow', color: [0.95, 1.0, 0.90], emissive: 0.92 });
      state.vanityGlobes.push(globe);
    });

    // Articulated 15-Bone Skeletal Player Reflection Avatars (all 4 online-ready models switchable live!)
    const avatarMap = new Map();
    let activeAvatar = null;
    let lastAvatarBob = 0;
    function setCharacterPreset(presetId) {
      if (!engine.setMirrorAvatar || !global.CharacterFactory) return null;
      if (!avatarMap.has(presetId)) {
        const ch = global.CharacterFactory.createCharacter(engine, presetId, { visible: false });
        avatarMap.set(presetId, ch);
      }
      if (activeAvatar) activeAvatar.root.visible = false;
      activeAvatar = avatarMap.get(presetId);
      engine.setMirrorAvatar(activeAvatar.root);
      return activeAvatar.preset;
    }
    setCharacterPreset('lucas');
    // =========================================================================
    // REALISTIC 3D TOILET WITH INTERACTIVE FLUSH & SWIRLING WATER ANIMATION
    // (Positioned cleanly from West Wall x = -5.40 outward toward +X, ZERO clipping!)
    // =========================================================================
    state.toiletFlush = { active: false, t: 0, duration: 3.8 };
    const toiletRoot = engine.addNode({ pos: [-5.39, 0, 0.72], dynamic: true });
    const triggerToiletFlush = () => {
      if (state.toiletFlush.active && state.toiletFlush.t < 2.2) return;
      state.toiletFlush.active = true;
      state.toiletFlush.t = 0;
      if (global.SoundEngine.playToiletFlush) {
        global.SoundEngine.playToiletFlush();
      }
      callbacks.onSubtitle && callbacks.onSubtitle('🚽 Você deu descarga no vaso sanitário...');
    };
    const toiletInteractable = {
      getLabel: () => state.toiletFlush.active ? '🚽 Dando descarga...' : '🚽 Dar descarga no Vaso Sanitário',
      onInteract: triggerToiletFlush
    };

    // Single seamless watertight porcelain pedestal + outer bowl + rounded rim + hollow inner bowl!
    // Bowl center at local x = 0.45 (rear outer edge = 0.225, cleanly meeting cistern at x = 0.22!)
    const bowlX = 0.45;
    const toiletBowlMesh = engine.lathe([
      // Sculpted pedestal foot & outer bowl curve (bottom -> top)
      [0.155, 0.000],
      [0.155, 0.026],
      [0.118, 0.072],
      [0.112, 0.145],
      [0.148, 0.235],
      [0.182, 0.335],
      [0.194, 0.398],
      // Smooth rolled porcelain top rim (outer -> inner)
      [0.192, 0.418],
      [0.175, 0.428],
      [0.158, 0.418],
      // Deep hollow ceramic inner bowl walls (top -> drain trap)
      [0.150, 0.340],
      [0.122, 0.255],
      [0.082, 0.192],
      [0.052, 0.162],
      [0.001, 0.158]
    ], 28, { scaleX: 1.18, scaleZ: 0.92 });
    engine.addNode({
      pos: [bowlX, 0, 0],
      mesh: toiletBowlMesh,
      tex: 'porcelainGloss',
      color: [0.98, 1.0, 1.0],
      interactable: toiletInteractable
    }, toiletRoot);

    // Deep dark drain trap opening at bottom of hollow bowl
    engine.addNode({
      pos: [bowlX - 0.02, 0.164, 0],
      scale: [1.14, 1, 0.88],
      mesh: engine.cylinder(0.052, 0.052, 0.006, 18),
      tex: 'metal',
      color: [0.05, 0.12, 0.15]
    }, toiletRoot);

    // Rear ceramic pedestal neck connecting bowl cleanly under the cistern (strictly behind bowl inner cavity!)
    box(0.16, 0.20, 0, 0.22, 0.39, 0.20, 'porcelainGloss', { color: [0.96, 0.99, 0.99], parent: toiletRoot });

    // Ergonomic glossy white porcelain seat ring sitting neatly atop the rim
    const toiletSeatMesh = engine.torus(0.172, 0.022, 26, 12, 1.17, 0.91);
    engine.addNode({
      pos: [bowlX, 0.438, 0],
      scale: [1, 0.55, 1],
      mesh: toiletSeatMesh,
      tex: 'porcelainGloss',
      color: [1.0, 1.0, 1.0]
    }, toiletRoot);

    // Chrome seat hinges at x = 0.255 (cleanly between cistern x=0.22 and bowl opening x=0.27!)
    [-0.075, 0.075].forEach((hz) => {
      engine.addNode({
        pos: [0.258, 0.442, hz],
        rot: [Math.PI * 0.5, 0, 0],
        mesh: engine.cylinder(0.011, 0.011, 0.032, 12),
        tex: 'chromePolished',
        color: [0.98, 1.0, 1.0]
      }, toiletRoot);
    });

    // Raised Open Toilet Lid leaning back neatly against the front of the cistern (zero clipping!)
    const lidPivot = engine.addNode({ pos: [0.262, 0.444, 0], rot: [0, 0, -1.46] }, toiletRoot);
    engine.addNode({
      pos: [-0.185, 0.012, 0],
      scale: [1.14, 1, 0.90],
      mesh: engine.cylinder(0.175, 0.178, 0.020, 24),
      tex: 'porcelainGloss',
      color: [0.99, 1.0, 1.0]
    }, lidPivot);

    // Closed watertight rounded-rectangle ceramic cistern (caixa acoplada: x in [0.02, 0.22])
    const cisternMesh = engine.lathe([
      [0.001, 0.00], [0.95, 0.00], [1.00, 0.03], [1.00, 0.40], [0.96, 0.42], [0.001, 0.42]
    ], 26, { scaleX: 0.102, scaleZ: 0.215, superExp: 0.30 });
    engine.addNode({
      pos: [0.12, 0.40, 0],
      mesh: cisternMesh,
      tex: 'porcelainGloss',
      color: [0.98, 1.0, 1.0],
      interactable: toiletInteractable
    }, toiletRoot);
    const cisternLidMesh = engine.lathe([
      [0.001, 0.00], [1.00, 0.00], [1.04, 0.016], [1.03, 0.034], [0.95, 0.044], [0.001, 0.046]
    ], 26, { scaleX: 0.108, scaleZ: 0.226, superExp: 0.30 });
    engine.addNode({
      pos: [0.12, 0.818, 0],
      mesh: cisternLidMesh,
      tex: 'porcelainGloss',
      color: [1.0, 1.0, 1.0]
    }, toiletRoot);

    // Chrome dual-flush top button + side chrome flush lever (both animate cleanly on flush!)
    const toiletFlushBtn = engine.addNode({
      pos: [0.12, 0.868, 0],
      mesh: engine.cylinder(0.026, 0.028, 0.016, 18),
      tex: 'chromePolished',
      color: [1.0, 1.0, 1.0],
      interactable: toiletInteractable
    }, toiletRoot);
    const toiletLeverPivot = engine.addNode({ pos: [0.18, 0.755, -0.218] }, toiletRoot);
    engine.addNode({
      pos: [0, 0, -0.010],
      rot: [Math.PI * 0.5, 0, 0],
      mesh: engine.cylinder(0.015, 0.017, 0.024, 14),
      tex: 'chromePolished',
      color: [1.0, 1.0, 1.0]
    }, toiletLeverPivot);
    engine.addNode({
      pos: [0.036, 0, -0.022],
      rot: [0, 0, Math.PI * 0.5],
      mesh: engine.cylinder(0.007, 0.010, 0.072, 12),
      tex: 'chromePolished',
      color: [1.0, 1.0, 1.0],
      interactable: toiletInteractable
    }, toiletLeverPivot);

    // Chrome water supply pipe & shutoff valve into West wall
    engine.addNode({
      pos: [0.08, 0.25, -0.17],
      mesh: engine.cylinder(0.009, 0.009, 0.30, 12),
      tex: 'chromePolished'
    }, toiletRoot);
    engine.addNode({
      pos: [0.04, 0.13, -0.17],
      rot: [0, 0, Math.PI * 0.5],
      mesh: engine.cylinder(0.011, 0.011, 0.09, 12),
      tex: 'chromePolished'
    }, toiletRoot);

    // Animated Toilet Water Surface + Swirling Flush Vortex Funnel + Rim Jet Ring
    // Parent holder applies oval [1.14, 1, 0.88] aspect so circular children spin cleanly inside the hollow bowl!
    const toiletWaterHolder = engine.addNode({ pos: [bowlX, 0, 0], scale: [1.14, 1, 0.88] }, toiletRoot);
    const toiletWater = engine.addNode({
      pos: [0, 0.245, 0],
      mesh: engine.cylinder(0.106, 0.100, 0.012, 24),
      tex: 'waterSwirl',
      color: [0.95, 1.0, 1.0],
      emissive: 0.22
    }, toiletWaterHolder);
    const toiletVortex = engine.addNode({
      pos: [0, 0.168, 0],
      mesh: engine.lathe([
        [0.032, 0.000], [0.058, 0.045], [0.094, 0.095], [0.128, 0.135]
      ], 24, { invert: true }),
      tex: 'waterSwirl',
      color: [0.95, 1.0, 1.0],
      emissive: 0.34,
      visible: false
    }, toiletWaterHolder);
    const toiletRimWater = engine.addNode({
      pos: [0, 0.382, 0],
      mesh: engine.torus(0.138, 0.013, 24, 10),
      tex: 'waterSwirl',
      color: [0.95, 1.0, 1.0],
      emissive: 0.38,
      visible: false
    }, toiletWaterHolder);

    engine.addCollider(-5.39, -4.68, 0.48, 0.96, { minY: 0, maxY: 0.92, active: true });

    // =========================================================================
    // REALISTIC 3D HOLLOW BATHTUB + OVERHEAD RAIN SHOWER (DUCHA) + RUNNING WATER
    // =========================================================================
    state.showerOn = false;
    const tubRoot = engine.addNode({ pos: [-3.55, 0, 3.16] });

    // Seamless sculpted hollow luxury porcelain bathtub (contoured apron, rolled top rim, deep sloped basin!)
    const bathtubMesh = engine.lathe([
      // Outer contoured porcelain apron (bottom -> top)
      [0.92, 0.000],
      [0.95, 0.045],
      [0.985, 0.13],
      [0.995, 0.46],
      [1.005, 0.545],
      // Rounded rolled porcelain top lip (outer -> inner)
      [0.992, 0.578],
      [0.955, 0.592],
      [0.910, 0.586],
      [0.880, 0.562],
      // Deep sloped hollow inner basin walls (top -> floor)
      [0.855, 0.440],
      [0.815, 0.250],
      [0.755, 0.135],
      [0.680, 0.095],
      // Smooth inner tub floor closing cleanly to center
      [0.360, 0.088],
      [0.001, 0.086]
    ], 38, { scaleX: 0.84, scaleZ: 0.41, superExp: 0.34 });

    const toggleBathtubEnter = () => {
      state.inBathtub = !state.inBathtub;
      if (state.inBathtub) {
        engine.player.x = -3.45;
        engine.player.y = 0.16;
        engine.player.z = 3.16;
        callbacks.onSubtitle && callbacks.onSubtitle('🛁 Você entrou na banheira! Agora pode ligar o chuveiro e se lavar.');
      } else {
        if (state.showerOn) {
          state.showerOn = false;
          if (global.SoundEngine.setShowerWater) global.SoundEngine.setShowerWater(false);
        }
        engine.player.x = -3.55;
        engine.player.y = 0.0;
        engine.player.z = 2.34;
        callbacks.onSubtitle && callbacks.onSubtitle('🛁 Você saiu da banheira.');
      }
      global.SoundEngine.playSwitchClick();
    };
    const tubInteract = {
      getLabel: () => state.inBathtub ? '🛁 Sair da Banheira' : '🛁 Entrar na Banheira (Para tomar banho)',
      onInteract: toggleBathtubEnter
    };
    engine.addNode({
      pos: [0, 0, 0],
      mesh: bathtubMesh,
      tex: 'porcelainGloss',
      color: [0.98, 1.0, 1.0],
      interactable: tubInteract
    }, tubRoot);

    // Chrome drain ring, dark drain grate & chrome overflow plate inside tub
    engine.addNode({
      pos: [0.54, 0.091, 0],
      mesh: engine.cylinder(0.036, 0.036, 0.008, 18),
      tex: 'chromePolished',
      color: [1.0, 1.0, 1.0]
    }, tubRoot);
    engine.addNode({
      pos: [0.54, 0.094, 0],
      mesh: engine.cylinder(0.022, 0.022, 0.006, 14),
      tex: 'metal',
      color: [0.12, 0.16, 0.16]
    }, tubRoot);
    engine.addNode({
      pos: [0.715, 0.43, 0],
      rot: [0, 0, Math.PI * 0.5],
      mesh: engine.cylinder(0.030, 0.030, 0.012, 16),
      tex: 'chromePolished',
      color: [1.0, 1.0, 1.0]
    }, tubRoot);

    // Animated shimmering water pool + circular splash ripple directly under showerhead
    const tubWater = engine.addNode({
      pos: [0, 0.115, 0],
      scale: [0.70, 1, 0.32],
      mesh: engine.lathe([[0.96, 0.00], [0.96, 0.016], [0.001, 0.018]], 32, { superExp: 0.36 }),
      tex: 'waterSwirl',
      color: [0.85, 0.98, 1.0],
      emissive: 0.24,
      dynamic: true,
      visible: false
    }, tubRoot);
    const tubSplashDisc = engine.addNode({
      pos: [0.56, 0.148, 0],
      mesh: engine.cylinder(0.22, 0.20, 0.008, 22),
      tex: 'waterSwirl',
      color: [0.95, 1.0, 1.0],
      emissive: 0.36,
      dynamic: true,
      visible: false
    }, tubRoot);

    engine.addCollider(-4.40, -2.70, 2.75, 3.58, { minY: 0, maxY: 0.65, active: () => !state.inBathtub });

    // --- Realistic 3D Overhead Rain Shower (Ducha) + Tub Faucet + Mixer + Handheld Wand ---
    const showerX = -2.94;
    const showerWallZ = 3.58;
    const toggleShower = () => {
      if (!state.showerOn) {
        if (!state.inBathtub) {
          global.SoundEngine.playLockedRattle();
          callbacks.onSubtitle && callbacks.onSubtitle('🛁 Entre na banheira primeiro antes de ligar o chuveiro!');
          return;
        }
        if (!state.powerOn || !state.breakers.bathroom) {
          global.SoundEngine.playLockedRattle();
          callbacks.onSubtitle && callbacks.onSubtitle('⚡ Chuveiro sem energia! Verifique o gerador e o disjuntor do banheiro.');
          return;
        }
      }
      state.showerOn = !state.showerOn;
      if (global.SoundEngine.setShowerWater) {
        global.SoundEngine.setShowerWater(state.showerOn);
      }
      global.SoundEngine.playSwitchClick();
      if (state.showerOn) {
        state.showerWashArms = Math.min(state.showerWashArms, 0.99);
        if (callbacks.onTakeShower) callbacks.onTakeShower();
        if (callbacks.onNoise) callbacks.onNoise(-3.0, 1.0, 3.0, 16);
      }
      callbacks.onSubtitle && callbacks.onSubtitle(
        state.showerOn
          ? '🚿 Chuveiro ligado (0.8W)! Use os botões de esfregar os braços [K] e limpar a cabeça [L].'
          : '🚿 Você desligou a ducha.'
      );
    };
    const showerInteractable = {
      getLabel: () => state.showerOn ? '🚿 Desligar Ducha da Banheira' : '🚿 Ligar Ducha da Banheira',
      onInteract: toggleShower
    };

    // Chrome bathtub filler spout (bica cromada) projecting over tub
    engine.addNode({
      pos: [showerX, 0.74, showerWallZ - 0.01],
      rot: [Math.PI * 0.5, 0, 0],
      mesh: engine.cylinder(0.032, 0.034, 0.022, 16),
      tex: 'chromePolished'
    });
    engine.addNode({
      pos: [showerX, 0.74, showerWallZ - 0.11],
      rot: [Math.PI * 0.5, 0, 0],
      mesh: engine.cylinder(0.017, 0.019, 0.19, 14),
      tex: 'chromePolished'
    });
    engine.addNode({
      pos: [showerX, 0.715, showerWallZ - 0.195],
      mesh: engine.cylinder(0.017, 0.015, 0.048, 14),
      tex: 'chromePolished'
    });

    // Wall-mounted Chrome Mixer Escutcheon + Hot/Cold Knobs + Central Shower Diverter
    box(showerX, 1.05, showerWallZ - 0.012, 0.28, 0.11, 0.022, 'chromePolished', {
      color: [0.98, 1.0, 1.0],
      interactable: showerInteractable
    });
    // Central shower control lever knob
    const showerMixerKnob = engine.addNode({
      pos: [showerX, 1.05, showerWallZ - 0.048],
      rot: [Math.PI * 0.5, 0, 0],
      mesh: engine.cylinder(0.026, 0.028, 0.056, 18),
      tex: 'chromePolished',
      dynamic: true,
      interactable: showerInteractable
    });
    // Left (Hot - red ring) & Right (Cold - blue ring) rotary knobs
    [-0.095, 0.095].forEach((kx, idx) => {
      engine.addNode({
        pos: [showerX + kx, 1.05, showerWallZ - 0.042],
        rot: [Math.PI * 0.5, 0, 0],
        mesh: engine.cylinder(0.020, 0.022, 0.045, 16),
        tex: 'chromePolished',
        interactable: showerInteractable
      });
      engine.addNode({
        pos: [showerX + kx, 1.05, showerWallZ - 0.065],
        rot: [Math.PI * 0.5, 0, 0],
        mesh: engine.cylinder(0.008, 0.008, 0.006, 12),
        tex: 'lampGlow',
        color: idx === 0 ? [0.95, 0.25, 0.22] : [0.22, 0.62, 1.0],
        emissive: 0.25
      });
    });

    // Sleek Vertical Chrome Shower Riser Pipe + Wall Mounting Brackets
    engine.addNode({
      pos: [showerX, 1.68, showerWallZ - 0.045],
      mesh: engine.cylinder(0.014, 0.014, 1.24, 16),
      tex: 'chromePolished',
      color: [1.0, 1.0, 1.0]
    });
    [1.42, 2.22].forEach((by) => {
      engine.addNode({
        pos: [showerX, by, showerWallZ - 0.024],
        rot: [Math.PI * 0.5, 0, 0],
        mesh: engine.cylinder(0.016, 0.018, 0.052, 14),
        tex: 'chromePolished'
      });
    });

    // Overhead Horizontal Shower Arm extending out over the bathtub + Elbow Drop
    engine.addNode({
      pos: [showerX, 2.30, showerWallZ - 0.23],
      rot: [Math.PI * 0.5, 0, 0],
      mesh: engine.cylinder(0.014, 0.014, 0.39, 16),
      tex: 'chromePolished',
      color: [1.0, 1.0, 1.0]
    });
    engine.addNode({
      pos: [showerX, 2.26, showerWallZ - 0.42],
      mesh: engine.cylinder(0.014, 0.016, 0.08, 16),
      tex: 'chromePolished',
      color: [1.0, 1.0, 1.0]
    });

    // Wide Realistic 3D Circular Rain Showerhead (Ducha Redonda Cromada) + Nozzle Plate
    const rainHeadPos = [showerX, 2.21, showerWallZ - 0.42];
    const rainHeadDome = engine.lathe([
      [0.122, 0.000],
      [0.124, 0.016],
      [0.095, 0.032],
      [0.040, 0.044],
      [0.018, 0.052]
    ], 28);
    engine.addNode({
      pos: rainHeadPos,
      mesh: rainHeadDome,
      tex: 'chromePolished',
      color: [1.0, 1.0, 1.0],
      interactable: showerInteractable
    });
    // Nozzle disc on underside of rain showerhead
    engine.addNode({
      pos: [rainHeadPos[0], rainHeadPos[1] - 0.004, rainHeadPos[2]],
      mesh: engine.cylinder(0.118, 0.118, 0.008, 28),
      tex: 'showerNozzles',
      color: [0.95, 1.0, 1.0]
    });

    // Handheld Chrome Shower Wand (Duchinha Manual) on Bracket + Curved Flexible Hose
    const wandX = showerX - 0.22;
    engine.addNode({
      pos: [wandX, 1.44, showerWallZ - 0.035],
      rot: [Math.PI * 0.5, 0, 0],
      mesh: engine.cylinder(0.016, 0.018, 0.06, 12),
      tex: 'chromePolished'
    });
    engine.addNode({
      pos: [wandX, 1.46, showerWallZ - 0.072],
      rot: [0.22, 0, 0],
      mesh: engine.cylinder(0.014, 0.011, 0.17, 14),
      tex: 'chromePolished'
    });
    engine.addNode({
      pos: [wandX, 1.56, showerWallZ - 0.096],
      rot: [0.55, 0, 0],
      mesh: engine.cylinder(0.042, 0.022, 0.032, 18),
      tex: 'chromePolished'
    });
    // Segmented curved chrome hose hanging smoothly from mixer to handheld wand
    const hosePts = [
      [showerX - 0.06, 1.00, showerWallZ - 0.04],
      [showerX - 0.10, 0.84, showerWallZ - 0.07],
      [showerX - 0.17, 0.82, showerWallZ - 0.08],
      [wandX - 0.01,   0.98, showerWallZ - 0.07],
      [wandX,          1.22, showerWallZ - 0.068],
      [wandX,          1.38, showerWallZ - 0.065]
    ];
    for (let hi = 0; hi < hosePts.length - 1; hi++) {
      const a = hosePts[hi], b = hosePts[hi + 1];
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
      const segLen = Math.hypot(dx, dy, dz);
      const mid = [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5];
      const rotZ = -Math.atan2(dx, dy);
      engine.addNode({
        pos: mid,
        rot: [0, 0, rotZ],
        mesh: engine.cylinder(0.007, 0.007, segLen + 0.012, 10),
        tex: 'chromePolished',
        color: [0.88, 0.92, 0.92]
      });
    }

    // Wall-mounted Chrome/Glass Soap Caddy + Shampoo Bottles above bathtub
    box(-3.75, 1.24, showerWallZ - 0.07, 0.34, 0.022, 0.13, 'chromePolished', { color: [0.85, 0.96, 0.95] });
    engine.addNode({ pos: [-3.82, 1.34, showerWallZ - 0.07], mesh: engine.cylinder(0.026, 0.028, 0.17, 14), tex: 'porcelainGloss', color: [0.22, 0.25, 0.28] });
    engine.addNode({ pos: [-3.70, 1.32, showerWallZ - 0.07], mesh: engine.cylinder(0.024, 0.026, 0.14, 14), tex: 'porcelainGloss', color: [0.35, 0.62, 0.58] });

    // Animated 3D Falling Shower Water Streams (cone of shimmering spray jets from showerhead to tub!)
    const showerStreams = [];
    [
      { rTop: 0.095, rBot: 0.21, col: [0.85, 0.98, 1.0] },
      { rTop: 0.062, rBot: 0.13, col: [0.95, 1.0, 1.0] },
      { rTop: 0.028, rBot: 0.06, col: [1.0, 1.0, 1.0] }
    ].forEach((st) => {
      const sNode = engine.addNode({
        pos: [rainHeadPos[0], 1.15, rainHeadPos[2]],
        mesh: engine.cylinder(st.rTop, st.rBot, 2.08, 18, false),
        tex: 'waterStream',
        color: st.col,
        uvScale: [2, 3],
        emissive: 0.36,
        doubleSided: true,
        dynamic: true,
        visible: false
      });
      showerStreams.push(sNode);
    });

    // Sleek Black Pleated Shower Curtain cleanly in front of bathtub apron (z = 2.67 vs tub front lip z = 2.748 — zero clipping!)
    buildWindowWithCurtains({
      id: 'shower-curtain', name: 'Cortina do Box', axis: 'z',
      x: -3.55, z: 2.67, interiorSide: -1, width: 1.62, bottomY: 0.3, topY: 2.05, isShower: true, pullSide: -1, initialOpen: true
    });

    buildCeilingLamp('bath', -3.7, H - 0.18, 1.9, [0.96, 0.97, 1.0], 5.5, true);
    buildWallSwitch('sw_bath', 'Banheiro', ['bath'], { x: -2.01, y: 1.28, z: 1.15, axis: 'x', dir: -1 });

    // =========================================================================
    // 5. ESCRITÓRIO (OFFICE): x in [2.0, 6.4], z in [-4.8, -1.0]
    // =========================================================================
    box(4.2, -0.05, -2.9, 4.6, 0.1, 4.0, 'woodFloor', { uvScale: [3, 3] });
    box(4.2, H + 0.05, -2.9, 4.6, 0.1, 4.0, 'ceiling', { uvScale: [3, 3] });

    buildWall('z', -4.9, WT, 2.0, 6.4, 0, H, [], 'wallpaperDark');
    buildWall('z', -0.9, WT, 2.0, 6.4, 0, H, [], 'wallpaperDark');
    buildWall('x',  6.5, WT, -4.8, -1.0, 0, H, [
      { from: -3.55, to: -2.25, bottom: 0.85, top: 2.25 }
    ], 'wallpaperDark');

    buildWindowWithCurtains({
      id: 'office-win', name: 'Cortina do Escritório', axis: 'x',
      x: 6.45, z: -2.9, interiorSide: -1, width: 1.28, bottomY: 0.85, topY: 2.25, doubleCurtain: true, realExterior: true
    });

    // REALISTIC 3D EXECUTIVE OFFICE FURNITURE (Mahogany Desk w/ Sliding Battery Drawer, Swivel Leather Chair, CRT PC, Bookcase & 4 Green Alkaline Battery Packs!)
    const deskRoot = engine.addNode({ pos: [5.15, 0, -2.9] });
    // Sculpted desk pedestals, modesty back panel & chamfered mahogany tabletop
    box(0, 0.76, 0, 0.98, 0.055, 1.88, 'woodFurniture', { color: [0.92, 0.78, 0.68], parent: deskRoot });
    box(0, 0.795, 0, 0.72, 0.014, 0.46, 'metal', { color: [0.12, 0.13, 0.14], parent: deskRoot }); // Leather desk blotter pad
    box(0.42, 0.42, 0, 0.04, 0.68, 1.72, 'woodDark', { parent: deskRoot }); // Rear modesty panel
    box(-0.04, 0.37, -0.68, 0.84, 0.74, 0.48, 'woodDark', { parent: deskRoot }); // Left pedestal drawers
    box(-0.04, 0.37,  0.68, 0.84, 0.74, 0.48, 'woodDark', { parent: deskRoot }); // Right pedestal housing
    [-0.18, -0.52].forEach((dy, di) => {
      box(-0.465, 0.40 + dy * -0.45, -0.68, 0.025, 0.24, 0.44, 'doorTrim', { color: [0.85, 0.72, 0.58], parent: deskRoot });
      engine.addNode({ pos: [-0.49, 0.40 + dy * -0.45, -0.68], rot: [0, 0, Math.PI * 0.5], mesh: engine.cylinder(0.012, 0.012, 0.09, 10), tex: 'brassPolished' }, deskRoot);
    });
    engine.addCollider(4.62, 5.68, -3.86, -1.94, { minY: 0, maxY: 0.9, active: true });

    // Interactive Sliding Battery Desk Drawer (right pedestal top drawer -> holds 4 pairs of Green Alkaline 100W Batteries!)
    let officeBatDrawerOpen = false;
    let officeBatPairsRemaining = 4;
    const officeBatDrawerPivot = engine.addNode({ pos: [-0.04, 0.56, 0.68], dynamic: true }, deskRoot);
    const batDrawerInteract = {
      getLabel: () => officeBatDrawerOpen ? '🗄 Fechar Gaveta da Escrivaninha' : '🗄 Abrir Gaveta da Escrivaninha (Pilhas)',
      onInteract: () => {
        officeBatDrawerOpen = !officeBatDrawerOpen;
        global.SoundEngine.playDoorCreak(officeBatDrawerOpen, 'wood');
      }
    };
    box(-0.42, 0, 0, 0.025, 0.19, 0.44, 'doorTrim', { color: [0.88, 0.74, 0.60], parent: officeBatDrawerPivot, interactable: batDrawerInteract });
    engine.addNode({ pos: [-0.45, 0.01, 0], rot: [Math.PI * 0.5, 0, 0], mesh: engine.cylinder(0.010, 0.010, 0.12, 10), tex: 'brassPolished', interactable: batDrawerInteract }, officeBatDrawerPivot);
    box(0, -0.07, 0, 0.80, 0.03, 0.40, 'woodFurniture', { parent: officeBatDrawerPivot }); // Drawer floor tray
    box(0, -0.01, -0.20, 0.80, 0.12, 0.025, 'woodDark', { parent: officeBatDrawerPivot });
    box(0, -0.01,  0.20, 0.80, 0.12, 0.025, 'woodDark', { parent: officeBatDrawerPivot });

    // 4 Realistic 3D Pairs (8 AA cells in 4 blister packs) of Green Alkaline Batteries (100W each pair!)
    const officeBatteryPackNodes = [];
    for (let bi = 0; bi < 4; bi++) {
      const bx = -0.26 + (bi % 2) * 0.20;
      const bz = bi < 2 ? -0.09 : 0.09;
      const packRoot = engine.addNode({ pos: [bx, -0.025, bz] }, officeBatDrawerPivot);
      const batInteract = {
        getLabel: () => `🔋 Pegar Par de Pilhas Alcalinas Verdes (100W) — Restam ${officeBatPairsRemaining}`,
        onInteract: () => {
          if (!officeBatDrawerOpen || officeBatPairsRemaining <= 0) return;
          if (callbacks.onTakeBattery && !callbacks.onTakeBattery('green')) return;
          officeBatPairsRemaining--;
          packRoot.visible = false;
          packRoot.children.forEach((c) => { c.visible = false; });
        }
      };
      [-0.018, 0.018].forEach((dz) => {
        engine.addNode({ pos: [0, 0, dz], rot: [0, 0, Math.PI * 0.5], mesh: engine.cylinder(0.014, 0.014, 0.075, 12), tex: 'batteryGreen', interactable: batInteract }, packRoot);
        engine.addNode({ pos: [0.040, 0, dz], rot: [0, 0, Math.PI * 0.5], mesh: engine.cylinder(0.006, 0.006, 0.008, 10), tex: 'brassPolished' }, packRoot);
      });
      box(0, -0.016, 0, 0.09, 0.008, 0.068, 'cardboard', { color: [0.85, 0.90, 0.82], parent: packRoot, interactable: batInteract });
      officeBatteryPackNodes.push(packRoot);
    }

    // Ergonomic 3D Executive Swivel Leather Chair (x = 4.25, z = -2.9)
    const oChair = engine.addNode({ pos: [4.25, 0, -2.9], rot: [0, 0.25, 0] });
    engine.addNode({ pos: [0, 0.22, 0], mesh: engine.cylinder(0.028, 0.032, 0.42, 12), tex: 'chromePolished' }, oChair); // Piston
    for (let li = 0; li < 5; li++) {
      const ang = (li / 5) * Math.PI * 2;
      box(Math.cos(ang) * 0.16, 0.04, Math.sin(ang) * 0.16, 0.30, 0.035, 0.04, 'chromePolished', { rot: [0, -ang, 0], parent: oChair });
    }
    box(0, 0.45, 0, 0.54, 0.09, 0.52, 'clothesFabric', { color: [0.16, 0.15, 0.15], parent: oChair }); // Seat
    box(-0.24, 0.80, 0, 0.09, 0.64, 0.50, 'clothesFabric', { color: [0.18, 0.17, 0.17], rot: [0, 0, 0.12], parent: oChair }); // Backrest
    [-0.25, 0.25].forEach((az) => box(-0.02, 0.64, az, 0.38, 0.04, 0.06, 'metal', { color: [0.14, 0.14, 0.14], parent: oChair }));
    engine.addCollider(3.96, 4.56, -3.20, -2.60, { minY: 0, maxY: 1.0, active: true });

    // Desk Props: Rotary Phone, Widescreen PC Monitor + CPU Tower + Keyboard + Mouse (Windows 7!), Mug & Green Banker's Lamp!
    const phoneRoot = engine.addNode({ pos: [4.98, 0.80, -3.58], rot: [0, -0.35, 0] });
    const phoneInteract = {
      getLabel: () => '📞 Telefone Fixo (Ligar / Ouvir Linha)',
      onInteract: () => callbacks.onPhone && callbacks.onPhone()
    };
    box(0, 0.045, 0, 0.20, 0.09, 0.22, 'metal', { color: [0.18, 0.19, 0.20], parent: phoneRoot, interactable: phoneInteract });
    box(0, 0.11, -0.02, 0.06, 0.05, 0.24, 'metal', { color: [0.14, 0.15, 0.16], parent: phoneRoot, interactable: phoneInteract });
    engine.addNode({ pos: [0.02, 0.092, 0], rot: [0, 0, -0.35], mesh: engine.cylinder(0.042, 0.042, 0.015, 14), tex: 'whitePorcelain' }, phoneRoot);

    // Live Pixelated Retro Windows 7 Canvas-to-WebGL Monitor Screen Texture
    const pcGl = engine.gl;
    const pcTex = pcGl.createTexture();
    pcGl.bindTexture(pcGl.TEXTURE_2D, pcTex);
    pcGl.texParameteri(pcGl.TEXTURE_2D, pcGl.TEXTURE_MIN_FILTER, pcGl.NEAREST);
    pcGl.texParameteri(pcGl.TEXTURE_2D, pcGl.TEXTURE_MAG_FILTER, pcGl.NEAREST);
    pcGl.texParameteri(pcGl.TEXTURE_2D, pcGl.TEXTURE_WRAP_S, pcGl.CLAMP_TO_EDGE);
    pcGl.texParameteri(pcGl.TEXTURE_2D, pcGl.TEXTURE_WRAP_T, pcGl.CLAMP_TO_EDGE);
    engine.textures.pcScreen = pcTex;
    const pcCanvas = (typeof document !== 'undefined' && document.createElement) ? document.createElement('canvas') : null;
    if (pcCanvas) { pcCanvas.width = 160; pcCanvas.height = 100; }
    const pcCtx = pcCanvas && pcCanvas.getContext ? pcCanvas.getContext('2d') : null;
    if (pcCtx) pcCtx.imageSmoothingEnabled = false;
    let pcBootTimer = 0;
    let lastPcPhase = '';

    function redrawPCScreen(phase, prog) {
      if (!pcCtx || !pcCanvas) return;
      const w = pcCanvas.width, h = pcCanvas.height;
      if (phase === 'off') {
        pcCtx.fillStyle = '#06080a';
        pcCtx.fillRect(0, 0, w, h);
      } else if (phase === 'boot') {
        pcCtx.fillStyle = '#020408';
        pcCtx.fillRect(0, 0, w, h);
        const cx = Math.floor(w * 0.5), cy = Math.floor(h * 0.42);
        const orbCols = ['#f25022', '#7fba00', '#00a4ef', '#ffb900'];
        if (prog < 0.72) {
          const p = prog / 0.72;
          const angBase = p * Math.PI * 3.2;
          const rad = 14 * (1 - p * 0.55);
          orbCols.forEach((col, idx) => {
            const a = angBase + idx * (Math.PI * 0.5);
            const ox = Math.round(cx + Math.cos(a) * rad);
            const oy = Math.round(cy + Math.sin(a) * rad);
            pcCtx.fillStyle = col;
            pcCtx.fillRect(ox - 3, oy - 3, 6, 6);
          });
        } else {
          [[-9, -8, '#f25022'], [2, -7, '#7fba00'], [-10, 2, '#00a4ef'], [1, 3, '#ffb900']].forEach(([dx, dy, c]) => {
            pcCtx.fillStyle = c;
            pcCtx.fillRect(cx + dx, cy + dy, 8, 7);
          });
        }
        pcCtx.fillStyle = '#dcebfb';
        pcCtx.font = 'bold 9px monospace';
        pcCtx.textAlign = 'center';
        pcCtx.fillText('Windows 7', cx, Math.floor(h * 0.72));
        pcCtx.fillStyle = '#6f96bc';
        pcCtx.font = '7px monospace';
        pcCtx.fillText('Iniciando...', cx, Math.floor(h * 0.88));
        pcCtx.textAlign = 'left';
      } else {
        // Pixelated retro Windows 7 Harmony Aero desktop
        pcCtx.fillStyle = '#0c437c';
        pcCtx.fillRect(0, 0, w, h);
        pcCtx.fillStyle = '#1875bd';
        pcCtx.fillRect(14, 10, w - 28, h - 32);
        pcCtx.fillStyle = '#2597dc';
        pcCtx.fillRect(42, 22, w - 70, h - 52);
        // Pixel 4-pane logo
        [[70, 34, '#f25022'], [81, 35, '#7fba00'], [69, 44, '#00a4ef'], [80, 45, '#ffb900']].forEach(([px, py, col]) => {
          pcCtx.fillStyle = col;
          pcCtx.fillRect(px, py, 9, 8);
        });
        // Crisp Pixel Desktop Icons
        [
          { y: 8,  col: '#62bcff', txt: 'PC' },
          { y: 26, col: '#4dd47e', txt: 'Net' },
          { y: 44, col: '#ffd24a', txt: 'Min' },
          { y: 62, col: '#e288f5', txt: 'Snk' }
        ].forEach((ic) => {
          pcCtx.fillStyle = ic.col;
          pcCtx.fillRect(6, ic.y, 10, 9);
          pcCtx.fillStyle = '#ffffff';
          pcCtx.font = '7px monospace';
          pcCtx.fillText(ic.txt, 4, ic.y + 16);
        });
        // Pixel Superbar + Start Orb
        pcCtx.fillStyle = '#0a223b';
        pcCtx.fillRect(0, h - 14, w, 14);
        pcCtx.fillStyle = '#60b8ff';
        pcCtx.fillRect(0, h - 14, w, 1);
        pcCtx.fillStyle = '#2095f2';
        pcCtx.fillRect(3, h - 12, 10, 10);
        pcCtx.fillStyle = '#d8f0ff';
        pcCtx.font = '7px monospace';
        pcCtx.fillText('Win7  | Sem Rede', 18, h - 4);
      }
      pcGl.bindTexture(pcGl.TEXTURE_2D, pcTex);
      pcGl.texImage2D(pcGl.TEXTURE_2D, 0, pcGl.RGBA, pcGl.RGBA, pcGl.UNSIGNED_BYTE, pcCanvas);
    }
    redrawPCScreen('off', 0);

    const togglePC = (forceVal) => {
      const target = typeof forceVal === 'boolean' ? forceVal : !state.pcOn;
      if (target) {
        if (!state.powerOn || !state.breakers.appliances) {
          global.SoundEngine.playLockedRattle();
          callbacks.onSubtitle && callbacks.onSubtitle('⚡ PC sem energia! Verifique o gerador e o disjuntor de Eletrodomésticos.');
          return;
        }
        state.pcOn = true;
        state.pcBooting = true;
        pcBootTimer = 0.01;
        lastPcPhase = '';
        global.SoundEngine.playSwitchClick();
        callbacks.onSubtitle && callbacks.onSubtitle('🖥 Ligando CPU... Iniciando Windows 7 (Consumo: 1.5W). Clique no monitor para usar.');
      } else {
        state.pcOn = false;
        state.pcBooting = false;
        pcBootTimer = 0;
        lastPcPhase = 'off';
        redrawPCScreen('off', 0);
        global.SoundEngine.playSwitchClick();
        callbacks.onSubtitle && callbacks.onSubtitle('🖥 Computador desligado.');
      }
      applyPowerRules();
    };

    const monitorInteract = {
      getLabel: () => {
        if (!state.pcOn) return '🖥 Monitor (Desligado — Clique na CPU ao lado para ligar)';
        if (state.pcBooting) return '🖥 Iniciando Windows 7... Aguarde';
        return '🖥 Usar Windows 7 (Chrome Offline / Jogos)';
      },
      onInteract: () => {
        if (!state.pcOn) {
          global.SoundEngine.playLockedRattle();
          callbacks.onSubtitle && callbacks.onSubtitle('🖥 A tela está desligada. Clique no botão da CPU (torre ao lado) para ligar o Windows 7!');
          return;
        }
        if (state.pcBooting) {
          callbacks.onSubtitle && callbacks.onSubtitle('⏳ O Windows 7 está carregando a inicialização...');
          return;
        }
        callbacks.onPCInteract && callbacks.onPCInteract();
      }
    };

    const cpuInteract = {
      getLabel: () => state.pcOn ? '🔌 Desligar CPU do Escritório (1.5W)' : '🔌 Ligar CPU do Escritório (Windows 7 — 1.5W)',
      onInteract: () => togglePC()
    };

    // Widescreen LCD Monitor facing -X (toward leather chair)
    const monitorRoot = engine.addNode({ pos: [5.28, 0.79, -2.92] });
    box(0, 0.015, 0, 0.16, 0.02, 0.26, 'metal', { color: [0.11, 0.12, 0.14], parent: monitorRoot }); // Base stand
    box(0.03, 0.11, 0, 0.04, 0.18, 0.06, 'metal', { color: [0.13, 0.14, 0.16], parent: monitorRoot }); // Neck
    box(0, 0.25, 0, 0.035, 0.34, 0.56, 'metal', { color: [0.10, 0.11, 0.12], parent: monitorRoot, interactable: monitorInteract }); // LCD frame
    const pcScreenNode = box(-0.020, 0.25, 0, 0.008, 0.29, 0.51, 'pcScreen', {
      stretchUV: true,
      dynamic: true,
      emissive: 0.0,
      parent: monitorRoot,
      interactable: monitorInteract
    });
    const pcPowerLed = box(-0.019, 0.095, 0.23, 0.008, 0.010, 0.014, 'lampGlow', {
      color: [0.20, 0.75, 1.0],
      emissive: 0.0,
      dynamic: true,
      parent: monitorRoot
    });

    // Realistic 3D Desktop CPU Tower next to the Monitor + Glowing Power Button + DVD Drive!
    const cpuRoot = engine.addNode({ pos: [5.22, 0.79, -2.28] });
    box(0, 0.21, 0, 0.42, 0.42, 0.20, 'metal', { color: [0.11, 0.12, 0.14], parent: cpuRoot, interactable: cpuInteract });
    box(-0.212, 0.21, 0, 0.012, 0.39, 0.18, 'metal', { color: [0.17, 0.19, 0.22], parent: cpuRoot, interactable: cpuInteract }); // Front bezel
    box(-0.220, 0.34, 0, 0.006, 0.036, 0.14, 'metal', { color: [0.06, 0.07, 0.08], parent: cpuRoot }); // Optical drive
    box(-0.220, 0.10, 0, 0.006, 0.08, 0.14, 'metal', { color: [0.06, 0.07, 0.08], parent: cpuRoot }); // Intake grille
    const cpuLedNode = engine.addNode({
      pos: [-0.220, 0.24, -0.04], rot: [0, 0, Math.PI * 0.5],
      mesh: engine.cylinder(0.015, 0.015, 0.012, 14), tex: 'lampGlow',
      color: [0.22, 0.72, 1.0], emissive: 0.0, dynamic: true, interactable: cpuInteract
    }, cpuRoot);

    // Detailed 3D Keyboard + Keycaps + Mousepad + Mouse + Coffee Mug
    const kbRoot = engine.addNode({ pos: [4.88, 0.79, -2.92] });
    box(0, 0.012, 0, 0.16, 0.016, 0.44, 'metal', { color: [0.14, 0.15, 0.17], parent: kbRoot, interactable: monitorInteract });
    box(0, 0.022, 0, 0.12, 0.008, 0.40, 'metal', { color: [0.22, 0.24, 0.26], parent: kbRoot, interactable: monitorInteract });
    box(4.88, 0.792, -2.54, 0.22, 0.005, 0.20, 'clothesFabric', { color: [0.12, 0.18, 0.26] }); // Mousepad
    // Correctly oriented 3D Mouse (palm hump toward user at -X=4.86, buttons & scroll wheel pointing forward toward monitor +X=4.91!)
    box(4.875, 0.805, -2.54, 0.092, 0.022, 0.056, 'metal', { color: [0.16, 0.17, 0.19], interactable: monitorInteract });
    box(4.908, 0.816, -2.555, 0.032, 0.006, 0.022, 'metal', { color: [0.24, 0.26, 0.28], interactable: monitorInteract }); // Left click
    box(4.908, 0.816, -2.525, 0.032, 0.006, 0.022, 'metal', { color: [0.24, 0.26, 0.28], interactable: monitorInteract }); // Right click
    box(4.912, 0.819, -2.54,  0.015, 0.009, 0.008, 'chromePolished'); // Forward scroll wheel
    box(5.00,  0.796, -2.44,  0.14,  0.006, 0.007, 'metal', { color: [0.08, 0.09, 0.10], rot: [0, 0.65, 0] }); // Wire running forward to CPU
    engine.addNode({ pos: [4.86, 0.84, -3.32], mesh: engine.cylinder(0.042, 0.038, 0.09, 14), tex: 'porcelainGloss', color: [0.78, 0.22, 0.20] });

    // Classic Green Banker's Brass Desk Lamp
    engine.addNode({ pos: [5.32, 0.80, -3.55], mesh: engine.cylinder(0.075, 0.085, 0.03, 14), tex: 'brassPolished' });
    engine.addNode({ pos: [5.32, 0.98, -3.55], mesh: engine.cylinder(0.012, 0.014, 0.36, 10), tex: 'brassPolished' });
    box(5.26, 1.16, -3.55, 0.18, 0.09, 0.26, 'clothesFabric', { color: [0.12, 0.54, 0.28], emissive: 0.35, rot: [0, 0, 0.22] });

    // Realistic 3D Paneled Wooden Bookcase (Estante) with Crown Molding, Open Shelves, Varied Books & Boxes
    const shelfRoot = engine.addNode({ pos: [4.6, 0, -1.16] });
    box(0, 0.05, 0, 1.72, 0.10, 0.38, 'woodDark', { parent: shelfRoot }); // Plinth base
    box(0, 1.06, 0.165, 1.68, 2.02, 0.03, 'woodDark', { parent: shelfRoot }); // Rear backing board
    box(-0.82, 1.06, 0, 0.05, 2.02, 0.36, 'woodFurniture', { parent: shelfRoot }); // Left stile
    box( 0.82, 1.06, 0, 0.05, 2.02, 0.36, 'woodFurniture', { parent: shelfRoot }); // Right stile
    box(-0.02, 1.06, -0.01, 0.04, 1.98, 0.32, 'woodFurniture', { parent: shelfRoot }); // Center divider
    box(0, 2.11, -0.01, 1.76, 0.07, 0.41, 'woodDark', { parent: shelfRoot }); // Crown cornice
    [0.44, 0.94, 1.44, 1.96].forEach((sy, sIdx) => {
      box(0, sy, 0, 1.62, 0.036, 0.33, 'woodFurniture', { parent: shelfRoot });
      for (let bi = 0; bi < 8; bi++) {
        if (sIdx === 1 && bi === 6) continue; // Keep space for Industrial Flashlight on shelf 2!
        const bCol = [[0.55, 0.18, 0.18], [0.18, 0.34, 0.52], [0.22, 0.45, 0.28], [0.68, 0.52, 0.22], [0.36, 0.24, 0.42]][(bi + sIdx) % 5];
        const bh = 0.20 + ((bi * 5 + sIdx * 3) % 4) * 0.025;
        const bx = -0.68 + (bi < 4 ? bi * 0.145 : (0.76 + (bi - 4) * 0.145));
        box(bx, sy + bh * 0.5 + 0.018, -0.03, 0.052, bh, 0.22, 'bookCover', { color: bCol, parent: shelfRoot });
      }
      if (sIdx === 0) {
        box(0.42, sy + 0.14, -0.02, 0.34, 0.24, 0.24, 'cardboard', { color: [0.76, 0.68, 0.54], parent: shelfRoot });
      }
    });
    engine.addCollider(3.72, 5.48, -1.38, -0.94, { minY: 0, maxY: 2.2, active: true });

    // 3rd Type Flashlight (Lanterna Industrial Azul-Aço) on the Office Bookcase Shelf!
    const officeFlashMount = engine.addNode({ pos: [5.10, 0.98, -1.24], rot: [0, 0.4, 0], dynamic: true });
    let officeFlashPresent = true;
    const officeFlashModel = build3DFlashlight(officeFlashMount, {
      getLabel: () => '🔦 Pegar Lanterna Industrial (Tipo 3 - Longa Distância)',
      onInteract: () => {
        if (!officeFlashPresent) return;
        if (callbacks.onTakeIndustrialFlashlight && !callbacks.onTakeIndustrialFlashlight()) return;
        officeFlashPresent = false;
        const hideTree = (n) => { n.visible = false; n.children.forEach(hideTree); };
        hideTree(officeFlashModel.root);
      }
    });

    // Corkboard on North Wall
    box(4.2, 1.58, -4.78, 1.35, 0.92, 0.05, 'corkboard', {
      stretchUV: true,
      interactable: {
        getLabel: () => 'Ler Quadro de Avisos (Protocolo HGP)',
        onInteract: () => callbacks.onShowNote && callbacks.onShowNote(
          'QUADRO DE AVISOS — HOSPITAL GERAL DE URGÊNCIA',
          '1. A criatura odeia luz direta nos olhos — aponte a lanterna na cara dela se ela correr.\n2. Na sombra ela acelera muito. Sons altos e mais de 1 dia sem banho atraem o faro dela.\n3. Durma na cama ou no sofá durante o dia e explore à noite.'
        )
      }
    });

    const potinhoAsset = global.PotinhoAsset ? global.PotinhoAsset.createAsset(engine) : null;

    // Home-Style Oak Storage Chest ('Baú do Escritório') along Office North-West Wall!
    const chestRoot = engine.addNode({ pos: [2.85, 0, -4.42], dynamic: true });
    const chestToggleInteract = {
      getLabel: () => state.chestOpen ? '📦 Fechar Baú do Escritório' : '📦 Abrir Baú do Escritório',
      onInteract: () => {
        state.chestOpen = !state.chestOpen;
        global.SoundEngine.playDoorCreak(state.chestOpen, 'wood');
      }
    };
    const chestTrayInteract = {
      getLabel: () => '📦 Guardar Item da Mochila no Baú',
      onInteract: () => {
        if (!state.chestOpen) {
          state.chestOpen = true;
          global.SoundEngine.playDoorCreak(true, 'wood');
          return;
        }
        callbacks.onDepositChestItem && callbacks.onDepositChestItem();
      }
    };
    box(0, 0.04, 0, 0.88, 0.08, 0.48, 'woodDark', { parent: chestRoot });
    box(0, 0.10, 0, 0.84, 0.04, 0.44, 'woodFurniture', { parent: chestRoot, interactable: chestTrayInteract });
    box(0, 0.27, -0.22, 0.90, 0.36, 0.04, 'chestOak', { stretchUV: true, parent: chestRoot, interactable: chestToggleInteract });
    box(0, 0.27,  0.22, 0.90, 0.36, 0.04, 'chestOak', { stretchUV: true, parent: chestRoot, interactable: chestToggleInteract });
    box(-0.43, 0.27, 0, 0.04, 0.36, 0.48, 'chestOak', { stretchUV: true, parent: chestRoot, interactable: chestToggleInteract });
    box( 0.43, 0.27, 0, 0.04, 0.36, 0.48, 'chestOak', { stretchUV: true, parent: chestRoot, interactable: chestToggleInteract });
    const chestLidPivot = engine.addNode({ pos: [0, 0.45, -0.23] }, chestRoot);
    box(0, 0.03, 0.23, 0.94, 0.055, 0.52, 'chestOak', { stretchUV: true, parent: chestLidPivot, interactable: chestToggleInteract });
    box(0, 0.062, 0.23, 0.84, 0.015, 0.42, 'woodDark', { parent: chestLidPivot });
    box(0, 0.005, 0.485, 0.08, 0.06, 0.02, 'brassPolished', { parent: chestLidPivot });
    box(0, 0.36, 0.245, 0.10, 0.06, 0.02, 'brassPolished', { parent: chestRoot });
    [-0.455, 0.455].forEach((hx) => {
      box(hx, 0.30, 0, 0.02, 0.04, 0.14, 'brassPolished', { parent: chestRoot });
    });
    const chestFlashMount = engine.addNode({ pos: [-0.22, 0.155, -0.05], rot: [0, 0.42, 0] }, chestRoot);
    const chestFlashModel = build3DFlashlight(chestFlashMount, {
      getLabel: () => '🔦 Pegar Lanterna Tática 3D do Baú (Tipo 1)',
      onInteract: () => state.chestOpen && callbacks.onTakeFlashlightFromChest && callbacks.onTakeFlashlightFromChest(1)
    });
    const chestFlash2Mount = engine.addNode({ pos: [-0.22, 0.155, 0.11], rot: [0, -0.32, 0], scale: [0.85, 0.85, 0.85] }, chestRoot);
    const chestFlash2Model = build3DFlashlight(chestFlash2Mount, {
      getLabel: () => '🔦 Pegar Lanterna Militar Compacta do Baú (Tipo 2)',
      onInteract: () => state.chestOpen && callbacks.onTakeFlashlightFromChest && callbacks.onTakeFlashlightFromChest(2)
    });
    const chestPotinhoGroup = [];
    for (let pi = 0; pi < 3; pi++) {
      const pNode = engine.addNode({
        pos: [0.06 + pi * 0.11, 0.16, 0.04],
        mesh: potinhoAsset ? potinhoAsset.mesh : engine.cylinder(0.038, 0.034, 0.075, 12),
        tex: potinhoAsset ? potinhoAsset.tex : 'potinhoLabel',
        visible: false,
        interactable: {
          getLabel: () => '🥣 Pegar Potinho do Baú',
          onInteract: () => state.chestOpen && callbacks.onTakePotinhoFromChest && callbacks.onTakePotinhoFromChest()
        }
      }, chestRoot);
      chestPotinhoGroup.push(pNode);
    }
    const chestKeyNode = box(0.24, 0.14, -0.08, 0.08, 0.02, 0.14, 'brassPolished', {
      parent: chestRoot,
      visible: false,
      interactable: {
        getLabel: () => '🔑 Pegar Chave do Portão do Baú',
        onInteract: () => state.chestOpen && callbacks.onTakeKeyFromChest && callbacks.onTakeKeyFromChest()
      }
    });
    engine.addCollider(2.35, 3.35, -4.72, -4.12, { minY: 0, maxY: 0.7, active: true });

    // Realistic Steel Filing Cabinet rotated to face -X in exact same orientation as Office Desk (East wall x = 6.08, z = -4.28)!
    const cabRoot = engine.addNode({ pos: [6.08, 0, -4.28] });
    box(0.03, 0.68, 0, 0.54, 1.36, 0.58, 'metal', { color: [0.46, 0.50, 0.49], parent: cabRoot });
    box(0, 1.375, 0, 0.58, 0.03, 0.60, 'metal', { color: [0.38, 0.42, 0.41], parent: cabRoot });
    [0.20, 0.51, 0.82].forEach((dy) => {
      box(-0.245, dy, 0, 0.025, 0.27, 0.52, 'metal', { color: [0.54, 0.58, 0.57], parent: cabRoot });
      box(-0.262, dy + 0.02, 0, 0.015, 0.025, 0.12, 'chromePolished', { parent: cabRoot });
    });
    engine.addCollider(5.76, 6.38, -4.60, -3.96, { minY: 0, maxY: 1.45, active: true });
    const drawerMesh = engine.box(0.50, 0.28, 0.52, true);
    const drawerNode = engine.addNode({
      pos: [6.04, 1.14, -4.28],
      mesh: drawerMesh,
      tex: 'metal',
      dynamic: true,
      color: [0.68, 0.74, 0.72],
      interactable: {
        getLabel: () => state.drawerOpen ? '🗄 Fechar Gaveta do Arquivo' : '🗄 Abrir Gaveta do Arquivo',
        onInteract: () => {
          state.drawerOpen = !state.drawerOpen;
          global.SoundEngine.playDoorCreak(state.drawerOpen);
          callbacks.onSubtitle && callbacks.onSubtitle(
            state.drawerOpen ? 'Pasta confidencial: “Relatório Pacujá — Evacuação 4º Andar HGP”.' : 'Você fechou a gaveta.'
          );
        }
      }
    });
    box(-0.26, 0.02, 0, 0.018, 0.025, 0.12, 'chromePolished', { parent: drawerNode });

    buildCeilingLamp('office', 4.2, H - 0.18, -2.9, [0.95, 0.88, 0.68], 6.5, true);
    buildWallSwitch('sw_office', 'Escritório', ['office'], { x: 2.01, y: 1.28, z: -2.15, axis: 'x', dir: 1 });

    // =========================================================================
    // 6. COZINHA (KITCHEN): x in [2.0, 6.4], z in [-0.4, 3.0]
    // =========================================================================
    box(4.2, -0.05, 1.3, 4.6, 0.1, 3.6, 'tileKitchen', { uvScale: [3, 3] });
    box(4.2, H + 0.05, 1.3, 4.6, 0.1, 3.6, 'ceiling', { uvScale: [3, 3] });

    buildWall('z', -0.5, WT, 2.0, 6.4, 0, H, [], 'wallpaperRoom');
    buildWall('z',  3.1, WT, 2.0, 6.4, 0, H, [], 'wallpaperRoom');
    buildWall('x',  6.5, WT, -0.4, 3.0, 0, H, [
      { from: 1.05, to: 2.25, bottom: 0.95, top: 2.25 }
    ], 'wallpaperRoom');

    buildWindowWithCurtains({
      id: 'kitchen-win', name: 'Cortina da Cozinha', axis: 'x',
      x: 6.45, z: 1.65, interiorSide: -1, width: 1.18, bottomY: 0.95, topY: 2.25, pullSide: 1,
      hemBottomY: 1.05, realExterior: true
    });

    // 3D Kitchen Pantry Shelf ('Estante da Cozinha'), Clean Plate Stack & Realistic 3D Microwave [3.85, 0, -0.20]!
    const kShelfRoot = engine.addNode({ pos: [3.85, 0, -0.20] });
    box(0, 0.05, 0, 1.48, 0.10, 0.48, 'woodDark', { parent: kShelfRoot }); // Base plinth
    box(0, 0.96, -0.22, 1.44, 1.82, 0.03, 'woodDark', { parent: kShelfRoot }); // Backboard
    box(-0.71, 0.96, 0, 0.045, 1.82, 0.46, 'woodFurniture', { parent: kShelfRoot }); // Left stile
    box( 0.71, 0.96, 0, 0.045, 1.82, 0.46, 'woodFurniture', { parent: kShelfRoot }); // Right stile
    box(0, 1.89, 0, 1.52, 0.06, 0.50, 'woodDark', { parent: kShelfRoot }); // Crown cap
    box(0, 0.44, 0, 1.38, 0.72, 0.42, 'woodDark', { parent: kShelfRoot }); // Lower pantry cabinet
    [-0.34, 0.34].forEach((dx) => {
      box(dx, 0.44, 0.215, 0.62, 0.62, 0.02, 'doorTrim', { color: [0.88, 0.80, 0.72], parent: kShelfRoot });
      engine.addNode({ pos: [dx * 0.35, 0.52, 0.232], rot: [Math.PI * 0.5, 0, 0], mesh: engine.cylinder(0.012, 0.012, 0.022, 10), tex: 'brassPolished' }, kShelfRoot);
    });
    box(0, 0.88, 0.01, 1.44, 0.045, 0.48, 'woodFurniture', { parent: kShelfRoot }); // Counter shelf (y = 0.90)
    box(0, 1.42, 0, 1.38, 0.036, 0.40, 'woodFurniture', { parent: kShelfRoot }); // Upper shelf
    // Upper shelf ceramic jars & spice containers
    [-0.45, -0.28, 0.26, 0.44].forEach((jx, ji) => {
      engine.addNode({ pos: [jx, 1.52, 0.02], mesh: engine.cylinder(0.048, 0.048, 0.14, 14), tex: 'porcelainGloss', color: ji % 2 === 0 ? [0.82, 0.88, 0.84] : [0.72, 0.44, 0.34] }, kShelfRoot);
    });
    engine.addCollider(3.08, 4.62, -0.46, 0.08, { minY: 0, maxY: 1.95, active: true });

    // Dynamic Canvas Digital LED Display for the 3D Microwave
    const mwGl = engine.gl;
    const mwTex = mwGl.createTexture();
    mwGl.bindTexture(mwGl.TEXTURE_2D, mwTex);
    mwGl.texParameteri(mwGl.TEXTURE_2D, mwGl.TEXTURE_MIN_FILTER, mwGl.NEAREST);
    mwGl.texParameteri(mwGl.TEXTURE_2D, mwGl.TEXTURE_MAG_FILTER, mwGl.NEAREST);
    mwGl.texParameteri(mwGl.TEXTURE_2D, mwGl.TEXTURE_WRAP_S, mwGl.CLAMP_TO_EDGE);
    mwGl.texParameteri(mwGl.TEXTURE_2D, mwGl.TEXTURE_WRAP_T, mwGl.CLAMP_TO_EDGE);
    engine.textures.mwLedScreen = mwTex;
    const mwCanvas = (typeof document !== 'undefined' && document.createElement) ? document.createElement('canvas') : null;
    if (mwCanvas) { mwCanvas.width = 128; mwCanvas.height = 64; }
    const mwCtx = mwCanvas && mwCanvas.getContext ? mwCanvas.getContext('2d') : null;
    function redrawMWDisplay(secLeft) {
      if (!mwCtx || !mwCanvas) return;
      mwCtx.fillStyle = '#07120c';
      mwCtx.fillRect(0, 0, 128, 64);
      mwCtx.strokeStyle = '#1f4f38';
      mwCtx.lineWidth = 3;
      mwCtx.strokeRect(2, 2, 124, 60);
      mwCtx.textAlign = 'center';
      if (state.microwaveOn) {
        const s = Math.max(0, Math.ceil(secLeft));
        mwCtx.fillStyle = '#48ff94';
        mwCtx.font = 'bold 28px monospace';
        mwCtx.fillText(`00:0${s}`, 64, 38);
        mwCtx.font = 'bold 11px monospace';
        mwCtx.fillText('AQUECENDO', 64, 54);
      } else if (state.mwPlate === 'hot') {
        mwCtx.fillStyle = '#ffbf48';
        mwCtx.font = 'bold 20px monospace';
        mwCtx.fillText('PRONTO!', 64, 36);
        mwCtx.font = '10px monospace';
        mwCtx.fillText('PEGUE O PRATO', 64, 53);
      } else {
        mwCtx.fillStyle = '#4ea87b';
        mwCtx.font = 'bold 22px monospace';
        mwCtx.fillText('--:--', 64, 38);
        mwCtx.font = '10px monospace';
        mwCtx.fillText('MICRO-ONDAS', 64, 54);
      }
      mwCtx.textAlign = 'left';
      mwGl.bindTexture(mwGl.TEXTURE_2D, mwTex);
      mwGl.texImage2D(mwGl.TEXTURE_2D, 0, mwGl.RGBA, mwGl.RGBA, mwGl.UNSIGNED_BYTE, mwCanvas);
    }

    // Realistic 3D Stainless-Steel & Smoked-Glass Microwave on Kitchen Estante [-0.22, 0.905, 0.03]
    const mwRoot = engine.addNode({ pos: [-0.22, 0.905, 0.03] }, kShelfRoot);
    const mwInteract = {
      getLabel: () => {
        if (state.microwaveOn) return `🍲 Micro-ondas aquecendo... (${Math.ceil(state.microwaveTimer)}s)`;
        if (state.mwPlate === 'hot' && !state.heldPlate) return '🍽 Pegar Prato com Comida Quente do Micro-ondas';
        if (state.heldPlate === 'raw' && !state.mwPlate) return '🍲 Colocar Prato no Micro-ondas e Esquentar (7s • 1.2W)';
        if (state.heldPlate === 'clean' || state.tablePlate === 'clean') return '🍲 Micro-ondas (Coloque comida do potinho no prato antes!)';
        return state.microwaveDoorOpen ? '🚪 Fechar Porta do Micro-ondas' : '🚪 Abrir Porta do Micro-ondas';
      },
      onInteract: () => {
        if (state.microwaveOn) return;
        if (state.mwPlate === 'hot') {
          if (state.heldPlate) {
            global.SoundEngine.playLockedRattle();
            callbacks.onSubtitle && callbacks.onSubtitle('Suas mãos já estão segurando um prato! Coloque-o na mesa/pia antes.');
            return;
          }
          state.mwPlate = null;
          state.heldPlate = 'hot';
          state.microwaveDoorOpen = false;
          syncAllPlates();
          redrawMWDisplay(0);
          global.SoundEngine.playSwitchClick();
          callbacks.onSubtitle && callbacks.onSubtitle('🔥 Pegou o prato com comida bem quente! Leve e coloque na mesa da cozinha para comer.');
          return;
        }
        if (state.heldPlate === 'raw' && !state.mwPlate) {
          if (!state.powerOn || !state.breakers.appliances) {
            global.SoundEngine.playLockedRattle();
            callbacks.onSubtitle && callbacks.onSubtitle('⚡ Micro-ondas sem energia! Verifique o gerador e o disjuntor de Eletrodomésticos.');
            return;
          }
          state.heldPlate = null;
          state.mwPlate = 'cooking';
          state.microwaveDoorOpen = false;
          state.microwaveOn = true;
          state.microwaveTimer = 7.0;
          syncAllPlates();
          redrawMWDisplay(7.0);
          global.SoundEngine.playSwitchClick();
          callbacks.onSubtitle && callbacks.onSubtitle('⏳ Porta fechada — esquentando comida no micro-ondas por 7 segundos (1.2W)...');
          return;
        }
        // Toggle microwave door open/closed smoothly!
        state.microwaveDoorOpen = !state.microwaveDoorOpen;
        if (global.SoundEngine.playFridgeDoor) global.SoundEngine.playFridgeDoor(state.microwaveDoorOpen);
        else global.SoundEngine.playSwitchClick();
        callbacks.onSubtitle && callbacks.onSubtitle(
          state.microwaveDoorOpen
            ? '🚪 Porta do micro-ondas aberta. Pegue um prato com comida para esquentar aqui!'
            : '🚪 Porta do micro-ondas fechada.'
        );
      }
    };
    state.microwaveDoorOpen = false;
    let mwDoorAngle = 0;
    let mwDoorPivot = null;
    if (global.PropsFactory && global.PropsFactory.attachMicrowave) {
      const mwBuilt = global.PropsFactory.attachMicrowave(engine, mwRoot, mwInteract);
      mwDoorPivot = mwBuilt.doorPivot;
      // Realistic hollow 5-walled white-enamel microwave interior cavity (back, left, right, floor, ceiling + waveguide cover)
      box(-0.055, 0.162, -0.152, 0.40, 0.26, 0.014, 'whitePorcelain', { color: [0.84, 0.85, 0.86], parent: mwRoot, interactable: mwInteract }); // Back wall
      box(-0.252, 0.162, -0.012, 0.014, 0.26, 0.285, 'whitePorcelain', { color: [0.82, 0.83, 0.85], parent: mwRoot, interactable: mwInteract }); // Left wall
      box( 0.142, 0.162, -0.012, 0.016, 0.26, 0.285, 'whitePorcelain', { color: [0.82, 0.83, 0.85], parent: mwRoot, interactable: mwInteract }); // Right wall
      box( 0.132, 0.168,  0.005, 0.006, 0.095, 0.075, 'metal', { color: [0.46, 0.48, 0.50], parent: mwRoot, interactable: mwInteract }); // Mica waveguide cover
      box(-0.055, 0.032, -0.012, 0.40, 0.014, 0.285, 'whitePorcelain', { color: [0.80, 0.82, 0.84], parent: mwRoot, interactable: mwInteract }); // Floor
      box(-0.055, 0.292, -0.012, 0.40, 0.014, 0.285, 'whitePorcelain', { color: [0.82, 0.84, 0.86], parent: mwRoot, interactable: mwInteract }); // Ceiling
      // Crisp 4-sided front cavity bezel trim (hides any jagged triangle cut seam around the opening!)
      box(-0.055, 0.020,  0.138, 0.435, 0.036, 0.026, 'whitePorcelain', { color: [0.86, 0.86, 0.84], parent: mwRoot, interactable: mwInteract }); // Bottom lip
      box(-0.055, 0.305,  0.138, 0.435, 0.036, 0.026, 'whitePorcelain', { color: [0.86, 0.86, 0.84], parent: mwRoot, interactable: mwInteract }); // Top lip
      box(-0.264, 0.162,  0.138, 0.026, 0.310, 0.026, 'whitePorcelain', { color: [0.86, 0.86, 0.84], parent: mwRoot, interactable: mwInteract }); // Left lip
      box( 0.154, 0.162,  0.138, 0.028, 0.310, 0.026, 'whitePorcelain', { color: [0.86, 0.86, 0.84], parent: mwRoot, interactable: mwInteract }); // Right latch bar
      // Clean solid inner door trim & dark screen backing attached to mwDoorPivot (straight edges, realistic door thickness!)
      box(0.210, -0.136, -0.004, 0.428, 0.024, 0.018, 'whitePorcelain', { color: [0.86, 0.86, 0.84], parent: mwDoorPivot, interactable: mwInteract }); // Door bottom edge
      box(0.210,  0.136, -0.004, 0.428, 0.024, 0.018, 'whitePorcelain', { color: [0.86, 0.86, 0.84], parent: mwDoorPivot, interactable: mwInteract }); // Door top edge
      box(0.008,  0.000, -0.004, 0.022, 0.296, 0.018, 'whitePorcelain', { color: [0.86, 0.86, 0.84], parent: mwDoorPivot, interactable: mwInteract }); // Door hinge edge
      box(0.415,  0.000, -0.004, 0.026, 0.296, 0.018, 'whitePorcelain', { color: [0.86, 0.86, 0.84], parent: mwDoorPivot, interactable: mwInteract }); // Door latch edge
      box(0.210,  0.000, -0.012, 0.388, 0.248, 0.008, 'metal',          { color: [0.14, 0.15, 0.17], parent: mwDoorPivot, interactable: mwInteract }); // Inner RF mesh shield
      // Compact live LED timer fitted ULTRA-FLUSH right inside the small black LCD window on the right control panel!
      box(0.226, 0.264, 0.1465, 0.058, 0.023, 0.0018, 'mwLedScreen', { stretchUV: true, emissive: 0.90, parent: mwRoot, interactable: mwInteract });
    } else {
      box(0, 0.015, 0, 0.56, 0.025, 0.36, 'chromePolished', { color: [0.35, 0.38, 0.42], parent: mwRoot });
      box(0, 0.325, 0, 0.56, 0.025, 0.36, 'chromePolished', { color: [0.76, 0.80, 0.84], parent: mwRoot });
      box(-0.265, 0.17, 0, 0.03, 0.29, 0.36, 'chromePolished', { color: [0.74, 0.78, 0.82], parent: mwRoot });
      box(0, 0.17, -0.165, 0.56, 0.29, 0.03, 'metal', { color: [0.22, 0.24, 0.26], parent: mwRoot });
      box(0.185, 0.17, 0.02, 0.17, 0.29, 0.32, 'metal', { color: [0.11, 0.12, 0.14], parent: mwRoot, interactable: mwInteract });
      box(0.185, 0.245, 0.182, 0.125, 0.065, 0.008, 'mwLedScreen', { stretchUV: true, emissive: 0.85, parent: mwRoot, interactable: mwInteract });
      mwDoorPivot = engine.addNode({ pos: [-0.25, 0.17, 0.175], dynamic: true }, mwRoot);
      box(0.17, 0, 0, 0.34, 0.26, 0.018, 'metal', { color: [0.12, 0.13, 0.15], parent: mwDoorPivot, interactable: mwInteract });
    }
    // Warm Cavity Bulb & Point Light inside Microwave
    const mwBulb = box(-0.08, 0.285, 0, 0.08, 0.015, 0.08, 'lampGlow', { color: [1.0, 0.75, 0.35], emissive: 0.0, dynamic: true, parent: mwRoot });
    const mwLight = engine.addLight([3.55, 1.08, -0.17], [1.0, 0.72, 0.32], 2.2, false);
    // Spinning Glass Turntable + Plate Inside Microwave
    const mwTurntable = engine.addNode({ pos: [-0.08, 0.045, 0.02], dynamic: true }, mwRoot);
    engine.addNode({ pos: [0, 0, 0], mesh: engine.cylinder(0.115, 0.115, 0.010, 20), tex: 'chromePolished', color: [0.78, 0.92, 0.96] }, mwTurntable);
    const mwPlate = buildPlateModel(mwTurntable, mwInteract);
    mwPlate.root.pos[1] = 0.008;
    mwPlate.root.visible = false;
    redrawMWDisplay(0);
    // Outer & inner hollow walls of the fridge (facing West -X)
    box(6.22, 0.97, 0.18, 0.08, 1.94, 0.84, 'whitePorcelain', { color: [0.92, 0.96, 0.94] }); // Back outer
    box(6.16, 0.97, 0.18, 0.04, 1.78, 0.72, 'whitePorcelain', {
      color: [0.85, 0.95, 0.94],
      interactable: {
        getLabel: () => state.fridgeOpen ? 'Interior da Geladeira (Colocar Potinho)' : 'Interior da Geladeira',
        onInteract: () => {
          if (!state.fridgeOpen) return;
          callbacks.onPlacePotinhoInFridge && callbacks.onPlacePotinhoInFridge(-1);
        }
      }
    }); // Inner back liner
    box(5.85, 0.97, -0.21, 0.82, 1.94, 0.06, 'whitePorcelain', { color: [0.90, 0.94, 0.92] }); // Left wall (-Z)
    box(5.85, 0.97,  0.57, 0.82, 1.94, 0.06, 'whitePorcelain', { color: [0.90, 0.94, 0.92] }); // Right wall (+Z)
    box(5.85, 0.08,  0.18, 0.82, 0.16, 0.84, 'whitePorcelain', { color: [0.88, 0.92, 0.90] }); // Bottom floor
    box(5.85, 1.88,  0.18, 0.82, 0.12, 0.84, 'whitePorcelain', { color: [0.92, 0.96, 0.94] }); // Top roof

    // Crisper drawer at bottom of interior
    box(5.82, 0.27, 0.18, 0.64, 0.22, 0.68, 'whitePorcelain', { color: [0.68, 0.86, 0.84] });

    // Fridge Collider
    engine.addCollider(5.45, 6.28, -0.24, 0.60, { minY: 0, maxY: 2.0, active: true });

    // Fridge interior cold light (switches ON when door opens!)
    const fridgeBulb = box(5.80, 1.80, 0.18, 0.18, 0.03, 0.26, 'lampGlow', { emissive: 0.0, dynamic: true });
    const fridgeLight = engine.addLight([5.65, 1.32, 0.18], [0.78, 1.0, 0.96], 3.4, false);

    // 3 Interior 3D Shelves + Store-back interaction
    const shelfHeights = [1.44, 1.02, 0.60];
    shelfHeights.forEach((sy, sIdx) => {
      box(5.83, sy, 0.18, 0.68, 0.025, 0.72, 'whitePorcelain', {
        color: [0.78, 0.92, 0.90],
        interactable: {
          getLabel: () => 'Prateleira da Geladeira (Colocar Potinho)',
          onInteract: () => {
            if (!state.fridgeOpen) return;
            callbacks.onPlacePotinhoInFridge && callbacks.onPlacePotinhoInFridge(sIdx);
          }
        }
      });
      // Metallic front shelf lip
      box(5.49, sy, 0.18, 0.02, 0.03, 0.72, 'metal', { color: [0.82, 0.88, 0.86] });
    });

    // 6 Individual 3D Potinhos ("Sabores — Extrato de Alma 300g") inside the deep fridge
    const potinhoPositions = [
      [5.72, 1.455, 0.02], [5.78, 1.455, 0.34],
      [5.74, 1.035, 0.00], [5.70, 1.035, 0.35],
      [5.72, 0.615, 0.03], [5.78, 0.615, 0.33]
    ];
    potinhoPositions.forEach((pPos, idx) => {
      const slot = { id: idx, shelf: Math.floor(idx / 2), present: true, node: null };
      if (potinhoAsset) {
        slot.node = potinhoAsset.spawnPotinho(pPos, {
          getLabel: () => 'Pegar Potinho "Sabores" (Extrato de Alma 300g)',
          onInteract: () => {
            if (!state.fridgeOpen || !slot.present) return;
            if (callbacks.onTakePotinho && callbacks.onTakePotinho(slot)) {
              slot.present = false;
              slot.node.visible = false;
            }
          }
        });
        if (slot.node) slot.node.dynamic = true;
      }
      state.potinhos.push(slot);
    });

    // Swinging 3D Fridge Door + Handle + Inner Door Racks
    const fridgePivot = engine.addNode({ pos: [5.42, 0, -0.22], dynamic: true });
    const fridgeDoorMesh = engine.box(0.06, 1.88, 0.80, true);
    engine.addNode({
      pos: [0, 0.97, 0.40],
      mesh: fridgeDoorMesh,
      tex: 'whitePorcelain',
      color: [0.92, 0.96, 0.94],
      interactable: {
        getLabel: () => {
          if (!state.powerOn || !state.breakers.appliances) return '🔒 Geladeira Sem Energia (Ligue gerador/disjuntor Eletro)';
          return state.fridgeOpen ? 'Fechar Geladeira' : 'Abrir Geladeira';
        },
        onInteract: () => {
          if (!state.fridgeOpen && (!state.powerOn || !state.breakers.appliances)) {
            global.SoundEngine.playLockedRattle();
            callbacks.onSubtitle && callbacks.onSubtitle('⚡ A geladeira tem trava magnética e só abre quando há energia (verifique gerador e disjuntor Eletrodomésticos)!');
            return;
          }
          state.fridgeOpen = !state.fridgeOpen;
          applyPowerRules();
          global.SoundEngine.playFridgeDoor(state.fridgeOpen);
          global.SoundEngine.setFreezerMotor(state.fridgeOpen && state.powerOn && state.breakers.appliances);
          const count = state.potinhos.filter((p) => p.present).length;
          callbacks.onSubtitle && callbacks.onSubtitle(
            state.fridgeOpen
              ? `Você abriu a geladeira (${count} potinho${count === 1 ? '' : 's'} "Sabores" lá dentro).`
              : 'Você fechou a geladeira.'
          );
        }
      }
    }, fridgePivot);
    // Exterior chrome handles & door divider seam
    box(-0.045, 1.46, 0.40, 0.03, 0.02, 0.80, 'metal', { color: [0.5, 0.56, 0.54], parent: fridgePivot });
    box(-0.055, 1.66, 0.70, 0.04, 0.24, 0.04, 'metal', { color: [0.78, 0.84, 0.82], parent: fridgePivot });
    box(-0.055, 1.05, 0.70, 0.04, 0.34, 0.04, 'metal', { color: [0.78, 0.84, 0.82], parent: fridgePivot });
    // Interior door racks mounted on inside (+X) of swinging door
    box(0.055, 1.15, 0.40, 0.07, 0.06, 0.68, 'whitePorcelain', { color: [0.75, 0.88, 0.86], parent: fridgePivot });
    box(0.055, 0.65, 0.40, 0.07, 0.06, 0.68, 'whitePorcelain', { color: [0.75, 0.88, 0.86], parent: fridgePivot });

    // Realistic 3D Kitchen Counter + Hollow Openable Under-Sink Cabinet + Stainless Steel Sink + Sprayer Faucet + Dish Rack!
    const kSinkRoot = engine.addNode({ pos: [6.02, 0, 2.15] });
    const kCabInteract = {
      getLabel: () => state.kitchenSinkCabOpen ? '🚪 Fechar Armário da Pia' : '🚪 Abrir Armário embaixo da Pia',
      onInteract: () => {
        state.kitchenSinkCabOpen = !state.kitchenSinkCabOpen;
        global.SoundEngine.playDoorCreak(state.kitchenSinkCabOpen, 'wood');
      }
    };
    // Hollow Under-Sink Cabinet carcass (floor, back, sides, interior shelf, cleaning bottles!)
    box(-0.04, 0.04, 0, 0.66, 0.08, 1.44, 'woodDark', { parent: kSinkRoot });
    box(0.0, 0.10, 0, 0.70, 0.03, 1.44, 'woodFurniture', { parent: kSinkRoot }); // Bottom interior floor
    box(0.34, 0.44, 0, 0.03, 0.74, 1.46, 'woodDark', { parent: kSinkRoot }); // Back wall
    box(0.0, 0.44, -0.71, 0.72, 0.74, 0.04, 'woodFurniture', { parent: kSinkRoot }); // South side wall
    box(0.0, 0.44,  0.71, 0.72, 0.74, 0.04, 'woodFurniture', { parent: kSinkRoot }); // North side wall
    box(0.02, 0.42, 0, 0.62, 0.028, 1.38, 'woodFurniture', { parent: kSinkRoot }); // Interior middle shelf
    // Interior cleaning bottles visible inside open under-sink cabinet
    engine.addNode({ pos: [-0.06, 0.21, -0.35], mesh: engine.cylinder(0.042, 0.046, 0.20, 12), tex: 'whitePorcelain', color: [0.22, 0.68, 0.88] }, kSinkRoot);
    engine.addNode({ pos: [ 0.04, 0.20, -0.18], mesh: engine.cylinder(0.038, 0.042, 0.18, 12), tex: 'whitePorcelain', color: [0.92, 0.85, 0.25] }, kSinkRoot);
    engine.addNode({ pos: [-0.02, 0.54,  0.34], mesh: engine.cylinder(0.036, 0.040, 0.19, 12), tex: 'whitePorcelain', color: [0.25, 0.78, 0.45] }, kSinkRoot);
    // Twin Swinging Under-Sink Cabinet Doors (hinged outward at -Z / +Z front corners)
    const kCabLeftPivot = engine.addNode({ pos: [-0.36, 0.44, -0.69], dynamic: true }, kSinkRoot);
    box(0, 0, 0.34, 0.024, 0.68, 0.66, 'doorTrim', { color: [0.88, 0.82, 0.74], parent: kCabLeftPivot, interactable: kCabInteract });
    engine.addNode({ pos: [-0.02, 0.14, 0.56], rot: [0, 0, Math.PI * 0.5], mesh: engine.cylinder(0.011, 0.011, 0.024, 10), tex: 'brassPolished', interactable: kCabInteract }, kCabLeftPivot);
    const kCabRightPivot = engine.addNode({ pos: [-0.36, 0.44, 0.69], dynamic: true }, kSinkRoot);
    box(0, 0, -0.34, 0.024, 0.68, 0.66, 'doorTrim', { color: [0.88, 0.82, 0.74], parent: kCabRightPivot, interactable: kCabInteract });
    engine.addNode({ pos: [-0.02, 0.14, -0.56], rot: [0, 0, Math.PI * 0.5], mesh: engine.cylinder(0.011, 0.011, 0.024, 10), tex: 'brassPolished', interactable: kCabInteract }, kCabRightPivot);
    // Granite/Stone Countertop surrounding open recessed sink bowl (x: -0.28..+0.24, z: -0.34..+0.34)
    box(0, 0.835, -0.54, 0.76, 0.055, 0.44, 'concrete', { color: [0.72, 0.76, 0.74], parent: kSinkRoot });
    box(0, 0.835,  0.54, 0.76, 0.055, 0.44, 'concrete', { color: [0.72, 0.76, 0.74], parent: kSinkRoot });
    box( 0.28, 0.835, 0, 0.20, 0.055, 0.64, 'concrete', { color: [0.72, 0.76, 0.74], parent: kSinkRoot });
    box(-0.29, 0.835, 0, 0.18, 0.055, 0.64, 'concrete', { color: [0.72, 0.76, 0.74], parent: kSinkRoot });
    box(0.35, 0.90, 0, 0.03, 0.10, 1.48, 'concrete', { color: [0.64, 0.68, 0.66], parent: kSinkRoot }); // Granite backsplash
    // Dish Rack ('Escorredor') with ONLY 3 Counted Ceramic Plates on South wing of Sink Countertop!
    const rackPlateNodes = [];
    const dishRackInteract = {
      getLabel: () => {
        if (state.heldPlate === 'clean' && state.rackPlatesLeft < 3) {
          return `🍽 Guardar Prato Limpo no Escorredor (${state.rackPlatesLeft}/3)`;
        }
        if (state.rackPlatesLeft <= 0) {
          return '🍽 Escorredor Vazio (0/3 pratos — Lave os sujos na pia!)';
        }
        return `🍽 Pegar Prato do Escorredor (Restam ${state.rackPlatesLeft}/3)`;
      },
      onInteract: () => {
        if (state.heldPlate === 'clean' && state.rackPlatesLeft < 3) {
          state.heldPlate = null;
          state.rackPlatesLeft++;
          syncAllPlates();
          global.SoundEngine.playSwitchClick();
          callbacks.onSubtitle && callbacks.onSubtitle(`🍽 Prato guardado no escorredor (${state.rackPlatesLeft}/3 pratos limpos).`);
          return;
        }
        if (state.heldPlate) {
          global.SoundEngine.playLockedRattle();
          callbacks.onSubtitle && callbacks.onSubtitle('Suas mãos já estão segurando um prato! Coloque na mesa, micro-ondas ou pia primeiro.');
          return;
        }
        if (state.rackPlatesLeft <= 0) {
          global.SoundEngine.playLockedRattle();
          callbacks.onSubtitle && callbacks.onSubtitle('🍽 O escorredor está vazio (0/3)! Só existem 3 pratos na casa — lave os pratos sujos na pia.');
          return;
        }
        state.rackPlatesLeft--;
        state.heldPlate = 'clean';
        syncAllPlates();
        global.SoundEngine.playSwitchClick();
        callbacks.onSubtitle && callbacks.onSubtitle(`🍽 Pegou 1 prato do escorredor (Restam ${state.rackPlatesLeft}/3 no escorredor). Leve para a mesa!`);
      }
    };
    box(-0.02, 0.87, 0.52, 0.34, 0.02, 0.32, 'chromePolished', { parent: kSinkRoot, interactable: dishRackInteract });
    [-0.08, 0, 0.08].forEach((pz) => {
      const rpNode = engine.addNode({
        pos: [-0.02, 0.94, 0.52 + pz],
        rot: [0, 0, Math.PI * 0.5],
        mesh: engine.cylinder(0.095, 0.095, 0.014, 16),
        tex: 'porcelainGloss',
        dynamic: true,
        interactable: dishRackInteract
      }, kSinkRoot);
      rackPlateNodes.push(rpNode);
    });
    // Hollow Stainless Steel Sink Basin walls & drain strainer
    box(0, 0.66, 0, 0.44, 0.025, 0.66, 'chromePolished', { color: [0.76, 0.80, 0.82], parent: kSinkRoot });
    box(-0.21, 0.75, 0, 0.02, 0.17, 0.66, 'chromePolished', { color: [0.72, 0.76, 0.78], parent: kSinkRoot });
    box( 0.21, 0.75, 0, 0.02, 0.17, 0.66, 'chromePolished', { color: [0.72, 0.76, 0.78], parent: kSinkRoot });
    box(0, 0.75, -0.32, 0.44, 0.17, 0.02, 'chromePolished', { color: [0.72, 0.76, 0.78], parent: kSinkRoot });
    box(0, 0.75,  0.32, 0.44, 0.17, 0.02, 'chromePolished', { color: [0.72, 0.76, 0.78], parent: kSinkRoot });
    engine.addNode({ pos: [0, 0.675, 0], mesh: engine.cylinder(0.036, 0.036, 0.008, 14), tex: 'metal', color: [0.18, 0.20, 0.22] }, kSinkRoot);
    // High-Arc Chrome Gooseneck Faucet + Twin Mixer Handles + Soap Dispenser
    const kSinkInteract = {
      getLabel: () => state.kitchenSinkOn ? '🚰 Fechar Torneira da Cozinha' : '🚰 Abrir Torneira da Pia (Cozinha)',
      onInteract: () => {
        state.kitchenSinkOn = !state.kitchenSinkOn;
        global.SoundEngine.setSinkWater(state.kitchenSinkOn);
        global.SoundEngine.playSwitchClick();
        callbacks.onSubtitle && callbacks.onSubtitle(state.kitchenSinkOn ? 'A água corre na pia da cozinha.' : 'Você fechou a torneira da cozinha.');
      }
    };
    engine.addNode({ pos: [0.25, 0.94, 0], mesh: engine.cylinder(0.016, 0.022, 0.16, 12), tex: 'chromePolished', interactable: kSinkInteract }, kSinkRoot);
    engine.addNode({ pos: [0.16, 1.03, 0], rot: [0, 0, Math.PI * 0.42], mesh: engine.cylinder(0.012, 0.014, 0.22, 12), tex: 'chromePolished', interactable: kSinkInteract }, kSinkRoot);
    engine.addNode({ pos: [0.06, 0.99, 0], mesh: engine.cylinder(0.015, 0.011, 0.06, 12), tex: 'chromePolished', interactable: kSinkInteract }, kSinkRoot);
    [-0.12, 0.12].forEach((hz) => {
      engine.addNode({ pos: [0.25, 0.88, hz], mesh: engine.cylinder(0.018, 0.020, 0.04, 10), tex: 'chromePolished', interactable: kSinkInteract }, kSinkRoot);
    });
    engine.addNode({ pos: [0.26, 0.91, -0.46], mesh: engine.cylinder(0.032, 0.034, 0.14, 12), tex: 'whitePorcelain', color: [0.42, 0.72, 0.65] }, kSinkRoot);
    const kitchenStream = engine.addNode({
      pos: [0.06, 0.82, 0],
      mesh: engine.cylinder(0.008, 0.012, 0.30, 10),
      tex: 'waterTex',
      color: [0.85, 0.96, 1.0],
      emissive: 0.22,
      dynamic: true,
      visible: false
    }, kSinkRoot);

    // Dirty Plate Placement & 3D Animated Dishwashing Sponge inside Kitchen Sink Basin!
    const sinkWashInteract = {
      getLabel: () => {
        if (state.sinkPlate === 'washing') return '🧽 Lavando o prato na pia...';
        if (state.heldPlate === 'dirty' && !state.sinkPlate) return '🧽 Colocar Prato Sujo na Pia e Lavar';
        return '🚰 Pia da Cozinha (Traga um prato sujo para lavar)';
      },
      onInteract: () => {
        if (state.heldPlate === 'dirty' && !state.sinkPlate) {
          state.heldPlate = null;
          state.sinkPlate = 'washing';
          state.plateWashTimer = 3.2;
          state.kitchenSinkOn = true;
          global.SoundEngine.setSinkWater(true);
          global.SoundEngine.playCurtainSwish();
          syncAllPlates();
          callbacks.onSubtitle && callbacks.onSubtitle('🧽 Lavando o prato com esponja e sabão na pia...');
        } else {
          callbacks.onSubtitle && callbacks.onSubtitle('Use um prato sujo após comer para lavar na pia.');
        }
      }
    };
    const sinkPlate = buildPlateModel(kSinkRoot, sinkWashInteract);
    sinkPlate.root.pos = [-0.02, 0.675, 0];
    sinkPlate.root.visible = false;
    // Interactive basin click pad when holding a dirty plate
    const sinkWashPad = box(-0.02, 0.72, 0, 0.32, 0.08, 0.42, 'chromePolished', {
      noDraw: true,
      dynamic: true,
      visible: false,
      parent: kSinkRoot,
      interactable: sinkWashInteract
    });
    // Animated 3D Scrubbing Hand + Yellow/Green Kitchen Sponge + Soap Suds
    const sinkSpongeNode = engine.addNode({ pos: [-0.02, 0.72, 0], dynamic: true, visible: false }, kSinkRoot);
    box(0, 0, 0, 0.085, 0.028, 0.056, 'clothesFabric', { color: [0.96, 0.86, 0.22], parent: sinkSpongeNode }); // Yellow sponge
    box(0, -0.015, 0, 0.085, 0.008, 0.056, 'clothesFabric', { color: [0.16, 0.56, 0.24], parent: sinkSpongeNode }); // Green abrasive pad
    box(-0.04, 0.025, 0, 0.065, 0.036, 0.055, 'whitePorcelain', { color: handCol, parent: sinkSpongeNode }); // Scrubbing hand
    engine.addNode({ pos: [0.02, 0.005, 0.02], mesh: engine.cylinder(0.038, 0.038, 0.014, 14), tex: 'porcelainGloss', color: [0.96, 1.0, 1.0], emissive: 0.22 }, sinkSpongeNode);

    engine.addCollider(5.64, 6.42, 1.40, 2.90, { minY: 0, maxY: 1.0, active: true });

    // Realistic 3D Kitchen Dining Table & Detailed Chairs (x = 3.65, z = 2.15)
    const tblRoot = engine.addNode({ pos: [3.65, 0, 2.15] });
    box(0, 0.755, 0, 1.24, 0.046, 0.86, 'woodFurniture', { parent: tblRoot });
    box(0, 0.780, 0, 1.18, 0.014, 0.80, 'doorTrim', { color: [0.95, 0.86, 0.76], parent: tblRoot });
    box(0, 0.70,  0.37, 1.08, 0.07, 0.03, 'woodDark', { parent: tblRoot });
    box(0, 0.70, -0.37, 1.08, 0.07, 0.03, 'woodDark', { parent: tblRoot });
    box(-0.54, 0.70, 0, 0.03, 0.07, 0.74, 'woodDark', { parent: tblRoot });
    box( 0.54, 0.70, 0, 0.03, 0.07, 0.74, 'woodDark', { parent: tblRoot });
    [[-0.53, -0.35], [0.53, -0.35], [-0.53, 0.35], [0.53, 0.35]].forEach(([lx, lz]) => {
      engine.addNode({ pos: [lx, 0.37, lz], mesh: engine.cylinder(0.036, 0.022, 0.74, 12), tex: 'woodDark' }, tblRoot);
    });
    box(0, 0.790, 0, 0.32, 0.008, 0.84, 'bedSheet', { color: [0.88, 0.84, 0.76], parent: tblRoot });
    engine.addNode({ pos: [0.28, 0.83, 0.14], mesh: engine.cylinder(0.042, 0.036, 0.085, 14), tex: 'porcelainGloss', color: [0.88, 0.76, 0.62] }, tblRoot);

    // Interactive Dinner Plate Slot on the Kitchen Table (Place -> Add Potinho -> Pick up to Heat -> Set Hot -> Eat -> Dirty!)
    const tablePlateInteract = {
      getLabel: () => {
        if (!state.tablePlate && state.heldPlate === 'clean') return '🍽 Colocar Prato Limpo na Mesa';
        if (!state.tablePlate && state.heldPlate === 'hot') return '🔥 Colocar Prato com Comida Quente na Mesa';
        if (state.tablePlate === 'clean' && !state.heldPlate) return '🥣 Colocar Comida do Potinho no Prato';
        if (state.tablePlate === 'raw' && !state.heldPlate) return '🍲 Pegar Prato com Comida para Esquentar no Micro-ondas';
        if (state.tablePlate === 'hot' && !state.heldPlate) return '🍽 Comer Refeição Quente (+2 ❤️ Vida / +55% Fome)';
        if (state.tablePlate === 'dirty' && !state.heldPlate) return '🧽 Pegar Prato Sujo para Lavar na Pia';
        return '🍽 Mesa da Cozinha';
      },
      onInteract: () => {
        if (!state.tablePlate && state.heldPlate === 'clean') {
          state.tablePlate = 'clean';
          state.heldPlate = null;
          syncAllPlates();
          global.SoundEngine.playSwitchClick();
          callbacks.onSubtitle && callbacks.onSubtitle('🍽 Prato limpo colocado na mesa! Agora coloque comida de um Potinho no prato.');
        } else if (state.tablePlate === 'clean' && !state.heldPlate) {
          if (callbacks.onPutPotinhoOnPlate && !callbacks.onPutPotinhoOnPlate()) return;
          state.tablePlate = 'raw';
          syncAllPlates();
          global.SoundEngine.playSwitchClick();
          callbacks.onSubtitle && callbacks.onSubtitle('🥣 Comida colocada no prato! Pegue o prato e leve ao micro-ondas para esquentar.');
        } else if (state.tablePlate === 'raw' && !state.heldPlate) {
          state.heldPlate = 'raw';
          state.tablePlate = null;
          syncAllPlates();
          global.SoundEngine.playSwitchClick();
          callbacks.onSubtitle && callbacks.onSubtitle('🍲 Prato na mão! Leve até o micro-ondas na estante da cozinha.');
        } else if (!state.tablePlate && state.heldPlate === 'hot') {
          state.tablePlate = 'hot';
          state.heldPlate = null;
          syncAllPlates();
          global.SoundEngine.playSwitchClick();
          callbacks.onSubtitle && callbacks.onSubtitle('🔥 Refeição quente servida na mesa! Clique no prato para comer.');
        } else if (state.tablePlate === 'hot' && !state.heldPlate) {
          state.tablePlate = 'dirty';
          syncAllPlates();
          global.SoundEngine.playSwitchClick();
          callbacks.onEatHotMeal && callbacks.onEatHotMeal();
          callbacks.onSubtitle && callbacks.onSubtitle('😋 Delicioso! Comida quente recuperou +2 ❤️ de vida! Agora leve o prato sujo para lavar na pia.');
        } else if (state.tablePlate === 'dirty' && !state.heldPlate) {
          state.heldPlate = 'dirty';
          state.tablePlate = null;
          syncAllPlates();
          global.SoundEngine.playSwitchClick();
          callbacks.onSubtitle && callbacks.onSubtitle('🧽 Prato sujo na mão! Clique dentro da pia da cozinha para lavar.');
        } else if (state.heldPlate && state.tablePlate) {
          global.SoundEngine.playLockedRattle();
          callbacks.onSubtitle && callbacks.onSubtitle('Já há um prato sobre a mesa! Recolha-o primeiro.');
        }
      }
    };
    const tablePlate = buildPlateModel(tblRoot, tablePlateInteract);
    tablePlate.root.pos = [0, 0.785, 0.14];
    tablePlate.root.visible = false;
    const tablePlatePad = box(0, 0.80, 0.14, 0.34, 0.06, 0.34, 'metal', {
      noDraw: true,
      dynamic: true,
      visible: false,
      parent: tblRoot,
      interactable: tablePlateInteract
    });

    function syncAllPlates() {
      // Update 3 physical plates standing in Dish Rack (decrements visually 3 -> 2 -> 1 -> 0!)
      for (let i = 0; i < rackPlateNodes.length; i++) {
        rackPlateNodes[i].visible = i < state.rackPlatesLeft;
      }

      engine.player.holdingPlate = !!state.heldPlate;
      if (state.heldPlate) {
        handPlate.setVisual(state.heldPlate);
      }

      tablePlate.root.visible = !!state.tablePlate;
      if (state.tablePlate) {
        tablePlate.setVisual(state.tablePlate);
      }
      tablePlatePad.visible = (!state.tablePlate && (state.heldPlate === 'clean' || state.heldPlate === 'hot'));

      mwPlate.root.visible = !!state.mwPlate;
      if (state.mwPlate) {
        mwPlate.setVisual(state.mwPlate === 'hot' ? 'hot' : 'raw');
      }

      sinkPlate.root.visible = !!state.sinkPlate;
      if (state.sinkPlate) {
        sinkPlate.setVisual(state.plateWashTimer > 1.2 ? 'dirty' : 'clean');
      }
      sinkWashPad.visible = (!state.sinkPlate && state.heldPlate === 'dirty');
      sinkSpongeNode.visible = (state.sinkPlate === 'washing');

      // Mirror summary label cleanly
      if (state.heldPlate) state.plateState = `held_${state.heldPlate}`;
      else if (state.mwPlate) state.plateState = state.mwPlate === 'hot' ? 'mw_hot' : 'mw_cooking';
      else if (state.sinkPlate) state.plateState = state.sinkPlate === 'washing' ? 'sink_washing' : 'sink_dirty';
      else if (state.tablePlate) state.plateState = `table_${state.tablePlate}`;
      else state.plateState = 'shelf';
    }
    syncAllPlates();

    engine.addCollider(3.00, 4.30, 1.70, 2.60, { minY: 0, maxY: 0.9, active: true });

    [
      { x: 2.95, z: 2.15, ry: Math.PI * 0.5 },
      { x: 4.35, z: 2.15, ry: -Math.PI * 0.5 }
    ].forEach((ch) => {
      const cr = engine.addNode({ pos: [ch.x, 0, ch.z], rot: [0, ch.ry, 0] });
      box(0, 0.45, 0, 0.44, 0.045, 0.44, 'woodFurniture', { parent: cr });
      box(0, 0.48, 0, 0.38, 0.030, 0.38, 'fabricSofa', { color: [0.52, 0.42, 0.34], parent: cr });
      [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].forEach(([lx, lz]) => {
        engine.addNode({ pos: [lx, 0.22, lz], mesh: engine.cylinder(0.020, 0.014, 0.44, 10), tex: 'woodDark' }, cr);
      });
      box(-0.18, 0.72, -0.18, 0.038, 0.50, 0.038, 'woodDark', { parent: cr });
      box( 0.18, 0.72, -0.18, 0.038, 0.50, 0.038, 'woodDark', { parent: cr });
      box(0, 0.95, -0.18, 0.42, 0.06, 0.04, 'woodFurniture', { parent: cr });
      [-0.08, 0, 0.08].forEach((sx) => {
        box(sx, 0.70, -0.18, 0.035, 0.42, 0.022, 'woodFurniture', { parent: cr });
      });
      engine.addCollider(ch.x - 0.24, ch.x + 0.24, ch.z - 0.24, ch.z + 0.24, { minY: 0, maxY: 1.0, active: true });
    });

    buildCeilingLamp('kitchen', 4.2, H - 0.18, 1.3, [1.0, 0.95, 0.86], 6.5, true);
    buildWallSwitch('sw_kitchen', 'Cozinha', ['kitchen'], { x: 2.01, y: 1.28, z: 2.05, axis: 'x', dir: 1 });

    // =========================================================================
    // 7. DESPENSA (STORAGE ROOM): x in [2.0, 5.0], z in [3.5, 6.0]
    // =========================================================================
    box(3.5, -0.05, 4.75, 3.2, 0.1, 2.7, 'woodFloor', { uvScale: [2, 2] });
    box(3.5, H + 0.05, 4.75, 3.2, 0.1, 2.7, 'ceiling', { uvScale: [2, 2] });

    buildWall('z', 3.4, WT, 2.0, 5.0, 0, H, [], 'concrete');
    buildWall('z', 6.1, WT, 2.0, 5.0, 0, H, [], 'concrete');
    buildWall('x', 5.1, WT, 3.5, 6.0, 0, H, [], 'concrete');

    // Metal Shelves + Boxes + Defense Shotgun
    box(4.62, 1.0, 4.75, 0.55, 2.0, 1.9, 'metal', { collide: true });
    box(4.6, 0.42, 4.2, 0.42, 0.35, 0.42, 'cardboard');
    box(4.6, 1.12, 5.1, 0.42, 0.35, 0.42, 'cardboard');
    box(2.55, 0.25, 5.6, 0.55, 0.5, 0.55, 'cardboard', { collide: true });
    // Defense Shotgun leaning in corner
    box(4.65, 0.65, 5.75, 0.08, 1.18, 0.12, 'woodDark', {
      rot: [0, 0, 0.16],
      interactable: {
        getLabel: () => 'Examinar Espingarda de Defesa',
        onInteract: () => callbacks.onShowNote && callbacks.onShowNote(
          'ESPINGARDA CALIBRE 12',
          'Carregada com 2 cartuchos.\nSó deve ser usada caso tenha certeza de que um Visitante entrou na casa.'
        )
      }
    });

    buildCeilingLamp('storage', 3.5, H - 0.18, 4.75, [0.9, 0.8, 0.55], 5.0, true);
    buildWallSwitch('sw_storage', 'Despensa', ['storage'], { x: 2.01, y: 1.28, z: 3.65, axis: 'x', dir: 1 });

    // =========================================================================
    // 8. PORÃO (BASEMENT): x in [-2.6, 2.6], z in [-2.4, 2.6], yFloor = -3.2
    // =========================================================================
    const BY = -3.2;
    const BH = 2.85;
    box(0, BY - 0.05, 0.1, 5.4, 0.1, 5.2, 'concrete', { uvScale: [4, 4] });
    // Basement Ceiling split cleanly around full open stair shaft [x: -0.54..0.54, z: -0.15..2.25]
    box(0, BY + BH + 0.05, 2.48, 5.4, 0.1, 0.46, 'concrete');
    box(0, BY + BH + 0.05, -1.32, 5.4, 0.1, 2.35, 'concrete');
    box(-1.62, BY + BH + 0.05, 1.05, 2.16, 0.1, 2.4, 'concrete');
    box( 1.62, BY + BH + 0.05, 1.05, 2.16, 0.1, 2.4, 'concrete');

    buildWall('z', -2.5, WT, -2.6, 2.6, BY, BH, [], 'concrete');
    buildWall('z',  2.7, WT, -2.6, 2.6, BY, BH, [], 'concrete');
    buildWall('x', -2.7, WT, -2.4, 2.6, BY, BH, [], 'concrete');
    buildWall('x',  2.7, WT, -2.4, 2.6, BY, BH, [], 'concrete');

    // Walkable 11-Step 3D Wooden Staircase descending smoothly from Hallway (z=2.15, y=0) into Basement (z=-0.05, y=-3.2)
    const stairSteps = 11;
    const stairBaseY = BY;
    const stairLenZ = 2.20;
    const stairRise = Math.abs(BY) / stairSteps;
    const stairRun = stairLenZ / stairSteps;
    // Inclined side stringer beams
    const stringerLen = Math.hypot(stairLenZ, Math.abs(BY));
    const stringerPitch = Math.atan2(Math.abs(BY), stairLenZ);
    [-0.48, 0.48].forEach((sx) => {
      box(sx, stairBaseY * 0.5 - 0.12, 1.05, 0.06, 0.18, stringerLen, 'woodDark', {
        rot: [-stringerPitch, 0, 0]
      });
    });
    // Interior-only Handrail posts & sloping banister strictly BELOW hallway floor (y <= -0.15 so ZERO pokes above trapdoor!)
    [
      { z: 0.02, stepY: -3.10 },
      { z: 0.74, stepY: -2.05 },
      { z: 1.44, stepY: -1.03 }
    ].forEach(({ z: pz, stepY }) => {
      box(0.47, stepY + 0.39, pz, 0.045, 0.78, 0.045, 'woodDark');
    });
    const railDz = 1.46, railDy = 2.12;
    const railLen = Math.hypot(railDz, railDy);
    const railPitch = Math.atan2(railDy, railDz);
    box(0.47, -1.26, 0.73, 0.055, 0.045, railLen, 'woodFurniture', {
      rot: [-railPitch, 0, 0]
    });
    for (let st = 0; st < stairSteps; st++) {
      const treadY = stairBaseY + (st + 0.85) * stairRise;
      const treadZ = -0.05 + (st + 0.5) * stairRun;
      box(0, treadY, treadZ, 0.94, 0.055, stairRun + 0.04, 'woodFurniture');
      // Riser board under each step
      box(0, treadY - stairRise * 0.45, treadZ + stairRun * 0.46, 0.92, stairRise, 0.025, 'woodDark');
    }

    // Basement Props: Boiler, Crates & 3D Wooden Storage Shelves with 12 Water Bottles + Food Storage!
    box(-1.95, BY + 0.9, -1.7, 0.9, 1.8, 0.9, 'metal', { collide: true });
    box( 1.85, BY + 0.4,  1.8, 0.8, 0.8, 0.8, 'cardboard', { collide: true });

    // Multi-tier Basement Storage Shelving Unit (East Wall x = 2.05, z in [-1.6 .. 0.6])
    const bShelfRoot = engine.addNode({ pos: [2.05, BY, -0.5], dynamic: true });
    [[-0.28, -1.0], [0.28, -1.0], [-0.28, 1.0], [0.28, 1.0]].forEach(([px, pz]) => {
      box(px, 1.02, pz, 0.06, 2.04, 0.06, 'woodDark', { parent: bShelfRoot });
    });
    [0.35, 0.98, 1.62].forEach((sy) => {
      box(0, sy, 0, 0.56, 0.04, 2.04, 'woodFurniture', { parent: bShelfRoot });
    });
    engine.addCollider(1.72, 2.38, -1.56, 0.56, { minY: BY, maxY: BY + 2.2, active: true });

    // 12 Realistic 3D Water Bottles ('Garrafa de Água 3D') arranged cleanly across upper & middle shelves!
    const waterBottleBodyMesh = engine.lathe([
      [0.036, 0.00], [0.040, 0.02], [0.040, 0.14], [0.022, 0.19], [0.015, 0.22], [0.015, 0.24]
    ], 14);
    const basementWaterBottles = [];
    for (let wi = 0; wi < 12; wi++) {
      const shelfY = wi < 6 ? 1.645 : 1.005;
      const wz = -0.78 + (wi % 6) * 0.30;
      const wx = wi % 2 === 0 ? -0.09 : 0.11;
      const wNode = engine.addNode({ pos: [wx, shelfY, wz] }, bShelfRoot);
      const waterInteract = {
        getLabel: () => '💧 Pegar Garrafa de Água (Hidratação)',
        onInteract: () => {
          if (!wNode.visible) return;
          if (callbacks.onTakeWaterBottle && !callbacks.onTakeWaterBottle()) return;
          wNode.visible = false;
          wNode.children.forEach((c) => { c.visible = false; });
        }
      };
      engine.addNode({ pos: [0, 0, 0], mesh: waterBottleBodyMesh, tex: 'waterBottleTex', color: [0.88, 0.96, 1.0], interactable: waterInteract }, wNode);
      engine.addNode({ pos: [0, 0.238, 0], mesh: engine.cylinder(0.017, 0.017, 0.022, 12), tex: 'batteryBlue', interactable: waterInteract }, wNode);
      basementWaterBottles.push(wNode);
    }

    // Lower Basement Food Storage Shelf (store & pick found foods / potinhos!)
    const basementFoodSlots = [];
    const bFoodTrayInteract = {
      getLabel: () => '🥪 Guardar / Gerenciar Comida na Prateleira do Porão',
      onInteract: () => callbacks.onBasementFoodInteract && callbacks.onBasementFoodInteract(-1)
    };
    box(0, 0.375, 0, 0.50, 0.02, 1.94, 'doorTrim', { color: [0.68, 0.58, 0.48], parent: bShelfRoot, interactable: bFoodTrayInteract });
    for (let fi = 0; fi < 6; fi++) {
      const fNode = engine.addNode({
        pos: [0, 0.41, -0.75 + fi * 0.30],
        mesh: potinhoAsset ? potinhoAsset.mesh : engine.cylinder(0.042, 0.038, 0.09, 12),
        tex: potinhoAsset ? potinhoAsset.tex : 'potinhoLabel',
        visible: false,
        interactable: {
          getLabel: () => '🍽 Pegar Comida Guardada da Prateleira do Porão',
          onInteract: () => callbacks.onBasementFoodInteract && callbacks.onBasementFoodInteract(fi)
        }
      }, bShelfRoot);
      basementFoodSlots.push(fNode);
    }

    buildCeilingLamp('basement', 0, BY + BH - 0.25, -0.5, [0.98, 0.92, 0.78], 6.5, true);
    buildWallSwitch('sw_basement', 'Porão', ['basement'], { x: 0.72, y: BY + 1.28, z: -2.39, axis: 'z', dir: 1 });

    // =========================================================================
    // Animation updater (doors, curtains, rug, trapdoor, fridge, drawer)
    // =========================================================================
    let timeAcc = 0;
    function update(dt) {
      timeAcc += dt;

      const nowMs = timeAcc * 1000;
      for (const upd of videoUpdaters) upd(nowMs);

      // Doors silky spring-damper physical swing + natural lever handle anticipation!
      const dDt = Math.min(0.035, dt);
      for (const d of state.doors) {
        if (d.delay > 0) {
          d.delay = Math.max(0, d.delay - dDt);
        } else {
          const diff = d.targetAngle - d.angle;
          const k = d.isFront ? 24.0 : 32.0;
          const damp = d.isFront ? 9.2 : 10.6;
          d.vel += (diff * k - d.vel * damp) * dDt;
          d.angle += d.vel * dDt;
          if (Math.abs(diff) < 0.002 && Math.abs(d.vel) < 0.01) {
            d.angle = d.targetAngle;
            d.vel = 0;
          }
        }
        d.pivot.rot[1] = d.angle;
        if (d.handleDip > 0.001) {
          d.handleDip = Math.max(0, d.handleDip - dt * 3.8);
          const dipRad = Math.sin(d.handleDip * Math.PI) * 0.52;
          for (const hp of d.handlePivots) {
            if (d.axis === 'z') {
              hp.node.rot[2] = -d.hingeSide * dipRad;
            } else {
              hp.node.rot[0] = d.hingeSide * dipRad;
            }
          }
        } else if (d.handlePivots && d.handlePivots.length) {
          for (const hp of d.handlePivots) {
            hp.node.rot[0] = 0;
            hp.node.rot[2] = 0;
          }
        }
      }

      // Curtains smooth slide + bunching scale + non-squashing sliding rings
      for (const c of state.curtains) {
        c.progress += (c.target - c.progress) * Math.min(1, dt * 8);
        for (const p of c.panels) {
          const offset = p.closedOffset + (p.openOffset - p.closedOffset) * c.progress;
          const sx = 1.0 - 0.72 * c.progress;
          p.node.scale[0] = sx;
          if (p.axis === 'z') {
            p.node.pos[0] = p.baseX + offset;
          } else {
            p.node.pos[2] = p.baseZ + offset;
          }
          if (p.rings) {
            for (const r of p.rings) {
              const rOff = offset + r.frac * p.panelW * 0.90 * sx;
              if (p.axis === 'z') {
                r.node.pos[0] = p.baseX + rOff;
              } else {
                r.node.pos[2] = p.baseZ + rOff;
              }
            }
          }
        }
      }

      // Rug & Trapdoor
      const targetRugX = state.rugMoved ? -1.15 : 0;
      hallwayRug.pos[0] += (targetRugX - hallwayRug.pos[0]) * Math.min(1, dt * 8);
      const targetTrapRot = state.trapdoorOpen ? -1.42 : 0;
      trapPivot.rot[0] += (targetTrapRot - trapPivot.rot[0]) * Math.min(1, dt * 8);

      // Front door & Bathroom door sliding deadbolts
      if (state.lockBolt) {
        const boltTarget = state.frontDoorLocked ? 0.47 : 0.35;
        state.lockBolt.pos[0] += (boltTarget - state.lockBolt.pos[0]) * Math.min(1, dt * 14);
      }
      if (state.bathroomLockBolt) {
        const bathBoltTarget = state.bathroomDoorLocked ? 0.44 : 0.32;
        state.bathroomLockBolt.pos[2] += (bathBoltTarget - state.bathroomLockBolt.pos[2]) * Math.min(1, dt * 14);
      }

      // Fridge, Office Chest Lid, Kitchen Under-Sink Doors, Breakers, Double Wardrobe Doors, Nightstand Drawer & Office Drawer
      const fTarget = state.fridgeOpen ? -1.55 : 0;
      fridgePivot.rot[1] += (fTarget - fridgePivot.rot[1]) * Math.min(1, dt * 9);
      const kCabTargetL = state.kitchenSinkCabOpen ? -1.45 : 0;
      const kCabTargetR = state.kitchenSinkCabOpen ?  1.45 : 0;
      kCabLeftPivot.rot[1]  += (kCabTargetL - kCabLeftPivot.rot[1])  * Math.min(1, dt * 8.5);
      kCabRightPivot.rot[1] += (kCabTargetR - kCabRightPivot.rot[1]) * Math.min(1, dt * 8.5);
      const chestTarget = state.chestOpen ? -1.28 : 0;
      chestLidPivot.rot[0] += (chestTarget - chestLidPivot.rot[0]) * Math.min(1, dt * 8.5);
      const bDoorTarget = state.breakerDoorOpen ? 1.82 : 0;
      breakerDoorPivot.rot[1] += (bDoorTarget - breakerDoorPivot.rot[1]) * Math.min(1, dt * 9);
      Object.keys(breakerLevers).forEach((bKey) => {
        const entry = breakerLevers[bKey];
        const isUp = !!state.breakers[bKey];
        const tgtY = entry.baseY + (isUp ? 0.012 : -0.014);
        entry.lever.pos[1] += (tgtY - entry.lever.pos[1]) * Math.min(1, dt * 14);
        entry.lever.color = isUp ? [0.25, 0.88, 0.42] : [0.92, 0.25, 0.22];
        entry.led.color = (isUp && state.powerOn) ? [0.2, 0.95, 0.45] : [0.92, 0.22, 0.18];
        entry.led.emissive = state.powerOn ? 0.75 : 0.1;
      });
      for (let si = 0; si < state.switches.length; si++) {
        const sw = state.switches[si];
        const isOn = sw.lightIds.some((lid) => state.lights[lid] && state.lights[lid].on);
        const targetAng = isOn ? -0.26 : 0.26;
        sw.lever.rot[0] += (targetAng - sw.lever.rot[0]) * Math.min(1, dt * 16);
        sw.pilotLed.emissive = (!isOn && state.powerOn) ? 0.55 : 0.0;
      }
      const wTargetL = state.wardrobeOpen ? -1.52 : 0;
      const wTargetR = state.wardrobeOpen ?  1.52 : 0;
      wardLeftPivot.rot[1]  += (wTargetL - wardLeftPivot.rot[1])  * Math.min(1, dt * 7.5);
      wardRightPivot.rot[1] += (wTargetR - wardRightPivot.rot[1]) * Math.min(1, dt * 7.5);
      const nsTargetZ = state.nightstandDrawerOpen ? 0.42 : 0.236;
      nsDrawerNode.pos[2] += (nsTargetZ - nsDrawerNode.pos[2]) * Math.min(1, dt * 10);
      const dTargetX = state.drawerOpen ? 5.72 : 6.04;
      drawerNode.pos[0] += (dTargetX - drawerNode.pos[0]) * Math.min(1, dt * 10);
      const obTargetX = officeBatDrawerOpen ? -0.42 : -0.04;
      officeBatDrawerPivot.pos[0] += (obTargetX - officeBatDrawerPivot.pos[0]) * Math.min(1, dt * 10);

      // Office PC Windows 7 boot & desktop status animation
      if (state.pcOn && state.powerOn && state.breakers.appliances) {
        pcScreenNode.emissive = 0.85;
        pcPowerLed.emissive = 0.95;
        cpuLedNode.emissive = 0.95;
        if (state.pcBooting) {
          pcBootTimer += dt;
          redrawPCScreen('boot', pcBootTimer / 2.4);
          if (pcBootTimer >= 2.4) {
            state.pcBooting = false;
            redrawPCScreen('desktop', 1);
            lastPcPhase = 'desktop';
          }
        } else if (lastPcPhase !== 'desktop') {
          redrawPCScreen('desktop', 1);
          lastPcPhase = 'desktop';
        }
      } else {
        pcScreenNode.emissive = 0.0;
        pcPowerLed.emissive = 0.0;
        cpuLedNode.emissive = 0.0;
        if (lastPcPhase !== 'off') {
          redrawPCScreen('off', 0);
          lastPcPhase = 'off';
        }
      }

      // Fluid Spring-Damper Pendulum Physics for the 6 Hanging Clothes inside the Wardrobe!
      const cDt = Math.min(0.035, dt);
      for (let i = 0; i < state.hangers.length; i++) {
        const hg = state.hangers[i];
        // Subtle organic ambient air draft when wardrobe doors are open
        const breezeZ = state.wardrobeOpen ? Math.sin(timeAcc * 1.45 + hg.phase) * 0.026 : 0;
        const breezeX = state.wardrobeOpen ? Math.cos(timeAcc * 1.15 + hg.phase * 1.3) * 0.020 : 0;
        const k = hg.freq * hg.freq;
        const damp = 1.65;
        // Soft neighbor coupling so touching one coat smoothly ripples adjacent hangers
        let neighborZ = 0;
        if (i > 0) neighborZ += (state.hangers[i - 1].angZ - hg.angZ) * 2.4;
        if (i < state.hangers.length - 1) neighborZ += (state.hangers[i + 1].angZ - hg.angZ) * 2.4;

        hg.velZ += (-k * (hg.angZ - breezeZ) + neighborZ - damp * hg.velZ) * cDt;
        hg.velX += (-k * (hg.angX - breezeX) - damp * hg.velX) * cDt;
        hg.angZ = Math.max(-0.42, Math.min(0.42, hg.angZ + hg.velZ * cDt));
        hg.angX = Math.max(-0.36, Math.min(0.36, hg.angX + hg.velX * cDt));
        hg.pivot.rot[2] = hg.angZ;
        hg.pivot.rot[0] = hg.angX;
      }

      // Fluid 15-Bone Skeletal Player Avatar Animation (Breathing, Head Pitch & Full Articulated Walk!)
      if (activeAvatar) {
        const bob = engine.bobPhase || 0;
        const walking = Math.abs(bob - lastAvatarBob) > 0.001;
        lastAvatarBob = bob;
        activeAvatar.update(dt, {
          mode: walking ? 'walk' : 'idle',
          phase: bob,
          lookPitch: (engine.player && typeof engine.player.pitch === 'number') ? engine.player.pitch : 0
        });
      }

      // Realistic Toilet Flush Swirling Vortex & Handle Animation
      if (state.toiletFlush.active) {
        state.toiletFlush.t += dt;
        const ft = state.toiletFlush.t;
        const dur = state.toiletFlush.duration;

        // Flush lever press & spring back + top button press
        if (ft < 0.55) {
          const p = Math.sin((ft / 0.55) * Math.PI);
          toiletLeverPivot.rot[2] = -0.52 * p;
          toiletFlushBtn.pos[1] = 0.868 - 0.010 * p;
        } else {
          toiletLeverPivot.rot[2] = 0;
          toiletFlushBtn.pos[1] = 0.868;
        }

        if (ft < 0.55) {
          // Phase 1: Rim water jets start & water swells up into spin
          const u = ft / 0.55;
          toiletRimWater.visible = true;
          toiletRimWater.rot[1] -= dt * 10;
          toiletVortex.visible = u > 0.25;
          toiletVortex.rot[1] -= dt * 13;
          toiletWater.pos[1] = 0.245 + 0.042 * u;
          const sc = 1.0 + 0.22 * u;
          toiletWater.scale[0] = sc;
          toiletWater.scale[2] = sc;
          toiletWater.rot[1] -= dt * (4 + 12 * u);
        } else if (ft < 1.95) {
          // Phase 2: Fast swirling suction vortex draining down into the trap!
          const u = (ft - 0.55) / 1.40;
          const ease = u * u * (3 - 2 * u);
          toiletRimWater.visible = u < 0.72;
          toiletRimWater.rot[1] -= dt * 12;
          toiletVortex.visible = true;
          toiletVortex.rot[1] -= dt * 17;
          toiletVortex.pos[1] = 0.165 - 0.025 * ease;
          toiletWater.pos[1] = 0.287 - 0.115 * ease;
          const sc = 1.22 - 0.66 * ease;
          toiletWater.scale[0] = sc;
          toiletWater.scale[2] = sc;
          toiletWater.rot[1] -= dt * (16 - 4 * u);
        } else if (ft < dur) {
          // Phase 3: Fresh water refilling smoothly back to resting level
          const u = (ft - 1.95) / (dur - 1.95);
          const ease = 1 - Math.pow(1 - u, 2);
          toiletRimWater.visible = false;
          toiletVortex.visible = false;
          toiletWater.pos[1] = 0.172 + (0.245 - 0.172) * ease;
          const sc = 0.56 + 0.44 * ease;
          toiletWater.scale[0] = sc;
          toiletWater.scale[2] = sc;
          toiletWater.rot[1] -= dt * (6 * (1 - u));
        } else {
          state.toiletFlush.active = false;
          toiletRimWater.visible = false;
          toiletVortex.visible = false;
          toiletLeverPivot.rot[2] = 0;
          toiletFlushBtn.pos[1] = 0.868;
          toiletWater.pos[1] = 0.245;
          toiletWater.scale[0] = 1.0;
          toiletWater.scale[2] = 1.0;
        }
      } else {
        // Calm idle shimmer on toilet bowl water
        toiletWater.rot[1] -= dt * 0.14;
      }

      // Realistic Shower Water Streams & Tub Splash Pool Animation
      const knobTargetRot = state.showerOn ? 0.65 : 0.0;
      showerMixerKnob.rot[1] += (knobTargetRot - showerMixerKnob.rot[1]) * Math.min(1, dt * 10);
      for (let si = 0; si < showerStreams.length; si++) {
        const sn = showerStreams[si];
        sn.visible = state.showerOn;
        if (state.showerOn) {
          sn.rot[1] += dt * (4.5 + si * 2.3) * (si % 2 === 0 ? 1 : -1);
          const pulse = 0.96 + 0.05 * Math.sin(timeAcc * 28 + si * 2.1);
          sn.scale[0] = pulse;
          sn.scale[2] = pulse;
          sn.pos[1] = 1.15 - ((timeAcc * 1.4 + si * 0.08) % 0.06);
        }
      }
      if (state.showerOn) {
        tubWater.visible = true;
        tubWater.pos[1] += (0.142 - tubWater.pos[1]) * Math.min(1, dt * 1.5);
        tubSplashDisc.visible = true;
        tubSplashDisc.pos[1] = tubWater.pos[1] + 0.018;
        tubSplashDisc.rot[1] += dt * 4.8;
        const sp = 0.94 + 0.09 * Math.sin(timeAcc * 18);
        tubSplashDisc.scale[0] = sp;
        tubSplashDisc.scale[2] = sp;
      } else if (tubWater.visible) {
        tubSplashDisc.visible = false;
        tubWater.pos[1] += (0.082 - tubWater.pos[1]) * Math.min(1, dt * 2.0);
        if (tubWater.pos[1] < 0.092) tubWater.visible = false;
      }

      // Realistic Sink Faucet Running Water Stream & Basin Fill Animation
      const sinkLeverTarget = state.sinkOn ? 0.45 : 0.0;
      sinkLeverPivot.rot[0] += (sinkLeverTarget - sinkLeverPivot.rot[0]) * Math.min(1, dt * 12);
      sinkStream.visible = state.sinkOn;
      if (state.sinkOn) {
        sinkStream.rot[1] += dt * 9.0;
        const sp = 0.92 + 0.10 * Math.sin(timeAcc * 34);
        sinkStream.scale[0] = sp;
        sinkStream.scale[2] = sp;
        sinkWater.visible = true;
        sinkWater.pos[1] += (0.915 - sinkWater.pos[1]) * Math.min(1, dt * 1.4);
        sinkWater.rot[1] += dt * 2.2;
        const fillSc = 0.62 + 0.36 * Math.max(0, (sinkWater.pos[1] - 0.865) / 0.05);
        sinkWater.scale[0] = fillSc;
        sinkWater.scale[2] = fillSc;
        sinkSplash.visible = true;
        sinkSplash.pos[1] = sinkWater.pos[1] + 0.008;
        sinkSplash.rot[1] -= dt * 6.5;
        const rp = 0.88 + 0.18 * Math.sin(timeAcc * 26);
        sinkSplash.scale[0] = rp;
        sinkSplash.scale[2] = rp;
      } else if (sinkWater.visible) {
        sinkSplash.visible = false;
        sinkWater.pos[1] += (0.860 - sinkWater.pos[1]) * Math.min(1, dt * 2.2);
        sinkWater.rot[1] += dt * 1.4;
        if (sinkWater.pos[1] < 0.866) sinkWater.visible = false;
      }

      // Kitchen Faucet Water Animation & 3D Dishwashing Sponge Animation
      kitchenStream.visible = state.kitchenSinkOn;
      if (state.kitchenSinkOn) {
        kitchenStream.rot[1] += dt * 8.5;
        const kp = 0.92 + 0.10 * Math.sin(timeAcc * 32);
        kitchenStream.scale[0] = kp;
        kitchenStream.scale[2] = kp;
      }

      if (state.sinkPlate === 'washing' && state.plateWashTimer > 0) {
        state.plateWashTimer = Math.max(0, state.plateWashTimer - dt);
        sinkSpongeNode.visible = true;
        sinkSpongeNode.pos[0] = -0.02 + Math.cos(timeAcc * 11) * 0.055;
        sinkSpongeNode.pos[1] = 0.715 + Math.abs(Math.sin(timeAcc * 11)) * 0.018;
        sinkSpongeNode.pos[2] = Math.sin(timeAcc * 11) * 0.055;
        sinkPlate.setVisual(state.plateWashTimer > 1.3 ? 'dirty' : 'clean');
        if (state.plateWashTimer <= 0) {
          state.sinkPlate = null;
          state.rackPlatesLeft = Math.min(3, state.rackPlatesLeft + 1);
          state.kitchenSinkOn = false;
          global.SoundEngine.setSinkWater(false);
          global.SoundEngine.playSwitchClick();
          syncAllPlates();
          callbacks.onSubtitle && callbacks.onSubtitle(`✨ Prato lavado e brilhando! Voltou para o escorredor (${state.rackPlatesLeft}/3).`);
        }
      }

      // Smooth 3D Microwave Door Swing + 7-Second Turntable & Countdown Timer
      const targetMwAngle = state.microwaveDoorOpen ? -1.72 : 0.0;
      mwDoorAngle += (targetMwAngle - mwDoorAngle) * Math.min(1, dt * 8.5);
      if (mwDoorPivot) mwDoorPivot.rot[1] = mwDoorAngle;

      if (state.microwaveOn && state.powerOn && state.breakers.appliances) {
        mwBulb.emissive = 0.95;
        mwLight.enabled = true;
        mwTurntable.rot[1] += dt * 2.4;
        const prevSec = Math.ceil(state.microwaveTimer);
        state.microwaveTimer = Math.max(0, state.microwaveTimer - dt);
        const curSec = Math.ceil(state.microwaveTimer);
        if (curSec !== prevSec) redrawMWDisplay(state.microwaveTimer);
        if (state.microwaveTimer <= 0) {
          state.microwaveOn = false;
          state.mwPlate = 'hot';
          state.microwaveDoorOpen = true;
          mwBulb.emissive = 0.0;
          mwLight.enabled = false;
          syncAllPlates();
          redrawMWDisplay(0);
          global.SoundEngine.playSwitchClick();
          callbacks.onSubtitle && callbacks.onSubtitle('🔔 DING! Comida pronta e quentinha no micro-ondas! Pegue e coloque na mesa.');
        }
      } else if (state.microwaveDoorOpen && state.powerOn && state.breakers.appliances) {
        mwBulb.emissive = 0.72;
        mwLight.enabled = true;
      } else {
        mwBulb.emissive = 0.0;
        mwLight.enabled = false;
      }

      // Subtle CRT TV flicker (only when house power is ON!)
      if (state.tvOn && state.powerOn) {
        state.tvLight.range = 4.6 + Math.sin(timeAcc * 22) * 0.22;
      }
    }

    // Master House Electrical & Circuit Breaker Power Controller
    function applyPowerRules() {
      const pOn = !!state.powerOn;
      Object.entries(state.lights).forEach(([lid, entry]) => {
        const brkOk = lid === 'bath'
          ? (state.breakers.lights && state.breakers.bathroom)
          : state.breakers.lights;
        const lit = pOn && entry.on && brkOk;
        if (entry.light) entry.light.enabled = lit;
        if (entry.bulb) entry.bulb.emissive = lit ? 0.92 : 0.0;
        if (entry.shade && entry.shade.emissive !== undefined) {
          const isFabricShade = (entry === state.lights.bedLamp || entry === state.lights.living);
          entry.shade.emissive = lit ? (isFabricShade ? 0.38 : 0.07) : 0.0;
        }
      });
      state.vanityGlobes.forEach((g) => {
        g.emissive = (pOn && state.breakers.lights && state.breakers.bathroom) ? 0.92 : 0.0;
      });

      const appOk = pOn && state.breakers.appliances;
      if (!appOk && state.fridgeOpen) {
        state.fridgeOpen = false;
        global.SoundEngine.playFridgeDoor(false);
        global.SoundEngine.setFreezerMotor(false);
      }
      if (!appOk && state.pcOn) {
        state.pcOn = false;
        state.pcBooting = false;
      }
      if (!appOk && state.microwaveOn) {
        state.microwaveOn = false;
        mwBulb.emissive = 0.0;
        mwLight.enabled = false;
        redrawMWDisplay(0);
      }
      if (!pOn || !state.breakers.bathroom) {
        if (state.showerOn) {
          state.showerOn = false;
          if (global.SoundEngine.setShowerWater) global.SoundEngine.setShowerWater(false);
        }
      }
      if (state.tvScreen && state.tvLight) {
        const tvLive = appOk && state.tvOn;
        if (!tvLive) {
          state.tvScreen.visible = true;
          state.tvScreen.tex = 'tvOff';
          state.tvScreen.emissive = 0.0;
          if (state.tvScreenFbo) state.tvScreenFbo.visible = false;
          state.tvLight.enabled = false;
        } else if (state.tvScreenFbo && state.tvScreenFbo.visible) {
          state.tvScreen.visible = false;
          state.tvLight.enabled = true;
        } else {
          state.tvScreen.visible = true;
          state.tvScreen.tex = 'tvAlert';
          state.tvScreen.emissive = 0.78;
          state.tvLight.enabled = true;
        }
      }
      fridgeLight.enabled = appOk && state.fridgeOpen;
      fridgeBulb.emissive = (appOk && state.fridgeOpen) ? 0.95 : 0.0;
      if (!appOk) {
        global.SoundEngine.setFreezerMotor(false);
      } else if (state.fridgeOpen) {
        global.SoundEngine.setFreezerMotor(true);
      }
    }

    function setPowerEnabled(on) {
      state.powerOn = !!on;
      applyPowerRules();
    }

    function toggleBreaker(key) {
      if (!(key in state.breakers)) return state.breakers[key];
      state.breakers[key] = !state.breakers[key];
      applyPowerRules();
      redrawBreakerFace();
      global.SoundEngine.playSwitchClick();
      const bMeta = breakerLevers[key];
      if (callbacks.onBreakerChange) callbacks.onBreakerChange(key, state.breakers[key]);
      callbacks.onSubtitle && callbacks.onSubtitle(
        `⚡ Disjuntor [${bMeta ? bMeta.label : key}]: ${state.breakers[key] ? 'LIGADO' : 'DESLIGADO'}.`
      );
      return state.breakers[key];
    }

    function setShowerOn(val) {
      const next = !!val;
      if (next && (!state.inBathtub || !state.powerOn || !state.breakers.bathroom)) return false;
      state.showerOn = next;
      if (global.SoundEngine.setShowerWater) global.SoundEngine.setShowerWater(state.showerOn);
      return true;
    }

    function exitBathtub() {
      if (!state.inBathtub) return;
      state.inBathtub = false;
      state.showerOn = false;
      if (global.SoundEngine.setShowerWater) global.SoundEngine.setShowerWater(false);
      engine.player.x = -3.55;
      engine.player.y = 0.0;
      engine.player.z = 2.34;
    }

    function setChestFlashlightVisible(v, slot = 1) {
      if (slot === 2) {
        const setV2 = (node) => { node.visible = !!v; node.children.forEach(setV2); };
        setV2(chestFlash2Model.root);
        return;
      }
      state.flashlightInChest = !!v;
      const setV = (node) => { node.visible = !!v; node.children.forEach(setV); };
      setV(chestFlashModel.root);
    }

    function syncChestVisuals(storage) {
      if (!storage) return;
      setChestFlashlightVisible(storage.flashlight !== false, 1);
      setChestFlashlightVisible(storage.flashlight2 !== false, 2);
      for (let i = 0; i < chestPotinhoGroup.length; i++) {
        chestPotinhoGroup[i].visible = i < (storage.potinhos || 0);
      }
      chestKeyNode.visible = !!storage.gateKey;
    }

    function syncBasementFoodVisuals(count) {
      for (let i = 0; i < basementFoodSlots.length; i++) {
        basementFoodSlots[i].visible = i < (count || 0);
      }
    }

    function closeAllCurtains() {
      for (const c of state.curtains) {
        if (!c.isShower && !c.closed) {
          c.closed = true;
          c.target = 0;
        }
      }
    }

    return {
      state,
      update,
      setPowerEnabled,
      applyPowerRules,
      toggleBreaker,
      togglePC,
      setShowerOn,
      exitBathtub,
      setCharacterPreset,
      setChestFlashlightVisible,
      syncChestVisuals,
      syncBasementFoodVisuals,
      closeAllCurtains
    };
  }

  global.HouseBuilder = { buildHouse };
})(window);
