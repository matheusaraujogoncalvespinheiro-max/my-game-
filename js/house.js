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
      cabinetOpen: false,
      drawerOpen: false,
      potinhos: [],
      frontDoorLocked: false,
      frontDoor: null,
      lights: {}
    };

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
      videoUpdaters.push(() => {
        if (tainted || vid.readyState < 2 || !pCtx) return;
        if (vid.paused) vid.play().catch(() => {});
        if (vid.currentTime === lastTime && lastTime >= 0) return;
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
        } else {
          // Wall spans Z from seg.from..seg.to at X = centerCoord
          box(centerCoord, midY, mid, thickness, h, len, tex, {
            color: color || [1, 1, 1],
            collide: isFullHeight && seg.top > 1.2
          });
        }
      }
    }

    // Helper: build ceiling lamp with point light
    function buildCeilingLamp(id, x, y, z, color, range, initialOn = true) {
      box(x, y + 0.14, z, 0.03, 0.28, 0.03, 'metal');
      const shade = box(x, y, z, 0.26, 0.1, 0.26, 'metal', { color: [0.6, 0.65, 0.6] });
      const bulb = box(x, y - 0.06, z, 0.12, 0.07, 0.12, 'lampGlow', {
        emissive: initialOn ? 0.75 : 0.0
      });
      const light = engine.addLight([x, y - 0.15, z], color, range, initialOn);
      state.lights[id] = { light, bulb, shade, on: initialOn };
      return state.lights[id];
    }

    // Helper: Hinged Door (rotates around exact hinge edge, never clips or blocks when open!)
    function buildDoor(cfg) {
      // cfg: { id, name, x, z, axis: 'x'|'z', width, height, hingeSide: -1|1, swingSign: -1|1, isFront }
      const w = cfg.width || 1.02;
      const h = cfg.height || 2.22;
      const thick = 0.055;
      const tex = cfg.isFront ? 'frontDoor' : 'woodDoor';

      // Door frame trim
      if (cfg.axis === 'z') {
        // spans along X
        box(cfg.x - w / 2 - 0.035, h / 2, cfg.z, 0.07, h, WT + 0.04, 'woodDark');
        box(cfg.x + w / 2 + 0.035, h / 2, cfg.z, 0.07, h, WT + 0.04, 'woodDark');
        box(cfg.x, h + 0.035, cfg.z, w + 0.14, 0.07, WT + 0.04, 'woodDark');
      } else {
        // spans along Z
        box(cfg.x, h / 2, cfg.z - w / 2 - 0.035, WT + 0.04, h, 0.07, 'woodDark');
        box(cfg.x, h / 2, cfg.z + w / 2 + 0.035, WT + 0.04, h, 0.07, 'woodDark');
        box(cfg.x, h + 0.035, cfg.z, WT + 0.04, 0.07, w + 0.14, 'woodDark');
      }

      const pivotPos = cfg.axis === 'z'
        ? [cfg.x + cfg.hingeSide * (w / 2), 0, cfg.z]
        : [cfg.x, 0, cfg.z + cfg.hingeSide * (w / 2)];

      const pivot = engine.addNode({ pos: pivotPos });

      const doorData = {
        id: cfg.id,
        name: cfg.name,
        isFront: !!cfg.isFront,
        open: false,
        angle: 0,
        targetAngle: 0,
        swingSign: cfg.swingSign || 1,
        pivot
      };

      const leafOffset = cfg.axis === 'z'
        ? [-cfg.hingeSide * (w / 2), h / 2, 0]
        : [0, h / 2, -cfg.hingeSide * (w / 2)];

      const leafDims = cfg.axis === 'z' ? [w, h, thick] : [thick, h, w];

      const leafMesh = engine.box(leafDims[0], leafDims[1], leafDims[2], true);
      const leafNode = engine.addNode({
        pos: leafOffset,
        mesh: leafMesh,
        tex,
        interactable: {
          getLabel: () => {
            if (doorData.isFront) {
              if (!engine.isNight && !doorData.open) return `☀ ${cfg.name} (Não pode abrir durante o dia)`;
              if (state.frontDoorLocked && !doorData.open) return `🔒 ${cfg.name} (Trancada por dentro)`;
              return doorData.open ? `Fechar ${cfg.name}` : `Abrir ${cfg.name} / Sair`;
            }
            return doorData.open ? `Fechar porta (${cfg.name})` : `Abrir porta (${cfg.name})`;
          },
          onInteract: () => {
            if (cfg.isFront && !engine.isNight && !doorData.open) {
              global.SoundEngine.playLockedRattle();
              callbacks.onSubtitle && callbacks.onSubtitle('☀ Não pode abrir a porta principal durante o dia!');
              return;
            }
            if (cfg.isFront && state.frontDoorLocked && !doorData.open) {
              global.SoundEngine.playLockedRattle();
              callbacks.onSubtitle && callbacks.onSubtitle('🔒 A porta está trancada por dentro! Destranque o ferrolho ao lado da maçaneta.');
              return;
            }
            if (cfg.onSpecialClick && !doorData.open) {
              cfg.onSpecialClick(doorData);
              return;
            }
            doorData.open = !doorData.open;
            doorData.targetAngle = doorData.open ? doorData.swingSign * 1.48 : 0;
            global.SoundEngine.playDoorCreak(doorData.open);
            if (callbacks.onSubtitle) {
              if (cfg.isFront && doorData.open) {
                callbacks.onSubtitle('Porta da Frente aberta. Ande para fora para sair da casa diretamente.');
              } else {
                callbacks.onSubtitle(doorData.open ? `Você abriu: ${cfg.name}.` : `Você fechou: ${cfg.name}.`);
              }
            }
          }
        }
      }, pivot);

      // Brass doorknob on both sides
      const knobOffsetAlong = -cfg.hingeSide * (w * 0.85);
      if (cfg.axis === 'z') {
        box(knobOffsetAlong, 1.0,  0.045, 0.06, 0.06, 0.05, 'metal', { color: [0.95, 0.82, 0.45], parent: pivot });
        box(knobOffsetAlong, 1.0, -0.045, 0.06, 0.06, 0.05, 'metal', { color: [0.95, 0.82, 0.45], parent: pivot });
      } else {
        box( 0.045, 1.0, knobOffsetAlong, 0.05, 0.06, 0.06, 'metal', { color: [0.95, 0.82, 0.45], parent: pivot });
        box(-0.045, 1.0, knobOffsetAlong, 0.05, 0.06, 0.06, 'metal', { color: [0.95, 0.82, 0.45], parent: pivot });
      }

      // Peephole & Inside Deadbolt Lock on Front Door (inside -Z face only!)
      if (cfg.isFront) {
        box(0, 1.54 - h * 0.5, -0.042, 0.14, 0.14, 0.04, 'metal', {
          color: [0.95, 0.82, 0.42],
          parent: leafNode,
          interactable: {
            getLabel: () => 'Olhar pelo Olho Mágico (Ver lá fora)',
            onInteract: () => callbacks.onPeephole && callbacks.onPeephole()
          }
        });

        // Inside-only deadbolt lock plate & sliding bolt
        box(0.38, 1.24 - h * 0.5, -0.036, 0.16, 0.12, 0.02, 'metal', {
          color: [0.28, 0.32, 0.30],
          parent: leafNode
        });
        state.lockBolt = box(0.36, 1.24 - h * 0.5, -0.055, 0.16, 0.05, 0.03, 'metal', {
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
                global.SoundEngine.playDoorCreak(false);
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
      }

      // Dynamic collider when door is closed
      const colPad = 0.05;
      if (cfg.axis === 'z') {
        engine.addCollider(cfg.x - w / 2, cfg.x + w / 2, cfg.z - colPad, cfg.z + colPad, {
          minY: 0, maxY: h,
          active: () => Math.abs(doorData.angle) < 0.65
        });
      } else {
        engine.addCollider(cfg.x - colPad, cfg.x + colPad, cfg.z - w / 2, cfg.z + w / 2, {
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

      // Exterior night backdrop behind glass (clickable when curtain is open!)
      if (!cfg.isShower) {
        const bTex = cfg.backdropTex || 'exteriorNight';
        const peekAction = {
          getLabel: () => `Espiar pela janela (${cfg.name})`,
          onInteract: () => callbacks.onWindowPeek && callbacks.onWindowPeek(cfg)
        };
        const bw = cfg.videoSrc ? w + 0.04 : w + 0.4;
        const bh = cfg.videoSrc ? h + 0.04 : h + 0.35;
        if (cfg.axis === 'z') {
          box(cfg.x, cy, cfg.z - inward * 0.26, bw, bh, 0.03, bTex, {
            emissive: 0.78,
            stretchUV: true,
            interactable: peekAction
          });
          // Window sill & casing
          box(cfg.x, cfg.bottomY - 0.03, cfg.z + inward * 0.04, w + 0.18, 0.06, WT + 0.12, 'woodDark');
          box(cfg.x, cfg.topY + 0.03, cfg.z, w + 0.14, 0.06, WT + 0.04, 'woodDark');
          box(cfg.x - w / 2 - 0.03, cy, cfg.z, 0.06, h, WT + 0.04, 'woodDark');
          box(cfg.x + w / 2 + 0.03, cy, cfg.z, 0.06, h, WT + 0.04, 'woodDark');
          // Window crossbars (muntins)
          box(cfg.x, cy, cfg.z, 0.035, h, 0.04, 'woodDark');
          box(cfg.x, cy, cfg.z, w, 0.035, 0.04, 'woodDark');
        } else {
          box(cfg.x - inward * 0.26, cy, cfg.z, 0.03, h + 0.35, w + 0.4, bTex, {
            emissive: 0.72,
            stretchUV: true,
            interactable: peekAction
          });
          box(cfg.x + inward * 0.04, cfg.bottomY - 0.03, cfg.z, WT + 0.12, 0.06, w + 0.18, 'woodDark');
          box(cfg.x, cfg.topY + 0.03, cfg.z, WT + 0.04, 0.06, w + 0.14, 'woodDark');
          box(cfg.x, cy, cfg.z - w / 2 - 0.03, WT + 0.04, h, 0.06, 'woodDark');
          box(cfg.x, cy, cfg.z + w / 2 + 0.03, WT + 0.04, h, 0.06, 'woodDark');
          box(cfg.x, cy, cfg.z, 0.04, h, 0.035, 'woodDark');
          box(cfg.x, cy, cfg.z, 0.04, 0.035, w, 'woodDark');
        }
      }

      // Curtain Rod
      const rodY = (cfg.topY || 2.25) + 0.14;
      const rodOff = inward * 0.15;
      const rodLen = w + 0.32;
      if (cfg.axis === 'z') {
        box(cfg.x, rodY, cfg.z + rodOff, rodLen, 0.03, 0.03, 'metal', { color: [0.65, 0.6, 0.45] });
      } else {
        box(cfg.x + rodOff, rodY, cfg.z, 0.03, 0.03, rodLen, 'metal', { color: [0.65, 0.6, 0.45] });
      }

      // Curtain Panels
      const cHeight = cfg.isShower ? 1.95 : (h + 0.45);
      const cY = rodY - cHeight * 0.5 - 0.02;
      const curtainState = {
        id: cfg.id,
        name: cfg.name,
        open: false,
        progress: 0, // 0 = closed, 1 = open
        target: 0,
        panels: []
      };

      const tex = cfg.isShower ? 'showerCurtain' : 'curtain';
      const tint = cfg.isShower ? [0.85, 0.9, 0.86] : (cfg.color || [0.85, 0.92, 0.88]);

      const addPanel = (sideSign, panelW) => {
        const mesh = engine.curtainMesh(panelW, cHeight, 0.075, 5);
        const closedCenterOffset = cfg.doubleCurtain ? sideSign * (panelW * 0.5) : 0;
        const openCenterOffset = sideSign * (w * 0.5 + 0.04);

        const node = engine.addNode({
          pos: cfg.axis === 'z'
            ? [cfg.x + closedCenterOffset, cY, cfg.z + rodOff]
            : [cfg.x + rodOff, cY, cfg.z + closedCenterOffset],
          rot: cfg.axis === 'z' ? [0, 0, 0] : [0, Math.PI * 0.5, 0],
          mesh,
          tex,
          color: tint,
          interactable: {
            getLabel: () => {
              if (!cfg.isShower && !engine.isNight && !curtainState.open) {
                return `☀ ${cfg.name} (Não pode abrir durante o dia)`;
              }
              return curtainState.open ? `Fechar ${cfg.name}` : `Abrir ${cfg.name}`;
            },
            onInteract: () => {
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

        curtainState.panels.push({
          node,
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
        addPanel(cfg.pullSide || -1, w + 0.16);
      }

      state.curtains.push(curtainState);
      return curtainState;
    }

    // =========================================================================
    // 1. CORREDOR PRINCIPAL (HALLWAY): x in [-1.8, 1.8], z in [-5.0, 5.0]
    // =========================================================================
    // Hallway Floor split around basement shaft [x: -0.5..0.5, z: -0.1..0.9]
    box(0, -0.05, 2.95, 3.6, 0.1, 4.1, 'woodFloor', { uvScale: [3, 3] });
    box(0, -0.05, -2.55, 3.6, 0.1, 4.9, 'woodFloor', { uvScale: [3, 4] });
    box(-1.15, -0.05, 0.4, 1.3, 0.1, 1.0, 'woodFloor');
    box( 1.15, -0.05, 0.4, 1.3, 0.1, 1.0, 'woodFloor');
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

    // West Hallway Wall (Living Room Door, Bathroom Door, Hallway West Window)
    buildWall('x', -1.9, WT, -5.0, 5.0, 0, H, [
      { from: -3.15, to: -2.05, bottom: 0.0,  top: 2.24 }, // Living Room Door
      { from:  1.38, to:  2.42, bottom: 0.0,  top: 2.24 }, // Bathroom Door
      { from:  3.20, to:  4.40, bottom: 0.85, top: 2.22 }  // Hallway West Window
    ], 'wallpaperDark');

    // East Hallway Wall (Office Door, Kitchen Door, Storage Door)
    buildWall('x', 1.9, WT, -5.0, 5.0, 0, H, [
      { from: -3.45, to: -2.35, bottom: 0.0, top: 2.24 }, // Office Door
      { from:  0.75, to:  1.85, bottom: 0.0, top: 2.24 }, // Kitchen Door
      { from:  3.85, to:  4.85, bottom: 0.0, top: 2.24 }  // Storage Door
    ], 'wallpaperDark');

    // Hallway Doors
    const frontDoor = buildDoor({
      id: 'front', name: 'Porta da Frente', axis: 'z', x: 0, z: 5.05,
      width: 1.08, height: 2.22, hingeSide: -1, swingSign: 1, isFront: true
    });
    state.frontDoor = frontDoor;
    // Real porch + open night yard beyond Front Door (walk straight out to enter Cena 2!)
    box(0, -0.06, 5.8, 4.4, 0.1, 1.6, 'woodFloor', { uvScale: [3, 1] });
    box(0, -0.10, 11.5, 22, 0.1, 10, 'grassDark', { uvScale: [8, 4] });
    box(0, -0.08, 11.5, 2.2, 0.1, 10, 'dirtPath', { uvScale: [2, 4] });
    box(0, 3.0, 22.0, 28, 7.0, 0.06, 'exteriorNight', { emissive: 0.45, stretchUV: true });
    box(0, 0.8, 5.9, 1.2, 1.6, 0.8, 'woodDark', {
      noDraw: true,
      interactable: {
        getLabel: () => '🚪 Sair da Casa (Ir para fora / Cena 2)',
        onInteract: () => {
          if (!frontDoor.open) return;
          callbacks.onExitFrontDoor && callbacks.onExitFrontDoor();
        }
      }
    });
    buildDoor({ id: 'bedroom',  name: 'Quarto',        axis: 'z', x: 0,     z: -5.1, width: 1.08, height: 2.22, hingeSide: -1, swingSign: 1 });
    buildDoor({ id: 'living',   name: 'Sala de Estar', axis: 'x', x: -1.9,  z: -2.6, width: 1.08, height: 2.22, hingeSide: -1, swingSign: -1 });
    buildDoor({ id: 'bathroom', name: 'Banheiro',      axis: 'x', x: -1.9,  z: 1.9,  width: 1.02, height: 2.22, hingeSide: -1, swingSign: -1 });
    buildDoor({ id: 'office',   name: 'Escritório',    axis: 'x', x: 1.9,   z: -2.9, width: 1.08, height: 2.22, hingeSide: -1, swingSign: 1 });
    buildDoor({ id: 'kitchen',  name: 'Cozinha',       axis: 'x', x: 1.9,   z: 1.3,  width: 1.08, height: 2.22, hingeSide: -1, swingSign: 1 });
    buildDoor({ id: 'storage',  name: 'Despensa',      axis: 'x', x: 1.9,   z: 4.35, width: 0.98, height: 2.22, hingeSide: -1, swingSign: 1 });

    // Hallway Curtains & Windows
    buildWindowWithCurtains({
      id: 'hall-front-l', name: 'Cortina da Entrada (Esq.)', axis: 'z',
      x: -1.2, z: 5.05, interiorSide: -1, width: 0.74, bottomY: 0.85, topY: 2.22, pullSide: -1
    });
    buildWindowWithCurtains({
      id: 'hall-front-r', name: 'Cortina da Entrada (Dir.)', axis: 'z',
      x: 1.2, z: 5.05, interiorSide: -1, width: 0.74, bottomY: 0.85, topY: 2.22, pullSide: 1
    });
    buildWindowWithCurtains({
      id: 'hall-west', name: 'Cortina do Corredor', axis: 'x',
      x: -1.9, z: 3.8, interiorSide: 1, width: 1.18, bottomY: 0.85, topY: 2.22, doubleCurtain: true
    });

    // Hallway Rug & Trapdoor to Basement
    const trapPivot = engine.addNode({ pos: [0, -0.01, -0.1] });
    const trapDoorMesh = engine.box(0.98, 0.05, 0.98, true);
    engine.addNode({
      pos: [0, 0, 0.5],
      mesh: trapDoorMesh,
      tex: 'trapdoor',
      interactable: {
        getLabel: () => state.trapdoorOpen ? 'Descer para o Porão' : 'Abrir Alçapão do Porão',
        onInteract: () => {
          if (!state.trapdoorOpen) {
            state.trapdoorOpen = true;
            global.SoundEngine.playDoorCreak(true);
            callbacks.onSubtitle && callbacks.onSubtitle('O alçapão range ao abrir. Uma escada leva ao porão.');
          } else {
            callbacks.onEnterBasement && callbacks.onEnterBasement();
          }
        }
      }
    }, trapPivot);

    const hallwayRug = box(0, 0.025, 0.4, 1.7, 0.02, 2.4, 'rug', {
      stretchUV: true,
      interactable: {
        getLabel: () => state.rugMoved ? 'Descer / Tapete já afastado' : 'Afastar Tapete do Corredor',
        onInteract: () => {
          state.rugMoved = !state.rugMoved;
          global.SoundEngine.playCurtainSwish();
          callbacks.onSubtitle && callbacks.onSubtitle(
            state.rugMoved
              ? 'Debaixo do tapete há um alçapão de madeira.'
              : 'Você cobriu o alçapão novamente com o tapete.'
          );
        }
      }
    });

    // Hallway Objects: Console Table, Coat Rack, Light Switch, Crooked Paintings
    box(1.42, 0.38, 3.15, 0.55, 0.76, 1.1, 'woodFurniture', { collide: true }); // console table
    box(1.42, 0.79, 3.0, 0.32, 0.04, 0.42, 'corkboard', {
      stretchUV: true,
      interactable: {
        getLabel: () => 'Ler Jornal ("ALERTA HGP PACUJÁ")',
        onInteract: () => callbacks.onShowNote && callbacks.onShowNote(
          'JORNAL — EDIÇÃO DE EMERGÊNCIA',
          '“O Hospital Geral de Pacujá (HGP - Porte III) entrou em quarentena.\nRelatos de pessoas batendo às portas durante a madrugada.\nNão abra sem olhar pelo olho mágico. Verifique os dentes, os olhos e as mãos.”'
        )
      }
    });
    // Coat Rack
    box(-1.5, 0.85, 4.68, 0.14, 1.7, 0.14, 'woodDark', { collide: true });
    box(-1.5, 1.68, 4.68, 0.42, 0.12, 0.42, 'woodDark');
    // Light Switch near Front Door
    box(0.72, 1.25, 4.98, 0.1, 0.14, 0.04, 'whitePorcelain', {
      interactable: {
        getLabel: () => 'Interruptor do Corredor',
        onInteract: () => {
          const l = state.lights.hall1;
          const l2 = state.lights.hall2;
          const next = !l.on;
          l.on = l2.on = next;
          l.light.enabled = l2.light.enabled = next;
          l.bulb.emissive = l2.bulb.emissive = next ? 0.75 : 0;
          global.SoundEngine.playSwitchClick();
        }
      }
    });
    // Crooked Hallway Paintings
    box(-1.78, 1.62, -0.4, 0.04, 0.65, 0.5, 'painting1', { rot: [0.06, 0, 0] });
    box( 1.78, 1.62, -0.8, 0.04, 0.58, 0.75, 'painting1', { rot: [-0.04, 0, 0] });

    buildCeilingLamp('hall1', 0, H - 0.18, 2.2, [0.85, 0.92, 0.75], 6.5, true);
    buildCeilingLamp('hall2', 0, H - 0.18, -2.5, [0.75, 0.88, 0.72], 6.5, true);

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

    // Bed (West side of bedroom)
    box(-1.68, 0.25, -7.2, 1.45, 0.36, 2.15, 'woodDark', { collide: true });
    box(-1.68, 0.48, -7.2, 1.38, 0.16, 2.04, 'fabricBed', {
      interactable: {
        getLabel: () => 'Cama — Descansar / Alternar Dia e Noite',
        onInteract: () => callbacks.onToggleDayNight && callbacks.onToggleDayNight()
      }
    });
    box(-1.68, 0.61, -7.98, 0.9, 0.12, 0.42, 'pillow');

    // Nightstand + Radio + Lamp
    box(-0.52, 0.28, -9.35, 0.56, 0.56, 0.52, 'woodFurniture', { collide: true });
    box(-0.52, 0.65, -9.35, 0.26, 0.18, 0.16, 'metal', {
      color: [0.35, 0.4, 0.36],
      interactable: {
        getLabel: () => state.radioOn ? 'Desligar Rádio' : 'Ligar Rádio do Quarto',
        onInteract: () => {
          state.radioOn = !state.radioOn;
          global.SoundEngine.playStatic();
          callbacks.onSubtitle && callbacks.onSubtitle(
            state.radioOn
              ? '📻 Rádio: "...chiado... fiquem dentro de casa... HGP Pacujá não responde..."'
              : '📻 Você desligou o rádio.'
          );
        }
      }
    });

    // Wardrobe (East side of bedroom)
    box(2.15, 1.05, -7.2, 0.72, 2.1, 1.35, 'woodDark', { collide: true });
    const wardPivot = engine.addNode({ pos: [1.78, 0, -7.85] });
    const wardDoor = engine.box(0.05, 1.95, 1.26, true);
    engine.addNode({
      pos: [0, 1.05, 0.63],
      mesh: wardDoor,
      tex: 'woodDoor',
      interactable: {
        getLabel: () => state.wardrobeOpen ? 'Fechar Guarda-Roupa' : 'Abrir Guarda-Roupa',
        onInteract: () => {
          state.wardrobeOpen = !state.wardrobeOpen;
          global.SoundEngine.playDoorCreak(state.wardrobeOpen);
          callbacks.onSubtitle && callbacks.onSubtitle(
            state.wardrobeOpen ? 'Apenas casacos velhos e cheiro de naftalina. Ninguém escondido aqui.' : 'Você fechou o guarda-roupa.'
          );
        }
      }
    }, wardPivot);

    buildCeilingLamp('bedroom', 0, H - 0.18, -7.5, [0.95, 0.85, 0.65], 6.5, true);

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
      x: -7.05, z: -2.6, interiorSide: 1, width: 1.76, bottomY: 0.78, topY: 2.28, doubleCurtain: true
    });

    // Sofa (South side facing North TV)
    box(-4.5, 0.24, -0.95, 2.3, 0.48, 0.9, 'fabricSofa', { collide: true });
    box(-4.5, 0.62, -0.58, 2.3, 0.45, 0.2, 'fabricSofa'); // backrest
    box(-5.55, 0.52, -0.95, 0.22, 0.35, 0.88, 'fabricSofa');
    box(-3.45, 0.52, -0.95, 0.22, 0.35, 0.88, 'fabricSofa');

    // Living Room Rug & Coffee Table
    box(-4.5, 0.015, -2.4, 2.4, 0.018, 1.6, 'rug', { stretchUV: true });
    box(-4.5, 0.22, -2.4, 1.15, 0.44, 0.65, 'woodFurniture', { collide: true });

    // CRT TV on Stand (North wall facing South)
    box(-4.5, 0.32, -4.35, 1.15, 0.64, 0.55, 'woodDark', { collide: true });
    box(-4.5, 0.94, -4.35, 0.82, 0.62, 0.52, 'metal', { color: [0.22, 0.24, 0.22] });
    const tvScreen = box(-4.5, 0.95, -4.08, 0.68, 0.48, 0.03, 'tvAlert', {
      stretchUV: true,
      emissive: 0.7,
      interactable: {
        getLabel: () => 'TV de Tubo — Mudar Canal / Examinar',
        onInteract: () => callbacks.onTVInteract && callbacks.onTVInteract()
      }
    });
    const tvLight = engine.addLight([-4.5, 1.0, -3.5], [0.45, 0.95, 0.68], 4.8, true);

    // Bookshelf & Standing Lamp
    box(-2.55, 1.0, -4.48, 1.1, 2.0, 0.42, 'woodDark', { collide: true });
    box(-6.4, 0.8, -4.3, 0.12, 1.6, 0.12, 'metal', { collide: true });
    const floorLampBulb = box(-6.4, 1.68, -4.3, 0.34, 0.26, 0.34, 'lampGlow', {
      emissive: 0.7,
      interactable: {
        getLabel: () => 'Abajur da Sala (Ligar / Desligar)',
        onInteract: () => {
          const l = state.lights.living;
          l.on = !l.on;
          l.light.enabled = l.on;
          l.bulb.emissive = l.on ? 0.75 : 0;
          global.SoundEngine.playSwitchClick();
        }
      }
    });
    const livingLight = engine.addLight([-6.4, 1.65, -4.1], [0.95, 0.86, 0.64], 7.0, true);
    state.lights.living = { light: livingLight, bulb: floorLampBulb, on: true };
    state.tvScreen = tvScreen;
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
      x: -5.45, z: 2.8, interiorSide: 1, width: 0.88, bottomY: 1.15, topY: 2.25, pullSide: -1
    });

    // Sink & Mirror
    box(-5.05, 0.45, 1.75, 0.55, 0.9, 0.75, 'whitePorcelain', { collide: true });
    box(-5.36, 1.52, 1.75, 0.04, 0.82, 0.66, 'mirror', {
      emissive: 0.18,
      interactable: {
        getLabel: () => 'Olhar no Espelho (Verificar Sinais)',
        onInteract: () => callbacks.onMirror && callbacks.onMirror()
      }
    });
    // Toilet
    box(-5.05, 0.22, 0.7, 0.55, 0.44, 0.45, 'whitePorcelain', { collide: true });
    box(-5.24, 0.58, 0.7, 0.22, 0.42, 0.45, 'whitePorcelain');

    // Bathtub + Shower Curtain
    box(-3.55, 0.28, 3.15, 1.65, 0.56, 0.78, 'whitePorcelain', { collide: true });
    buildWindowWithCurtains({
      id: 'shower-curtain', name: 'Cortina do Box', axis: 'z',
      x: -3.55, z: 2.68, interiorSide: -1, width: 1.55, bottomY: 0.4, topY: 2.05, isShower: true, pullSide: 1
    });

    buildCeilingLamp('bath', -3.7, H - 0.18, 1.9, [0.78, 0.95, 0.88], 5.5, true);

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
      x: 6.45, z: -2.9, interiorSide: -1, width: 1.28, bottomY: 0.85, topY: 2.25, doubleCurtain: true
    });

    // Desk + Rotary Phone + Desk Lamp + Chair
    box(5.1, 0.38, -2.9, 0.92, 0.76, 1.75, 'woodFurniture', { collide: true });
    box(4.35, 0.25, -2.9, 0.48, 0.5, 0.48, 'fabricSofa', { collide: true }); // chair
    box(5.0, 0.84, -2.4, 0.26, 0.16, 0.26, 'metal', {
      color: [0.22, 0.24, 0.23],
      interactable: {
        getLabel: () => 'Telefone Fixo (Ligar / Ouvir Linha)',
        onInteract: () => callbacks.onPhone && callbacks.onPhone()
      }
    });
    // Desk lamp
    box(5.2, 0.98, -3.45, 0.12, 0.42, 0.12, 'metal');
    box(5.12, 1.18, -3.45, 0.24, 0.14, 0.24, 'lampGlow', { emissive: 0.65 });

    // Corkboard on North Wall
    box(4.1, 1.58, -4.78, 1.35, 0.92, 0.05, 'corkboard', {
      stretchUV: true,
      interactable: {
        getLabel: () => 'Ler Quadro de Avisos (Sintomas HGP)',
        onInteract: () => callbacks.onShowNote && callbacks.onShowNote(
          'QUADRO DE AVISOS — PROTOCOLO DE TRIAGEM',
          '1. Observe pelo olho mágico antes de destrancar.\n2. Verifique sinais de Visitante: olhos avermelhados, dentes perfeitos demais, sujeira sob as unhas.\n3. Se notar algo errado, NÃO deixe entrar — ou mantenha a espingarda da despensa por perto.'
        )
      }
    });

    // Filing Cabinet
    box(5.9, 0.68, -4.35, 0.58, 1.36, 0.55, 'metal', { collide: true });
    const drawerMesh = engine.box(0.54, 0.28, 0.5, true);
    const drawerNode = engine.addNode({
      pos: [5.9, 1.05, -4.3],
      mesh: drawerMesh,
      tex: 'metal',
      color: [0.75, 0.8, 0.78],
      interactable: {
        getLabel: () => state.drawerOpen ? 'Fechar Gaveta do Arquivo' : 'Abrir Gaveta do Arquivo',
        onInteract: () => {
          state.drawerOpen = !state.drawerOpen;
          global.SoundEngine.playDoorCreak(state.drawerOpen);
          callbacks.onSubtitle && callbacks.onSubtitle(
            state.drawerOpen ? 'Pasta confidencial: “Relatório Pacujá — Caso Porte III”.' : 'Você fechou a gaveta.'
          );
        }
      }
    });

    buildCeilingLamp('office', 4.2, H - 0.18, -2.9, [0.95, 0.88, 0.68], 6.5, true);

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
      x: 6.45, z: 1.65, interiorSide: -1, width: 1.18, bottomY: 0.95, topY: 2.25, pullSide: 1
    });

    // 3D Deep Hollow Refrigerator (North-East corner, real depth + 3 shelves + 6 Potinhos!)
    const potinhoAsset = global.PotinhoAsset ? global.PotinhoAsset.createAsset(engine) : null;

    // Outer & inner hollow walls of the fridge (facing West -X)
    box(6.22, 0.97, 0.18, 0.08, 1.94, 0.84, 'whitePorcelain', { color: [0.92, 0.96, 0.94] }); // Back outer
    box(6.16, 0.97, 0.18, 0.04, 1.78, 0.72, 'whitePorcelain', {
      color: [0.85, 0.95, 0.94],
      interactable: {
        getLabel: () => state.fridgeOpen ? 'Interior da Geladeira (Colocar Potinho)' : 'Abrir Geladeira',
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
    const fridgeBulb = box(5.80, 1.80, 0.18, 0.18, 0.03, 0.26, 'lampGlow', { emissive: 0.0 });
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
      }
      state.potinhos.push(slot);
    });

    // Swinging 3D Fridge Door + Handle + Inner Door Racks
    const fridgePivot = engine.addNode({ pos: [5.42, 0, -0.22] });
    const fridgeDoorMesh = engine.box(0.06, 1.88, 0.80, true);
    engine.addNode({
      pos: [0, 0.97, 0.40],
      mesh: fridgeDoorMesh,
      tex: 'whitePorcelain',
      color: [0.92, 0.96, 0.94],
      interactable: {
        getLabel: () => state.fridgeOpen ? 'Fechar Geladeira' : 'Abrir Geladeira',
        onInteract: () => {
          state.fridgeOpen = !state.fridgeOpen;
          fridgeLight.enabled = state.fridgeOpen;
          fridgeBulb.emissive = state.fridgeOpen ? 0.95 : 0.0;
          global.SoundEngine.playDoorCreak(state.fridgeOpen);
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

    // Kitchen Counter + Stove + Kitchen Table & Chairs
    box(5.88, 0.44, 2.15, 0.78, 0.88, 1.45, 'woodFurniture', { collide: true });
    box(3.7, 0.38, 2.15, 1.15, 0.76, 0.9, 'woodDark', { collide: true });
    box(3.15, 0.25, 2.15, 0.42, 0.5, 0.42, 'woodFurniture', { collide: true });
    box(4.25, 0.25, 2.15, 0.42, 0.5, 0.42, 'woodFurniture', { collide: true });

    buildCeilingLamp('kitchen', 4.2, H - 0.18, 1.3, [0.85, 0.96, 0.86], 6.5, true);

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

    // =========================================================================
    // 8. PORÃO (BASEMENT): x in [-2.6, 2.6], z in [-2.4, 2.6], yFloor = -3.2
    // =========================================================================
    const BY = -3.2;
    const BH = 2.85;
    box(0, BY - 0.05, 0.1, 5.4, 0.1, 5.2, 'concrete', { uvScale: [4, 4] });
    // Basement Ceiling split around shaft [x: -0.5..0.5, z: -0.1..0.9]
    box(0, BY + BH + 0.05, 1.75, 5.4, 0.1, 1.7, 'concrete');
    box(0, BY + BH + 0.05, -1.25, 5.4, 0.1, 2.3, 'concrete');
    box(-1.55, BY + BH + 0.05, 0.4, 2.1, 0.1, 1.0, 'concrete');
    box( 1.55, BY + BH + 0.05, 0.4, 2.1, 0.1, 1.0, 'concrete');

    buildWall('z', -2.5, WT, -2.6, 2.6, BY, BH, [], 'concrete');
    buildWall('z',  2.7, WT, -2.6, 2.6, BY, BH, [], 'concrete');
    buildWall('x', -2.7, WT, -2.4, 2.6, BY, BH, [], 'concrete');
    buildWall('x',  2.7, WT, -2.4, 2.6, BY, BH, [], 'concrete');

    // Ladder back up to Hallway
    box(-0.32, BY + 1.5, 0.82, 0.08, 3.0, 0.08, 'woodDark', { collide: true });
    box( 0.32, BY + 1.5, 0.82, 0.08, 3.0, 0.08, 'woodDark', { collide: true });
    for (let r = 0; r < 7; r++) {
      box(0, BY + 0.35 + r * 0.4, 0.82, 0.62, 0.06, 0.06, 'woodFurniture');
    }
    box(0, BY + 1.4, 0.8, 0.72, 2.4, 0.18, 'woodDark', {
      noDraw: true,
      interactable: {
        getLabel: () => 'Subir Escada para o Corredor',
        onInteract: () => callbacks.onExitBasement && callbacks.onExitBasement()
      }
    });

    // Basement Props: Boiler, Crates
    box(-1.95, BY + 0.9, -1.7, 0.9, 1.8, 0.9, 'metal', { collide: true });
    box( 1.85, BY + 0.4,  1.8, 0.8, 0.8, 0.8, 'cardboard', { collide: true });
    box( 1.85, BY + 0.35, -1.6, 0.7, 0.7, 0.7, 'cardboard', { collide: true });
    buildCeilingLamp('basement', 0, BY + BH - 0.25, -0.5, [0.85, 0.95, 0.65], 6.5, true);

    // =========================================================================
    // Animation updater (doors, curtains, rug, trapdoor, fridge, drawer)
    // =========================================================================
    let timeAcc = 0;
    function update(dt) {
      timeAcc += dt;

      for (const upd of videoUpdaters) upd();

      // Doors smooth pivot
      for (const d of state.doors) {
        d.angle += (d.targetAngle - d.angle) * Math.min(1, dt * 10);
        d.pivot.rot[1] = d.angle;
      }

      // Curtains smooth slide + bunching scale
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
        }
      }

      // Rug & Trapdoor
      const targetRugX = state.rugMoved ? -1.15 : 0;
      hallwayRug.pos[0] += (targetRugX - hallwayRug.pos[0]) * Math.min(1, dt * 8);
      const targetTrapRot = state.trapdoorOpen ? -1.42 : 0;
      trapPivot.rot[0] += (targetTrapRot - trapPivot.rot[0]) * Math.min(1, dt * 8);

      // Front door sliding deadbolt
      if (state.lockBolt) {
        const boltTarget = state.frontDoorLocked ? 0.47 : 0.35;
        state.lockBolt.pos[0] += (boltTarget - state.lockBolt.pos[0]) * Math.min(1, dt * 14);
      }

      // Fridge, Wardrobe & Office Drawer
      const fTarget = state.fridgeOpen ? -1.55 : 0;
      fridgePivot.rot[1] += (fTarget - fridgePivot.rot[1]) * Math.min(1, dt * 9);
      const wTarget = state.wardrobeOpen ? 1.45 : 0;
      wardPivot.rot[1] += (wTarget - wardPivot.rot[1]) * Math.min(1, dt * 9);
      const dTargetZ = state.drawerOpen ? -3.95 : -4.3;
      drawerNode.pos[2] += (dTargetZ - drawerNode.pos[2]) * Math.min(1, dt * 10);

      // Subtle CRT TV flicker
      if (state.tvOn) {
        state.tvLight.range = 4.6 + Math.sin(timeAcc * 22) * 0.22;
      }
    }

    return { state, update };
  }

  global.HouseBuilder = { buildHouse };
})(window);
