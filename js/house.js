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
      hangers: [],
      potinhos: [],
      frontDoorLocked: false,
      frontDoor: null,
      powerOn: true,
      lights: {},
      vanityGlobes: []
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

      const pivot = engine.addNode({ pos: pivotPos });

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
              if (!engine.isNight && !doorData.open) return `☀ ${cfg.name} (Não pode abrir durante o dia)`;
              if (state.frontDoorLocked && !doorData.open) return `🔒 ${cfg.name} (Trancada por dentro)`;
              return doorData.open ? `Fechar ${cfg.name}` : `Abrir ${cfg.name}`;
            }
            return doorData.open ? `Fechar porta (${cfg.name})` : `Abrir porta (${cfg.name})`;
          },
          onInteract: () => {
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
            if (cfg.onSpecialClick && !doorData.open) {
              cfg.onSpecialClick(doorData);
              return;
            }
            doorData.open = !doorData.open;
            doorData.delay = doorData.open ? 0.055 : 0.0;
            doorData.targetAngle = doorData.open ? doorData.swingSign * 1.56 : 0;
            global.SoundEngine.playDoorCreak(doorData.open, cfg.isFront ? 'heavy' : 'wood');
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
          // Window sill & casing (slim profile so curtains hang cleanly in front without ever clipping!)
          box(cfg.x, cfg.bottomY - 0.03, cfg.z + inward * 0.02, w + 0.16, 0.055, WT + 0.06, 'woodDark');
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
          box(cfg.x + inward * 0.02, cfg.bottomY - 0.03, cfg.z, WT + 0.06, 0.055, w + 0.16, 'woodDark');
          box(cfg.x, cfg.topY + 0.03, cfg.z, WT + 0.04, 0.06, w + 0.14, 'woodDark');
          box(cfg.x, cy, cfg.z - w / 2 - 0.03, WT + 0.04, h, 0.06, 'woodDark');
          box(cfg.x, cy, cfg.z + w / 2 + 0.03, WT + 0.04, h, 0.06, 'woodDark');
          box(cfg.x, cy, cfg.z, 0.04, h, 0.035, 'woodDark');
          box(cfg.x, cy, cfg.z, 0.04, 0.035, w, 'woodDark');
        }
      }

      // Cylindrical Curtain Rod + Decorative Finials + Clean Wall Mounting Brackets
      const rodY = cfg.isShower ? 2.18 : ((cfg.topY || 2.25) + 0.14);
      // Window rod sits 21cm from wall center (11cm proud of wall face & 6cm clear of window sill!)
      const rodOff = cfg.isShower ? 0 : (inward * 0.21);
      const rodLen = cfg.isShower ? (w + 0.08) : (w + 0.26);
      const rodTex = cfg.isShower ? 'chromePolished' : 'metal';
      const rodColor = cfg.isShower ? [0.96, 1.0, 1.0] : [0.22, 0.23, 0.26];
      const rodMesh = engine.cylinder(0.013, 0.013, rodLen, 14);
      const finialMesh = engine.lathe([
        [0.001, -0.024], [0.020, -0.014], [0.024, 0.0], [0.018, 0.016], [0.001, 0.024]
      ], 14);
      const bracketLen = 0.11;
      const bracketMesh = engine.cylinder(0.008, 0.010, bracketLen, 10);
      const bracketMid = inward * 0.155; // spans cleanly from wall face (0.10) to rod (0.21)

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
      const cHeight = cfg.isShower ? 1.88 : (h + 0.44);
      const cY = rodY - cHeight * 0.5 - 0.022;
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

    // Hallway Doors (Front Door opens directly into the real unified 3D exterior — ZERO teleport!)
    const frontDoor = buildDoor({
      id: 'front', name: 'Porta da Frente', axis: 'z', x: 0, z: 5.05,
      width: 1.08, height: 2.22, hingeSide: -1, swingSign: 1, isFront: true
    });
    state.frontDoor = frontDoor;
    buildDoor({ id: 'bedroom',  name: 'Quarto',        axis: 'z', x: 0,     z: -5.1, width: 1.08, height: 2.22, hingeSide: -1, swingSign: 1 });
    buildDoor({ id: 'living',   name: 'Sala de Estar', axis: 'x', x: -1.9,  z: -2.6, width: 1.08, height: 2.22, hingeSide: -1, swingSign: -1 });
    buildDoor({ id: 'bathroom', name: 'Banheiro',      axis: 'x', x: -1.9,  z: 1.9,  width: 1.02, height: 2.22, hingeSide: -1, swingSign: -1 });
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
      x: -1.9, z: 3.8, interiorSide: 1, width: 1.18, bottomY: 0.85, topY: 2.22, doubleCurtain: true, realExterior: true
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

    // =========================================================================
    // REALISTIC 3D MASTER BED (Sculpted Hardwood Frame, Padded Headboard, Quilted Duvet & Plush Pillows)
    // =========================================================================
    // Cozy bedroom rug beside & under foot of bed
    box(-1.35, 0.015, -6.95, 2.25, 0.018, 2.45, 'rug', { stretchUV: true });

    const bedRoot = engine.addNode({ pos: [-1.68, 0, -7.25] });
    const bedInteractable = {
      getLabel: () => '🛏 Cama — Descansar / Alternar Dia e Noite',
      onInteract: () => callbacks.onToggleDayNight && callbacks.onToggleDayNight()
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
    const nsDrawerNode = engine.addNode({ pos: [0, 0.505, 0.236] }, nsRoot);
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
      getLabel: () => state.radioOn ? '📻 Desligar Rádio do Quarto' : '📻 Ligar Rádio do Quarto',
      onInteract: () => {
        state.radioOn = !state.radioOn;
        radioDialGlow.emissive = state.radioOn ? 0.65 : 0.05;
        global.SoundEngine.playStatic();
        callbacks.onSubtitle && callbacks.onSubtitle(
          state.radioOn
            ? '📻 Rádio: "...chiado... fiquem dentro de casa... HGP Pacujá não responde..."'
            : '📻 Você desligou o rádio.'
        );
      }
    };
    box(0, 0, 0, 0.28, 0.165, 0.14, 'doorTrim', { color: [0.95, 0.85, 0.74], parent: radioRoot, interactable: radioInteractable });
    const radioDialGlow = box(0, 0, 0.072, 0.26, 0.145, 0.008, 'radioFront', {
      stretchUV: true,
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
        l.light.enabled = l.on;
        l.bulb.emissive = l.on ? 0.92 : 0.0;
        l.shade.emissive = l.on ? 0.32 : 0.0;
        global.SoundEngine.playSwitchClick();
      }
    };
    engine.addNode({ pos: [0.18, 0.625, -0.06], mesh: lampBaseMesh, tex: 'porcelainGloss', color: [0.32, 0.38, 0.36], interactable: bedLampInteract }, nsRoot);
    engine.addNode({ pos: [0.18, 0.835, -0.06], mesh: engine.cylinder(0.009, 0.011, 0.06, 12), tex: 'brassPolished' }, nsRoot);
    const bedLampBulb = engine.addNode({ pos: [0.18, 0.885, -0.06], mesh: engine.cylinder(0.026, 0.022, 0.055, 14), tex: 'lampGlow', color: [1.0, 0.92, 0.72], emissive: 0.92 }, nsRoot);
    const bedLampShade = engine.addNode({
      pos: [0.18, 0.925, -0.06],
      mesh: engine.cylinder(0.088, 0.132, 0.175, 20, false),
      tex: 'bedSheet',
      color: [0.98, 0.90, 0.74],
      emissive: 0.32,
      doubleSided: true,
      interactable: bedLampInteract
    }, nsRoot);
    const bedLampLight = engine.addLight([-0.20, 1.05, -9.20], [1.0, 0.82, 0.56], 4.2, true);
    state.lights.bedLamp = { light: bedLampLight, bulb: bedLampBulb, shade: bedLampShade, on: true };

    // Small Retro Alarm Clock on nightstand tabletop
    engine.addNode({ pos: [0.05, 0.662, 0.14], rot: [Math.PI * 0.5, 0.25, 0], mesh: engine.cylinder(0.038, 0.038, 0.032, 16), tex: 'brassPolished' }, nsRoot);
    engine.addNode({ pos: [0.05, 0.662, 0.158], rot: [Math.PI * 0.5, 0.25, 0], mesh: engine.cylinder(0.031, 0.031, 0.004, 16), tex: 'porcelainGloss', emissive: 0.18 }, nsRoot);

    engine.addCollider(-0.72, -0.04, -9.62, -9.02, { minY: 0, maxY: 0.9, active: true });

    // =========================================================================
    // HOLLOW 3D DOUBLE-DOOR WARDROBE + 6 REALISTIC 3D HANGING CLOTHES ON HANGERS (FLUID SWAY!)
    // =========================================================================
    const wardRoot = engine.addNode({ pos: [2.18, 0, -7.20] });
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

    // =========================================================================
    // REALISTIC 3D FUNCTIONAL BATHROOM SINK & VANITY + LIVE REFLECTIVE MIRROR
    // =========================================================================
    state.sinkOn = false;
    const sinkRoot = engine.addNode({ pos: [-5.39, 0, 1.75] });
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
    const toiletRoot = engine.addNode({ pos: [-5.39, 0, 0.72] });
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

    engine.addNode({
      pos: [0, 0, 0],
      mesh: bathtubMesh,
      tex: 'porcelainGloss',
      color: [0.98, 1.0, 1.0]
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
      visible: false
    }, tubRoot);
    const tubSplashDisc = engine.addNode({
      pos: [0.56, 0.148, 0],
      mesh: engine.cylinder(0.22, 0.20, 0.008, 22),
      tex: 'waterSwirl',
      color: [0.95, 1.0, 1.0],
      emissive: 0.36,
      visible: false
    }, tubRoot);

    engine.addCollider(-4.40, -2.70, 2.75, 3.58, { minY: 0, maxY: 0.65, active: true });

    // --- Realistic 3D Overhead Rain Shower (Ducha) + Tub Faucet + Mixer + Handheld Wand ---
    const showerX = -2.94;
    const showerWallZ = 3.58;
    const toggleShower = () => {
      state.showerOn = !state.showerOn;
      if (global.SoundEngine.setShowerWater) {
        global.SoundEngine.setShowerWater(state.showerOn);
      }
      global.SoundEngine.playSwitchClick();
      callbacks.onSubtitle && callbacks.onSubtitle(
        state.showerOn ? '🚿 Você ligou a ducha da banheira.' : '🚿 Você desligou a ducha.'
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
        visible: false
      });
      showerStreams.push(sNode);
    });

    // Sleek Black Pleated Shower Curtain cleanly in front of bathtub apron (z = 2.67 vs tub front lip z = 2.748 — zero clipping!)
    buildWindowWithCurtains({
      id: 'shower-curtain', name: 'Cortina do Box', axis: 'z',
      x: -3.55, z: 2.67, interiorSide: -1, width: 1.62, bottomY: 0.3, topY: 2.05, isShower: true, pullSide: -1, initialOpen: true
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
          global.SoundEngine.playFridgeDoor(state.fridgeOpen);
          global.SoundEngine.setFreezerMotor(state.fridgeOpen);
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

      // Front door sliding deadbolt
      if (state.lockBolt) {
        const boltTarget = state.frontDoorLocked ? 0.47 : 0.35;
        state.lockBolt.pos[0] += (boltTarget - state.lockBolt.pos[0]) * Math.min(1, dt * 14);
      }

      // Fridge, Double Wardrobe Doors, Nightstand Drawer & Office Drawer (silky damped motion)
      const fTarget = state.fridgeOpen ? -1.55 : 0;
      fridgePivot.rot[1] += (fTarget - fridgePivot.rot[1]) * Math.min(1, dt * 9);
      const wTargetL = state.wardrobeOpen ? -1.52 : 0;
      const wTargetR = state.wardrobeOpen ?  1.52 : 0;
      wardLeftPivot.rot[1]  += (wTargetL - wardLeftPivot.rot[1])  * Math.min(1, dt * 7.5);
      wardRightPivot.rot[1] += (wTargetR - wardRightPivot.rot[1]) * Math.min(1, dt * 7.5);
      const nsTargetZ = state.nightstandDrawerOpen ? 0.42 : 0.236;
      nsDrawerNode.pos[2] += (nsTargetZ - nsDrawerNode.pos[2]) * Math.min(1, dt * 10);
      const dTargetZ = state.drawerOpen ? -3.95 : -4.3;
      drawerNode.pos[2] += (dTargetZ - drawerNode.pos[2]) * Math.min(1, dt * 10);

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

      // Subtle CRT TV flicker (only when house power is ON!)
      if (state.tvOn && state.powerOn) {
        state.tvLight.range = 4.6 + Math.sin(timeAcc * 22) * 0.22;
      }
    }

    // Master House Electrical Power Controller (cuts ALL lights, TV & fridge power when generator gasoline hits 0%!)
    function setPowerEnabled(on) {
      state.powerOn = !!on;
      Object.values(state.lights).forEach((entry) => {
        const lit = state.powerOn && entry.on;
        if (entry.light) entry.light.enabled = lit;
        if (entry.bulb) entry.bulb.emissive = lit ? 0.78 : 0.0;
        if (entry.shade && entry.shade.emissive !== undefined && entry === state.lights.bedLamp) {
          entry.shade.emissive = lit ? 0.32 : 0.0;
        }
      });
      state.vanityGlobes.forEach((g) => { g.emissive = state.powerOn ? 0.92 : 0.0; });
      if (state.tvScreen && state.tvLight) {
        const tvLive = state.powerOn && state.tvOn;
        state.tvScreen.tex = tvLive ? 'tvAlert' : 'tvOff';
        state.tvScreen.emissive = tvLive ? 0.7 : 0.0;
        state.tvLight.enabled = tvLive;
      }
      fridgeLight.enabled = state.powerOn && state.fridgeOpen;
      fridgeBulb.emissive = (state.powerOn && state.fridgeOpen) ? 0.95 : 0.0;
      if (!state.powerOn) {
        global.SoundEngine.setFreezerMotor(false);
      } else if (state.fridgeOpen) {
        global.SoundEngine.setFreezerMotor(true);
      }
    }

    return { state, update, setPowerEnabled, setCharacterPreset };
  }

  global.HouseBuilder = { buildHouse };
})(window);
