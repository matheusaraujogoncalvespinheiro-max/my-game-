/* js/exterior.js — Full Open Exterior (House Porch, Generator, 3D Jerrycans, Car, Streetlight, Favela & HGP) */
(function (global) {
  'use strict';

  function buildCena2(engine, callbacks) {
    const state = {
      energy: 5000.0,      // 5000W generator reserve per charge; 0W drain when idle!
      maxEnergy: 5000.0,
      fuel: 100.0,         // Derived percentage (0..100) for HUD/bar compatibility
      currentWatts: 0.0,
      activeLoads: [],
      powerOn: true,
      hospitalPowerOn: false,
      hospitalFuel: 0.0,   // 0..100 gasoline inside 5x giant Hospital Tractor Generator
      elevatorFloor: 0,    // 0..3 -> Floor 1..4
      elevatorTargetFloor: 0,
      elevatorY: 0.0,
      elevatorParts: { gear1: false, gear2: false, spring: false, wiring: false },
      lowFuelWarned: false,
      critFuelWarned: false,
      carHeadlightsOn: true,
      gateUnlocked: false,
      gateOpen: false,
      keyFound: false,
      heldCan: { hasCan: false, fuel: 0 },
      cameras: [],
      hospitalMonster: null,
      hospitalLights: [],
      scarecrow: {
        phase: 1,
        wateredToday: false,
        dryDays: 0,
        awake: false,
        mode: 'stalk',
        attackCooldown: 0,
        patrolIdx: 0
      },
      scarecrowActor: null,
      monsterState: {
        mode: 'feed',
        aiState: 'feed',
        hasNoticed: false,
        attackCooldown: 0,
        paralyzedSoundPlayed: false,
        soundTarget: null,
        soundTimer: 0,
        velY: 0,
        lastKnownPos: null,
        lastSeenTimer: 0,
        patrolIdx: 0,
        patrolWait: 0,
        ambushTimer: 0,
        stuckTimer: 0,
        psychPhase: 'none',
        psychTimer: 0,
        psychCooldown: 0,
        chaseAge: 0,
        justUnparalyzedTimer: 0,
        targetLight: null,
        smashTimer: 0,
        smashCooldown: 0,
        smashedCount: 0,
        whisperTimer: 2.0,
        terrifiedTarget: false
      },
      corridorLights: [],
      areas: [
        { id: 'porch',      name: 'Varanda / Entrada',       x1: -2.4,  x2: 2.4,  z1: 5.2,   z2: 8.8,   spawn: [0, 0, 6.9, Math.PI] },
        { id: 'generator',  name: 'Fundos (Motor Gerador)',  x1: -3.5,  x2: 3.5,  z1: -12.6, z2: -10.0, spawn: [0, 0, -11.95, Math.PI] },
        { id: 'drum',       name: 'Tambor de Gasolina',      x1: -6.2,  x2: -2.6, z1: 10.2,  z2: 13.6,  spawn: [-3.0, 0, 11.4, Math.PI * 0.65] },
        { id: 'wall',       name: 'Muro Pichado / Bola',     x1: 1.5,   x2: 8.0,  z1: 9.0,   z2: 15.2,  spawn: [2.2, 0, 10.6, -2.4] },
        { id: 'car',        name: 'Carro Estacionado',       x1: -6.5,  x2: 1.5,  z1: 12.0,  z2: 20.5,  spawn: [-0.8, 0, 14.2, Math.PI + 0.35] },
        { id: 'clearing',   name: 'Estrada / Poste',         x1: -18.0, x2: 18.0, z1: 9.0,   z2: 25.5,  spawn: [0, 0, 21.8, Math.PI] },
        { id: 'guarita',    name: 'Guarita do Portão',       x1: -6.0,  x2: 3.5,  z1: 25.0,  z2: 29.0,  spawn: [-0.4, 0, 26.2, Math.PI + 0.35] },
        { id: 'hgp_gen',    name: 'Gerador Gigante do HGP',  x1: -18.0, x2: -11.2,z1: 35.0,  z2: 46.0,  spawn: [-12.2, 0, 39.5, Math.PI * 0.5] },
        { id: 'hgp',        name: 'Hospital Geral de Urgência', x1: -18.0, x2: 18.0, z1: 28.0, z2: 57.5, spawn: [0, 0, 27.6, Math.PI] },
        { id: 'west_corr',  name: 'Lateral Oeste da Casa',   x1: -11.5, x2: -7.0, z1: -12.4, z2: 8.8,   spawn: [-8.4, 0, -2.0, 0] },
        { id: 'north_corr', name: 'Corredor dos Fundos',     x1: -11.5, x2: 11.0, z1: -14.0, z2: -9.8,  spawn: [-4.5, 0, -11.4, Math.PI * 0.5] },
        { id: 'east_corr',  name: 'Lateral Leste da Casa',   x1: 6.4,   x2: 11.5, z1: -12.4, z2: 8.8,   spawn: [7.8, 0, 0.5, Math.PI] }
      ]
    };

    function wBox(x, y, z, w, h, d, tex, opts = {}) {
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
        doubleSided: !!opts.doubleSided,
        dynamic: !!opts.dynamic,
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

    function makeSphereMesh(radius, segs = 16, rings = 12) {
      const positions = [];
      const normals = [];
      const uvs = [];
      const indices = [];
      for (let r = 0; r <= rings; r++) {
        const v = r / rings;
        const phi = v * Math.PI;
        const sinP = Math.sin(phi);
        const cosP = Math.cos(phi);
        for (let s = 0; s <= segs; s++) {
          const u = s / segs;
          const theta = u * Math.PI * 2;
          const nx = sinP * Math.cos(theta);
          const ny = cosP;
          const nz = sinP * Math.sin(theta);
          positions.push(nx * radius, ny * radius, nz * radius);
          normals.push(nx, ny, nz);
          uvs.push(u, v);
        }
      }
      const stride = segs + 1;
      for (let r = 0; r < rings; r++) {
        for (let s = 0; s < segs; s++) {
          const a = r * stride + s;
          const b = a + 1;
          const c = a + stride;
          const d = c + 1;
          indices.push(a, b, c, b, d, c);
        }
      }
      return engine.customMesh(positions, normals, uvs, indices, [-radius, -radius, -radius], [radius, radius, radius]);
    }

    // =========================================================================
    // 1. CONCRETE SIDEWALKS AROUND HOUSE + OPEN YARD GRASS TERRAIN
    //    (Partitioned outside house interior & basement — ZERO clipping!)
    // =========================================================================
    const FY = -0.14; // Top floor surface at -0.06, cleanly below interior wooden floors (0.00)
    // South front sidewalk (z = 6.2 -> 9.0, x = -9.8 -> +9.2)
    wBox(-0.3, FY, 7.6, 19.0, 0.16, 2.8, 'concrete', { uvScale: [10, 2] });
    // Generator Bay & Bathroom-South concrete pad (x = -7.2 -> -2.0, z = 3.8 -> 6.2)
    wBox(-4.6, FY, 5.0, 5.2, 0.16, 2.4, 'concrete', { uvScale: [3, 2] });
    // West sidewalk (x = -9.8 -> -7.2, z = -12.6 -> 6.2)
    wBox(-8.5, FY, -3.2, 2.6, 0.16, 18.8, 'concrete', { uvScale: [2, 10] });
    // East sidewalk (x = +6.6 -> +9.2, z = -12.6 -> 6.2)
    wBox(7.9, FY, -3.2, 2.6, 0.16, 18.8, 'concrete', { uvScale: [2, 10] });
    // North rear sidewalk (z = -12.6 -> -10.0, x = -9.8 -> +9.2)
    wBox(-0.3, FY, -11.3, 19.0, 0.16, 2.6, 'concrete', { uvScale: [10, 2] });
    // Small exterior concrete notch fills matching L-shaped house perimeter
    wBox(-6.4, FY, 1.8, 1.6, 0.16, 4.0, 'concrete', { uvScale: [1, 2] });
    wBox(-5.0, FY, -7.5, 4.4, 0.16, 5.0, 'concrete', { uvScale: [2, 2] });
    wBox( 4.7, FY, -7.5, 3.8, 0.16, 5.0, 'concrete', { uvScale: [2, 2] });
    wBox( 5.9, FY,  4.7, 1.4, 0.16, 3.0, 'concrete', { uvScale: [1, 2] });

    // Open Grass Yard Terrain Strips (top surface at -0.075, cleanly outside house & basement)
    wBox(-0.3,  -0.155, 23.6, 44.0, 0.16, 29.2, 'grassDark', { uvScale: [18, 12] }); // South front yard (z = 9.0 .. 38.2)
    wBox(-16.05,-0.155, -1.8, 12.5, 0.16, 21.6, 'grassDark', { uvScale: [5, 9] });   // West yard (x = -22.3 .. -9.8)
    wBox( 15.45,-0.155, -1.8, 12.5, 0.16, 21.6, 'grassDark', { uvScale: [5, 9] });   // East yard (x = +9.2 .. +21.7)
    wBox(-0.3,  -0.155, -16.6, 44.0, 0.16, 8.0, 'grassDark', { uvScale: [18, 4] });  // North rear yard (z = -20.6 .. -12.6)

    // Low perimeter property fence (back & far sides — keeps full view of street, car, favela & HGP!)
    wBox(-19.5, 0.45, 5.5, 0.25, 1.15, 47.0, 'houseStoneBase', { uvScale: [18, 1], color: [0.62, 0.65, 0.60], collide: true });
    wBox( 19.5, 0.45, 5.5, 0.25, 1.15, 47.0, 'houseStoneBase', { uvScale: [18, 1], color: [0.62, 0.65, 0.60], collide: true });
    wBox( -0.3, 0.45, -17.5, 39.2, 1.15, 0.25, 'houseStoneBase', { uvScale: [15, 1], color: [0.62, 0.65, 0.60], collide: true });

    // House exterior perimeter kept completely DARK (use player flashlight [F] around the house!)

    // =========================================================================
    // 2. COMPLETE 3D EXTERIOR HOUSE CLADDING, ROOF, GABLES, WINDOWS & PORCH
    // =========================================================================
    function buildExteriorWindow(cfg) {
      const ww = cfg.w || 1.02;
      const wh = cfg.h || 1.30;
      const d = cfg.dir;
      const trimCol = [0.92, 0.86, 0.80];

      const mwBox = (u, v, out, su, sv, sout, tex, opts = {}) => {
        if (cfg.axis === 'z') {
          return wBox(cfg.x + u, cfg.y + v, cfg.z + d * out, su, sv, sout, tex, opts);
        }
        return wBox(cfg.x + d * out, cfg.y + v, cfg.z + u, sout, sv, su, tex, opts);
      };

      const winInteract = cfg.label ? {
        getLabel: () => cfg.label,
        onInteract: () => {
          callbacks.onSubtitle && callbacks.onSubtitle('A cortina preta está fechada por dentro.');
        }
      } : null;

      if (!cfg.seeThrough) {
        mwBox(0, 0, 0.014, ww - 0.04, wh - 0.04, 0.018, 'windowClosedCurtain', {
          stretchUV: true,
          emissive: 0.0,
          interactable: winInteract
        });
      }

      const sashOut = 0.042;
      mwBox(0,  wh * 0.5 - 0.030, sashOut, ww - 0.04, 0.040, 0.034, 'doorTrim', { color: trimCol });
      mwBox(0, -wh * 0.5 + 0.030, sashOut, ww - 0.04, 0.040, 0.034, 'doorTrim', { color: trimCol });
      mwBox(-ww * 0.5 + 0.030, 0, sashOut, 0.040, wh - 0.04, 0.034, 'doorTrim', { color: trimCol });
      mwBox( ww * 0.5 - 0.030, 0, sashOut, 0.040, wh - 0.04, 0.034, 'doorTrim', { color: trimCol });
      mwBox(0, 0, sashOut - 0.004, 0.032, wh - 0.08, 0.026, 'doorTrim', { color: [0.85, 0.78, 0.72] });
      mwBox(0, 0, sashOut - 0.006, ww - 0.08, 0.026, 0.024, 'doorTrim', { color: [0.85, 0.78, 0.72] });

      mwBox(-ww * 0.5 - 0.034, 0, 0.050, 0.068, wh + 0.08, 0.064, 'doorTrim', { color: trimCol });
      mwBox( ww * 0.5 + 0.034, 0, 0.050, 0.068, wh + 0.08, 0.064, 'doorTrim', { color: trimCol });
      mwBox(0, wh * 0.5 + 0.040, 0.056, ww + 0.16, 0.070, 0.074, 'doorTrim', { color: trimCol });
      mwBox(0, wh * 0.5 + 0.082, 0.070, ww + 0.22, 0.038, 0.098, 'doorTrim', { color: [1.02, 0.96, 0.90] });
      mwBox(0, -wh * 0.5 - 0.030, 0.082, ww + 0.20, 0.052, 0.138, 'houseStoneBase', { color: [0.95, 0.96, 0.94] });
      mwBox(0, -wh * 0.5 - 0.072, 0.042, ww + 0.10, 0.038, 0.054, 'doorTrim', { color: [0.78, 0.72, 0.66] });
    }

    function cladWall(axis, coord, start, end, height, openings) {
      const sorted = (openings || []).slice().sort((a, b) => a.from - b.from);
      const segs = [];
      let cur = start;
      for (const op of sorted) {
        if (op.from > cur + 0.005) segs.push({ from: cur, to: op.from, bot: 0, top: height });
        if (op.bottom > 0.005) segs.push({ from: op.from, to: op.to, bot: 0, top: op.bottom });
        if (op.top < height - 0.005) segs.push({ from: op.from, to: op.to, bot: op.top, top: height });
        cur = op.to;
      }
      if (cur < end - 0.005) segs.push({ from: cur, to: end, bot: 0, top: height });

      for (const s of segs) {
        const len = s.to - s.from;
        const sh = s.top - s.bot;
        const mid = (s.from + s.to) * 0.5;
        const my = (s.bot + s.top) * 0.5;
        if (axis === 'z') {
          wBox(mid, my, coord, len, sh, 0.04, 'houseExteriorWall', { uvScale: [Math.max(1, len * 0.5), Math.max(1, sh * 0.5)] });
        } else {
          wBox(coord, my, mid, 0.04, sh, len, 'houseExteriorWall', { uvScale: [Math.max(1, len * 0.5), Math.max(1, sh * 0.5)] });
        }
      }
    }

    const EH = 3.12;
    // Hallway South Front Wall (REAL open doorway + 2 REAL see-through windows!)
    cladWall('z', 5.21, -2.02, 2.02, EH, [
      { from: -1.58, to: -0.82, bottom: 0.85, top: 2.22 },
      { from: -0.55, to:  0.55, bottom: 0.0,  top: 2.24 },
      { from:  0.82, to:  1.58, bottom: 0.85, top: 2.22 }
    ]);
    buildExteriorWindow({ x: -1.20, y: 1.535, z: 5.22, axis: 'z', dir: 1, w: 0.78, h: 1.38, seeThrough: true });
    buildExteriorWindow({ x:  1.20, y: 1.535, z: 5.22, axis: 'z', dir: 1, w: 0.78, h: 1.38, seeThrough: true });

    // Hallway West Exposed Wall (REAL see-through window moved past Bathroom South Wall at z=3.81!)
    cladWall('x', -2.01, 3.82, 5.22, EH, [{ from: 3.94, to: 4.90, bottom: 0.85, top: 2.22 }]);
    buildExteriorWindow({ x: -2.02, y: 1.535, z: 4.42, axis: 'x', dir: -1, w: 0.96, h: 1.38, seeThrough: true });

    // Bathroom South Wall & West Wall (with true open see-through window frame matching interior)
    cladWall('z', 3.81, -5.62, -1.98, EH, []);
    wBox(-3.80, 0.16, 3.83, 3.68, 0.42, 0.08, 'houseStoneBase', { uvScale: [3, 1] });
    cladWall('x', -5.61, 0.0, 3.82, EH, [{ from: 2.35, to: 3.25, bottom: 1.15, top: 2.25 }]);
    wBox(-5.63, 0.16, 1.91, 0.08, 0.42, 3.84, 'houseStoneBase', { uvScale: [3, 1] });
    buildExteriorWindow({ x: -5.62, y: 1.70, z: 2.80, axis: 'x', dir: -1, w: 0.92, h: 1.14, seeThrough: true });

    // Living Room, Bedroom, Office, Kitchen & Storage Exterior Cladding + Clean Open Windows
    cladWall('z', -0.19, -7.22, -5.58, EH, []);
    cladWall('x', -7.21, -5.02, -0.18, EH, [{ from: -3.50, to: -1.70, bottom: 0.78, top: 2.28 }]);
    wBox(-7.23, 0.16, -2.60, 0.08, 0.42, 4.86, 'houseStoneBase', { uvScale: [3, 1] });
    buildExteriorWindow({ x: -7.22, y: 1.54, z: -2.60, axis: 'x', dir: -1, w: 1.76, h: 1.48, seeThrough: true });
    cladWall('z', -5.01, -7.22, -2.78, EH, []);

    cladWall('x', -2.81, -10.02, -5.00, EH, []);
    cladWall('z', -10.01, -2.82, 2.82, EH, []);
    wBox(0, 0.16, -10.03, 5.66, 0.42, 0.08, 'houseStoneBase', { uvScale: [4, 1] });
    buildExteriorWindow({ x: -1.35, y: 1.56, z: -10.02, axis: 'z', dir: -1, w: 1.18, h: 1.38, label: 'Janela do Quarto (Cortina fechada)' });
    buildExteriorWindow({ x:  1.35, y: 1.56, z: -10.02, axis: 'z', dir: -1, w: 1.18, h: 1.38, label: 'Janela do Quarto (Cortina fechada)' });
    cladWall('x', 2.81, -10.02, -5.00, EH, []);

    cladWall('z', -5.01, 2.78, 6.62, EH, []);
    cladWall('x', 6.61, -5.02, 3.22, EH, [
      { from: -3.55, to: -2.25, bottom: 0.85, top: 2.25 },
      { from:  1.05, to:  2.25, bottom: 0.95, top: 2.25 }
    ]);
    wBox(6.63, 0.16, -0.90, 0.08, 0.42, 8.26, 'houseStoneBase', { uvScale: [5, 1] });
    buildExteriorWindow({ x: 6.62, y: 1.56, z: -2.90, axis: 'x', dir: 1, w: 1.28, h: 1.38, seeThrough: true });
    buildExteriorWindow({ x: 6.62, y: 1.60, z:  1.65, axis: 'x', dir: 1, w: 1.18, h: 1.30, seeThrough: true });
    cladWall('z', 3.21, 5.18, 6.62, EH, []);

    cladWall('z', 6.21, 1.98, 5.22, EH, []);
    wBox(3.60, 0.16, 6.23, 3.28, 0.42, 0.08, 'houseStoneBase', { uvScale: [3, 1] });
    cladWall('x', 5.21, 3.20, 6.22, EH, []);
    wBox(5.23, 0.16, 4.71, 0.08, 0.42, 3.04, 'houseStoneBase', { uvScale: [2, 1] });
    cladWall('x', 2.00, 5.18, 6.22, EH, []);

    [
      [-2.02, 5.21], [2.00, 5.21], [2.00, 6.21], [5.21, 6.21],
      [-5.61, 3.81], [-7.21, -0.19], [-7.21, -5.01], [6.61, -5.01], [6.61, 3.21],
      [-2.81, -10.01], [2.81, -10.01]
    ].forEach(([cx, cz]) => {
      wBox(cx, 1.56, cz, 0.22, 3.16, 0.22, 'houseStoneBase', { color: [0.85, 0.88, 0.86] });
    });

    // Full Two-Slope Colonial Clay-Tiled Pitched Roof + Gables + Chimney
    const mainZC = -1.6;
    const roofW = 14.8, roofCX = -0.3, ridgeY = 5.65, eaveY = 3.08, halfSpanZ = 8.4;
    const roofPitch = Math.atan2(ridgeY - eaveY, halfSpanZ);
    const slopeLen = Math.hypot(halfSpanZ + 0.35, ridgeY - eaveY + 0.1);
    wBox(roofCX, (ridgeY + eaveY) * 0.5 + 0.04, mainZC + halfSpanZ * 0.5, roofW, 0.18, slopeLen, 'roofTiles', { rot: [roofPitch, 0, 0], uvScale: [9, 5] });
    wBox(roofCX, (ridgeY + eaveY) * 0.5 + 0.04, mainZC - halfSpanZ * 0.5, roofW, 0.18, slopeLen, 'roofTiles', { rot: [-roofPitch, 0, 0], uvScale: [9, 5] });
    // Dark wood-paneled sloped soffits under both roof planes + full horizontal exterior eave soffit ('forro do beiral') sealing setbacks!
    wBox(roofCX, (ridgeY + eaveY) * 0.5 - 0.055, mainZC + halfSpanZ * 0.5, roofW - 0.08, 0.06, slopeLen - 0.12, 'ceiling', { rot: [roofPitch, 0, 0], uvScale: [9, 5], color: [0.68, 0.52, 0.38] });
    wBox(roofCX, (ridgeY + eaveY) * 0.5 - 0.055, mainZC - halfSpanZ * 0.5, roofW - 0.08, 0.06, slopeLen - 0.12, 'ceiling', { rot: [-roofPitch, 0, 0], uvScale: [9, 5], color: [0.68, 0.52, 0.38] });
    wBox(roofCX, 3.06, mainZC, roofW - 0.16, 0.10, halfSpanZ * 2 + 0.20, 'ceiling', { uvScale: [10, 10], color: [0.66, 0.50, 0.36], doubleSided: true });
    wBox(roofCX, ridgeY + 0.08, mainZC, roofW + 0.1, 0.22, 0.28, 'doorTrim', { color: [0.68, 0.48, 0.36] });
    wBox(roofCX, eaveY - 0.02, mainZC + halfSpanZ + 0.22, roofW, 0.16, 0.08, 'doorTrim', { color: [0.76, 0.70, 0.64] });
    wBox(roofCX, eaveY - 0.02, mainZC - halfSpanZ - 0.22, roofW, 0.16, 0.08, 'doorTrim', { color: [0.76, 0.70, 0.64] });
    wBox(roofCX, eaveY - 0.04, mainZC + halfSpanZ + 0.28, roofW + 0.04, 0.09, 0.09, 'metal', { color: [0.36, 0.40, 0.38] });
    wBox(roofCX, eaveY - 0.04, mainZC - halfSpanZ - 0.28, roofW + 0.04, 0.09, 0.09, 'metal', { color: [0.36, 0.40, 0.38] });
    const gableH = ridgeY - 3.08;
    const westGable = engine.customMesh([0, 0, -halfSpanZ, 0, 0, halfSpanZ, 0, gableH, 0], [-1, 0, 0, -1, 0, 0, -1, 0, 0], [0, 1, 3, 1, 1.5, 0], [0, 1, 2], [-0.05, 0, -halfSpanZ], [0.05, gableH, halfSpanZ]);
    const eastGable = engine.customMesh([0, 0, halfSpanZ, 0, 0, -halfSpanZ, 0, gableH, 0], [1, 0, 0, 1, 0, 0, 1, 0, 0], [0, 1, 3, 1, 1.5, 0], [0, 1, 2], [-0.05, 0, -halfSpanZ], [0.05, gableH, halfSpanZ]);
    engine.addNode({ pos: [roofCX - roofW * 0.49, 3.08, mainZC], mesh: westGable, tex: 'houseExteriorWall', doubleSided: true });
    engine.addNode({ pos: [roofCX + roofW * 0.49, 3.08, mainZC], mesh: eastGable, tex: 'houseExteriorWall', doubleSided: true });
    wBox(-3.6, 5.72, -3.2, 0.82, 1.24, 0.82, 'houseStoneBase', { color: [0.78, 0.74, 0.70] });
    wBox(-3.6, 6.38, -3.2, 0.96, 0.12, 0.96, 'concrete', { color: [0.65, 0.68, 0.66] });

    // 4 EXTERIOR 3D SECURITY CAMERAS (firmly bolted onto exterior walls with L-brackets, IR ring, rain hood & power LED!)
    function mountExteriorCamera(id, label, x, y, z, yaw, pitch, armVec) {
      const mount = engine.addNode({ pos: [x, y, z] });
      const ax = armVec[0], ay = armVec[1], az = armVec[2];
      // Bolted aluminum wall baseplate flush against house siding + corner rivets
      const isXWall = Math.abs(ax) > Math.abs(az);
      wBox(0, 0, 0, isXWall ? 0.03 : 0.14, 0.14, isXWall ? 0.14 : 0.03, 'metal', { color: [0.22, 0.25, 0.27], parent: mount });
      // Rigid tubular steel mounting arm extending from wall bracket to camera swivel knuckle
      const aLen = Math.hypot(ax, ay, az) || 0.14;
      wBox(ax * 0.5, ay * 0.5, az * 0.5, Math.max(0.036, Math.abs(ax)), Math.max(0.036, Math.abs(ay)), Math.max(0.036, Math.abs(az)), 'chromePolished', { color: [0.46, 0.50, 0.52], parent: mount });
      engine.addNode({ pos: [ax, ay, az], mesh: engine.cylinder(0.026, 0.026, 0.05, 10), tex: 'metal', color: [0.16, 0.18, 0.20] }, mount);

      const head = engine.addNode({ pos: [ax, ay - 0.035, az], rot: [pitch, yaw, 0] }, mount);
      // Streamlined weatherproof security bullet housing + overhanging sun-rain visor hood + dark optical glass lens + IR emitter ring
      wBox(0, 0, -0.09, 0.105, 0.095, 0.24, 'whitePorcelain', { color: [0.86, 0.88, 0.90], parent: head });
      wBox(0, 0.054, -0.11, 0.118, 0.020, 0.25, 'metal', { color: [0.18, 0.20, 0.22], parent: head }); // Storm hood
      wBox(0, 0, 0.032, 0.088, 0.080, 0.020, 'metal', { color: [0.14, 0.16, 0.18], parent: head }); // Rear cable gland
      engine.addNode({ pos: [0, 0, -0.212], rot: [Math.PI * 0.5, 0, 0], mesh: engine.cylinder(0.042, 0.046, 0.022, 16), tex: 'metal', color: [0.06, 0.07, 0.08] }, head);
      engine.addNode({ pos: [0, 0, -0.224], rot: [Math.PI * 0.5, 0, 0], mesh: engine.cylinder(0.024, 0.024, 0.008, 14), tex: 'chromePolished', color: [0.12, 0.18, 0.22] }, head); // Optical glass
      const led = wBox(0.030, 0.030, -0.222, 0.014, 0.014, 0.010, 'lampGlow', { color: [1.0, 0.16, 0.14], emissive: 0.95, dynamic: true, parent: head });

      state.cameras.push({
        id,
        label,
        pos: [x + ax, y + ay - 0.06, z + az],
        yaw,
        pitch,
        led
      });
    }
    mountExteriorCamera(1, 'CAM 01 - Visão Noturna: Varanda / Frente', -2.02, 2.74, 5.10, Math.PI - 0.36, -0.26, [-0.14, 0, 0.10]);
    mountExteriorCamera(2, 'CAM 02 - Visão Noturna: Fundos / Gerador',  2.05, 2.72, -10.02, 0.38, -0.26, [0, 0, -0.14]);
    mountExteriorCamera(3, 'CAM 03 - Visão Noturna: Estrada / Hospital', 2.25, 2.68, 6.22, Math.PI + 0.12, -0.14, [0, 0, 0.14]);
    mountExteriorCamera(4, 'CAM 04 - Visão Noturna: Lateral Oeste / Mata', -7.22, 2.68, -1.40, Math.PI * 0.50, -0.22, [-0.14, 0, 0]);

    // Covered Wooden Front Porch (open on front + West side toward the Generator Bay!)
    const pZ1 = 5.20, pZ2 = 7.36, pZC = (pZ1 + pZ2) * 0.5;
    wBox(-0.04, -0.05, pZC, 4.02, 0.07, pZ2 - pZ1, 'woodFloor', { uvScale: [3, 2] });
    wBox(-0.04, -0.10, pZC, 3.96, 0.08, pZ2 - pZ1 - 0.04, 'houseStoneBase', { uvScale: [3, 1] });
    wBox(0, -0.06, pZ2 + 0.18, 2.10, 0.05, 0.34, 'woodFloor', { uvScale: [2, 1] });
    wBox(-0.04, 2.84, pZC + 0.12, 4.38, 0.12, (pZ2 - pZ1) + 0.44, 'roofTiles', { rot: [0.165, 0, 0], uvScale: [3, 2] });
    wBox(-0.04, 2.76, pZC + 0.10, 4.20, 0.05, (pZ2 - pZ1) + 0.30, 'ceiling', { rot: [0.165, 0, 0], uvScale: [3, 2] });
    wBox(-0.04, 2.58, pZ2 + 0.22, 4.40, 0.15, 0.10, 'doorTrim', { color: [0.84, 0.78, 0.72] });
    [-1.96, -1.06, 1.06, 1.88].forEach((px) => {
      wBox(px, 0.28, pZ2 - 0.08, 0.24, 0.56, 0.24, 'houseStoneBase', { collide: true });
      wBox(px, 0.58, pZ2 - 0.08, 0.28, 0.06, 0.28, 'concrete');
      wBox(px, 1.56, pZ2 - 0.08, 0.13, 1.96, 0.13, 'doorTrim', { color: [0.92, 0.86, 0.80] });
      wBox(px, 2.56, pZ2 - 0.08, 0.20, 0.08, 0.20, 'doorTrim', { color: [0.96, 0.90, 0.84] });
    });
    // Porch hanging lantern (kept OFF/dark so exterior perimeter around the house stays completely dark!)
    wBox(0, 2.66, 6.22, 0.03, 0.22, 0.03, 'metal');
    wBox(0, 2.52, 6.22, 0.20, 0.06, 0.20, 'metal', { color: [0.22, 0.24, 0.22] });
    wBox(0, 2.40, 6.22, 0.14, 0.16, 0.14, 'metal', { color: [0.25, 0.28, 0.26] });

    // =========================================================================
    // 3. REALISTIC 3D INDUSTRIAL POWER GENERATOR AT BACK OF HOUSE (x = 0, z = -10.82)
    //    + BEDROOM FUEL CONTROL PANEL + PICK-UP / FILL / POUR JERRYCAN WORKFLOW
    // =========================================================================
    const genRoot = engine.addNode({ pos: [0.0, -0.06, -10.82], rot: [0, Math.PI, 0] });
    const genVibeRoot = engine.addNode({ pos: [0, 0, 0], dynamic: true }, genRoot);

    function setTreeVisible(node, v) {
      node.visible = v;
      for (const ch of node.children) setTreeVisible(ch, v);
    }

    function pourIntoGenerator() {
      const wasDead = !state.powerOn || state.energy <= 0.1;
      if (!state.heldCan.hasCan) {
        callbacks.onSubtitle && callbacks.onSubtitle('🛢 Você precisa pegar um galão e enchê-lo de gasolina primeiro (Tambor ou Carro)!');
        return;
      }
      if (state.heldCan.fuel <= 1) {
        callbacks.onSubtitle && callbacks.onSubtitle('⚠ Seu galão está vazio! Encha no Tambor de Gasolina (pátio da frente) ou sifone do Carro.');
        return;
      }
      if (state.energy >= state.maxEnergy - 1 && state.powerOn) {
        callbacks.onSubtitle && callbacks.onSubtitle('⛽ O motor gerador já está com carga máxima (5000W)!');
        return;
      }
      const needPct = Math.max(0, 100 - (state.energy / state.maxEnergy) * 100);
      const pouredPct = Math.min(state.heldCan.fuel, Math.max(needPct, 100));
      const addedWatts = (pouredPct / 100) * state.maxEnergy;
      state.energy = Math.min(state.maxEnergy, state.energy + addedWatts);
      state.fuel = (state.energy / state.maxEnergy) * 100;
      state.heldCan.fuel = Math.max(0, state.heldCan.fuel - pouredPct);
      state.lowFuelWarned = state.fuel <= 22;
      state.critFuelWarned = state.fuel <= 8;
      if (global.SoundEngine.playGeneratorRefuel) {
        global.SoundEngine.playGeneratorRefuel(wasDead);
      }
      if (wasDead) {
        state.powerOn = true;
        applyPowerState(true);
        callbacks.onPowerChange && callbacks.onPowerChange(true);
        callbacks.onSubtitle && callbacks.onSubtitle(`⚡ Carga restaurada (${Math.round(state.energy)}W / 5000W)! A energia da casa voltou!`);
      } else {
        callbacks.onSubtitle && callbacks.onSubtitle(`⛽ Você abasteceu o motor gerador: ${Math.round(state.energy)}W / ${state.maxEnergy}W.`);
      }
      redrawFuelPanel(true);
      callbacks.onInventoryChanged && callbacks.onInventoryChanged();
    }

    const genInteract = {
      getLabel: () => {
        if (state.heldCan.hasCan && state.heldCan.fuel > 1) {
          return `⛽ Abastecer Motor (${Math.round(state.energy)}W / 5000W + Galão ${Math.round(state.heldCan.fuel)}%)`;
        }
        if (state.heldCan.hasCan) {
          return `⚠ Galão Vazio! Encha no Tambor/Carro (Carga: ${Math.round(state.energy)}W)`;
        }
        return state.powerOn
          ? `⚙ Motor Gerador (${Math.round(state.energy)}W / 5000W | Consumo: ${state.currentWatts.toFixed(1)}W)`
          : '⚡ Motor sem Carga (0W)! Pegue e encha um galão para gerar 5000W';
      },
      onInteract: pourIntoGenerator
    };

    // Concrete foundation slab + chamfered steel baseplate + 4 rubber isolator mounts (bolt-solid, no floating parts!)
    wBox(0, 0.045, 0, 1.74, 0.09, 1.10, 'concrete', { color: [0.60, 0.63, 0.61], parent: genRoot });
    wBox(0, 0.095, 0.53, 1.76, 0.025, 0.04, 'brassPolished', { color: [0.95, 0.78, 0.16], parent: genRoot });
    wBox(0, 0.135, 0, 1.28, 0.055, 0.76, 'metal', { color: [0.16, 0.18, 0.20], parent: genRoot });
    [[-0.56, -0.32], [0.56, -0.32], [-0.56, 0.32], [0.56, 0.32]].forEach(([mx, mz]) => {
      engine.addNode({ pos: [mx, 0.175, mz], mesh: engine.cylinder(0.045, 0.052, 0.055, 12), tex: 'metal', color: [0.09, 0.09, 0.10] }, genRoot);
    });

    // Welded tubular steel roll-cage frame (4 uprights, top perimeter, side grab rails & lower crossmembers)
    [[-0.60, -0.35], [0.60, -0.35], [-0.60, 0.35], [0.60, 0.35]].forEach(([cx, cz]) => {
      engine.addNode({ pos: [cx, 0.55, cz], mesh: engine.cylinder(0.022, 0.022, 0.78, 12), tex: 'metal', color: [0.22, 0.25, 0.26] }, genRoot);
    });
    engine.addNode({ pos: [0, 0.94, -0.35], rot: [0, 0, Math.PI * 0.5], mesh: engine.cylinder(0.022, 0.022, 1.24, 12), tex: 'metal', color: [0.22, 0.25, 0.26] }, genRoot);
    engine.addNode({ pos: [0, 0.94,  0.35], rot: [0, 0, Math.PI * 0.5], mesh: engine.cylinder(0.022, 0.022, 1.24, 12), tex: 'metal', color: [0.22, 0.25, 0.26] }, genRoot);
    engine.addNode({ pos: [-0.60, 0.94, 0], rot: [Math.PI * 0.5, 0, 0], mesh: engine.cylinder(0.022, 0.022, 0.74, 12), tex: 'metal', color: [0.22, 0.25, 0.26] }, genRoot);
    engine.addNode({ pos: [ 0.60, 0.94, 0], rot: [Math.PI * 0.5, 0, 0], mesh: engine.cylinder(0.022, 0.022, 0.74, 12), tex: 'metal', color: [0.22, 0.25, 0.26] }, genRoot);
    // Textured ergonomic rubber carry grips on left/right lower rails
    engine.addNode({ pos: [-0.61, 0.52, 0], rot: [Math.PI * 0.5, 0, 0], mesh: engine.cylinder(0.028, 0.028, 0.72, 12), tex: 'metal', color: [0.10, 0.11, 0.12] }, genRoot);
    engine.addNode({ pos: [ 0.61, 0.52, 0], rot: [Math.PI * 0.5, 0, 0], mesh: engine.cylinder(0.028, 0.028, 0.72, 12), tex: 'metal', color: [0.10, 0.11, 0.12] }, genRoot);

    // Sub-mounted engine crankcase + finned OHV cylinder barrel + valve cover + spark plug + air cleaner
    wBox(-0.18, 0.34, 0, 0.44, 0.30, 0.40, 'metal', { color: [0.32, 0.35, 0.37], parent: genVibeRoot, interactable: genInteract });
    // Tilted aluminum cylinder head with 5 machined cooling fin plates
    const cylHead = engine.addNode({ pos: [-0.22, 0.54, 0.05], rot: [0.22, 0, 0.26] }, genVibeRoot);
    for (let fi = 0; fi < 5; fi++) {
      wBox(0, fi * 0.036, 0, 0.24, 0.016, 0.24, 'chromePolished', { color: [0.68, 0.72, 0.73], parent: cylHead, interactable: genInteract });
    }
    wBox(0, 0.18, 0, 0.20, 0.055, 0.19, 'chromePolished', { color: [0.78, 0.82, 0.82], parent: cylHead }); // OHV rocker cover
    engine.addNode({ pos: [0.06, 0.19, 0.10], rot: [0.55, 0, 0], mesh: engine.cylinder(0.014, 0.016, 0.065, 10), tex: 'whitePorcelain' }, cylHead); // spark plug
    // Cylindrical black air filter box & carburetor + braided fuel hose down from tank
    engine.addNode({ pos: [-0.18, 0.52, 0.24], rot: [0, 0, Math.PI * 0.5], mesh: engine.cylinder(0.085, 0.085, 0.18, 16), tex: 'metal', color: [0.11, 0.12, 0.13] }, genVibeRoot);
    engine.addNode({ pos: [-0.14, 0.63, 0.16], rot: [0.25, 0, 0.15], mesh: engine.cylinder(0.009, 0.009, 0.22, 8), tex: 'metal', color: [0.12, 0.12, 0.12] }, genVibeRoot);

    // Ribbed Industrial Alternator Stator Drum + Vented Endbell + Front AC Outlet Box
    engine.addNode({ pos: [0.26, 0.42, 0], rot: [0, 0, Math.PI * 0.5], mesh: engine.cylinder(0.205, 0.205, 0.44, 24), tex: 'metal', color: [0.22, 0.36, 0.46], interactable: genInteract }, genVibeRoot);
    engine.addNode({ pos: [0.49, 0.42, 0], rot: [0, 0, Math.PI * 0.5], mesh: engine.cylinder(0.185, 0.205, 0.08, 20), tex: 'chromePolished', color: [0.54, 0.58, 0.60], interactable: genInteract }, genVibeRoot);
    wBox(0.28, 0.58, 0.23, 0.24, 0.20, 0.10, 'metal', { color: [0.18, 0.22, 0.24], parent: genVibeRoot, interactable: genInteract });
    wBox(0.24, 0.58, 0.285, 0.055, 0.055, 0.015, 'brassPolished', { color: [0.12, 0.12, 0.12], parent: genVibeRoot });
    wBox(0.32, 0.58, 0.285, 0.055, 0.055, 0.015, 'brassPolished', { color: [0.12, 0.12, 0.12], parent: genVibeRoot });

    // Clean Circular Recoil Starter & Recessed Flywheel Cooling Shroud (NO protruding box glitches!)
    engine.addNode({ pos: [-0.43, 0.42, 0], rot: [0, 0, Math.PI * 0.5], mesh: engine.cylinder(0.19, 0.20, 0.07, 22), tex: 'metal', color: [0.76, 0.16, 0.13], interactable: genInteract }, genVibeRoot);
    engine.addNode({ pos: [-0.47, 0.42, 0], rot: [0, 0, Math.PI * 0.5], mesh: engine.torus(0.165, 0.014, 20, 8), tex: 'chromePolished', color: [0.22, 0.24, 0.24] }, genVibeRoot);
    const genFlywheel = engine.addNode({ pos: [-0.46, 0.42, 0] }, genVibeRoot);
    engine.addNode({ pos: [0, 0, 0], rot: [0, 0, Math.PI * 0.5], mesh: engine.cylinder(0.145, 0.145, 0.025, 18), tex: 'metal', color: [0.18, 0.20, 0.22] }, genFlywheel);
    wBox(-0.015, 0, 0, 0.014, 0.24, 0.032, 'chromePolished', { color: [0.78, 0.80, 0.80], parent: genFlywheel });
    wBox(-0.015, 0, 0, 0.014, 0.032, 0.24, 'chromePolished', { color: [0.78, 0.80, 0.80], parent: genFlywheel });
    // Pull-cord starter grip handle on left shroud
    engine.addNode({ pos: [-0.50, 0.54, 0.12], rot: [0.6, 0, 0], mesh: engine.cylinder(0.014, 0.014, 0.09, 10), tex: 'metal', color: [0.12, 0.12, 0.12] }, genVibeRoot);

    // Sculpted Red Metal Saddle Fuel Tank + Chrome Screw Cap + Sight Gauge + Perforated Muffler!
    wBox(-0.02, 0.81, 0, 0.90, 0.17, 0.50, 'jerrycanBody', { color: [0.88, 0.16, 0.13], parent: genRoot, interactable: genInteract, stretchUV: true });
    wBox(-0.02, 0.725, 0, 0.93, 0.025, 0.52, 'metal', { color: [0.46, 0.10, 0.09], parent: genRoot }); // welded tank flange seam
    engine.addNode({ pos: [-0.28, 0.905, 0.10], mesh: engine.cylinder(0.044, 0.048, 0.042, 16), tex: 'chromePolished', interactable: genInteract }, genRoot);
    // Amber tank fuel sight indicator strip along front edge (+Z in local = -Z facing player behind house!)
    wBox(-0.10, 0.81, 0.254, 0.22, 0.032, 0.012, 'brassPolished', { color: [0.95, 0.74, 0.15], parent: genRoot });

    // Cylindrical Exhaust Muffler + Silver Perforated Heat Shield + Angled Tailpipe pointing cleanly outward!
    engine.addNode({ pos: [-0.34, 0.64, 0.28], rot: [0, 0, Math.PI * 0.5], mesh: engine.cylinder(0.068, 0.068, 0.30, 16), tex: 'metal', color: [0.18, 0.18, 0.19] }, genVibeRoot);
    engine.addNode({ pos: [-0.34, 0.64, 0.30], rot: [0, 0, Math.PI * 0.5], mesh: engine.cylinder(0.075, 0.075, 0.24, 16, false), tex: 'chromePolished', color: [0.62, 0.65, 0.66], doubleSided: true }, genVibeRoot);
    engine.addNode({ pos: [-0.49, 0.66, 0.36], rot: [0.45, 0, -0.35], mesh: engine.cylinder(0.022, 0.024, 0.16, 12), tex: 'metal', color: [0.28, 0.26, 0.24] }, genVibeRoot);

    // Armored Power Conduit Pipe bolted neatly into House Rear Wall Breaker Box (x = 0.0, z = -10.03)!
    engine.addNode({ pos: [-0.36, 0.58, -0.54], rot: [Math.PI * 0.5, 0, 0], mesh: engine.cylinder(0.028, 0.028, 0.52, 10), tex: 'metal', color: [0.10, 0.11, 0.12] }, genRoot);
    engine.addNode({ pos: [-0.36, 1.00, -0.78], mesh: engine.cylinder(0.028, 0.028, 0.88, 10), tex: 'metal', color: [0.10, 0.11, 0.12] }, genRoot);
    wBox(0.36, 1.46, -10.04, 0.44, 0.56, 0.14, 'metal', { color: [0.32, 0.36, 0.35] }); // Exterior rear breaker box on bedroom back wall

    // --- HIGH-DETAIL SCULPTED 3D NATO 20L GASOLINE JERRYCANS ---
    function makeJerrycanBodyMesh() {
      const W = 0.33, halfW = W * 0.5, halfD = 0.086;
      const segU = 20, segV = 24;
      const positions = [], normals = [], uvs = [], indices = [];

      function smoothstep(edge0, edge1, x) {
        const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
        return t * t * (3 - 2 * t);
      }
      function sampleProfile(u, v) {
        const px = (u - 0.5) * 2 * halfW;
        // Top NATO contour: chamfer left shoulder, flat handle deck, angled right pour-neck shoulder
        let topY = 0.435;
        if (u < 0.12) topY = 0.395 + 0.040 * (u / 0.12);
        else if (u > 0.60) topY = 0.435 - 0.105 * ((u - 0.60) / 0.40);
        // Flat base with slight bottom-corner stamping chamfer
        const edgeX = Math.max(0, (Math.abs(u - 0.5) * 2 - 0.84) / 0.16);
        const botY = 0.022 * Math.pow(edgeX, 1.6);
        const py = botY + (1 - v) * (topY - botY);

        // Beveled edge depth + genuine 3D stamped X-reinforcement grooves + central stamped oval
        const edgeDist = Math.min(u, 1 - u, v, 1 - v);
        const bev = Math.min(1, edgeDist / 0.105);
        const depthFactor = 0.62 + 0.38 * Math.sin(bev * Math.PI * 0.5);

        const nu = (u - 0.5) / 0.34;
        const nv = (v - 0.54) / 0.32;
        const boxMax = Math.max(Math.abs(nu), Math.abs(nv));
        let relief = 0;
        if (boxMax < 1.0) {
          const mask = 1 - smoothstep(0.76, 1.0, boxMax);
          const dDiag = Math.min(Math.abs(nu - nv), Math.abs(nu + nv));
          const groove = Math.exp(-Math.pow(dDiag / 0.15, 2)) * 0.0082 * mask;
          const oval = Math.exp(-Math.pow((nu * nu * 1.9 + nv * nv * 1.15) / 0.13, 2)) * 0.0045;
          relief = oval - groove;
        }
        const pzAbs = halfD * depthFactor + relief;
        return [px, py, pzAbs];
      }

      // Broad stamped front (+Z) & back (-Z) faces
      [1, -1].forEach((side) => {
        const base = positions.length / 3;
        const epsU = 1 / (segU * 2), epsV = 1 / (segV * 2);
        for (let r = 0; r <= segV; r++) {
          const v = r / segV;
          for (let i = 0; i <= segU; i++) {
            const u = i / segU;
            const p = sampleProfile(u, v);
            const pu = sampleProfile(Math.min(1, u + epsU), v);
            const pu0 = sampleProfile(Math.max(0, u - epsU), v);
            const pv = sampleProfile(u, Math.min(1, v + epsV));
            const pv0 = sampleProfile(u, Math.max(0, v - epsV));

            const tx = pu[0] - pu0[0], ty = pu[1] - pu0[1], tz = (pu[2] - pu0[2]) * side;
            const bx = pv[0] - pv0[0], by = pv[1] - pv0[1], bz = (pv[2] - pv0[2]) * side;
            let nx = (by * tz - bz * ty) * side;
            let ny = (bz * tx - bx * tz) * side;
            let nz = (bx * ty - by * tx) * side;
            const nl = Math.hypot(nx, ny, nz) || 1;
            positions.push(p[0], p[1], p[2] * side);
            normals.push(nx / nl, ny / nl, nz / nl);
            uvs.push(u, v);
          }
        }
        const stride = segU + 1;
        for (let r = 0; r < segV; r++) {
          for (let i = 0; i < segU; i++) {
            const a = base + r * stride + i, b = a + 1, c = a + stride, d = c + 1;
            if (side > 0) indices.push(a, c, d, a, d, b);
            else indices.push(a, d, c, a, b, d);
          }
        }
      });

      // Closed perimeter rim + subtle raised center steel weld seam bead (clockwise XY loop)
      const loopUV = [];
      for (let i = 0; i < segU; i++) loopUV.push([i / segU, 0, 0, 1]);       // Top edge L->R
      for (let r = 0; r < segV; r++) loopUV.push([1, r / segV, 1, 0]);       // Right edge T->B
      for (let i = segU; i > 0; i--) loopUV.push([i / segU, 1, 0, -1]);      // Bottom edge R->L
      for (let r = segV; r > 0; r--) loopUV.push([0, r / segV, -1, 0]);      // Left edge B->T
      loopUV.push([0, 0, 0, 1]);

      const seamBase = positions.length / 3;
      const seamZSteps = [1.0, 0.25, 0.0, -0.25, -1.0];
      const seamFlare  = [0.0, 0.0018, 0.0045, 0.0018, 0.0];
      for (let k = 0; k < loopUV.length; k++) {
        const [u, v, ox, oy] = loopUV[k];
        const p = sampleProfile(u, v);
        for (let rz = 0; rz < seamZSteps.length; rz++) {
          const flare = seamFlare[rz];
          positions.push(p[0] + ox * flare, p[1] + oy * flare, p[2] * seamZSteps[rz]);
          normals.push(ox, oy, seamZSteps[rz] * 0.25);
          uvs.push(k / loopUV.length, rz / (seamZSteps.length - 1));
        }
      }
      const zLen = seamZSteps.length;
      for (let k = 0; k < loopUV.length - 1; k++) {
        for (let rz = 0; rz < zLen - 1; rz++) {
          const a = seamBase + k * zLen + rz;
          const b = a + zLen;
          const c = a + 1;
          const d = b + 1;
          indices.push(a, b, c, b, d, c);
        }
      }
      return engine.customMesh(positions, normals, uvs, indices, [-halfW, 0, -halfD], [halfW, 0.445, halfD]);
    }

    const jerrycanBodyMesh = makeJerrycanBodyMesh();
    const jerrycanCapMesh = engine.lathe([
      [0.0, 0.0], [0.032, 0.0], [0.032, 0.012], [0.029, 0.014],
      [0.029, 0.024], [0.024, 0.027], [0.0, 0.027]
    ], 16);
    const jerrycanNozzleMesh = engine.lathe([
      [0.024, 0.0], [0.024, 0.025], [0.016, 0.055], [0.012, 0.125],
      [0.010, 0.175], [0.009, 0.18], [0.006, 0.18], [0.008, 0.05]
    ], 14);

    // Pick-up / Fill / Pour Jerrycans (empty resting cans on ground -> fill at 200L Drum or Car -> pour into Generator!)
    const restingCans = [];
    function makePickCanInteract(canRef) {
      return {
        getLabel: () => state.heldCan.hasCan
          ? `🛢 Galão na Mão (${Math.round(state.heldCan.fuel)}%) — Encha no Tambor/Carro ou despeje no motor`
          : '🛢 Pegar Galão de Gasolina',
        onInteract: () => {
          if (state.heldCan.hasCan) {
            callbacks.onSubtitle && callbacks.onSubtitle(
              state.heldCan.fuel > 1
                ? 'Você já carrega um galão cheio! Leve-o até o motor atrás da casa para despejar.'
                : 'Você já está com um galão vazio! Encha-o no Tambor de Gasolina ou no Carro.'
            );
            return;
          }
          if (callbacks.canPickupItem && !callbacks.canPickupItem()) {
            return;
          }
          state.heldCan.hasCan = true;
          state.heldCan.fuel = 0;
          setTreeVisible(canRef.node, false);
          if (global.SoundEngine.playSwitchClick) global.SoundEngine.playSwitchClick();
          callbacks.onInventoryChanged && callbacks.onInventoryChanged();
          callbacks.onSubtitle && callbacks.onSubtitle('🛢 Você pegou o galão vazio (guardado na mochila)! Encha no Tambor de Gasolina ou no Carro.');
        }
      };
    }

    // 200L Ribbed Steel Gasoline Drum + Rotary Hand Pump near Front-West Yard (-4.4, 11.8)
    const drumInteract = {
      getLabel: () => {
        if (!state.heldCan.hasCan) return '🛢 Tambor de Gasolina 200L (Pegue um galão antes)';
        if (state.heldCan.fuel >= 99.5) return '⛽ Galão Cheio (100%) — Despeje no motor atrás da casa';
        return '🛢 Encher Galão com Gasolina (100%)';
      },
      onInteract: () => {
        if (!state.heldCan.hasCan) {
          callbacks.onSubtitle && callbacks.onSubtitle('Pegue um galão vazio (ao lado do motor atrás da casa ou perto do carro) antes de encher aqui!');
          return;
        }
        if (state.heldCan.fuel >= 99.5) {
          callbacks.onSubtitle && callbacks.onSubtitle('O galão já está cheio (100%)! Leve até o motor gerador nos fundos da casa.');
          return;
        }
        state.heldCan.fuel = 100;
        if (global.SoundEngine.playGeneratorRefuel) global.SoundEngine.playGeneratorRefuel(false);
        callbacks.onInventoryChanged && callbacks.onInventoryChanged();
        callbacks.onSubtitle && callbacks.onSubtitle('⛽ Galão cheio (100%)! Vá aos fundos da casa e despeje no motor gerador.');
      }
    };
    const drumRoot = engine.addNode({ pos: [-4.4, -0.075, 11.8] });
    wBox(0, 0.045, 0, 0.92, 0.09, 0.92, 'woodDark', { parent: drumRoot }); // Wooden pallet
    engine.addNode({ pos: [0, 0.54, 0], mesh: engine.cylinder(0.31, 0.31, 0.90, 22), tex: 'jerrycanBody', color: [0.88, 0.16, 0.13], interactable: drumInteract }, drumRoot);
    [0.32, 0.76].forEach((ry) => {
      engine.addNode({ pos: [0, ry, 0], mesh: engine.torus(0.315, 0.014, 22, 8), tex: 'metal', color: [0.20, 0.22, 0.22] }, drumRoot);
    });
    wBox(0, 0.54, 0.312, 0.24, 0.18, 0.01, 'jerrycanLabel', { stretchUV: true, parent: drumRoot, interactable: drumInteract });
    // Rotary hand crank pump & bent steel spout on top of 200L drum
    engine.addNode({ pos: [-0.08, 1.18, 0], mesh: engine.cylinder(0.022, 0.026, 0.42, 12), tex: 'chromePolished', interactable: drumInteract }, drumRoot);
    engine.addNode({ pos: [-0.08, 1.36, 0.10], rot: [Math.PI * 0.5, 0, 0], mesh: engine.cylinder(0.014, 0.014, 0.22, 10), tex: 'brassPolished', color: [0.95, 0.76, 0.14] }, drumRoot);
    engine.addNode({ pos: [0.06, 1.24, 0], mesh: engine.cylinder(0.055, 0.055, 0.08, 14), tex: 'metal', color: [0.22, 0.24, 0.25], interactable: drumInteract }, drumRoot);
    wBox(0.14, 1.24, 0, 0.14, 0.02, 0.02, 'chromePolished', { rot: [0, 0, 0.4], parent: drumRoot });
    engine.addCollider(-4.88, -3.92, 11.32, 12.28, { minY: 0, maxY: 1.4, active: true });

    function buildRealisticJerrycan(jx, jy, jz, jrot, opt = {}) {
      const interact = opt.interactable || genInteract;
      const bodyTint = opt.tint || [0.92, 0.16, 0.14];
      const darkSteel = [0.48, 0.09, 0.08];
      const jc = engine.addNode({ pos: [jx, jy, jz], rot: [0, jrot, 0], dynamic: true });

      // Sculpted steel jerrycan tank body with stamped X-ribs & perimeter weld seam
      engine.addNode({
        pos: [0, 0, 0],
        mesh: jerrycanBodyMesh,
        tex: 'jerrycanBody',
        color: bodyTint,
        interactable: interact
      }, jc);

      // Top tubular 3-bar NATO carry handle assembly + darkened recessed cradle
      wBox(-0.048, 0.440, 0, 0.165, 0.016, 0.096, 'metal', { color: darkSteel, parent: jc });
      [-0.036, 0, 0.036].forEach((hz) => {
        engine.addNode({
          pos: [-0.048, 0.466, hz],
          rot: [0, 0, Math.PI * 0.5],
          mesh: engine.cylinder(0.009, 0.009, 0.145, 10),
          tex: 'jerrycanBody',
          color: bodyTint,
          interactable: interact
        }, jc);
      });
      // Vertical handle stanchions front & rear
      [-0.115, 0.018].forEach((hx) => {
        [-0.036, 0, 0.036].forEach((hz) => {
          wBox(hx, 0.452, hz, 0.018, 0.030, 0.016, 'jerrycanBody', { color: bodyTint, parent: jc });
        });
      });

      // Angled threaded steel filler neck collar + ribbed brass/yellow screw cap
      const neckPivot = engine.addNode({ pos: [0.105, 0.390, 0], rot: [0, 0, -0.58] }, jc);
      engine.addNode({ pos: [0, 0.022, 0], mesh: engine.cylinder(0.026, 0.030, 0.045, 14), tex: 'metal', color: [0.22, 0.24, 0.24], interactable: interact }, neckPivot);
      engine.addNode({ pos: [0, 0.040, 0], mesh: jerrycanCapMesh, tex: 'brassPolished', color: [0.96, 0.78, 0.14], interactable: interact }, neckPivot);
      // Cap retention collar ring & hinge lug
      engine.addNode({ pos: [0, 0.014, 0], mesh: engine.torus(0.029, 0.004, 14, 8), tex: 'metal', color: [0.15, 0.16, 0.17] }, neckPivot);

      // Optional articulated black/yellow flexible pour funnel nozzle ('bico')
      if (opt.hasNozzle) {
        if (opt.nozzleMounted) {
          engine.addNode({ pos: [0, 0.055, 0], mesh: jerrycanNozzleMesh, tex: 'brassPolished', color: [0.95, 0.76, 0.12], interactable: interact }, neckPivot);
        } else {
          // Clipped neatly along front/side body
          engine.addNode({ pos: [-0.08, 0.25, 0.095], rot: [0, 0, 0.12], mesh: jerrycanNozzleMesh, tex: 'brassPolished', color: [0.95, 0.76, 0.12] }, jc);
        }
      }

      // Crisp yellow/black "GASOLINA 20 LITROS" hazard decal affixed to front & back
      wBox(0, 0.245,  0.087, 0.148, 0.102, 0.004, 'jerrycanLabel', { stretchUV: true, parent: jc, interactable: interact });
      wBox(0, 0.245, -0.087, 0.148, 0.102, 0.004, 'jerrycanLabel', { stretchUV: true, parent: jc, interactable: interact });
      return jc;
    }

    // 2 Pickable 3D Jerrycans beside the Generator at Back of House + 1 Pickable Jerrycan beside the Car!
    [
      [1.18, -0.06, -10.82, -0.35, true,  true,  [0.92, 0.16, 0.13]],
      [-1.18,-0.06, -10.92,  0.42, true,  false, [0.86, 0.14, 0.12]],
      [-1.08,-0.075, 17.55, -0.65, true,  true,  [0.94, 0.17, 0.14]]
    ].forEach(([jx, jy, jz, jrot, hasNoz, nozMounted, tint]) => {
      const canRef = { node: null };
      canRef.node = buildRealisticJerrycan(jx, jy, jz, jrot, {
        hasNozzle: hasNoz,
        nozzleMounted: nozMounted,
        interactable: makePickCanInteract(canRef),
        tint
      });
      restingCans.push(canRef);
    });

    engine.addCollider(-0.92, 0.92, -11.42, -10.22, { minY: 0, maxY: 1.2, active: true });

    // --- LIVE DYNAMIC 3D FUEL GAUGE CONTROL PANEL (Canvas-to-WebGL Texture updated in real time!) ---
    const panelGl = engine.gl;
    const panelTex = panelGl.createTexture();
    panelGl.bindTexture(panelGl.TEXTURE_2D, panelTex);
    panelGl.texParameteri(panelGl.TEXTURE_2D, panelGl.TEXTURE_MIN_FILTER, panelGl.LINEAR);
    panelGl.texParameteri(panelGl.TEXTURE_2D, panelGl.TEXTURE_MAG_FILTER, panelGl.LINEAR);
    panelGl.texParameteri(panelGl.TEXTURE_2D, panelGl.TEXTURE_WRAP_S, panelGl.CLAMP_TO_EDGE);
    panelGl.texParameteri(panelGl.TEXTURE_2D, panelGl.TEXTURE_WRAP_T, panelGl.CLAMP_TO_EDGE);
    engine.textures.generatorPanel = panelTex;

    const pCanvas = (typeof document !== 'undefined' && document.createElement) ? document.createElement('canvas') : null;
    if (pCanvas) { pCanvas.width = 512; pCanvas.height = 512; }
    const pCtx = pCanvas && pCanvas.getContext ? pCanvas.getContext('2d') : null;
    let lastPanelSig = '';

    function redrawFuelPanel(force = false) {
      const wRem = Math.round(state.energy);
      const brk = state.lastBreakers || { appliances: true, lights: true, cameras: true, bathroom: true };
      const brkSig = `${brk.appliances?1:0}${brk.lights?1:0}${brk.cameras?1:0}${brk.bathroom?1:0}`;
      const sig = `${wRem}|${state.currentWatts.toFixed(2)}|${brkSig}|${state.activeLoads.map(l => l.name + l.watts).join(',')}`;
      if (!force && sig === lastPanelSig) return;
      lastPanelSig = sig;
      if (!pCtx || !pCanvas) return;

      const w = 512, h = 512;
      const pct = Math.max(0, Math.min(100, (state.energy / state.maxEnergy) * 100));
      const isOff = !state.powerOn || state.energy <= 0.1;
      const isLow = !isOff && pct <= 22;
      const isIdle = !isOff && state.currentWatts <= 0.001;
      const accent = isOff ? '#ff3b30' : (isLow ? '#ffaa2b' : (isIdle ? '#5bc8f5' : '#45f59c'));

      pCtx.fillStyle = '#070f0c';
      pCtx.fillRect(0, 0, w, h);
      pCtx.strokeStyle = accent;
      pCtx.lineWidth = 8;
      pCtx.strokeRect(8, 8, w - 16, h - 16);

      // Header & Charge Summary
      pCtx.fillStyle = '#d6f5e6';
      pCtx.font = 'bold 24px monospace';
      pCtx.fillText('PAINEL DE ENERGIA (5000W)', 72, 42);
      pCtx.fillStyle = accent;
      pCtx.font = 'bold 19px monospace';
      const stTxt = isOff
        ? 'SEM CARGA - MOTOR APAGADO!'
        : (isIdle ? 'MODO ESPERA (CONSUMO: 0.00W)' : `CONSUMINDO: ${state.currentWatts.toFixed(2)} W/s`);
      pCtx.fillText(stTxt, 68, 70);

      // Remaining Wattage Bar & Digital Counter
      pCtx.fillStyle = '#15251f';
      pCtx.fillRect(28, 84, w - 56, 30);
      pCtx.fillStyle = accent;
      pCtx.fillRect(30, 86, Math.max(0, (w - 60) * (pct / 100)), 26);
      pCtx.fillStyle = '#ffffff';
      pCtx.font = 'bold 19px monospace';
      pCtx.fillText(`${wRem} W / ${state.maxEnergy} W (${Math.round(pct)}%)`, 122, 106);

      // Breaker Bar
      const brkList = [
        ['ELETRO', brk.appliances],
        ['LUZES', brk.lights],
        ['CAM', brk.cameras],
        ['BANH', brk.bathroom]
      ];
      brkList.forEach(([lbl, on], idx) => {
        const bx = 28 + idx * 116;
        pCtx.fillStyle = (!isOff && on) ? '#143d2b' : '#3a1414';
        pCtx.fillRect(bx, 122, 108, 24);
        pCtx.strokeStyle = (!isOff && on) ? '#45f59c' : '#ff554d';
        pCtx.lineWidth = 1.5;
        pCtx.strokeRect(bx, 122, 108, 24);
        pCtx.fillStyle = (!isOff && on) ? '#8ff5bf' : '#ff9892';
        pCtx.font = 'bold 13px monospace';
        pCtx.fillText(`${lbl}:${(!isOff && on) ? 'ON' : 'OFF'}`, bx + 10, 139);
      });

      // Divider
      pCtx.fillStyle = '#254237';
      pCtx.fillRect(28, 154, w - 56, 2);
      pCtx.fillStyle = '#9fd9be';
      pCtx.font = 'bold 16px monospace';
      pCtx.fillText('ITENS CONSUMINDO AGORA:', 30, 174);

      if (isOff || state.activeLoads.length === 0) {
        pCtx.fillStyle = isOff ? '#ff7d75' : '#7ac2df';
        pCtx.font = 'bold 18px monospace';
        pCtx.fillText(
          isOff ? '  • Energia cortada (abasteça nos fundos)' : '  • Nenhum aparelho ligado (0.00 W)',
          32, 214
        );
      } else {
        const twoCols = state.activeLoads.length > 9;
        const maxShow = Math.min(state.activeLoads.length, twoCols ? 18 : 10);
        for (let i = 0; i < maxShow; i++) {
          const item = state.activeLoads[i];
          const col = twoCols ? (i >= 9 ? 1 : 0) : 0;
          const row = twoCols ? (i % 9) : i;
          const xPos = col === 0 ? 28 : 262;
          const yPos = 198 + row * 26;
          pCtx.fillStyle = '#e2f7ec';
          pCtx.font = twoCols ? '14px monospace' : '17px monospace';
          pCtx.fillText(`• ${item.name}`, xPos, yPos);
          pCtx.fillStyle = accent;
          pCtx.font = twoCols ? 'bold 14px monospace' : 'bold 17px monospace';
          pCtx.fillText(`${item.watts.toFixed(2)}W`, col === 0 ? (twoCols ? 204 : 408) : 434, yPos);
        }
      }

      // Footer breakdown formula hint
      pCtx.fillStyle = '#254237';
      pCtx.fillRect(28, 444, w - 56, 2);
      pCtx.fillStyle = '#7bb89e';
      pCtx.font = '13px monospace';
      pCtx.fillText('Luz/Abajur:0.05W | Cam:0.10W | Gelad:0.40W | TV:0.50W', 30, 468);
      pCtx.fillText('Chuveiro:0.80W | PC Win7:1.50W | Disjuntores no Corredor', 30, 490);

      panelGl.bindTexture(panelGl.TEXTURE_2D, panelTex);
      panelGl.texImage2D(panelGl.TEXTURE_2D, 0, panelGl.RGBA, panelGl.RGBA, panelGl.UNSIGNED_BYTE, pCanvas);
    }

    const panelInteract = {
      getLabel: () => state.powerOn
        ? `📊 Painel: ${Math.round(state.energy)}W restando | Consumo: ${state.currentWatts.toFixed(1)}W`
        : '🚨 PAINEL: 0W! Abasteça o motor atrás da casa!',
      onInteract: () => callbacks.onSubtitle && callbacks.onSubtitle(
        `Painel de Energia: ${Math.round(state.energy)}W de 5000W | Consumo atual: ${state.currentWatts.toFixed(1)}W (${state.activeLoads.length} item(ns) ligado(s)).`
      )
    };

    // 3D Control Cabinet + Live Screen + Status Beacon mounted INSIDE THE BEDROOM (East wall x = 2.53, z = -8.95, facing -X!)
    wBox(2.53, 1.48, -8.95, 0.14, 0.76, 0.72, 'metal', { color: [0.22, 0.26, 0.25] });
    wBox(2.45, 1.48, -8.95, 0.02, 0.60, 0.60, 'generatorPanel', {
      stretchUV: true,
      emissive: 0.85,
      interactable: panelInteract
    });
    const beaconBulb = engine.addNode({
      pos: [2.52, 1.92, -8.95],
      mesh: engine.cylinder(0.045, 0.052, 0.10, 14),
      tex: 'lampGlow',
      color: [0.30, 1.0, 0.58],
      emissive: 0.95
    });
    const beaconLight = engine.addLight([2.25, 1.92, -8.95], [0.25, 0.95, 0.55], 2.2, true);
    redrawFuelPanel(true);

    // =========================================================================
    // 4. 3D RIGGED SKELETAL PORCH VISITOR (uses CharacterFactory!)
    // =========================================================================
    let visitorChar = null;
    let porchVisitor = null;
    if (global.CharacterFactory) {
      visitorChar = global.CharacterFactory.createCharacter(engine, 'rafael', {
        pos: [0, -0.02, 6.72],
        rot: [0, 0, 0], // faces -Z toward the house front door!
        visible: false
      });
      porchVisitor = visitorChar.root;
    } else {
      porchVisitor = engine.addNode({ pos: [0, 0, 6.72], visible: false });
    }
    if (porchVisitor) porchVisitor.dynamic = true;
    state.porchVisitor = porchVisitor;

    function applyPowerState(on) {
      for (const cl of state.corridorLights) {
        cl.light.enabled = on;
        cl.bulb.emissive = on ? cl.baseEmissive : 0.0;
      }
      if (on) {
        beaconBulb.color = [0.30, 1.0, 0.58];
        beaconLight.color = [0.25, 0.95, 0.55];
      } else {
        beaconBulb.color = [1.0, 0.20, 0.18];
        beaconLight.color = [0.95, 0.16, 0.14];
      }
    }

    // =========================================================================
    // 5. RESTORED FULL CENA 2 EXTERIOR YARD (ROAD, BASKETBALL, WALL, CAR,
    //    FLICKERING STREETLIGHT, FAVELA HILL, GUARITA, GATE & HGP HOSPITAL)
    // =========================================================================
    // Dirt road running smoothly from front porch steps (z = 7.4) to HGP gate (z = 29.4)
    wBox(0, -0.135, 18.4, 3.6, 0.15, 22.0, 'dirtPath', { uvScale: [2, 11] });
    // Worn gravel road shoulder strips
    wBox(-1.95, -0.14, 18.4, 0.45, 0.14, 21.8, 'concrete', { color: [0.46, 0.48, 0.42], uvScale: [1, 12] });
    wBox( 1.95, -0.14, 18.4, 0.45, 0.14, 21.8, 'concrete', { color: [0.46, 0.48, 0.42], uvScale: [1, 12] });

    // Kickable 3D Basketball on front-left yard
    const ballMesh = makeSphereMesh(0.15, 18, 12);
    const ballNode = engine.addNode({
      pos: [2.25, 0.075, 11.4],
      mesh: ballMesh,
      tex: 'basketball',
      dynamic: true,
      interactable: {
        getLabel: () => '🏀 Chutar Bola de Basquete',
        onInteract: () => {
          const fwd = engine.getForwardDir();
          ballNode.pos[0] = Math.max(-8.0, Math.min(8.0, ballNode.pos[0] + fwd[0] * 1.4));
          ballNode.pos[2] = Math.max(9.5, Math.min(27.0, ballNode.pos[2] + fwd[2] * 1.4));
          ballNode.rot[0] += 0.9;
          ballNode.rot[2] += 0.7;
          if (global.SoundEngine.playFootstep) global.SoundEngine.playFootstep('concrete');
          callbacks.onSubtitle && callbacks.onSubtitle('Você chutou a bola de basquete no gramado úmido.');
        }
      }
    });

    // Concrete wall with "CV" graffiti right of path (x = +4.4, z = 12.8 — screen left from porch!)
    const graffitiPivot = engine.addNode({ pos: [4.4, -0.075, 12.8], rot: [0, -0.35, 0] });
    wBox(0, 1.05, 0, 3.6, 2.1, 0.28, 'concrete', { color: [0.68, 0.70, 0.66], parent: graffitiPivot });
    wBox(0, 1.12, -0.145, 3.2, 1.85, 0.02, 'wallGraffiti', {
      stretchUV: true,
      parent: graffitiPivot,
      interactable: {
        getLabel: () => 'Examinar Muro Pichado ("CV")',
        onInteract: () => callbacks.onShowNote && callbacks.onShowNote(
          'Muro do Beco',
          'Uma pichação recente em tinta vermelha escorrendo diz "CV". A tinta ainda cheira forte na umidade da noite.'
        )
      }
    });
    engine.addCollider(2.65, 6.15, 12.0, 13.6, { minY: 0, maxY: 2.2, active: true });

    // =========================================================================
    // 5B. REALISTIC 3D TREES, SCULPTED 3D BUSHES & MULTI-BLADE MATO MAP-WIDE
    // =========================================================================
    function makeOrganicLobeMesh(radius, seed) {
      const segs = 9, rings = 6;
      const positions = [], normals = [], uvs = [], indices = [];
      const verts = [];
      for (let r = 0; r <= rings; r++) {
        const v = r / rings;
        const phi = v * Math.PI;
        const sinP = Math.sin(phi), cosP = Math.cos(phi);
        for (let s = 0; s <= segs; s++) {
          const u = s / segs;
          const theta = u * Math.PI * 2;
          const bump = 1.0
            + 0.17 * Math.sin(phi * 3.0 + seed) * Math.cos(theta * 4.0 + seed * 0.7)
            + 0.09 * Math.sin(theta * 5.0 - phi * 2.0 + seed * 1.4);
          const rad = radius * bump;
          const px = rad * sinP * Math.cos(theta);
          const py = rad * cosP * 0.86;
          const pz = rad * sinP * Math.sin(theta);
          verts.push([px, py, pz]);
          positions.push(px, py, pz);
          const nl = Math.hypot(px, py, pz) || 1;
          normals.push(px / nl, py / nl, pz / nl);
          uvs.push(u * 2.0, v * 2.0);
        }
      }
      const stride = segs + 1;
      for (let r = 0; r < rings; r++) {
        for (let s = 0; s < segs; s++) {
          const a = r * stride + s, b = a + 1, c = a + stride, d = c + 1;
          indices.push(a, b, c, b, d, c);
        }
      }
      const maxR = radius * 1.3;
      return engine.customMesh(positions, normals, uvs, indices, [-maxR, -maxR, -maxR], [maxR, maxR, maxR]);
    }

    // 32 splayed 3D arched grass & fern weed blades per single WebGL mesh patch!
    function makeMatoPatchMesh(bladeCount, spreadR, minH, maxH, seed) {
      const positions = [], normals = [], uvs = [], indices = [];
      let vIdx = 0;
      let maxExt = spreadR + 0.4;
      for (let b = 0; b < bladeCount; b++) {
        const h1 = Math.abs(Math.sin((b + 1) * 12.9898 + seed * 7.1) * 43758.5453) % 1;
        const h2 = Math.abs(Math.sin((b + 1) * 78.233 + seed * 3.7) * 19341.321) % 1;
        const h3 = Math.abs(Math.cos((b + 1) * 39.17 + seed * 5.3) * 28411.17) % 1;

        const rOff = Math.sqrt(h1) * spreadR;
        const posAng = h2 * Math.PI * 2;
        const rx = Math.cos(posAng) * rOff;
        const rz = Math.sin(posAng) * rOff;

        const bh = minH + h3 * (maxH - minH);
        const leanAng = posAng + (h1 - 0.5) * 2.2;
        const leanDist = 0.14 + h2 * 0.28;
        const ldx = Math.cos(leanAng), ldz = Math.sin(leanAng);
        const sideX = -ldz, sideZ = ldx;
        const baseW = 0.036 + h1 * 0.024;
        const midW = baseW * 0.62;

        // Root left/right, mid-arch left/right, sharp blade tip
        const nx = ldx * 0.45, ny = 0.85, nz = ldz * 0.45;
        const nl = Math.hypot(nx, ny, nz);
        const bnx = nx / nl, bny = ny / nl, bnz = nz / nl;

        const p0L = [rx - sideX * baseW, 0.0, rz - sideZ * baseW];
        const p0R = [rx + sideX * baseW, 0.0, rz + sideZ * baseW];
        const p1L = [rx + ldx * leanDist * 0.42 - sideX * midW, bh * 0.56, rz + ldz * leanDist * 0.42 - sideZ * midW];
        const p1R = [rx + ldx * leanDist * 0.42 + sideX * midW, bh * 0.56, rz + ldz * leanDist * 0.42 + sideZ * midW];
        const p2T = [rx + ldx * leanDist, bh, rz + ldz * leanDist];

        [
          [p0L, 0, 1], [p0R, 1, 1],
          [p1L, 0.15, 0.45], [p1R, 0.85, 0.45],
          [p2T, 0.5, 0]
        ].forEach(([pt, uu, vv]) => {
          positions.push(pt[0], pt[1], pt[2]);
          normals.push(bnx, bny, bnz);
          uvs.push(uu, vv);
        });
        indices.push(vIdx, vIdx + 1, vIdx + 2, vIdx + 1, vIdx + 3, vIdx + 2, vIdx + 2, vIdx + 3, vIdx + 4);
        vIdx += 5;
      }
      return engine.customMesh(positions, normals, uvs, indices, [-maxExt, 0, -maxExt], [maxExt, maxH + 0.1, maxExt]);
    }

    const lobeMeshA = makeOrganicLobeMesh(0.55, 1.3);
    const lobeMeshB = makeOrganicLobeMesh(0.46, 4.1);
    const matoPatchLow  = makeMatoPatchMesh(14, 0.65, 0.28, 0.55, 1.1);
    const matoPatchTall = makeMatoPatchMesh(18, 0.82, 0.45, 0.96, 2.7);

    // Realistic 3D Bush ('arbusto.glb' via FoliageFactory, preserving key interactable & colliders!)
    function buildSculptedBush(bx, bz, sc = 1.0, rotY = 0, opts = {}) {
      const root = engine.addNode({ pos: [bx, -0.075, bz], rot: [0, rotY, 0] });
      const col = opts.tint || [0.88, 0.96, 0.86];
      const interact = opts.interactable || null;

      if (global.FoliageFactory && global.FoliageFactory.spawn) {
        const bNode = global.FoliageFactory.spawn(engine, 'bush', {
          pos: [0, 0, 0],
          scale: [sc * 1.15, sc * 1.05, sc * 1.15],
          color: col,
          parent: root
        });
        if (interact) {
          bNode.interactable = interact;
          // Generous invisible hitbox so raycasting/clicking the bush ALWAYS registers reliably!
          wBox(0, 0.55 * sc, 0, 1.35 * sc, 1.15 * sc, 1.35 * sc, 'metal', { noDraw: true, parent: root, interactable: interact });
        }
      } else {
        engine.addNode({ pos: [0, 0.48 * sc, 0], scale: [1.05 * sc, 0.88 * sc, 1.02 * sc], mesh: lobeMeshA, tex: 'foliageLeaf', color: col, interactable: interact }, root);
      }

      if (opts.collide) {
        engine.addCollider(bx - 0.55 * sc, bx + 0.55 * sc, bz - 0.55 * sc, bz + 0.55 * sc, { minY: 0, maxY: 1.2 * sc, active: true });
      }
      return root;
    }

    // Realistic 3D Tree ('arvore tipo1/2/3.glb' via FoliageFactory!)
    function buildRealisticTree(tx, tz, s = 1.0, rotY = 0, tint = [0.86, 0.96, 0.84]) {
      const tr = engine.addNode({ pos: [tx, -0.075, tz], rot: [0, rotY, 0] });
      if (global.FoliageFactory && global.FoliageFactory.spawn) {
        const idx = Math.abs(Math.round(tx * 3 + tz * 5)) % 3;
        const key = idx === 0 ? 'tree1' : (idx === 1 ? 'tree2' : 'tree3');
        global.FoliageFactory.spawn(engine, key, {
          pos: [0, 0, 0],
          scale: [s * 1.10, s * 1.08, s * 1.10],
          color: tint,
          parent: tr
        });
      } else {
        engine.addNode({ pos: [0, 1.25 * s, 0], mesh: engine.cylinder(0.16 * s, 0.25 * s, 2.55 * s, 10), tex: 'treeBark' }, tr);
      }
      engine.addCollider(tx - 0.30 * s, tx + 0.30 * s, tz - 0.30 * s, tz + 0.30 * s, { minY: 0, maxY: 3.0, active: true });
      return tr;
    }

    // Dense Impenetrable 3D Forest surrounding the house & clearing (52 multi-row 3D trees + blocking colliders!)
    [
      // Inner West Forest Wall (x = -11.4 .. -12.8, dense 3.4m spacing)
      [-11.8, -13.4, 1.15, 0.2, [0.72, 0.90, 0.68]], [-12.2, -10.0, 1.24, 1.4, [0.68, 0.86, 0.65]],
      [-11.6,  -6.6, 1.12, 2.7, [0.76, 0.94, 0.72]], [-12.3,  -3.2, 1.26, 3.9, [0.70, 0.88, 0.68]],
      [-11.7,   0.2, 1.18, 5.1, [0.74, 0.92, 0.70]], [-12.4,   3.6, 1.28, 0.8, [0.68, 0.85, 0.64]],
      [-11.6,   7.0, 1.14, 2.1, [0.76, 0.94, 0.72]],
      // Outer Deep West Forest Row (x = -14.8 .. -17.6)
      [-15.2, -14.8, 1.32, 1.1, [0.66, 0.84, 0.62]], [-16.5, -11.4, 1.36, 4.3, [0.68, 0.86, 0.64]],
      [-15.0,  -7.8, 1.30, 2.4, [0.70, 0.88, 0.68]], [-17.2,  -4.2, 1.38, 5.6, [0.65, 0.82, 0.60]],
      [-15.4,  -0.6, 1.28, 3.2, [0.72, 0.90, 0.68]], [-16.8,   3.2, 1.35, 0.9, [0.68, 0.86, 0.64]],
      [-15.2,   7.2, 1.30, 4.8, [0.70, 0.88, 0.66]],

      // Front-West Impenetrable Forest Flank (x = -9.0 .. -17.0, z = 10.2 .. 27.6)
      [ -9.4,  10.6, 1.16, 1.7, [0.74, 0.92, 0.70]], [-10.0,  14.2, 1.24, 3.5, [0.68, 0.86, 0.65]],
      [ -9.2,  17.8, 1.20, 0.6, [0.72, 0.90, 0.68]], [ -9.8,  21.4, 1.26, 2.9, [0.70, 0.88, 0.66]],
      [ -9.4,  25.0, 1.22, 4.4, [0.68, 0.86, 0.64]],
      [-13.4,  12.2, 1.32, 5.2, [0.66, 0.84, 0.62]], [-14.8,  16.4, 1.38, 1.9, [0.68, 0.86, 0.64]],
      [-13.6,  20.6, 1.30, 3.8, [0.70, 0.88, 0.66]], [-14.4,  24.8, 1.34, 0.3, [0.66, 0.84, 0.62]],

      // Dense Back / North Forest Wall behind House & Generator (z = -13.6 .. -17.2)
      [ -9.4, -14.0, 1.22, 2.2, [0.70, 0.88, 0.66]], [ -6.2, -14.2, 1.26, 4.1, [0.68, 0.86, 0.64]],
      [ -3.0, -14.0, 1.18, 0.9, [0.74, 0.92, 0.70]], [  0.2, -14.3, 1.24, 3.1, [0.72, 0.90, 0.68]],
      [  3.4, -14.0, 1.20, 5.4, [0.74, 0.92, 0.70]], [  6.6, -14.2, 1.28, 1.6, [0.68, 0.86, 0.65]],
      [  9.6, -13.9, 1.22, 3.7, [0.70, 0.88, 0.68]],
      // Second deep back row
      [-11.2, -16.6, 1.36, 0.5, [0.66, 0.84, 0.62]], [ -7.8, -16.8, 1.34, 2.9, [0.68, 0.86, 0.64]],
      [ -4.6, -16.6, 1.30, 4.6, [0.66, 0.84, 0.62]], [ -1.4, -16.9, 1.35, 1.3, [0.68, 0.86, 0.64]],
      [  2.0, -16.7, 1.32, 3.9, [0.66, 0.84, 0.62]], [  5.4, -16.8, 1.36, 5.8, [0.68, 0.86, 0.64]],
      [  8.8, -16.5, 1.32, 2.1, [0.66, 0.84, 0.62]],

      // Inner East Forest Wall (x = +10.8 .. +12.2, dense spacing)
      [ 11.2, -10.8, 1.22, 1.5, [0.72, 0.90, 0.68]], [ 11.6,  -7.2, 1.26, 3.8, [0.68, 0.86, 0.64]],
      [ 11.0,  -3.6, 1.16, 0.4, [0.74, 0.92, 0.70]], [ 11.8,   0.0, 1.24, 2.7, [0.70, 0.88, 0.68]],
      [ 11.1,   3.6, 1.18, 4.9, [0.76, 0.94, 0.72]], [ 11.7,   7.2, 1.25, 1.2, [0.70, 0.88, 0.66]],
      // Outer Deep East Forest Row & Front-East Forest Flank (x = +8.8 .. +16.6)
      [ 14.8,  -9.2, 1.35, 4.2, [0.66, 0.84, 0.62]], [ 15.8,  -4.4, 1.34, 1.8, [0.68, 0.86, 0.64]],
      [ 14.6,   0.8, 1.30, 5.5, [0.68, 0.86, 0.64]], [ 16.0,   5.6, 1.36, 2.6, [0.66, 0.84, 0.62]],
      [  8.8,  10.8, 1.16, 3.1, [0.74, 0.92, 0.70]], [  9.6,  14.8, 1.22, 0.7, [0.70, 0.88, 0.66]],
      [  8.9,  18.8, 1.20, 4.5, [0.72, 0.90, 0.68]], [  9.4,  22.8, 1.24, 2.0, [0.68, 0.86, 0.64]],
      [ 13.8,  13.0, 1.32, 5.1, [0.66, 0.84, 0.62]], [ 14.6,  19.2, 1.34, 1.4, [0.68, 0.86, 0.64]]
    ].forEach(([tx, tz, sc, rot, tint]) => buildRealisticTree(tx, tz, sc, rot, tint));

    // Continuous Impenetrable Forest Colliders + Pitch-Opaque Thicket Backdrop & Barrier Logs (zero see-through even with flashlight!)
    engine.addCollider(-22.0, -10.8, -19.0, 29.0, { minY: 0, maxY: 3.5, active: true }); // West forest
    engine.addCollider( 10.0,  22.0, -19.0, 29.0, { minY: 0, maxY: 3.5, active: true }); // East forest
    engine.addCollider(-11.5,  10.8, -20.0, -13.1,{ minY: 0, maxY: 3.5, active: true }); // North/Back forest
    engine.addCollider(-11.2,  -8.2,   9.6, 29.0, { minY: 0, maxY: 3.5, active: true }); // Front-West woods flank
    engine.addCollider(  7.6,  10.5,   9.6, 29.0, { minY: 0, maxY: 3.5, active: true }); // Front-East woods flank

    // Pitch-dark solid undergrowth/foliage curtain behind inner trunks so nothing is visible behind the trees even under direct flashlight!
    const darkThicketCol = [0.05, 0.08, 0.05];
    wBox(-12.2, 3.0, -1.8, 0.9, 6.4, 24.8, 'foliageLeaf', { color: darkThicketCol, uvScale: [12, 3] }); // West thicket wall
    wBox( 11.4, 3.0, -1.8, 0.9, 6.4, 24.8, 'foliageLeaf', { color: darkThicketCol, uvScale: [12, 3] }); // East thicket wall
    wBox( -0.3, 3.0,-14.3, 24.8, 6.4, 0.9, 'foliageLeaf', { color: darkThicketCol, uvScale: [12, 3] }); // Back thicket wall
    wBox( -9.8, 3.0, 18.8, 0.9, 6.4, 20.5, 'foliageLeaf', { color: darkThicketCol, uvScale: [10, 3] }); // Front-West thicket wall
    wBox(  9.1, 3.0, 18.8, 0.9, 6.4, 20.5, 'foliageLeaf', { color: darkThicketCol, uvScale: [10, 3] }); // Front-East thicket wall

    // Visual Impassable Barrier Effect: fallen mossy logs, thorny bramble timber & crisscrossed forest stakes between inner trunks!
    function addForestBarrierLog(x, z, rotY, len) {
      engine.addNode({ pos: [x, 0.22, z], rot: [Math.PI * 0.5, rotY, 0.05], mesh: engine.cylinder(0.14, 0.17, len, 8), tex: 'treeBark', color: [0.38, 0.34, 0.30] });
      [-len * 0.3, 0, len * 0.3].forEach((off) => {
        const sx = x + Math.sin(rotY) * off;
        const sz = z + Math.cos(rotY) * off;
        engine.addNode({ pos: [sx, 0.45, sz], rot: [0.22, rotY, -0.28], mesh: engine.cylinder(0.03, 0.06, 1.05, 6), tex: 'treeBark', color: [0.35, 0.30, 0.26] });
        engine.addNode({ pos: [sx, 0.45, sz], rot: [-0.22, rotY, 0.28], mesh: engine.cylinder(0.03, 0.06, 1.05, 6), tex: 'treeBark', color: [0.35, 0.30, 0.26] });
      });
    }
    [
      [-11.0, -9.5, 0.05, 4.2], [-11.0, -2.5, -0.04, 4.4], [-11.0, 4.8, 0.06, 4.2],
      [-8.5, 13.5, 0.04, 4.2],  [-8.5, 20.2, -0.05, 4.4],  [-8.5, 26.2, 0.02, 3.6],
      [-5.5, -13.3, Math.PI * 0.5, 4.4], [0.2, -13.3, Math.PI * 0.5, 4.6], [5.8, -13.3, Math.PI * 0.5, 4.4],
      [10.2, -8.5, 0.04, 4.2],  [10.2, -1.2, -0.06, 4.4],  [10.2, 5.5, 0.05, 4.0],
      [7.9, 13.0, -0.03, 4.0],  [7.9, 20.0, 0.04, 4.2],    [7.9, 26.0, -0.04, 3.6]
    ].forEach(([lx, lz, ry, ll]) => addForestBarrierLog(lx, lz, ry, ll));

    // Additional overlapping mid-gap dark foliage lobes so NO gaps appear between trees even under direct flashlight beam!
    [
      [-11.5, -11.6], [-11.5, -4.8], [-11.5, 2.0], [-11.4, 8.6], [-9.1, 12.4], [-9.1, 19.6], [-9.1, 26.6],
      [-7.8, -13.6], [-1.6, -13.6], [5.0, -13.6], [10.6, -12.4], [10.6, -5.4], [10.6, 1.8],
      [10.6, 8.2], [8.5, 12.8], [8.5, 20.8], [8.5, 26.8]
    ].forEach(([fx, fz]) => {
      engine.addNode({ pos: [fx, 1.15, fz], scale: [1.8, 2.1, 1.8], mesh: lobeMeshA, tex: 'foliageLeaf', color: [0.09, 0.14, 0.09] });
      engine.addNode({ pos: [fx, 2.45, fz], scale: [1.9, 1.8, 1.9], mesh: lobeMeshB, tex: 'foliageLeaf', color: [0.07, 0.11, 0.07] });
    });

    // Sculpted 3D Roadside Bushes & Shrubs around the House Perimeter, Forest Edge & Yard (NO square boxes!)
    [
      [-5.6, 10.6, 1.05, 0.3], [-6.2, 14.4, 1.22, 1.7], [-5.2, 20.6, 1.15, 2.9],
      [ 3.8, 16.8, 1.18, 4.1], [ 4.5, 22.0, 1.28, 0.9], [-7.4, 18.0, 1.30, 3.3],
      // Dense perimeter shrubs lining the impenetrable tree wall around all 4 sides
      [-10.6,  7.4, 1.12, 0.9], [-10.7,  3.2, 1.18, 2.1], [-10.6, -1.2, 1.15, 4.4],
      [-10.7, -5.6, 1.22, 1.5], [-10.6, -9.8, 1.18, 3.8], [-10.4,-12.8, 1.20, 0.4],
      [ -7.4,-12.9, 1.15, 1.8], [ -4.4,-13.0, 1.10, 3.2], [  4.4,-13.0, 1.14, 5.0],
      [  7.6,-12.9, 1.18, 2.4], [  9.8,-10.2, 1.16, 1.4], [  9.9, -5.8, 1.20, 3.7],
      [  9.8, -1.6, 1.12, 5.1], [  9.9,  2.8, 1.16, 0.6], [  9.8,  6.8, 1.14, 2.9],
      [ -7.6, 12.2, 1.24, 2.7], [ -7.8, 23.4, 1.28, 1.3], [  7.2, 12.6, 1.20, 4.1],
      [  7.2, 19.6, 1.26, 0.8], [  6.8, 25.8, 1.24, 3.4], [-7.6, 26.2, 1.22, 3.8]
    ].forEach(([bx, bz, sc, rot]) => buildSculptedBush(bx, bz, sc, rot, { collide: true }));

    // Searchable sculpted 3D Bush under Headlights + Entrance Mato hiding the HGP Padlock Key!
    let bushSearched = false;
    buildSculptedBush(1.85, 20.4, 1.08, 0.65, {
      collide: true,
      tint: [0.85, 1.0, 0.78],
      interactable: {
        getLabel: () => bushSearched ? 'Arbusto Iluminado (Nada Restante)' : 'Vasculhar Arbusto sob o Farol',
        onInteract: () => {
          bushSearched = true;
          callbacks.onShowNote && callbacks.onShowNote(
            'Arbusto à Beira da Estrada',
            'Você encontra pegadas fundas de bota na lama, apontando direto para o portão do Hospital Geral de Urgência — e um crachá caído.'
          );
        }
      }
    });

    // Mato near HGP Gate Entrance (1.68, 26.8) hiding the Brass Padlock Key!
    const entranceBushInteract = {
      getLabel: () => {
        const alreadyHave = state.keyFound && (!callbacks.hasGateKey || callbacks.hasGateKey() || state.gateUnlocked);
        return alreadyHave
          ? 'Mato Perto da Entrada (Já Vasculhado)'
          : '🔑 Pegar Chave do Portão no Mato (Entrada do HGP)';
      },
      onInteract: () => {
        const alreadyHave = state.keyFound && (!callbacks.hasGateKey || callbacks.hasGateKey() || state.gateUnlocked);
        if (alreadyHave) {
          callbacks.onSubtitle && callbacks.onSubtitle('Você já pegou a chave do portão escondida aqui no mato.');
          return;
        }
        if (callbacks.onFindGateKey) {
          if (!callbacks.onFindGateKey()) return;
        }
        state.keyFound = true;
        setTreeVisible(keyGlintNode, false);
      }
    };
    const entranceBush = buildSculptedBush(1.68, 26.8, 0.96, 0.35, {
      collide: true,
      tint: [0.78, 0.96, 0.72],
      interactable: entranceBushInteract
    });
    // Detailed glinting 3D Brass Key tucked visibly at the front-left edge of the bush (also directly clickable!)
    const keyGlintNode = engine.addNode({ pos: [-0.28, 0.24, -0.34], rot: [0.25, 0.65, 0.15], dynamic: true }, entranceBush);
    engine.addNode({ pos: [0, 0, -0.055], mesh: engine.torus(0.032, 0.008, 12, 8), tex: 'brassPolished', color: [1.0, 0.85, 0.28], emissive: 0.55, interactable: entranceBushInteract }, keyGlintNode);
    wBox(0, 0, 0.02, 0.018, 0.012, 0.11, 'brassPolished', { color: [1.0, 0.85, 0.28], emissive: 0.55, parent: keyGlintNode, interactable: entranceBushInteract });
    wBox(0.016, 0, 0.055, 0.022, 0.012, 0.014, 'brassPolished', { color: [1.0, 0.85, 0.28], emissive: 0.55, parent: keyGlintNode, interactable: entranceBushInteract });
    wBox(0.014, 0, 0.032, 0.018, 0.012, 0.014, 'brassPolished', { color: [1.0, 0.85, 0.28], emissive: 0.55, parent: keyGlintNode, interactable: entranceBushInteract });

    // Overgrown 3D Tall Wild Grass & Weed Clumps ('mato') Blanket Across the Entire Map!
    [
      // Along dirt road shoulders (z = 8.5 .. 28.5)
      [-2.5,  8.8, 1.1, 0.4, true],  [ 2.5,  8.9, 1.0, 1.9, false],
      [-2.6, 10.6, 1.2, 2.3, true],  [ 2.7, 10.4, 1.1, 0.8, true],
      [-2.5, 12.6, 1.0, 3.7, false], [ 2.8, 12.8, 1.2, 1.4, true],
      [-2.8, 14.8, 1.1, 4.5, true],  [ 2.6, 14.6, 1.2, 2.9, true],
      [-2.7, 17.6, 1.0, 0.2, false], [ 2.7, 17.4, 1.1, 3.6, true],
      [-2.6, 19.6, 1.2, 5.1, true],  [ 2.8, 19.2, 1.0, 1.2, false],
      [-2.7, 22.0, 1.2, 2.0, true],  [ 2.7, 22.2, 1.2, 4.3, true],
      [-2.6, 24.4, 1.1, 0.9, true],  [ 3.2, 25.0, 1.2, 2.7, true],
      [-2.6, 26.2, 1.0, 3.9, false], [ 2.8, 27.6, 1.2, 1.5, true],
      // Hugging outer edges of House Concrete Sidewalks (West, North/Back around generator, East, South)!
      [-10.1,  8.0, 1.1, 0.5, true], [-10.2,  5.2, 1.2, 2.1, true], [-10.1,  2.2, 1.1, 4.2, false],
      [-10.2, -1.0, 1.2, 1.3, true], [-10.1, -4.4, 1.2, 3.4, true], [-10.2, -7.8, 1.1, 5.2, false],
      [-10.1,-11.2, 1.2, 0.8, true], [-8.2, -13.0, 1.2, 2.8, true], [-5.4, -13.1, 1.2, 4.7, true],
      [-2.8, -13.0, 1.1, 1.6, false],[ 5.6, -13.1, 1.2, 0.3, true],
      [ 8.4, -13.0, 1.1, 2.4, false],[ 9.6, -10.8, 1.2, 4.9, true], [ 9.7,  -7.2, 1.1, 1.8, true],
      [ 9.6,  -3.8, 1.2, 3.5, true], [ 9.7,   0.0, 1.1, 0.6, false],[ 9.6,   3.6, 1.2, 2.9, true],
      [ 9.7,   7.2, 1.1, 5.4, true], [-6.8,   9.4, 1.1, 1.1, true], [-3.8,   9.4, 1.0, 3.3, false],
      [ 3.6,   9.4, 1.1, 4.6, true], [ 6.8,   9.4, 1.2, 0.9, true],
      // Open lawn & forest edge mato patches
      [-6.8, 12.2, 1.3, 1.7, true], [-8.8, 14.8, 1.4, 3.8, true], [-7.5, 19.8, 1.3, 0.4, true],
      [-9.5, 24.0, 1.4, 2.5, true], [-5.2, 24.5, 1.2, 4.1, false],[-8.2, 27.8, 1.3, 1.2, true],
      [ 5.6, 10.8, 1.2, 2.9, true], [ 6.8, 15.6, 1.4, 5.0, true], [ 5.8, 19.6, 1.3, 0.7, true],
      [ 7.6, 22.8, 1.4, 3.3, true], [ 5.4, 25.8, 1.2, 1.8, false],[ 7.8, 27.6, 1.3, 4.4, true],
      [-13.5, -8.5, 1.4, 2.2, true],[-14.2,  0.5, 1.5, 4.6, true],[-13.8,  7.2, 1.4, 1.1, true],
      [-12.2, 16.2, 1.5, 3.0, true],[ 12.8, -6.5, 1.4, 0.8, true],[ 13.4,  1.2, 1.5, 2.6, true],
      [ 12.5,  8.2, 1.4, 4.9, true],[ 13.2, 17.8, 1.5, 1.4, true]
    ].forEach(([mx, mz, msc, mrot, isTall], idx) => {
      const shade = (idx % 3 === 0) ? [0.84, 0.96, 0.78] : ((idx % 2 === 0) ? [0.90, 0.98, 0.84] : [0.78, 0.92, 0.74]);
      if (global.FoliageFactory && global.FoliageFactory.spawn) {
        const ySc = isTall ? msc * 1.15 : msc * 0.82;
        global.FoliageFactory.spawn(engine, 'grass', {
          pos: [mx, -0.075, mz],
          rot: [0, mrot, 0],
          scale: [msc * 1.10, ySc, msc * 1.10],
          color: shade
        });
      } else {
        engine.addNode({
          pos: [mx, -0.075, mz],
          rot: [0, mrot, 0],
          scale: [msc, msc, msc],
          mesh: isTall ? matoPatchTall : matoPatchLow,
          tex: 'matoBlades',
          color: shade,
          doubleSided: true
        });
      }
    });

    // =========================================================================
    // BACKYARD SCARECROW ('Espantalho' planted in dirt at rear of house: x=3.2, z=-12.85)
    // Daily watering mechanic:
    //   Phase 1 (Healthy) -> forget 1 day -> Phase 2 (Dry/Withered)
    //   Phase 2 (Dry 1 day without watering) -> Phase 3 (Empty Crucifix) + Phase 4 Possessed Scarecrow walks!
    // =========================================================================
    const scX = 3.2, scZ = -12.85;
    const scPlotInteract = {
      getLabel: () => {
        const sc = state.scarecrow;
        if (sc.phase >= 3) return '✝️ Crucifixo Vazio — O Espantalho (Fase 4) se soltou!';
        if (sc.phase === 2) return '🥀 Espantalho Seco (Fase 2) — Não tem mais como regar!';
        return sc.wateredToday
          ? '🌱 Espantalho Aguado Hoje (Volte amanhã para aguar novamente)'
          : '💧 Aguar Espantalho nos Fundos (Regue todo dia para a planta não secar)';
      },
      onInteract: () => waterScarecrow()
    };
    const scStatic = (global.ScarecrowFactory && global.ScarecrowFactory.createStaticPhases)
      ? global.ScarecrowFactory.createStaticPhases(engine, { pos: [scX, -0.075, scZ], rot: [0, 0, 0], interactable: scPlotInteract })
      : null;
    if (global.ScarecrowFactory && global.ScarecrowFactory.createPossessedScarecrow) {
      state.scarecrowActor = global.ScarecrowFactory.createPossessedScarecrow(engine, {
        pos: [scX, 0.0, scZ + 0.95],
        rot: [0, 0, 0],
        scale: 1.0,
        visible: false
      });
    }
    engine.addCollider(scX - 0.35, scX + 0.35, scZ - 0.35, scZ + 0.35, { minY: 0, maxY: 2.3, active: true });

    function syncScarecrowVisuals() {
      const sc = state.scarecrow;
      if (scStatic) scStatic.setPhase(sc.phase);
      if (state.scarecrowActor) {
        setTreeVisible(state.scarecrowActor.root, sc.awake);
      }
    }

    function waterScarecrow() {
      const sc = state.scarecrow;
      if (sc.phase >= 3) {
        callbacks.onSubtitle && callbacks.onSubtitle('✝️ Tarde demais... Só ficou o crucifixo na terra! O Espantalho está andando por aí!');
        return;
      }
      if (sc.phase === 2) {
        callbacks.onSubtitle && callbacks.onSubtitle('🥀 A planta já secou por completo! Não é mais possível regar — amanhã o Espantalho vai se soltar!');
        return;
      }
      if (sc.wateredToday) {
        callbacks.onSubtitle && callbacks.onSubtitle('🌱 A terra já está molhada hoje. Volte amanhã para aguar novamente.');
        return;
      }
      sc.wateredToday = true;
      syncScarecrowVisuals();
      if (global.SoundEngine.playDrinkWater) global.SoundEngine.playDrinkWater();
      callbacks.onSubtitle && callbacks.onSubtitle('💧 Você aguou o Espantalho nos fundos! Lembre-se de aguar todos os dias.');
    }

    function setScarecrowPhase(ph) {
      const sc = state.scarecrow;
      const target = Math.max(1, Math.min(4, ph));
      if (target <= 2) {
        sc.phase = target;
        sc.awake = false;
        sc.wateredToday = false;
        sc.dryDays = target === 2 ? 1 : 0;
      } else {
        sc.phase = 3;
        sc.awake = true;
        sc.dryDays = 2;
        if (state.scarecrowActor) {
          state.scarecrowActor.root.pos = [scX, 0.0, scZ + 1.05];
        }
      }
      syncScarecrowVisuals();
    }

    function advanceDay() {
      const sc = state.scarecrow;
      if (sc.phase === 1) {
        if (!sc.wateredToday) {
          sc.phase = 2;
          sc.dryDays = 1;
          syncScarecrowVisuals();
          callbacks.onSubtitle && callbacks.onSubtitle('🥀 Você não aguou o Espantalho ontem! A planta secou (Fase 2) — regue hoje ou amanhã ele se solta!');
        } else {
          sc.wateredToday = false;
          syncScarecrowVisuals();
        }
      } else if (sc.phase === 2) {
        sc.phase = 3;
        sc.dryDays = 2;
        sc.awake = true;
        if (state.scarecrowActor) {
          state.scarecrowActor.root.pos = [scX, 0.0, scZ + 1.05];
          state.scarecrowActor.root.rot[1] = 0;
        }
        syncScarecrowVisuals();
        if (global.SoundEngine.playMonsterSound) global.SoundEngine.playMonsterSound('notice');
        callbacks.onSubtitle && callbacks.onSubtitle('✝️😱 A planta ficou seca por um dia inteiro! Só restou o crucifixo nos fundos — O ESPANTALHO (FASE 4) COMEÇOU A ANDAR!');
      }
    }
    syncScarecrowVisuals();

    // Real 3D Car (CarModelAsset) parked off the dirt road, rear 3/4 to house, headlights aimed at road/bush!
    const carRoot = engine.addNode({ pos: [-2.55, -0.075, 16.5], rot: [0, Math.PI + 0.42, 0], dynamic: true });
    const carHeadlightMats = [];
    const carHeadlightNodes = [];
    if (global.CarModelAsset && global.CarModelAsset.buildMeshes) {
      const carParts = global.CarModelAsset.buildMeshes(engine);
      carParts.forEach((p) => {
        const isHeadlight = p.mat === 'right_front_light' || p.mat === 'left_front_light';
        const node = engine.addNode({
          pos: [0, 0, 0],
          mesh: p.mesh,
          tex: p.tex,
          color: p.color,
          emissive: isHeadlight ? 0.95 : (p.emissive || 0)
        }, carRoot);
        if (isHeadlight) {
          carHeadlightNodes.push(node);
          carHeadlightMats.push(p);
        }
      });
    } else {
      wBox(0, 0.72, 0, 1.9, 1.3, 4.2, 'carPaint', { parent: carRoot });
    }
    engine.addCollider(-3.85, -1.20, 14.3, 18.7, { minY: 0, maxY: 1.5, active: true });

    const carHeadlightLight = engine.addLight([-0.25, 0.72, 19.6], [0.95, 0.98, 0.85], 11.5, true);
    let carSiphoned = false;
    const carInteract = {
      getLabel: () => {
        if (state.heldCan.hasCan && state.heldCan.fuel < 99.5 && !carSiphoned) {
          return '⛽ Sifonar Gasolina do Carro (Encher Galão 100%)';
        }
        return state.carHeadlightsOn ? '🚗 Carro: Desligar Faróis' : '🚗 Carro: Ligar Faróis';
      },
      onInteract: () => {
        if (state.heldCan.hasCan && state.heldCan.fuel < 99.5 && !carSiphoned) {
          carSiphoned = true;
          state.heldCan.fuel = 100;
          if (global.SoundEngine.playGeneratorRefuel) global.SoundEngine.playGeneratorRefuel(false);
          callbacks.onInventoryChanged && callbacks.onInventoryChanged();
          callbacks.onSubtitle && callbacks.onSubtitle('⛽ Você sifonou gasolina do tanque do carro! Galão cheio (100%) — leve até o motor atrás da casa.');
          return;
        }
        state.carHeadlightsOn = !state.carHeadlightsOn;
        carHeadlightLight.enabled = state.carHeadlightsOn;
        for (const hn of carHeadlightNodes) hn.emissive = state.carHeadlightsOn ? 0.95 : 0.0;
        if (global.SoundEngine.playSwitchClick) global.SoundEngine.playSwitchClick();
        callbacks.onSubtitle && callbacks.onSubtitle(
          state.carHeadlightsOn ? 'Os faróis do carro iluminam a estrada de terra.' : 'Você apagou os faróis do carro.'
        );
      }
    };
    // Invisible interact hitboxes around car doors, hood & trunk
    wBox(0, 0.75, 0, 1.85, 1.15, 4.0, 'metal', { parent: carRoot, noDraw: true, interactable: carInteract });
    wBox(0, 0.75, 1.75, 1.6, 0.9, 0.9, 'metal', {
      parent: carRoot,
      noDraw: true,
      interactable: {
        getLabel: () => 'Inspecionar Porta-malas do Carro',
        onInteract: () => callbacks.onSubtitle && callbacks.onSubtitle('O porta-malas está trancado. Há um galão reserva de gasolina logo ao lado.')
      }
    });

    // Flickering Utility Pole Streetlight + Power Lines + Curfew Poster
    const poleX = 2.45, poleZ = 24.5;
    engine.addNode({
      pos: [poleX, 3.55, poleZ],
      mesh: engine.cylinder(0.11, 0.145, 7.25, 12),
      tex: 'concrete',
      color: [0.46, 0.48, 0.44]
    });
    engine.addCollider(poleX - 0.25, poleX + 0.25, poleZ - 0.25, poleZ + 0.25, { minY: 0, maxY: 4.0, active: true });
    // Wooden crossarm + insulators + overhead power lines
    wBox(poleX, 6.75, poleZ, 1.5, 0.10, 0.10, 'woodDark', { color: [0.65, 0.52, 0.40] });
    wBox(-2.0, 6.90, poleZ - 4.0, 0.03, 0.03, 18.0, 'metal', { rot: [0.06, -0.32, 0], color: [0.08, 0.08, 0.08] });
    wBox( 6.8, 6.85, poleZ + 2.5, 9.2, 0.03, 0.03, 'metal', { rot: [0, -0.24, -0.05], color: [0.08, 0.08, 0.08] });
    // Projecting luminaire arm over the dirt road + flickering bulb
    wBox(poleX - 0.48, 6.32, poleZ, 0.96, 0.08, 0.08, 'metal', { color: [0.35, 0.38, 0.36] });
    wBox(poleX - 0.88, 6.24, poleZ, 0.32, 0.10, 0.22, 'metal', { color: [0.22, 0.25, 0.24] });
    const streetLampBulb = wBox(poleX - 0.88, 6.16, poleZ, 0.24, 0.06, 0.16, 'lampGlow', {
      color: [1.0, 0.90, 0.68],
      emissive: 0.90
    });
    const streetLampLight = engine.addLight([poleX - 0.88, 5.95, poleZ], [1.0, 0.86, 0.60], 13.5, true);

    // Pasted Curfew Notice Poster on the utility pole
    wBox(poleX - 0.145, 1.52, poleZ - 0.04, 0.02, 0.44, 0.32, 'warningSign', {
      stretchUV: true,
      interactable: {
        getLabel: () => 'Ler Cartaz no Poste (Aviso)',
        onInteract: () => callbacks.onShowNote && callbacks.onShowNote(
          'AVISO DE TOQUE DE RECOLHER — HGP URGÊNCIA',
          'POR DETERMINAÇÃO DO HOSPITAL GERAL DE URGÊNCIA (PORTE III): Permaneçam em suas residências após o escurecer. Não abram portas para desconhecidos. Racionem gasolina dos geradores.'
        )
      }
    });

    // Neighboring Casebre & Favela Hillside on East Slope (+X — screen left from porch!)
    wBox(14.5, 1.15, 31.5, 13.5, 2.5, 13.0, 'grassDark', { color: [0.16, 0.26, 0.16], uvScale: [5, 5] });
    [
      [10.2, 2.8, 28.5, 4.4, 3.2, 4.2],
      [14.2, 3.9, 31.5, 4.8, 3.6, 4.6],
      [11.6, 4.9, 34.8, 5.2, 3.8, 4.4]
    ].forEach(([fx, fy, fz, fw, fh, fd]) => {
      wBox(fx, fy, fz, fw, fh, fd, 'favelaWall', { uvScale: [2, 2] });
      wBox(fx, fy + fh * 0.5 + 0.08, fz, fw + 0.25, 0.16, fd + 0.25, 'metal', { color: [0.24, 0.22, 0.20] });
      wBox(fx - 0.8, fy + 0.25, fz - fd * 0.5 - 0.02, 0.75, 0.65, 0.03, 'windowGlowGreen', { stretchUV: true, emissive: 0.42 });
      wBox(fx + 0.8, fy + 0.25, fz - fd * 0.5 - 0.02, 0.75, 0.65, 0.03, 'windowGlowGreen', { stretchUV: true, emissive: 0.36 });
    });

    // Hollow Exposed-Brick Guarita ("só no tijolo"), Ornate Window & Guard Peeking Through the Window!
    wBox(-3.3, -0.03, 27.6, 2.30, 0.09, 2.20, 'redBrick', { uvScale: [3, 3] }); // Brick floor
    wBox(-4.35, 1.40, 27.6, 0.20, 2.80, 2.20, 'redBrick', { uvScale: [3, 3], collide: true }); // West brick wall
    wBox(-2.25, 1.40, 27.6, 0.20, 2.80, 2.20, 'redBrick', { uvScale: [3, 3], collide: true }); // East brick wall
    wBox(-3.3, 1.40, 28.60, 2.30, 2.80, 0.20, 'redBrick', { uvScale: [3, 3], collide: true }); // South back brick wall
    // Front Brick Wall split around Ornate Window Cutout [x: -3.98..-2.62, y: 1.05..2.12] at z = 26.60
    wBox(-4.215, 1.40, 26.60, 0.47, 2.80, 0.20, 'redBrick', { uvScale: [1, 3], collide: true });
    wBox(-2.385, 1.40, 26.60, 0.47, 2.80, 0.20, 'redBrick', { uvScale: [1, 3], collide: true });
    wBox(-3.30,  0.525, 26.60, 1.36, 1.05, 0.20, 'redBrick', { uvScale: [2, 1], collide: true });
    wBox(-3.30,  2.46,  26.60, 1.36, 0.68, 0.20, 'redBrick', { uvScale: [2, 1], collide: true });
    // Exposed brick corner pilasters + stepped brick parapet roof (100% brick!)
    [[-4.42, 26.52], [-2.18, 26.52], [-4.42, 28.68], [-2.18, 28.68]].forEach(([bx, bz]) => {
      wBox(bx, 1.40, bz, 0.20, 2.95, 0.20, 'redBrick', { uvScale: [1, 3], color: [0.88, 0.84, 0.80] });
    });
    wBox(-3.3, 2.86, 27.6, 2.55, 0.22, 2.45, 'redBrick', { uvScale: [3, 3], color: [0.92, 0.88, 0.84] });

    const guaritaInteract = {
      getLabel: () => state.keyFound
        ? '🪟 Cortina Fechada — O vigia já foi embora'
        : '👁 Falar com o Vigia (Espiando na Janela da Guarita)',
      onInteract: () => callbacks.onTalkGateGuy
        ? callbacks.onTalkGateGuy()
        : (callbacks.onSubtitle && callbacks.onSubtitle('Vigia (na janela): "Meu último plantão... perdi a chave no mato perto da entrada."'))
    };

    // Ornate Molded Wood Guarita Window (beveled counter sill, architrave jambs, header cornice, sliding sashes & open center view!)
    const gwY = 1.585, gwZ = 26.55;
    wBox(-3.3, 1.03, gwZ - 0.04, 1.56, 0.07, 0.22, 'doorTrim', { color: [0.86, 0.74, 0.62] }); // Overhanging counter sill
    wBox(-3.3, 2.16, gwZ - 0.02, 1.58, 0.09, 0.16, 'doorTrim', { color: [0.82, 0.70, 0.58] }); // Top molded header cornice
    wBox(-3.3, 2.23, gwZ - 0.04, 1.66, 0.05, 0.20, 'doorTrim', { color: [0.74, 0.62, 0.52] }); // Crown trim
    wBox(-4.01, gwY, gwZ, 0.08, 1.12, 0.14, 'doorTrim', { color: [0.82, 0.70, 0.58] }); // Left jamb
    wBox(-2.59, gwY, gwZ, 0.08, 1.12, 0.14, 'doorTrim', { color: [0.82, 0.70, 0.58] }); // Right jamb
    // Half-open sliding window sashes flanking an open 0.76m center opening so the Guard peeks out clearly!
    [-3.82, -2.78].forEach((sx) => {
      wBox(sx, gwY, gwZ + 0.02, 0.30, 1.04, 0.04, 'woodDark', { color: [0.92, 0.84, 0.76] });
      wBox(sx, gwY + 0.16, gwZ + 0.02, 0.28, 0.025, 0.048, 'doorTrim');
      wBox(sx, gwY - 0.16, gwZ + 0.02, 0.28, 0.025, 0.048, 'doorTrim');
    });
    // Brass security counter rail & interior counter shelf
    engine.addNode({ pos: [-3.3, 1.14, gwZ - 0.03], rot: [0, 0, Math.PI * 0.5], mesh: engine.cylinder(0.010, 0.010, 1.32, 10), tex: 'brassPolished' });
    wBox(-3.3, 1.00, 26.82, 1.40, 0.05, 0.38, 'woodFurniture');
    // Warm natural interior incandescent bulb illuminating the hollow brick guarita & guard's face!
    wBox(-3.3, 2.58, 27.30, 0.04, 0.22, 0.04, 'metal');
    const guaritaBulb = wBox(-3.3, 2.46, 27.30, 0.12, 0.09, 0.12, 'lampGlow', { color: [1.0, 0.90, 0.68], emissive: 0.72 });
    const guaritaLight = engine.addLight([-3.3, 2.30, 27.18], [1.0, 0.86, 0.62], 3.4, true);

    // Pull-down heavy fabric curtain inside Guarita window (open while guard is on duty, closes once key is found!)
    const guaritaCurtain = wBox(-3.30, 2.09, gwZ + 0.055, 1.38, 1.06, 0.025, 'clothesFabric', {
      color: [0.42, 0.14, 0.12],
      scale: [1, 0.08, 1],
      uvScale: [2, 2],
      doubleSided: true,
      dynamic: true
    });
    let guaritaCurtainClosedProg = 0;
    let guaritaLeftTriggered = false;

    // 3D Rigged Security Guard ('segurança.glb') SEATED cleanly behind the Guarita desk facing out the window (-Z)!
    let guaritaGuardChar = null;
    let guardTalking = false;
    // Wooden guard chair inside the Guarita directly under the seated security guard
    wBox(-3.30, 0.48, 27.52, 0.48, 0.05, 0.46, 'woodFurniture');
    wBox(-3.30, 0.78, 27.73, 0.48, 0.56, 0.05, 'woodFurniture');
    [[-3.50, 27.33], [-3.10, 27.33], [-3.50, 27.71], [-3.10, 27.71]].forEach(([lx, lz]) => {
      wBox(lx, 0.24, lz, 0.05, 0.48, 0.05, 'woodFurniture');
    });
    if (global.PropsFactory && global.PropsFactory.createSecurityGuard) {
      guaritaGuardChar = global.PropsFactory.createSecurityGuard(engine, {
        pos: [-3.30, -0.22, 27.46],
        rot: [0, Math.PI, 0], // faces -Z straight out the Guarita front window toward the player!
        visible: true
      });
    } else if (global.CharacterFactory) {
      guaritaGuardChar = global.CharacterFactory.createCharacter(engine, 'rafael', {
        pos: [-3.30, -0.02, 27.08],
        rot: [0, 0, 0],
        visible: true
      });
      guaritaGuardChar.root.rot[0] = -0.07;
      guaritaGuardChar.root.dynamic = true;
    } else {
      const gg = engine.addNode({ pos: [-3.30, 0, 27.08], dynamic: true });
      wBox(0, 1.15, 0, 0.42, 0.56, 0.24, 'clothesFabric', { color: [0.18, 0.24, 0.36], parent: gg });
      engine.addNode({ pos: [0, 1.56, 0], mesh: makeSphereMesh(0.115, 12, 10), tex: 'whitePorcelain', color: [0.84, 0.66, 0.52] }, gg);
      guaritaGuardChar = { root: gg, update: () => {} };
    }
    wBox(-3.30, gwY, gwZ, 1.36, 1.08, 0.24, 'metal', { noDraw: true, interactable: guaritaInteract });

    // Empty white plastic chair resting quietly off to the side of the brick guarita (guard removed from outside door!)
    const chair = engine.addNode({ pos: [-1.85, -0.075, 27.9], rot: [0, 0.35, 0] });
    wBox(0, 0.42, 0, 0.48, 0.05, 0.46, 'whitePorcelain', { parent: chair });
    wBox(0, 0.68, 0.21, 0.48, 0.50, 0.05, 'whitePorcelain', { parent: chair });
    [[-0.20, -0.19], [0.20, -0.19], [-0.20, 0.19], [0.20, 0.19]].forEach(([lx, lz]) => {
      wBox(lx, 0.21, lz, 0.05, 0.42, 0.05, 'whitePorcelain', { parent: chair });
    });

    // Hospital metal trash bin & yellow warning A-frame sign near gate
    engine.addNode({ pos: [-1.0, 0.32, 28.4], mesh: engine.cylinder(0.24, 0.22, 0.78, 12), tex: 'metal', color: [0.28, 0.34, 0.30] });
    wBox(0.85, 0.36, 27.6, 0.48, 0.72, 0.08, 'warningSign', { stretchUV: true, rot: [0.12, -0.25, 0] });

    // Realistic 3D Wrought-Iron Perimeter Fence, Brick Piers & Fluidly Chained/Padlocked Double Gate (z = 29.2)
    // Brick dwarf walls + realistic wrought-iron fence pickets on both sides of gate
    wBox(-10.5, 0.42, 29.2, 16.5, 0.96, 0.30, 'redBrick', { uvScale: [9, 1], collide: true });
    wBox( 6.8,  0.42, 29.2, 9.4,  0.96, 0.30, 'redBrick', { uvScale: [5, 1], collide: true });
    // Fence upper/lower rails & cylindrical pickets with pointed finials
    [[-10.5, 16.4], [6.8, 9.2]].forEach(([fx, fw]) => {
      wBox(fx, 1.05, 29.2, fw, 0.07, 0.07, 'metal', { color: [0.15, 0.17, 0.16] });
      wBox(fx, 2.38, 29.2, fw, 0.07, 0.07, 'metal', { color: [0.15, 0.17, 0.16], collide: true });
      const startX = fx - fw * 0.5 + 0.18;
      for (let gx = startX; gx < fx + fw * 0.5 - 0.1; gx += 0.24) {
        engine.addNode({ pos: [gx, 1.72, 29.2], mesh: engine.cylinder(0.018, 0.018, 1.56, 8), tex: 'metal', color: [0.16, 0.18, 0.18] });
        engine.addNode({ pos: [gx, 2.54, 29.2], mesh: engine.cylinder(0.002, 0.024, 0.11, 8), tex: 'chromePolished', color: [0.38, 0.42, 0.40] });
      }
    });
    // Fluted exposed-brick gate piers with stone caps & ornamental iron finials
    [-2.14, 2.14].forEach((px) => {
      wBox(px, 1.32, 29.2, 0.42, 2.80, 0.42, 'redBrick', { uvScale: [1, 3], collide: true });
      wBox(px, 2.78, 29.2, 0.50, 0.12, 0.50, 'concrete', { color: [0.46, 0.48, 0.46] });
      engine.addNode({ pos: [px, 2.94, 29.2], mesh: makeSphereMesh(0.11, 12, 8), tex: 'metal', color: [0.22, 0.24, 0.24] });
    });

    // Double Swinging 3D Wrought-Iron Gate Leaves (leftGatePivot at -1.96, rightGatePivot at +1.96)
    const gateInteract = {
      getLabel: () => {
        if (state.gateUnlocked) return state.gateOpen ? '🚪 Fechar Portão do HGP' : '🚪 Abrir Portão do HGP';
        if (callbacks.hasGateKey && callbacks.hasGateKey()) return '🔑 Destrancar Cadeado e Correntes (Usar Chave)';
        return '🔒 Cadeado e Correntes Trancados (Procure a chave no mato perto da entrada)';
      },
      onInteract: () => {
        if (!state.gateUnlocked) {
          if (callbacks.hasGateKey && callbacks.hasGateKey()) {
            state.gateUnlocked = true;
            state.gateOpen = true;
            callbacks.onUnlockGate && callbacks.onUnlockGate();
            if (global.SoundEngine.playDoorCreak) global.SoundEngine.playDoorCreak(true, 'metal');
            callbacks.onSubtitle && callbacks.onSubtitle('🔓 Você destrancou o cadeado, soltou as correntes e abriu o portão do Hospital Geral de Urgência!');
          } else {
            callbacks.onSubtitle && callbacks.onSubtitle('🔒 O portão de ferro está preso por correntes e cadeado. Vasculhe o mato perto da entrada para achar a chave!');
          }
          return;
        }
        state.gateOpen = !state.gateOpen;
        if (global.SoundEngine.playDoorCreak) global.SoundEngine.playDoorCreak(state.gateOpen, 'metal');
      }
    };

    const leftGatePivot = engine.addNode({ pos: [-1.94, 0, 29.2], dynamic: true });
    const rightGatePivot = engine.addNode({ pos: [ 1.94, 0, 29.2], dynamic: true });
    [
      { pivot: leftGatePivot, dir: 1 },
      { pivot: rightGatePivot, dir: -1 }
    ].forEach(({ pivot, dir }) => {
      const mid = dir * 0.96;
      // Outer stiles, decorative lower kick-plate & 3 horizontal forged bars
      wBox(dir * 0.03, 1.32, 0, 0.06, 2.55, 0.06, 'metal', { color: [0.14, 0.16, 0.16], parent: pivot, interactable: gateInteract });
      wBox(dir * 1.90, 1.32, 0, 0.06, 2.55, 0.06, 'metal', { color: [0.14, 0.16, 0.16], parent: pivot, interactable: gateInteract });
      wBox(mid, 0.26, 0, 1.90, 0.38, 0.04, 'metal', { color: [0.12, 0.14, 0.14], parent: pivot, interactable: gateInteract });
      [0.48, 1.35, 2.34].forEach((hy) => {
        wBox(mid, hy, 0, 1.92, 0.06, 0.055, 'metal', { color: [0.15, 0.17, 0.17], parent: pivot });
      });
      // Vertical wrought-iron bars with forged spearhead finials
      for (let i = 1; i <= 8; i++) {
        const bx = dir * (i * 0.215);
        engine.addNode({ pos: [bx, 1.48, 0], mesh: engine.cylinder(0.017, 0.017, 2.15, 8), tex: 'metal', color: [0.16, 0.18, 0.18], interactable: gateInteract }, pivot);
        engine.addNode({ pos: [bx, 2.62, 0], mesh: engine.cylinder(0.002, 0.025, 0.14, 8), tex: 'chromePolished', color: [0.42, 0.45, 0.44] }, pivot);
      }
      // Subtle center crest ring + clean full-leaf raycast hitbox
      engine.addNode({ pos: [mid, 1.35, 0], mesh: engine.torus(0.18, 0.015, 16, 8), tex: 'metal', color: [0.20, 0.22, 0.22] }, pivot);
      wBox(mid, 1.32, 0, 1.98, 2.55, 0.18, 'metal', { noDraw: true, parent: pivot, interactable: gateInteract });
    });

    // Fluidly Draped 3D Interlocking Chain Links & Heavy Brass Padlock attached to left gate leaf!
    const chainHangPivot = engine.addNode({ pos: [1.88, 1.24, -0.05] }, leftGatePivot);
    const linkMesh = engine.torus(0.036, 0.010, 14, 8);
    for (let ci = 0; ci < 12; ci++) {
      const t = ci / 11;
      const lx = (t - 0.5) * 0.28 + 0.05;
      const ly = -Math.sin(t * Math.PI) * 0.14;
      engine.addNode({
        pos: [lx, ly, -0.02],
        rot: [ci % 2 === 0 ? 0 : Math.PI * 0.5, 0.25, 0.15],
        mesh: linkMesh,
        tex: 'chromePolished',
        color: [0.58, 0.62, 0.64],
        interactable: gateInteract
      }, chainHangPivot);
    }
    // Hanging 3D Brass Padlock ('Cadeado') at bottom center of chain loop
    const padlockRoot = engine.addNode({ pos: [0.06, -0.17, -0.04] }, chainHangPivot);
    engine.addNode({ pos: [0, 0.075, 0], mesh: engine.torus(0.042, 0.011, 14, 8), tex: 'chromePolished', color: [0.78, 0.80, 0.82], interactable: gateInteract }, padlockRoot);
    wBox(0, 0.0, 0, 0.115, 0.135, 0.048, 'brassPolished', { color: [0.95, 0.78, 0.18], parent: padlockRoot, interactable: gateInteract });
    wBox(0, -0.01, -0.026, 0.018, 0.045, 0.008, 'metal', { color: [0.08, 0.08, 0.08], parent: padlockRoot });

    engine.addCollider(-1.98, 1.98, 29.02, 29.38, { minY: 0, maxY: 2.6, active: () => !state.gateOpen });

    // =========================================================================
    // HGP — ENTERABLE 4-STORY HOSPITAL GERAL DE URGÊNCIA (PORTE III)
    // Floor 1 (y=0.0): Lobby, Recepção, Consultórios, Enfermaria/Leitos (+ Engrenagem 2!)
    // Floor 2 (y=3.6): UTI & Quartos de Recuperação (+ Pilha Pro Vermelha + Comida!)
    // Floor 3 (y=7.2): Ala de Preparo & Necrotério (+ Pilha Max Azul + Comida!)
    // Floor 4 (y=10.8): Centro Cirúrgico + Vítima + Criatura 3D Comendo!
    // 3 Ways Up: Repaired Elevator (needs 2 Gears + Spring + Wiring + 5x Giant Generator),
    //            Main Interior Stairwell (East-Rear), & Exterior Emergency Fire Stairs (West)!
    // =========================================================================
    wBox(0, -0.11, 31.4, 5.4, 0.14, 4.4, 'concrete', { color: [0.56, 0.58, 0.56], uvScale: [3, 3] });
    // Paved west service walkway to the 5x Giant Hospital Diesel Generator & Emergency Stairs!
    wBox(-11.8, -0.11, 40.5, 6.2, 0.14, 15.0, 'concrete', { color: [0.44, 0.46, 0.45], uvScale: [4, 6] });

    const FH = 3.60;
    const hTotalH = FH * 4 + 0.2;

    // Ground Floor Slab (Floor 1, y = -0.04)
    wBox(0, -0.04, 45.0, 22.0, 0.08, 23.0, 'hospitalTile', { uvScale: [11, 11] });

    // Upper Floor Slabs (Floors 2, 3, 4 at y = 3.6, 7.2, 10.8): visual tiles sit flush at fl*FH while subfloor colliders sit below step-up height (blocks vertical flashlight rays with ZERO stair-exit snag!)
    for (let fl = 1; fl <= 3; fl++) {
      const fy = fl * FH - 0.05;
      const colMinY = fl * FH - 0.22, colMaxY = fl * FH - 0.14;
      // Front/Main wing slab (z = 33.6..48.2)
      wBox(0, fy, 40.9, 21.8, 0.08, 14.6, 'hospitalTile', { color: [0.68, 0.72, 0.70], uvScale: [11, 7] });
      wBox(0, fy - 0.045, 40.9, 21.8, 0.02, 14.6, 'ceiling', { color: [0.46, 0.50, 0.48], uvScale: [10, 7] });
      engine.addCollider(-10.9, 10.9, 33.6, 48.2, { minY: colMinY, maxY: colMaxY });
      // Center-Rear wing slab between Elevator & Main Stairs (x = -7.2..8.0, z = 48.2..56.3)
      wBox(0.4, fy, 52.25, 15.2, 0.08, 8.1, 'hospitalTile', { color: [0.68, 0.72, 0.70], uvScale: [8, 4] });
      wBox(0.4, fy - 0.045, 52.25, 15.2, 0.02, 8.1, 'ceiling', { color: [0.46, 0.50, 0.48], uvScale: [8, 4] });
      engine.addCollider(-7.2, 8.0, 48.2, 56.3, { minY: colMinY, maxY: colMaxY });
      // Top Landing Slab for Main Interior Stairwell (x = 8.0..10.9, z = 54.8..56.3) so player steps onto solid floor at top of stairs!
      wBox(9.45, fy, 55.55, 2.9, 0.08, 1.5, 'hospitalTile', { color: [0.68, 0.72, 0.70], uvScale: [2, 1] });
      wBox(9.45, fy - 0.045, 55.55, 2.9, 0.02, 1.5, 'ceiling', { color: [0.46, 0.50, 0.48], uvScale: [2, 1] });
      // Narrow strip ahead of & behind Elevator shaft (x = -10.9..-7.2)
      wBox(-9.05, fy, 48.4, 3.7, 0.08, 0.4, 'hospitalTile', { color: [0.68, 0.72, 0.70], uvScale: [2, 1] });
      wBox(-9.05, fy, 53.95, 3.7, 0.08, 4.7, 'hospitalTile', { color: [0.68, 0.72, 0.70], uvScale: [2, 3] });
      engine.addCollider(-10.9, -7.2, 51.6, 56.3, { minY: colMinY, maxY: colMaxY });
    }
    // 4th Floor Ceiling & Rooftop Slab (y = 14.48)
    wBox(0, FH * 4 + 0.08, 45.0, 22.4, 0.28, 23.4, 'abandonedConcrete', { color: [0.34, 0.37, 0.35] });
    wBox(0, FH * 4 + 0.02, 45.0, 22.0, 0.08, 23.0, 'ceiling', { color: [0.44, 0.48, 0.46], uvScale: [10, 10], doubleSided: true });

    // Iconic Weathered Front Signboard + Abandoned Boarded/Shattered Upper Windows + Facade Buttresses
    wBox(0, 11.4, 33.42, 6.8, 2.7, 0.16, 'hgpSign', { stretchUV: true, emissive: 0.18 });
    [-9.8, -5.85, -3.15, 3.15, 5.85, 9.8].forEach((pxCol) => {
      wBox(pxCol, hTotalH * 0.5, 33.36, 0.48, hTotalH + 0.1, 0.36, 'abandonedConcrete', { color: [0.48, 0.50, 0.47], uvScale: [1, 8] });
    });
    // Horizontal concrete floor belt cornices across front & sides + dark mold damp skirt at base
    [3.52, 7.12, 10.72, 14.32].forEach((cy) => {
      wBox(0, cy, 33.35, 22.2, 0.24, 0.32, 'abandonedConcrete', { color: [0.42, 0.44, 0.42], uvScale: [8, 1] });
      wBox(10.95, cy, 45.0, 0.30, 0.24, 23.1, 'abandonedConcrete', { color: [0.42, 0.44, 0.42], uvScale: [1, 8] });
    });
    wBox(0, 0.42, 33.34, 21.8, 0.84, 0.12, 'abandonedConcrete', { color: [0.24, 0.27, 0.23], uvScale: [8, 1] });
    [5.4, 9.0, 12.6].forEach((wy, fIdx) => {
      [-7.2, -4.5, 4.5, 7.2].forEach((wx, wIdx) => {
        wBox(wx, wy, 33.40, 1.68, 1.38, 0.14, 'metal', { color: [0.16, 0.18, 0.19] });
        wBox(wx, wy, 33.39, 1.50, 1.20, 0.08, 'windowGlowGreen', { color: (fIdx + wIdx) % 2 === 0 ? [0.14, 0.17, 0.18] : [0.24, 0.30, 0.29], stretchUV: true, emissive: 0.04 });
        // Crooked wooden planks & rusted bars over abandoned broken windows
        if ((fIdx + wIdx) % 2 === 0) {
          wBox(wx, wy + 0.18, 33.32, 1.74, 0.14, 0.05, 'wood', { color: [0.32, 0.24, 0.18], rot: [0, 0, -0.09] });
          wBox(wx, wy - 0.22, 33.31, 1.72, 0.13, 0.05, 'wood', { color: [0.28, 0.21, 0.16], rot: [0, 0, 0.14] });
        }
      });
    });
    engine.addNode({ pos: [3.2, 16.4, 35.7], mesh: engine.cylinder(0.04, 0.10, 3.6, 10), tex: 'metal', color: [0.34, 0.32, 0.30] });
    const hgpBeacon = wBox(3.2, 18.25, 35.7, 0.20, 0.20, 0.20, 'lampGlow', { color: [1.0, 0.20, 0.18], emissive: 0.95 });

    // 4-Story Full Exterior Perimeter Walls (z=33.5 portal at Floor 1, plus West Fire-Escape doorways at z=43.5..45.1 on Floors 2, 3, 4!)
    wBox(-6.15, hTotalH * 0.5, 33.5, 9.7, hTotalH, 0.26, 'abandonedConcrete', { color: [0.68, 0.72, 0.69], uvScale: [4, 8], collide: true });
    wBox( 6.15, hTotalH * 0.5, 33.5, 9.7, hTotalH, 0.26, 'abandonedConcrete', { color: [0.68, 0.72, 0.69], uvScale: [4, 8], collide: true });
    wBox( 0.0,  2.60 + (hTotalH - 2.60) * 0.5, 33.5, 2.8, hTotalH - 2.60, 0.26, 'abandonedConcrete', { color: [0.68, 0.72, 0.69], uvScale: [2, 6], collide: true });
    wBox(10.9, hTotalH * 0.5, 45.0, 0.26, hTotalH, 23.0, 'abandonedConcrete', { color: [0.68, 0.72, 0.69], uvScale: [8, 8], collide: true });
    wBox( 0.0, hTotalH * 0.5, 56.4, 22.0, hTotalH, 0.26, 'abandonedConcrete', { color: [0.68, 0.72, 0.69], uvScale: [8, 8], collide: true });
    // West wall split cleanly around West Emergency Fire-Escape Stairway doorways (z in [43.4, 45.2])!
    wBox(-10.9, hTotalH * 0.5, 38.45, 0.26, hTotalH, 9.9,  'abandonedConcrete', { color: [0.68, 0.72, 0.69], uvScale: [4, 8], collide: true });
    wBox(-10.9, hTotalH * 0.5, 50.85, 0.26, hTotalH, 11.3, 'abandonedConcrete', { color: [0.68, 0.72, 0.69], uvScale: [4, 8], collide: true });
    const emergencyDoors = [];
    for (let fl = 0; fl < 4; fl++) {
      const fy = fl * FH;
      // Lintel header above West Fire-Escape doorway on every floor
      wBox(-10.9, fy + 3.05, 44.3, 0.26, 1.10, 1.85, 'abandonedConcrete', { color: [0.68, 0.72, 0.69], collide: true });
      // Steel doorframe jambs around West Emergency Exit doorway (z in [43.4..45.2])
      wBox(-10.9, fy + 1.25, 43.44, 0.30, 2.50, 0.08, 'metal', { color: [0.18, 0.20, 0.21] });
      wBox(-10.9, fy + 1.25, 45.16, 0.30, 2.50, 0.08, 'metal', { color: [0.18, 0.20, 0.21] });
      wBox(-10.9, fy + 2.48, 44.30, 0.30, 0.08, 1.80, 'metal', { color: [0.18, 0.20, 0.21] });
      // Glowing 'SAÍDA DE EMERGÊNCIA' signs on BOTH interior and exterior sides of the doorway!
      wBox(-10.74, fy + 2.74, 44.3, 0.06, 0.34, 0.96, 'emergencyExitSign', { stretchUV: true, emissive: 0.72 });
      wBox(-11.06, fy + 2.74, 44.3, 0.06, 0.34, 0.96, 'emergencyExitSign', { stretchUV: true, emissive: 0.72 });

      // Hinged Interactive Emergency Exit Steel Door ('SAÍDA DE EMERGÊNCIA' stenciled on leaf + panic push-bar!)
      const ed = { floor: fl, open: false, prog: 0.0, pivot: null };
      const edInter = {
        getLabel: () => ed.open
          ? `🚪 Fechar Porta — SAÍDA DE EMERGÊNCIA (${fl + 1}º Andar)`
          : `🚪 Abrir Porta — SAÍDA DE EMERGÊNCIA (${fl + 1}º Andar)`,
        onInteract: () => {
          ed.open = !ed.open;
          if (global.SoundEngine.playDoorCreak) global.SoundEngine.playDoorCreak(ed.open, 'metal');
          triggerSoundEvent(-10.9, fy + 1.0, 44.3, 18);
          callbacks.onSubtitle && callbacks.onSubtitle(
            ed.open
              ? `🚪 Porta de Saída de Emergência (${fl + 1}º andar) aberta.`
              : `🚪 Porta de Saída de Emergência (${fl + 1}º andar) fechada.`
          );
        }
      };
      const pivot = engine.addNode({ pos: [-10.9, fy, 43.48], dynamic: true });
      // Door leaf (width along +Z = 1.64m, height = 2.44m, thickness along X = 0.08m)
      wBox(0, 1.22, 0.82, 0.08, 2.44, 1.64, 'emergencyExitDoor', { stretchUV: true, parent: pivot, interactable: edInter });
      // Brushed-chrome panic push-bar on interior side (+X) & pull handle on exterior side (-X)
      wBox( 0.07, 1.05, 0.82, 0.06, 0.07, 1.26, 'chromePolished', { parent: pivot, interactable: edInter });
      wBox(-0.07, 1.05, 1.38, 0.06, 0.24, 0.05, 'chromePolished', { parent: pivot, interactable: edInter });
      ed.pivot = pivot;
      emergencyDoors.push(ed);
      engine.addCollider(-11.02, -10.78, 43.46, 45.14, { minY: fy, maxY: fy + 2.48, active: () => ed.prog < 0.55 });
    }
    state.emergencyDoors = emergencyDoors;

    // Weathered Entrance Canopy Marquise + Cracked Columns + Interditado Plaque + Overturned Quarantine Gurney
    wBox(0, 2.96, 32.55, 5.6, 0.28, 2.0, 'abandonedConcrete', { color: [0.38, 0.41, 0.39] });
    wBox(0, 3.12, 31.60, 5.65, 0.14, 0.14, 'metal', { color: [0.24, 0.18, 0.15] });
    wBox(-2.35, 1.48, 31.82, 0.22, 2.96, 0.22, 'abandonedConcrete', { color: [0.46, 0.48, 0.46], collide: true });
    wBox( 2.35, 1.48, 31.82, 0.22, 2.96, 0.22, 'abandonedConcrete', { color: [0.46, 0.48, 0.46], collide: true });
    wBox(-2.4, 1.95, 33.34, 0.78, 0.58, 0.04, 'warningSign', { stretchUV: true, rot: [0, 0, -0.11] });
    // Overturned ambulance gurney abandoned outside lobby entrance (x=3.2, z=30.8)
    wBox(3.15, 0.38, 30.8, 0.84, 0.12, 1.92, 'chromePolished', { color: [0.48, 0.50, 0.50], rot: [0.06, -0.45, 0.88] });
    wBox(3.12, 0.44, 30.8, 0.78, 0.09, 1.84, 'clothesFabric', { color: [0.38, 0.34, 0.32], rot: [0.06, -0.45, 0.88] });
    wBox(0, 2.66, 33.36, 2.82, 0.14, 0.22, 'metal', { color: [0.20, 0.22, 0.24] });
    wBox(0, 2.68, 33.24, 0.45, 0.08, 0.08, 'lampGlow', { color: [0.95, 0.22, 0.18], emissive: 0.75 });

    let hgpDoorsOpen = false;
    let hgpDoorSlide = 0.0;
    const hgpDoorInteract = {
      getLabel: () => hgpDoorsOpen ? '🚪 Fechar Portas Automáticas do Hospital' : '🏥 Abrir Portas Automáticas do Hospital (Entrar)',
      onInteract: () => {
        hgpDoorsOpen = !hgpDoorsOpen;
        if (global.SoundEngine.playDoorCreak) global.SoundEngine.playDoorCreak(hgpDoorsOpen, 'metal');
        triggerSoundEvent(0, 1.0, 33.5, 22);
        callbacks.onSubtitle && callbacks.onSubtitle(
          hgpDoorsOpen
            ? 'As portas de vidro do HGP deslizam... Há 4 andares acima e sangue fresco espalhado!'
            : 'Portas do hospital fechadas.'
        );
      }
    };
    const hgpDoorLeft = engine.addNode({ pos: [-0.64, 1.28, 33.48], dynamic: true });
    const hgpDoorRight = engine.addNode({ pos: [0.64, 1.28, 33.48], dynamic: true });
    [hgpDoorLeft, hgpDoorRight].forEach((leaf) => {
      wBox(0, 0, 0, 1.26, 2.48, 0.05, 'windowGlowGreen', { color: [0.46, 0.56, 0.58], emissive: 0.12, parent: leaf, interactable: hgpDoorInteract });
      wBox(-0.60, 0, 0, 0.06, 2.52, 0.08, 'chromePolished', { parent: leaf, interactable: hgpDoorInteract });
      wBox( 0.60, 0, 0, 0.06, 2.52, 0.08, 'chromePolished', { parent: leaf, interactable: hgpDoorInteract });
      wBox(0,  1.22, 0, 1.26, 0.08, 0.08, 'chromePolished', { parent: leaf });
      wBox(0, -1.20, 0, 1.26, 0.12, 0.08, 'chromePolished', { parent: leaf });
      wBox(0, -0.10, -0.04, 0.85, 0.04, 0.04, 'chromePolished', { parent: leaf, interactable: hgpDoorInteract });
    });
    engine.addCollider(-1.30, 1.30, 33.36, 33.64, { minY: 0, maxY: 2.6, active: () => hgpDoorSlide < 0.55 });

    // --- 5x GIANT INDUSTRIAL HOSPITAL TRACTOR-DIESEL GENERATOR (x = -14.8, z = 39.5) ---
    function pourIntoHospitalGenerator() {
      const wasOff = !state.hospitalPowerOn || state.hospitalFuel <= 0.5;
      if (!state.heldCan.hasCan || state.heldCan.fuel <= 1) {
        callbacks.onSubtitle && callbacks.onSubtitle('⛽ Encha um galão com gasolina e despeje no Gerador Gigante do Hospital!');
        return;
      }
      state.hospitalFuel = Math.min(100, state.hospitalFuel + state.heldCan.fuel);
      state.heldCan.fuel = 0;
      state.hospitalPowerOn = true;
      if (global.SoundEngine.playGeneratorRefuel) global.SoundEngine.playGeneratorRefuel(wasOff);
      callbacks.onInventoryChanged && callbacks.onInventoryChanged();
      callbacks.onSubtitle && callbacks.onSubtitle(
        '🚜💥 O GERADOR GIGANTE DO HGP RUGIU! O elevador tem força e parte das luzes voltou — outras falham em conjunto!'
      );
    }
    const hospGenInteract = {
      getLabel: () => {
        if (state.heldCan.hasCan && state.heldCan.fuel > 1) {
          return `⛽ Abastecer Gerador Gigante do HGP (+${Math.round(state.heldCan.fuel)}%)`;
        }
        return state.hospitalPowerOn
          ? `🚜 Gerador Gigante do HGP LIGADO (${Math.round(state.hospitalFuel)}%) — Elevador energizado`
          : '🚜 Gerador Gigante do HGP DESLIGADO — Precisa de Gasolina para o Elevador!';
      },
      onInteract: pourIntoHospitalGenerator
    };
    const hGenRoot = engine.addNode({ pos: [-14.8, -0.06, 39.5] });
    const hGenVibe = engine.addNode({ pos: [0, 0, 0], dynamic: true }, hGenRoot);
    // Huge Reinforced Concrete Foundation Slab (5.0m x 3.6m)
    wBox(0, 0.14, 0, 4.8, 0.28, 3.6, 'concrete', { color: [0.46, 0.48, 0.46], parent: hGenRoot });
    wBox(0, 0.34, 0, 4.4, 0.16, 3.0, 'metal', { color: [0.14, 0.16, 0.18], parent: hGenRoot });
    // 5x Scale Yellow Caterpillar Diesel Engine Housing + Twin V12 Valve Covers + Giant Alternator Drum
    wBox(-0.6, 1.32, 0, 2.5, 1.75, 2.1, 'brassPolished', { color: [0.92, 0.68, 0.14], parent: hGenVibe, interactable: hospGenInteract });
    wBox( 1.25, 1.25, 0, 1.2, 1.55, 1.85, 'metal', { color: [0.20, 0.28, 0.34], parent: hGenVibe, interactable: hospGenInteract });
    engine.addNode({ pos: [1.3, 1.35, 0], rot: [0, 0, Math.PI * 0.5], mesh: engine.cylinder(0.68, 0.68, 1.15, 24), tex: 'metal', color: [0.18, 0.30, 0.40], interactable: hospGenInteract }, hGenVibe);
    // Front Giant Brass Radiator Grille + Spinning Giant Flywheel Fan + Dual High Exhaust Stacks!
    wBox(-1.92, 1.35, 0, 0.16, 1.60, 1.80, 'metal', { color: [0.12, 0.13, 0.14], parent: hGenVibe });
    const hGenFlywheel = engine.addNode({ pos: [-2.02, 1.35, 0] }, hGenVibe);
    engine.addNode({ pos: [0, 0, 0], rot: [0, 0, Math.PI * 0.5], mesh: engine.cylinder(0.55, 0.55, 0.08, 22), tex: 'chromePolished' }, hGenFlywheel);
    wBox(-0.04, 0, 0, 0.05, 0.95, 0.12, 'brassPolished', { parent: hGenFlywheel });
    wBox(-0.04, 0, 0, 0.05, 0.12, 0.95, 'brassPolished', { parent: hGenFlywheel });
    [-0.55, 0.55].forEach((ez) => {
      engine.addNode({ pos: [-0.8, 2.85, ez], mesh: engine.cylinder(0.14, 0.16, 1.45, 14), tex: 'metal', color: [0.18, 0.18, 0.20] }, hGenVibe);
      engine.addNode({ pos: [-0.8, 3.60, ez], mesh: engine.cylinder(0.10, 0.10, 0.45, 14), tex: 'chromePolished' }, hGenVibe);
    });
    // Heavy Overhead Diesel Saddle Fuel Tank + Filler Pipe + Conduit straight into Hospital Wall!
    wBox(-0.3, 2.38, 0, 3.2, 0.46, 2.2, 'jerrycanBody', { color: [0.76, 0.14, 0.12], parent: hGenRoot, interactable: hospGenInteract });
    engine.addNode({ pos: [-1.1, 2.66, 0.6], mesh: engine.cylinder(0.10, 0.11, 0.12, 14), tex: 'chromePolished', interactable: hospGenInteract }, hGenRoot);
    engine.addNode({ pos: [2.8, 1.15, 0], rot: [0, 0, Math.PI * 0.5], mesh: engine.cylinder(0.08, 0.08, 2.2, 12), tex: 'metal', color: [0.10, 0.10, 0.11] }, hGenRoot);
    engine.addCollider(-17.3, -12.3, 37.6, 41.4, { minY: 0, maxY: 3.2, active: true });

    // --- 4 ELEVATOR REPAIR PARTS (2 Engrenagens, 1 Fiação, 1 Mola) ---
    const elevatorPartNodes = {};
    function spawnElevatorPart(partKey, label, x, y, z, shapeFn) {
      const pNode = engine.addNode({ pos: [x, y, z], dynamic: true });
      elevatorPartNodes[partKey] = pNode;
      const partInteract = {
        getLabel: () => label,
        onInteract: () => {
          if (state.elevatorParts[partKey]) return;
          if (callbacks.canPickupItem && !callbacks.canPickupItem()) return;
          state.elevatorParts[partKey] = true;
          setTreeVisible(pNode, false);
          if (global.SoundEngine.playSwitchClick) global.SoundEngine.playSwitchClick();
          callbacks.onPickupElevatorPart && callbacks.onPickupElevatorPart(partKey);
          callbacks.onInventoryChanged && callbacks.onInventoryChanged();
        }
      };
      shapeFn(pNode, partInteract);
      // Generous invisible hitbox so small floor parts (gears, wiring, spring) are always easy to aim & pick up!
      wBox(0, 0.14, 0, 0.55, 0.35, 0.55, 'metal', { noDraw: true, parent: pNode, interactable: partInteract });
    }
    // 1. Gear 1 ('engrenagem.glb') in a bush/mato near the house ([-6.0, 0.02, 10.2])
    spawnElevatorPart('gear1', '⚙ Pegar Engrenagem 1 (No Mato Perto da Casa)', -6.0, 0.02, 10.2, (p, inter) => {
      if (global.PartsFactory && global.PartsFactory.spawn) {
        global.PartsFactory.spawn(engine, 'gear', { pos: [0, 0.04, 0], rot: [0.22, 0.4, 0], scale: 1.0, parent: p, interactable: inter });
      } else {
        engine.addNode({ pos: [0, 0.14, 0], rot: [Math.PI * 0.45, 0, 0], mesh: engine.torus(0.11, 0.032, 12, 8), tex: 'mechGearTex', color: [0.75, 0.78, 0.80], interactable: inter }, p);
      }
    });
    // 2. Wiring ('fiação.glb') on the ground along the side ('lateral') of the house ([-8.5, 0.02, 1.8])
    spawnElevatorPart('wiring', '🔌 Pegar Fiação Elétrica (Lateral da Casa)', -8.5, 0.02, 1.8, (p, inter) => {
      if (global.PartsFactory && global.PartsFactory.spawn) {
        global.PartsFactory.spawn(engine, 'wiring', { pos: [0, 0.02, 0], rot: [0, 0.5, 0], scale: 1.0, parent: p, interactable: inter });
      } else {
        engine.addNode({ pos: [0, 0.03, 0], mesh: engine.torus(0.14, 0.028, 18, 10), tex: 'mechWireTex', interactable: inter }, p);
      }
    });
    // 3. Spring ('Mola') on the ground near the Guarita ([-1.75, 0.06, 26.8])
    spawnElevatorPart('spring', '🌀 Pegar Mola de Aço (Perto da Guarita)', -1.75, 0.06, 26.8, (p, inter) => {
      for (let si = 0; si < 5; si++) {
        engine.addNode({ pos: [0, si * 0.035, 0], rot: [0.14, 0, 0], mesh: engine.torus(0.065, 0.014, 14, 8), tex: 'chromePolished', interactable: inter }, p);
      }
    });
    // 4. Gear 2 ('engrenagem.glb') right in front of the Hospital main entrance ([2.25, 0.02, 31.8])!
    spawnElevatorPart('gear2', '⚙ Pegar Engrenagem 2 (Frente do Hospital HGP)', 2.25, 0.02, 31.8, (p, inter) => {
      if (global.PartsFactory && global.PartsFactory.spawn) {
        global.PartsFactory.spawn(engine, 'gear', { pos: [0, 0.02, 0], rot: [0, 0.8, 0], scale: 1.0, parent: p, interactable: inter });
      } else {
        engine.addNode({ pos: [0, 0.07, 0], mesh: engine.torus(0.11, 0.032, 12, 8), tex: 'mechGearTex', color: [0.78, 0.80, 0.82], interactable: inter }, p);
      }
    });

    // --- EXTRA SCAVENGED BATTERIES (RED PRO 250W & BLUE MAX 500W) & EXTRA HOSPITAL FOOD ---
    function spawnPickupBattery(type, x, y, z) {
      const tex = type === 'red' ? 'batteryRed' : 'batteryBlue';
      const label = type === 'red' ? '🔋 Pegar Pilha Pro Vermelha (250W)' : '🔋 Pegar Pilha Max Azul (500W)';
      const bRoot = engine.addNode({ pos: [x, y, z], dynamic: true });
      const bInter = {
        getLabel: () => label,
        onInteract: () => {
          if (!bRoot.visible) return;
          if (callbacks.onTakeBattery && !callbacks.onTakeBattery(type)) return;
          setTreeVisible(bRoot, false);
        }
      };
      [-0.02, 0.02].forEach((dz) => {
        engine.addNode({ pos: [0, 0.02, dz], rot: [0, 0, Math.PI * 0.5], mesh: engine.cylinder(0.018, 0.018, 0.09, 12), tex, interactable: bInter }, bRoot);
        engine.addNode({ pos: [0.05, 0.02, dz], rot: [0, 0, Math.PI * 0.5], mesh: engine.cylinder(0.008, 0.008, 0.01, 10), tex: 'brassPolished' }, bRoot);
      });
    }
    spawnPickupBattery('red', -3.2, 0.45, 17.8);          // Pilha Pro Vermelha 1: rear roadside / car trunk
    spawnPickupBattery('red', -2.0, FH + 0.88, 42.0);     // Pilha Pro Vermelha 2: Hospital Floor 2 med cart
    spawnPickupBattery('blue', 4.5, FH + 0.84, 38.0);     // Pilha Max Azul 1: Hospital Floor 2 desk
    spawnPickupBattery('blue', 0.0, FH * 2 + 0.88, 46.0); // Pilha Max Azul 2: Hospital Floor 3 gurney

    function spawnHospitalFood(x, y, z, label) {
      const fNode = engine.addNode({ pos: [x, y, z], dynamic: true });
      const fInt = {
        getLabel: () => label,
        onInteract: () => {
          if (!fNode.visible) return;
          if (callbacks.onTakeHospitalFood && !callbacks.onTakeHospitalFood()) return;
          setTreeVisible(fNode, false);
        }
      };
      engine.addNode({ pos: [0, 0.05, 0], mesh: engine.cylinder(0.055, 0.055, 0.11, 14), tex: 'potinhoLabel', interactable: fInt }, fNode);
    }
    spawnHospitalFood(-6.8, 0.82, 36.2, '🥪 Pegar Alimento Hospitalar (Consultório 1º Andar)');
    spawnHospitalFood( 4.6, FH + 0.84, 38.4, '🥪 Pegar Ração Enlatada (2º Andar HGP)');
    spawnHospitalFood(-4.2, FH * 2 + 0.84, 41.2, '🥪 Pegar Alimento de Emergência (3º Andar HGP)');

    // --- 1. ABANDONED HOSPITAL FLOOR 1: Recepção em Ruínas, Consultórios & Enfermaria ---
    if (global.PropsFactory && global.PropsFactory.spawnReceptionDesk) {
      global.PropsFactory.spawnReceptionDesk(engine, { pos: [0, 0.0, 39.2], rot: [0, Math.PI, 0] });
      engine.addCollider(-1.58, 1.58, 38.80, 39.60, { minY: 0, maxY: 1.28, active: true });
    } else {
      wBox(0, 0.55, 39.2, 3.0, 1.10, 0.72, 'abandonedHospWall', { color: [0.74, 0.78, 0.76], uvScale: [2, 1], collide: true });
      wBox(0, 1.12, 39.2, 3.12, 0.06, 0.82, 'woodFurniture', { color: [0.28, 0.22, 0.18] });
    }
    // Fallen clipboards/files across Floor 1 Lobby floor
    wBox(-0.85, 0.02, 36.2, 0.28, 0.015, 0.36, 'paper', { rot: [0, 0.48, 0] });
    wBox( 0.62, 0.02, 37.9, 0.24, 0.015, 0.32, 'paper', { rot: [0, -0.72, 0] });
    wBox(-0.42, 0.02, 41.2, 0.30, 0.015, 0.24, 'paper', { rot: [0, 1.10, 0] });

    // Detailed Sculpted 3D Hospital Chair & Multi-Seat Waiting Bench (curved cushion, chrome sled legs & armrests!)
    const chairSeatMesh = engine.lathe([[0.24, 0.0], [0.25, 0.03], [0.22, 0.058], [0.001, 0.062]], 22, { superExp: 0.36 });
    const chairBackMesh = engine.lathe([[0.22, 0.0], [0.23, 0.025], [0.20, 0.050], [0.001, 0.055]], 20, { superExp: 0.34 });
    function addHospitalSeatParts(parentNode, sx, sy, sz, vinylCol) {
      const seat = engine.addNode({ pos: [sx, sy, sz] }, parentNode);
      // Upholstered rounded cushion + charcoal shell under-pan
      engine.addNode({ pos: [0, 0.025, 0], scale: [0.95, 1.0, 0.92], mesh: chairSeatMesh, tex: 'clothesFabric', color: vinylCol }, seat);
      engine.addNode({ pos: [0, 0.008, 0], scale: [0.98, 0.55, 0.95], mesh: chairSeatMesh, tex: 'metal', color: [0.14, 0.16, 0.17] }, seat);
      // Curved chrome spine stem + angled ergonomic lumbar backrest pad
      engine.addNode({ pos: [0, 0.16, -0.21], rot: [-0.14, 0, 0], mesh: engine.cylinder(0.015, 0.018, 0.30, 8), tex: 'chromePolished' }, seat);
      engine.addNode({ pos: [0, 0.31, -0.22], rot: [Math.PI * 0.46, 0, 0], scale: [0.92, 1.0, 0.82], mesh: chairBackMesh, tex: 'clothesFabric', color: vinylCol }, seat);
      engine.addNode({ pos: [0, 0.31, -0.238], rot: [Math.PI * 0.46, 0, 0], scale: [0.94, 0.55, 0.84], mesh: chairBackMesh, tex: 'metal', color: [0.14, 0.16, 0.17] }, seat);
      // Dual curved chrome armrests + padded arm tops
      [-0.245, 0.245].forEach((ax) => {
        engine.addNode({ pos: [ax, 0.11, -0.02], mesh: engine.cylinder(0.011, 0.011, 0.18, 8), tex: 'chromePolished' }, seat);
        engine.addNode({ pos: [ax, 0.20,  0.01], rot: [Math.PI * 0.5, 0, 0], mesh: engine.cylinder(0.014, 0.014, 0.32, 8), tex: 'metal', color: [0.15, 0.16, 0.18] }, seat);
      });
    }
    function build3DHospitalChair(cx, cy, cz, rotArr, col = [0.16, 0.36, 0.46]) {
      const ch = engine.addNode({ pos: [cx, cy, cz], rot: rotArr });
      // Tubular 4-leg chrome base + cross-braces
      [[-0.21, -0.19], [0.21, -0.19], [-0.21, 0.19], [0.21, 0.19]].forEach(([lx, lz]) => {
        engine.addNode({ pos: [lx, 0.21, lz], mesh: engine.cylinder(0.013, 0.011, 0.42, 8), tex: 'chromePolished' }, ch);
      });
      wBox(0, 0.15, -0.19, 0.42, 0.018, 0.018, 'chromePolished', { parent: ch });
      wBox(0, 0.15,  0.19, 0.42, 0.018, 0.018, 'chromePolished', { parent: ch });
      addHospitalSeatParts(ch, 0, 0.42, 0, col);
      return ch;
    }
    function buildWaitingBench(bx, bz, rotY, crooked = false) {
      const b = engine.addNode({ pos: [bx, 0.0, bz], rot: crooked ? [0.18, rotY, -0.92] : [0, rotY, 0] });
      wBox(0, 0.37, -0.04, 1.88, 0.045, 0.06, 'chromePolished', { parent: b });
      [-0.78, 0.78].forEach((lx) => {
        engine.addNode({ pos: [lx, 0.185, -0.04], mesh: engine.cylinder(0.022, 0.026, 0.37, 10), tex: 'chromePolished' }, b);
        wBox(lx, 0.02, -0.02, 0.06, 0.035, 0.48, 'metal', { color: [0.14, 0.16, 0.18], parent: b });
      });
      [-0.60, 0, 0.60].forEach((sx) => addHospitalSeatParts(b, sx, 0.40, 0, [0.18, 0.38, 0.50]));
    }
    buildWaitingBench(-3.2, 36.4, Math.PI * 0.5, false);
    buildWaitingBench( 3.2, 36.4, -Math.PI * 0.5, true);

    // Tipped-over, tumbled & scattered 3D hospital chairs across all 4 floors!
    build3DHospitalChair(-1.45, 0.24, 35.6, [1.46, 0.62, 0.35], [0.18, 0.36, 0.46]);   // Knocked on side near lobby doors
    build3DHospitalChair( 1.95, 0.24, 42.6, [-1.48, -0.85, 0.22], [0.18, 0.36, 0.46]); // Fallen in Floor 1 East hallway
    build3DHospitalChair(-6.90, 0.00, 36.8, [0, 0.55, 0], [0.22, 0.30, 0.38]);          // Desk chair consultório 1
    build3DHospitalChair(-6.65, 0.24, 43.2, [1.44, 1.15, -0.18], [0.22, 0.30, 0.38]);  // Knocked chair consultório 2
    build3DHospitalChair(-2.10, FH + 0.24, 38.4, [1.45, -0.42, 0.28], [0.16, 0.38, 0.48]); // Floor 2 tipped chair
    build3DHospitalChair( 3.45, FH + 0.00, 38.8, [0, 2.35, 0], [0.16, 0.38, 0.48]);        // Floor 2 desk chair
    build3DHospitalChair( 5.80, FH + 0.24, 43.8, [-1.52, 0.90, -0.15], [0.16, 0.38, 0.48]); // Floor 2 overturned chair
    build3DHospitalChair( 1.25, FH * 2 + 0.24, 39.5, [1.48, 0.35, 1.10], [0.18, 0.34, 0.44]); // Floor 3 scattered chair
    build3DHospitalChair(-3.85, FH * 2 + 0.24, 44.6, [-1.46, -1.2, 0.15], [0.18, 0.34, 0.44]); // Floor 3 overturned chair
    build3DHospitalChair(-2.15, FH * 3 + 0.24, 45.2, [1.45, 0.82, -0.35], [0.22, 0.26, 0.30]); // Floor 4 knocked chair outside OR
    build3DHospitalChair( 2.85, FH * 3 + 0.24, 49.6, [-1.47, -0.55, 0.25], [0.22, 0.26, 0.30]); // Floor 4 OR chair

    wBox(-4.4, 1.80, 35.0, 0.18, 3.55, 2.8, 'abandonedHospWall', { color: [0.76, 0.80, 0.78], uvScale: [1, 2], collide: true });
    wBox(-4.4, 1.80, 40.4, 0.18, 3.55, 4.4, 'abandonedHospWall', { color: [0.76, 0.80, 0.78], uvScale: [2, 2], collide: true });
    wBox(-7.6, 1.80, 40.6, 6.4,  3.55, 0.18, 'abandonedHospWall', { color: [0.76, 0.80, 0.78], uvScale: [3, 2], collide: true });
    wBox(-7.6, 1.80, 47.4, 6.4,  3.55, 0.18, 'abandonedHospWall', { color: [0.76, 0.80, 0.78], uvScale: [3, 2], collide: true });
    [37.2, 43.8].forEach((cz, idx) => {
      wBox(-7.2, 0.74, cz - 1.4, 1.35, 0.06, 0.68, 'woodFurniture', { color: [0.30, 0.24, 0.19], collide: true });
      wBox(-9.5, 0.44, cz + 1.0, 0.85, 0.82, 1.95, 'chromePolished', { color: [0.46, 0.49, 0.48], collide: true });
      wBox(-9.5, 0.90, cz + 1.0, 0.82, 0.12, 1.92, 'whitePorcelain', { color: [0.58, 0.60, 0.58] });
      // Medicine locker + fallen chart against outer wall
      wBox(-10.25, 1.05, cz - 1.6, 0.42, 2.05, 0.92, 'metal', { color: [0.24, 0.28, 0.27] });
      if (idx === 1) {
        engine.addNode({ pos: [-9.8, 0.55, cz + 2.3], mesh: engine.cylinder(0.11, 0.11, 1.08, 12), tex: 'metal', color: [0.16, 0.38, 0.24] });
      }
    });

    wBox(4.4, 1.80, 35.0, 0.18, 3.55, 2.8, 'abandonedHospWall', { color: [0.76, 0.80, 0.78], uvScale: [1, 2], collide: true });
    wBox(4.4, 1.80, 40.4, 0.18, 3.55, 4.4, 'abandonedHospWall', { color: [0.76, 0.80, 0.78], uvScale: [2, 2], collide: true });
    wBox(7.6, 1.80, 47.4, 6.4,  3.55, 0.18, 'abandonedHospWall', { color: [0.76, 0.80, 0.78], uvScale: [3, 2], collide: true });
    [35.6, 39.2, 42.6, 45.6].forEach((bz, bi) => {
      const bx = 9.25;
      wBox(bx, 0.38, bz, 1.95, 0.12, 0.92, 'chromePolished', { color: [0.50, 0.53, 0.52], collide: true });
      // Bed headboard/footboard rails & soiled pillow + IV drip poles
      wBox(bx + 0.92, 0.64, bz, 0.05, 0.62, 0.92, 'chromePolished', { color: [0.46, 0.48, 0.48] });
      wBox(bx - 0.92, 0.54, bz, 0.05, 0.42, 0.92, 'chromePolished', { color: [0.46, 0.48, 0.48] });
      wBox(bx, 0.52, bz, 1.84, 0.16, 0.86, 'whitePorcelain', { color: [0.58, 0.60, 0.58] });
      wBox(bx + 0.64, 0.64, bz, 0.36, 0.09, 0.56, 'clothesFabric', { color: [0.60, 0.58, 0.54] });
      wBox(bx - 0.24, 0.62, bz, 1.24, 0.04, 0.88, 'clothesFabric', { color: bi === 2 ? [0.44, 0.16, 0.16] : [0.24, 0.42, 0.48] });
      // IV stand pole + crooked top arm + IV bag
      engine.addNode({ pos: [bx + 0.72, 0.96, bz + 0.58], mesh: engine.cylinder(0.015, 0.015, 1.92, 8), tex: 'chromePolished' });
      wBox(bx + 0.72, 1.88, bz + 0.58, 0.32, 0.02, 0.02, 'chromePolished', { rot: [0, 0, bi === 1 ? 0.18 : 0] });
      wBox(bx + 0.84, 1.72, bz + 0.58, 0.06, 0.18, 0.10, 'whitePorcelain', { color: [0.68, 0.74, 0.72] });
      // Torn privacy partition curtain between beds
      if (bi < 3) {
        wBox(bx - 0.05, 1.55, bz + 1.72, 1.65, 1.72, 0.03, 'clothesFabric', { color: [0.34, 0.44, 0.42], rot: [0, 0.08 * (bi % 2 === 0 ? 1 : -1), 0] });
      }
      wBox(bx + 0.57, 1.24, bz - 0.58, 0.02, 0.16, 0.18, 'lampGlow', { color: bi === 1 ? [1.0, 0.22, 0.18] : [0.28, 0.78, 0.52], emissive: 0.42 });
    });

    // --- WAY 1: HOSPITAL ELEVATOR SHAFT (5 FLOORS: S, T, 1, 2, 3) + REAL 3D CALL & CAB BUTTONS ---
    const ELEV_FLOORS = [
      { fl: -1, code: 'S', name: 'Subsolo (Necrotério / Caldeiras)' },
      { fl:  0, code: 'T', name: 'Térreo (Recepção)' },
      { fl:  1, code: '1', name: '1º Andar (Enfermaria)' },
      { fl:  2, code: '2', name: '2º Andar (Ala Psiquiátrica)' },
      { fl:  3, code: '3', name: '3º Andar (Centro Cirúrgico)' }
    ];
    const shaftTotalH = hTotalH + FH;
    const shaftMidY = (hTotalH - FH) * 0.5;
    // Shaft walls closing West, North, South of Elevator from Subsolo (-3.6m) to Roof (+14.4m)
    wBox(-10.7, shaftMidY, 50.1, 0.16, shaftTotalH, 3.0, 'elevatorMetal', { collide: true });
    wBox(-9.0,  shaftMidY, 48.65, 3.4, shaftTotalH, 0.16, 'elevatorMetal', { collide: true });
    wBox(-9.0,  shaftMidY, 51.55, 3.4, shaftTotalH, 0.16, 'elevatorMetal', { collide: true });

    function isElevatorReady() {
      const p = state.elevatorParts;
      return !!(p.gear1 && p.gear2 && p.spring && p.wiring && state.hospitalPowerOn);
    }
    function notifyElevatorNotReady() {
      const p = state.elevatorParts;
      if (!p.gear1 || !p.gear2 || !p.spring || !p.wiring) {
        const nGears = (p.gear1 ? 1 : 0) + (p.gear2 ? 1 : 0);
        callbacks.onSubtitle && callbacks.onSubtitle(
          `🔧 Elevador inoperante! Faltam peças: Engrenagens (${nGears}/2), Mola (${p.spring?1:0}/1), Fiação (${p.wiring?1:0}/1).`
        );
        return false;
      }
      if (!state.hospitalPowerOn) {
        callbacks.onSubtitle && callbacks.onSubtitle('⚡ Peças instaladas! Agora abasteça o Gerador Gigante do lado de fora do HGP com gasolina!');
        return false;
      }
      return true;
    }

    // Rusty weathered steel panel texture + vintage oxidized elevator button textures ('S', 'T', '1', '2', '3', 'UP', 'DN')!
    {
      const pc = document.createElement('canvas');
      pc.width = 128; pc.height = 512;
      const pg = pc.getContext('2d');
      pg.fillStyle = '#3a342e';
      pg.fillRect(0, 0, 128, 512);
      // Brushed metal streaks + rust patches around borders & screws
      for (let y = 0; y < 512; y += 3) {
        pg.fillStyle = (y % 6 === 0) ? 'rgba(88,76,64,0.22)' : 'rgba(22,18,15,0.18)';
        pg.fillRect(0, y, 128, 2);
      }
      const rustSpots = [[14,24,26],[110,60,22],[20,180,32],[106,250,28],[18,360,30],[108,465,34],[64,492,28],[60,18,22]];
      rustSpots.forEach(([rx, ry, rr]) => {
        const gr = pg.createRadialGradient(rx, ry, 2, rx, ry, rr);
        gr.addColorStop(0, 'rgba(118,52,22,0.85)');
        gr.addColorStop(0.55, 'rgba(86,38,16,0.52)');
        gr.addColorStop(1, 'rgba(58,32,20,0)');
        pg.fillStyle = gr;
        pg.beginPath(); pg.arc(rx, ry, rr, 0, Math.PI * 2); pg.fill();
      });
      pg.strokeStyle = '#241812'; pg.lineWidth = 6; pg.strokeRect(3, 3, 122, 506);
      // 4 rusty corner screws
      [[14, 16], [114, 16], [14, 496], [114, 496]].forEach(([sx, sy]) => {
        pg.fillStyle = '#5c311b'; pg.beginPath(); pg.arc(sx, sy, 5, 0, Math.PI * 2); pg.fill();
        pg.strokeStyle = '#1c100a'; pg.lineWidth = 1.5;
        pg.beginPath(); pg.moveTo(sx - 3, sy - 2); pg.lineTo(sx + 3, sy + 2); pg.stroke();
      });
      const gl = engine.gl, pt = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, pt);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pc);
      engine.textures.elevPanelRustTex = pt;
    }
    function makeElevBtnTex(texName, sym, bgHex, fgHex) {
      const c = document.createElement('canvas');
      c.width = 64; c.height = 64;
      const g = c.getContext('2d');
      // Dark recessed socket shadow + rusty oxidized button cap
      g.fillStyle = '#140e0a';
      g.fillRect(0, 0, 64, 64);
      const rg = g.createRadialGradient(28, 28, 4, 32, 32, 26);
      rg.addColorStop(0, bgHex || '#3a2b22');
      rg.addColorStop(0.82, '#241812');
      rg.addColorStop(1, '#120b08');
      g.fillStyle = rg;
      g.beginPath(); g.arc(32, 32, 24, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#754124'; g.lineWidth = 3; g.stroke();
      // Subtle rust grime specks on button surface
      g.fillStyle = 'rgba(128,58,24,0.28)';
      g.fillRect(14, 16, 10, 7); g.fillRect(40, 42, 9, 8);
      g.fillStyle = fgHex || '#ebd8b8';
      g.font = 'bold 32px monospace';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(sym, 32, 34);
      const gl = engine.gl, t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      engine.textures[texName] = t;
    }
    ['S', 'T', '1', '2', '3'].forEach((sym) => makeElevBtnTex('elevBtn_' + sym, sym, '#3c2e24', '#f2dfc0'));
    makeElevBtnTex('elevBtn_UP', '▲', '#222826', '#4dff88');
    makeElevBtnTex('elevBtn_DN', '▼', '#28201e', '#ff5a45');

    // Moldy & Rusty Interior Elevator Cab Door Texture ('elevCabDoorTex') shown when cab doors close during travel!
    {
      const dc = document.createElement('canvas');
      dc.width = 256; dc.height = 512;
      const dg = dc.getContext('2d');
      // Aged dull steel base with vertical brushed grain
      dg.fillStyle = '#5a5750';
      dg.fillRect(0, 0, 256, 512);
      for (let x = 0; x < 256; x += 3) {
        dg.fillStyle = (x % 6 === 0) ? 'rgba(98,94,86,0.18)' : 'rgba(34,32,28,0.16)';
        dg.fillRect(x, 0, 2, 512);
      }
      // Subtle recessed door panel border
      dg.strokeStyle = 'rgba(26,22,18,0.65)'; dg.lineWidth = 6; dg.strokeRect(10, 12, 236, 488);
      // Heavy dripping rust streaks from top track & bottom corrosion
      const rustPatches = [
        [24, 30, 48], [220, 44, 52], [128, 22, 42], [32, 470, 62], [218, 482, 58],
        [120, 468, 54], [18, 250, 44], [238, 310, 46], [90, 180, 36], [178, 360, 40]
      ];
      rustPatches.forEach(([rx, ry, rr]) => {
        const gr = dg.createRadialGradient(rx, ry, 4, rx, ry, rr);
        gr.addColorStop(0, 'rgba(116,48,18,0.86)');
        gr.addColorStop(0.55, 'rgba(84,36,15,0.48)');
        gr.addColorStop(1, 'rgba(60,30,18,0)');
        dg.fillStyle = gr;
        dg.beginPath(); dg.arc(rx, ry, rr, 0, Math.PI * 2); dg.fill();
      });
      // Dark damp hospital mold blotches matching the quilted cab walls
      const moldPatches = [
        [72, 110, 56], [190, 150, 62], [64, 340, 66], [184, 270, 54], [130, 410, 58], [48, 210, 42]
      ];
      moldPatches.forEach(([mx, my, mr]) => {
        const gm = dg.createRadialGradient(mx, my, 4, mx, my, mr);
        gm.addColorStop(0, 'rgba(22,28,20,0.82)');
        gm.addColorStop(0.5, 'rgba(38,44,30,0.45)');
        gm.addColorStop(1, 'rgba(42,46,34,0)');
        dg.fillStyle = gm;
        dg.beginPath(); dg.arc(mx, my, mr, 0, Math.PI * 2); dg.fill();
      });
      // Vertical drip streaks
      for (let i = 0; i < 18; i++) {
        const sx = 12 + ((i * 37) % 232), sy = (i * 53) % 260, sh = 70 + ((i * 29) % 160);
        dg.fillStyle = (i % 2 === 0) ? 'rgba(92,40,16,0.34)' : 'rgba(20,24,18,0.34)';
        dg.fillRect(sx, sy, 3 + (i % 3), sh);
      }
      // Dark weathered rubber meeting edge strips along left & right edges
      dg.fillStyle = '#181614';
      dg.fillRect(0, 0, 8, 512);
      dg.fillRect(248, 0, 8, 512);
      const gl = engine.gl, dtTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, dtTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, dc);
      engine.textures.elevCabDoorTex = dtTex;
    }

    // Digital Alarm-Clock Style 7-Segment LED Elevator Display ('elevDigitalDisplay') showing S, T, 1, 2, 3 & ▲/▼!
    const elevDispCanvas = document.createElement('canvas');
    elevDispCanvas.width = 256;
    elevDispCanvas.height = 96;
    const elevDispCtx = elevDispCanvas.getContext('2d');
    const elevDispGl = engine.gl;
    const elevDispTex = elevDispGl.createTexture();
    elevDispGl.bindTexture(elevDispGl.TEXTURE_2D, elevDispTex);
    elevDispGl.texParameteri(elevDispGl.TEXTURE_2D, elevDispGl.TEXTURE_MIN_FILTER, elevDispGl.LINEAR);
    elevDispGl.texParameteri(elevDispGl.TEXTURE_2D, elevDispGl.TEXTURE_MAG_FILTER, elevDispGl.LINEAR);
    elevDispGl.texParameteri(elevDispGl.TEXTURE_2D, elevDispGl.TEXTURE_WRAP_S, elevDispGl.CLAMP_TO_EDGE);
    elevDispGl.texParameteri(elevDispGl.TEXTURE_2D, elevDispGl.TEXTURE_WRAP_T, elevDispGl.CLAMP_TO_EDGE);
    engine.textures.elevDigitalDisplay = elevDispTex;
    let lastElevDispSig = '';
    function draw7SegChar(ctx, ch, ox, oy, sc, litCol, dimCol) {
      // Standard 7-segment bitmask: [a(top), b(tr), c(br), d(bot), e(bl), f(tl), g(mid)]
      const t = 7 * sc, w = 34 * sc, h = 26 * sc;
      if (ch === 'T') {
        // Crisp digital LED 'T' (top horizontal bar + centered vertical stem)
        ctx.fillStyle = dimCol;
        ctx.fillRect(ox, oy + t, t, h); ctx.fillRect(ox + t + w, oy + t, t, h);
        ctx.fillRect(ox, oy + 2 * t + h, t, h); ctx.fillRect(ox + t + w, oy + 2 * t + h, t, h);
        ctx.fillRect(ox + t, oy + 2 * t + 2 * h, w, t);
        ctx.fillStyle = litCol;
        ctx.fillRect(ox, oy, w + 2 * t, t);
        ctx.fillRect(ox + (w + t) * 0.5, oy + t, t * 1.15, 2 * h + 2 * t);
        return;
      }
      const MASKS = {
        'S': [1, 0, 1, 1, 0, 1, 1],
        '1': [0, 1, 1, 0, 0, 0, 0],
        '2': [1, 1, 0, 1, 1, 0, 1],
        '3': [1, 1, 1, 1, 0, 0, 1]
      };
      const mask = MASKS[ch] || MASKS['T'];
      const segs = [
        [ox + t, oy, w, t],                     // a (top)
        [ox + t + w, oy + t, t, h],             // b (top-right)
        [ox + t + w, oy + 2 * t + h, t, h],     // c (bot-right)
        [ox + t, oy + 2 * t + 2 * h, w, t],     // d (bot)
        [ox, oy + 2 * t + h, t, h],             // e (bot-left)
        [ox, oy + t, t, h],                     // f (top-left)
        [ox + t, oy + t + h, w, t]              // g (mid)
      ];
      for (let i = 0; i < 7; i++) {
        ctx.fillStyle = mask[i] ? litCol : dimCol;
        const [sx, sy, sw, sh] = segs[i];
        ctx.fillRect(sx, sy, sw, sh);
      }
    }
    function redrawElevatorDisplay(floorCode, dirSign, powered) {
      const sig = `${floorCode}|${dirSign}|${powered ? 1 : 0}`;
      if (sig === lastElevDispSig) return;
      lastElevDispSig = sig;
      const ctx = elevDispCtx;
      // Pure jet-black LED glass matching the model's visor slot seamlessly (no grey border!)
      ctx.fillStyle = '#040506';
      ctx.fillRect(0, 0, 256, 96);
      const lit = powered ? '#ff2a1f' : '#2a0c0c';
      const dim = '#1c0808';
      // Up arrow (▲) & Down arrow (▼) on left side
      ctx.fillStyle = (powered && dirSign > 0) ? '#32ff6a' : '#0b2111';
      ctx.beginPath(); ctx.moveTo(74, 14); ctx.lineTo(100, 44); ctx.lineTo(48, 44); ctx.closePath(); ctx.fill();
      ctx.fillStyle = (powered && dirSign < 0) ? '#ff3b28' : '#210a08';
      ctx.beginPath(); ctx.moveTo(74, 82); ctx.lineTo(100, 52); ctx.lineTo(48, 52); ctx.closePath(); ctx.fill();
      // Crisp 7-Segment Alarm-Clock Floor Symbol (S, T, 1, 2, 3)
      draw7SegChar(ctx, floorCode, 148, 12, 0.96, lit, dim);
      elevDispGl.bindTexture(elevDispGl.TEXTURE_2D, elevDispTex);
      elevDispGl.texImage2D(elevDispGl.TEXTURE_2D, 0, elevDispGl.RGBA, elevDispGl.RGBA, elevDispGl.UNSIGNED_BYTE, elevDispCanvas);
    }
    redrawElevatorDisplay('T', 0, false);

    const elevatorCab = engine.addNode({ pos: [-8.78, 0.0, 50.1], dynamic: true });
    if (global.PropsFactory && global.PropsFactory.attachElevatorCab) {
      global.PropsFactory.attachElevatorCab(engine, elevatorCab, null);
    } else {
      wBox(0, 0.04, 0, 2.60, 0.08, 2.55, 'elevatorMetal', { parent: elevatorCab });
      wBox(0, 2.82, 0, 2.60, 0.08, 2.55, 'elevatorMetal', { parent: elevatorCab });
    }
    // Soft dim fluorescent lamp fitted directly inside the black ceiling cutout (x=+0.52, z=0.0)!
    wBox(0.52, 2.805, 0.0, 0.72, 0.03, 0.56, 'lampGlow', { color: [0.84, 0.90, 0.85], emissive: 0.42, parent: elevatorCab });
    // Interior Cab Sliding Doors (rusty & moldy steel) that travel WITH the cab and close cleanly toward the inside!
    const cabDoorL = wBox(1.15, 1.19,  0.42, 0.035, 2.34, 0.84, 'elevCabDoorTex', { stretchUV: true, dynamic: true, parent: elevatorCab });
    const cabDoorR = wBox(1.15, 1.19, -0.42, 0.035, 2.34, 0.84, 'elevCabDoorTex', { stretchUV: true, dynamic: true, parent: elevatorCab });
    state.cabDoors = { left: cabDoorL, right: cabDoorR };

    // FIFO Ordered Elevator Stop Queue (e.g. pressing 3 -> 1 -> 2 -> S visits each floor in exact pressed order!)
    state.elevatorQueue = [];
    let elevStopDwell = 0;
    function enqueueElevatorFloor(fl, code, name) {
      const movingNow = Math.abs(state.elevatorTargetFloor * FH - state.elevatorY) > 0.015;
      const busy = movingNow || state.elevatorQueue.length > 0 || elevStopDwell > 0;
      if (!busy) {
        if (Math.abs(state.elevatorY - fl * FH) < 0.08) {
          callbacks.onSubtitle && callbacks.onSubtitle(`🛗 Elevador já está no [${code}] ${name}.`);
          return;
        }
        state.elevatorTargetFloor = fl;
        callbacks.onSubtitle && callbacks.onSubtitle(`🛗 Indo para [${code}] ${name}...`);
      } else {
        if (state.elevatorTargetFloor === fl && state.elevatorQueue.length === 0) return;
        if (!state.elevatorQueue.includes(fl)) {
          state.elevatorQueue.push(fl);
          const seq = [state.elevatorTargetFloor, ...state.elevatorQueue].map((f) => f === -1 ? 'S' : (f === 0 ? 'T' : String(f))).join(' → ');
          callbacks.onSubtitle && callbacks.onSubtitle(`🛗 Fila do elevador: ${seq}`);
        }
      }
    }

    // Real 3D Elevator Control Panel ('painel do elevador.glb') with its 5 REAL 3D animated buttons (1, 2, 3, T, S) that press IN and GLOW!
    const cabButtons = [];
    const cabBtnOrder = [
      { fl:  1, code: '1', name: '1º Andar', y: 1.685 },
      { fl:  2, code: '2', name: '2º Andar', y: 1.555 },
      { fl:  3, code: '3', name: '3º Andar', y: 1.430 },
      { fl:  0, code: 'T', name: 'Térreo',   y: 1.305 },
      { fl: -1, code: 'S', name: 'Subsolo',  y: 1.175 }
    ];
    const cabInteractMap = {};
    cabBtnOrder.forEach((b) => {
      cabInteractMap[b.code] = {
        getLabel: () => {
          if (!isElevatorReady()) {
            const p = state.elevatorParts;
            const nGears = (p.gear1 ? 1 : 0) + (p.gear2 ? 1 : 0);
            return `🛗 Elevador Quebrado [Engrenagens ${nGears}/2 | Mola ${p.spring?1:0}/1 | Fiação ${p.wiring?1:0}/1 | Gerador: ${state.hospitalPowerOn?'ON':'OFF'}]`;
          }
          return `🔘 Botão [${b.code}] — Ir para ${b.name}`;
        },
        onInteract: () => {
          if (!notifyElevatorNotReady()) return;
          if (global.SoundEngine.playSwitchClick) global.SoundEngine.playSwitchClick();
          enqueueElevatorFloor(b.fl, b.code, b.name);
        }
      };
    });
    if (global.PropsFactory && global.PropsFactory.attachElevatorPanel) {
      const builtPanel = global.PropsFactory.attachElevatorPanel(engine, elevatorCab, {
        pos: [0.56, 1.05, -1.212],
        rot: [0, 0, 0],
        interactMap: cabInteractMap
      });
      cabBtnOrder.forEach((b) => {
        const bNode = builtPanel.btnNodes[b.code];
        // Also add a generous invisible hitbox over the 3D button so clicking feels effortless from any angle!
        wBox(0.56, b.y, -1.180, 0.095, 0.095, 0.028, 'metal', { noDraw: true, parent: elevatorCab, interactable: cabInteractMap[b.code] });
        cabButtons.push({ fl: b.fl, code: b.code, node: bNode, press: 0 });
      });
    } else {
      wBox(0.56, 1.44, -1.230, 0.21, 0.78, 0.014, 'elevPanelRustTex', { stretchUV: true, parent: elevatorCab });
      cabBtnOrder.forEach((b) => {
        const bn = wBox(0.56, b.y, -1.216, 0.08, 0.08, 0.01, 'elevBtn_' + b.code, { stretchUV: true, dynamic: true, parent: elevatorCab, interactable: cabInteractMap[b.code] });
        cabButtons.push({ fl: b.fl, code: b.code, node: bn, press: 0 });
      });
    }
    state.cabButtons = cabButtons;

    // Sealed Concrete Elevator Shaft Enclosure (Subsolo -3.6m to Roof +14.4m) — ZERO gap looking up or down the shaft!
    wBox(-8.78, shaftMidY, 48.72, 3.05, shaftTotalH, 0.24, 'abandonedConcrete');
    wBox(-8.78, shaftMidY, 51.48, 3.05, shaftTotalH, 0.24, 'abandonedConcrete');
    wBox(-10.22, shaftMidY, 50.10, 0.28, shaftTotalH, 2.95, 'abandonedConcrete');
    engine.addCollider(-10.38, -7.30, 48.55, 48.86, { minY: -FH, maxY: hTotalH, active: true });
    engine.addCollider(-10.38, -7.30, 51.34, 51.65, { minY: -FH, maxY: hTotalH, active: true });
    engine.addCollider(-10.38, -10.04, 48.58, 51.62, { minY: -FH, maxY: hTotalH, active: true });

    // 5-Floor Realistic Elevator Fronts (S, T, 1, 2, 3) with Crisp Straight Jamb Trim (NO sawtooth!), Flush Black 7-Seg Visor & Real Call Arrows (▲/▼)!
    const elevatorFronts = [];
    let pendingCallFloor = null;
    let pendingCallDir = 0; // +1 = UP, -1 = DOWN
    ELEV_FLOORS.forEach(({ fl, code, name }) => {
      const fy = fl * FH;
      let ef = { floor: fl, code, slide: fl === 0 ? 1.0 : 0.0, doorL: null, doorR: null, btnUp: null, btnDn: null };
      if (global.PropsFactory && global.PropsFactory.createElevatorFront) {
        const built = global.PropsFactory.createElevatorFront(engine, {
          pos: [-7.35, fy, 50.1],
          rot: [0, Math.PI * 0.5, 0],
          interactable: null
        });
        ef.doorL = built.doorL;
        ef.doorR = built.doorR;
        ef.doorL.pos[0] = -ef.slide * 0.82;
        ef.doorR.pos[0] =  ef.slide * 0.82;
        ef.doorL.scale[0] = 1.0 - ef.slide * 0.48;
        ef.doorR.scale[0] = 1.0 - ef.slide * 0.48;
      }
      // Crisp 3-sided steel doorway jamb trim + threshold sill covering any sawtooth triangle cut cleanly!
      wBox(-7.36, fy + 2.345, 50.10, 0.28, 0.085, 1.80, 'elevatorMetal', { color: [0.76, 0.75, 0.72] }); // Top lintel
      wBox(-7.36, fy + 1.18,  49.25, 0.28, 2.38,  0.09, 'elevatorMetal', { color: [0.76, 0.75, 0.72] }); // Right jamb (-Z)
      wBox(-7.36, fy + 1.18,  50.95, 0.28, 2.38,  0.09, 'elevatorMetal', { color: [0.76, 0.75, 0.72] }); // Left jamb (+Z)
      wBox(-7.36, fy + 0.02,  50.10, 0.36, 0.04,  1.76, 'chromePolished', { color: [0.58, 0.60, 0.62] }); // Threshold sill
      // Solid hospital wall header above the 2.86m elevator facade up to the 3.60m ceiling (zero shaft gap!)
      wBox(-7.35, fy + 3.23, 50.1, 0.44, 0.76, 2.75, 'abandonedHospWall');
      // Solid full-width door barrier when this floor's elevator doors are closed (cannot walk through!)
      engine.addCollider(-7.62, -7.08, 48.72, 51.48, { minY: fy, maxY: fy + 3.55, active: () => ef.slide < 0.65 });
      // Permanent side frame pillar colliders so player enters cleanly through the real open doorway
      engine.addCollider(-7.62, -7.08, 48.62, 49.26, { minY: fy, maxY: fy + 3.55, active: true });
      engine.addCollider(-7.62, -7.08, 50.94, 51.58, { minY: fy, maxY: fy + 3.55, active: true });
      // Digital 7-Segment Alarm-Clock Floor Display fitted ULTRA-FLUSH ("bem rente") on the black visor surface (x=-7.163)!
      wBox(-7.163, fy + 2.632, 50.10, 0.004, 0.165, 0.68, 'elevDigitalDisplay', { stretchUV: true, emissive: 0.96 });

      // Real Exterior Call Buttons (▲ Subir / ▼ Descer) ULTRA-FLUSH directly on the model's right-pillar call buttons (x=-7.139, z=49.049)!
      // Calling from floor `fl` ALWAYS brings the elevator to THIS floor (`fl`) — never another floor!
      if (fl < 3) {
        const upInteract = {
          getLabel: () => isElevatorReady()
            ? `🔼 Chamar Elevador [${code} — ${name}] (Subir)`
            : '🔧 Elevador Inoperante (Conserte com peças + Gerador HGP)',
          onInteract: () => {
            if (!notifyElevatorNotReady()) return;
            if (global.SoundEngine.playSwitchClick) global.SoundEngine.playSwitchClick();
            pendingCallFloor = fl;
            pendingCallDir = 1;
            enqueueElevatorFloor(fl, code, name);
          }
        };
        ef.btnUp = wBox(-7.147, fy + 1.23, 49.049, 0.002, 0.068, 0.068, 'elevBtn_UP', {
          stretchUV: true, emissive: 0.25, dynamic: true, interactable: upInteract
        });
      }
      if (fl > -1) {
        const dnInteract = {
          getLabel: () => isElevatorReady()
            ? `🔽 Chamar Elevador [${code} — ${name}] (Descer)`
            : '🔧 Elevador Inoperante (Conserte com peças + Gerador HGP)',
          onInteract: () => {
            if (!notifyElevatorNotReady()) return;
            if (global.SoundEngine.playSwitchClick) global.SoundEngine.playSwitchClick();
            pendingCallFloor = fl;
            pendingCallDir = -1;
            enqueueElevatorFloor(fl, code, name);
          }
        };
        ef.btnDn = wBox(-7.147, fy + 1.13, 49.049, 0.002, 0.068, 0.068, 'elevBtn_DN', {
          stretchUV: true, emissive: 0.25, dynamic: true, interactable: dnInteract
        });
      }
      elevatorFronts.push(ef);
    });
    state.elevatorFronts = elevatorFronts;

    // --- NEW HOSPITAL SECTOR: SUBSOLO (S, y = -3.6m, Necrotério & Caldeiras Abandonadas) ---
    {
      const sy = -FH; // -3.6m
      // Walkable concrete floor & low concrete ceiling
      wBox(0.0, sy - 0.10, 44.75, 21.4, 0.20, 22.8, 'abandonedConcrete', { uvScale: [6, 6] });
      wBox(0.0, sy + 3.52, 44.75, 21.4, 0.18, 22.8, 'abandonedConcrete', { uvScale: [6, 6] });
      // Perimeter concrete walls + solid colliders (x in [-10.5..+10.5], z in [33.5..56.0])
      wBox(0.0,   sy + 1.8, 33.5, 21.2, 3.6, 0.35, 'abandonedConcrete', { uvScale: [6, 1.5] });
      wBox(0.0,   sy + 1.8, 56.0, 21.2, 3.6, 0.35, 'abandonedConcrete', { uvScale: [6, 1.5] });
      wBox(-10.5, sy + 1.8, 44.75, 0.35, 3.6, 22.6, 'abandonedConcrete', { uvScale: [6, 1.5] });
      wBox( 10.5, sy + 1.8, 44.75, 0.35, 3.6, 22.6, 'abandonedConcrete', { uvScale: [6, 1.5] });
      engine.addCollider(-10.8, 10.8, 33.2, 33.75, { minY: sy, maxY: sy + 3.55, active: true });
      engine.addCollider(-10.8, 10.8, 55.75, 56.3, { minY: sy, maxY: sy + 3.55, active: true });
      engine.addCollider(-10.8, -10.25, 33.3, 56.2, { minY: sy, maxY: sy + 3.55, active: true });
      engine.addCollider(10.25, 10.8, 33.3, 56.2, { minY: sy, maxY: sy + 3.55, active: true });
      // Structural concrete columns down the subsolo corridor
      [[-3.8, 38.5], [3.8, 38.5], [-3.8, 45.0], [3.8, 45.0], [3.8, 51.5]].forEach(([cx, cz]) => {
        wBox(cx, sy + 1.75, cz, 0.65, 3.5, 0.65, 'abandonedConcrete', { collide: true });
      });
      // Overhead industrial steam/boiler pipes running across the ceiling
      [-2.2, 2.2, 6.2].forEach((pxP) => {
        engine.addNode({ pos: [pxP, sy + 3.22, 44.75], rot: [Math.PI * 0.5, 0, 0], mesh: engine.cylinder(0.11, 0.11, 22.0, 10), tex: 'metal', color: [0.34, 0.24, 0.18] });
      });
      // Abandoned Morgue Steel Tables + Rusty Boiler Tanks + Electrical Cabinets
      [[6.8, 37.5], [6.8, 41.2], [6.8, 44.9]].forEach(([tx, tz]) => {
        wBox(tx, sy + 0.86, tz, 2.1, 0.08, 0.88, 'chromePolished', { color: [0.58, 0.62, 0.64], collide: true });
        wBox(tx - 0.8, sy + 0.42, tz - 0.32, 0.08, 0.84, 0.08, 'metal');
        wBox(tx + 0.8, sy + 0.42, tz - 0.32, 0.08, 0.84, 0.08, 'metal');
        wBox(tx - 0.8, sy + 0.42, tz + 0.32, 0.08, 0.84, 0.08, 'metal');
        wBox(tx + 0.8, sy + 0.42, tz + 0.32, 0.08, 0.84, 0.08, 'metal');
      });
      // Heavy industrial boiler drums in NW corner of Subsolo
      [[-8.2, 36.2], [-6.0, 36.2]].forEach(([bx, bz]) => {
        engine.addNode({ pos: [bx, sy + 1.35, bz], mesh: engine.cylinder(0.72, 0.72, 2.6, 16), tex: 'metal', color: [0.24, 0.20, 0.18] });
        engine.addCollider(bx - 0.8, bx + 0.8, bz - 0.8, bz + 0.8, { minY: sy, maxY: sy + 2.8, active: true });
      });
      // Eerie Subsolo blood trails + emergency red & pale fluorescent lights (connected to HGP generator!)
      wBox(-4.2, sy + 0.015, 50.1, 1.4, 0.01, 1.2, 'bloodPool', { color: [0.52, 0.04, 0.04] });
      wBox( 4.6, sy + 0.015, 41.2, 1.8, 0.01, 1.4, 'bloodPool', { color: [0.48, 0.03, 0.03] });
      // Crisp Subsolo Sector Wall Sign facing the elevator exit!
      const subSignC = document.createElement('canvas');
      subSignC.width = 512; subSignC.height = 128;
      const sg = subSignC.getContext('2d');
      sg.fillStyle = '#181a1c'; sg.fillRect(0, 0, 512, 128);
      sg.strokeStyle = '#a8221e'; sg.lineWidth = 8; sg.strokeRect(6, 6, 500, 116);
      sg.fillStyle = '#e8d8b0'; sg.font = 'bold 42px monospace'; sg.textAlign = 'center';
      sg.fillText('SUBSOLO [S]', 256, 58);
      sg.fillStyle = '#ff5447'; sg.font = 'bold 24px monospace';
      sg.fillText('NECROTÉRIO • CALDEIRAS • MANUTENÇÃO', 256, 98);
      const sGl = engine.gl, sTex = sGl.createTexture();
      sGl.bindTexture(sGl.TEXTURE_2D, sTex);
      sGl.texParameteri(sGl.TEXTURE_2D, sGl.TEXTURE_MIN_FILTER, sGl.LINEAR);
      sGl.texParameteri(sGl.TEXTURE_2D, sGl.TEXTURE_MAG_FILTER, sGl.LINEAR);
      sGl.texImage2D(sGl.TEXTURE_2D, 0, sGl.RGBA, sGl.RGBA, sGl.UNSIGNED_BYTE, subSignC);
      engine.textures.subsoloSign = sTex;
      wBox(-3.45, sy + 2.35, 50.1, 0.06, 0.48, 1.92, 'subsoloSign', { stretchUV: true, emissive: 0.35 });
      // Subsolo ceiling lights (2 dim flickering fluorescent + 1 emergency red bulb)
      [[-4.5, 50.1, [1.0, 0.28, 0.22], 6.8], [0.0, 44.5, [0.78, 0.90, 0.86], 8.2], [5.8, 39.5, [0.85, 0.86, 0.72], 7.8]].forEach(([lx, lz, col, rng]) => {
        wBox(lx, sy + 3.40, lz, 0.85, 0.08, 0.18, 'lampGlow', { color: col, emissive: 0.65 });
        engine.addLight([lx, sy + 3.15, lz], col, rng, true);
      });
    }

    // --- WAY 2: MAIN INTERIOR STAIRWELL (East-Rear x in [8.2..10.6], z in [48.6..54.8] + Solid Top Landing z=54.8..56.3) ---
    const mainStairFlights = [];
    for (let fl = 0; fl < 4; fl++) {
      // Overhead 'SAÍDA DE EMERGÊNCIA' sign marking the main interior stairwell on every floor
      wBox(9.45, fl * FH + 2.86, 48.24, 0.96, 0.34, 0.06, 'emergencyExitSign', { stretchUV: true, emissive: 0.68 });
    }
    for (let fl = 0; fl < 3; fl++) {
      const baseY = fl * FH;
      const steps = 14;
      const zStart = 48.6, zEnd = 54.8;
      for (let si = 0; si < steps; si++) {
        const sy = baseY + ((si + 0.5) / steps) * FH;
        const sz = zStart + ((si + 0.5) / steps) * (zEnd - zStart);
        wBox(9.45, sy, sz, 2.35, (FH / steps) + 0.06, ((zEnd - zStart) / steps) + 0.08, 'concrete', { color: [0.64, 0.68, 0.68] });
      }
      // Guardrail post & brushed chrome handrail
      wBox(8.22, baseY + FH * 0.5 + 0.45, 51.7, 0.08, 0.08, 6.8, 'chromePolished', { rot: [-Math.atan2(FH, zEnd - zStart), 0, 0] });
      mainStairFlights.push({ x1: 8.05, x2: 10.78, z1: 48.35, z2: 54.95, y0: baseY, y1: baseY + FH, dir: 1, steps: 14 });
    }

    // --- WAY 3: EXTERIOR SWITCHBACK (U-TURN) FIRE-ESCAPE STAIRCASE (West outside wall, aligned directly to all 4 Emergency Exit Doors at z=44.3!) ---
    const extStairFlights = [];
    // Four full-height vertical steel corner support columns anchoring the exterior fire-escape tower
    [[-14.78, 43.18], [-14.78, 52.12], [-11.08, 52.12]].forEach(([cx, cz]) => {
      wBox(cx, hTotalH * 0.5, cz, 0.14, hTotalH, 0.14, 'metal', { color: [0.22, 0.25, 0.27] });
    });
    // Floor 1..4 Emergency Door Landings directly outside each floor's 'SAÍDA DE EMERGÊNCIA' door (x in [-14.8..-10.9], z in [43.1..45.5])
    for (let fl = 0; fl < 4; fl++) {
      const fy = fl * FH;
      if (fl > 0) {
        wBox(-12.85, fy - 0.06, 44.3, 3.9, 0.12, 2.4, 'metal', { color: [0.30, 0.34, 0.36] });
        // Perimeter safety railings on upper floor door landings (South z=43.15 & West x=-14.75)
        wBox(-12.85, fy + 0.96, 43.15, 3.85, 0.06, 0.06, 'brassPolished');
        wBox(-12.85, fy + 0.48, 43.15, 3.85, 0.04, 0.04, 'metal', { color: [0.24, 0.27, 0.29] });
        wBox(-14.75, fy + 0.96, 44.30, 0.06, 0.06, 2.35, 'brassPolished');
        wBox(-14.75, fy + 0.48, 44.30, 0.06, 0.04, 2.35, 'metal', { color: [0.24, 0.27, 0.29] });
      }
    }
    for (let fl = 0; fl < 3; fl++) {
      const baseY = fl * FH;
      const midY = baseY + FH * 0.5;
      const halfSteps = 8;
      const zStart = 45.5, zEnd = 50.3;
      const stepRun = (zEnd - zStart) / halfSteps;
      const slopeAng = Math.atan2(FH * 0.5, zEnd - zStart);

      // Half-Flight A (Inner lane x=-11.90): climbs from Door Landing (z=45.5, baseY) -> Mid Turnaround Landing (z=50.3, midY)
      for (let si = 0; si < halfSteps; si++) {
        const sy = baseY + ((si + 0.5) / halfSteps) * (FH * 0.5);
        const sz = zStart + (si + 0.5) * stepRun;
        wBox(-11.90, sy, sz, 1.72, 0.09, stepRun + 0.06, 'metal', { color: [0.34, 0.38, 0.40] });
      }
      wBox(-12.82, baseY + FH * 0.25 + 0.48, 47.9, 0.06, 0.06, 5.2, 'brassPolished', { rot: [-slopeAng, 0, 0] });
      extStairFlights.push({ x1: -12.85, x2: -10.95, z1: 45.35, z2: 50.45, y0: baseY, y1: midY, dir: 1, steps: halfSteps });

      // Mid-Floor Turnaround Landing (x in [-14.8..-11.0], z in [50.3..52.2], y = midY) + Safety Railings
      wBox(-12.90, midY - 0.06, 51.25, 3.85, 0.12, 1.95, 'metal', { color: [0.28, 0.32, 0.34] });
      wBox(-12.90, midY + 0.96, 52.16, 3.85, 0.06, 0.06, 'brassPolished');
      wBox(-12.90, midY + 0.48, 52.16, 3.85, 0.04, 0.04, 'metal', { color: [0.24, 0.27, 0.29] });
      wBox(-14.75, midY + 0.96, 51.25, 0.06, 0.06, 1.90, 'brassPolished');

      // Half-Flight B (Outer lane x=-13.85): climbs BACK from Mid Landing (z=50.3, midY) -> Next Floor Door Landing (z=45.5, baseY + FH)!
      for (let si = 0; si < halfSteps; si++) {
        const sy = midY + ((si + 0.5) / halfSteps) * (FH * 0.5);
        const sz = zEnd - (si + 0.5) * stepRun;
        wBox(-13.85, sy, sz, 1.72, 0.09, stepRun + 0.06, 'metal', { color: [0.34, 0.38, 0.40] });
      }
      wBox(-14.75, midY + FH * 0.25 + 0.48, 47.9, 0.06, 0.06, 5.2, 'brassPolished', { rot: [slopeAng, 0, 0] });
      extStairFlights.push({ x1: -14.80, x2: -12.90, z1: 45.35, z2: 50.45, y0: midY, y1: baseY + FH, dir: -1, steps: halfSteps });
    }

    // Unified authoritative vertical support resolver for Hospital Subsolo, Floors, Elevator, Interior Stairs & Exterior Switchback Fire Escape!
    function getSupportY(px, py, pz) {
      // 1. Inside Elevator Cab (works across all 5 levels including Subsolo -3.6m!)
      if (px >= -10.6 && px <= -7.3 && pz >= 48.6 && pz <= 51.6) {
        return state.elevatorY;
      }
      // 1b. Hospital Subsolo (S, y = -3.6m)
      if (py <= -1.5) {
        if (pz >= 33.0 && pz <= 56.5 && px >= -10.8 && px <= 10.8) return -FH;
        return 0.0;
      }
      // 2. Active stair flight (interior or exterior switchback)
      const allFlights = mainStairFlights.concat(extStairFlights);
      let bestFlightY = null;
      let bestFlightDiff = 999;
      for (let i = 0; i < allFlights.length; i++) {
        const sf = allFlights[i];
        if (px >= sf.x1 && px <= sf.x2 && pz >= sf.z1 && pz <= sf.z2) {
          const tRaw = Math.max(0, Math.min(1, (pz - sf.z1) / (sf.z2 - sf.z1)));
          const t = sf.dir === -1 ? (1.0 - tRaw) : tRaw;
          const nSteps = sf.steps || 14;
          const tSteps = Math.round(t * nSteps) / nSteps;
          const rY = sf.y0 + tSteps * (sf.y1 - sf.y0);
          // Candidate flight must be reachable by step-up (rY <= py + 0.65) or below player (within 1.55m)
          if (rY <= py + 0.65 && py - rY <= 1.55) {
            const diff = Math.abs(py - rY);
            if (diff < bestFlightDiff) {
              bestFlightDiff = diff;
              bestFlightY = rY;
            }
          }
        }
      }
      if (bestFlightY !== null) return bestFlightY;

      // 3. Exterior Mid-Floor Turnaround Landings (y = 1.8, 5.4, 9.0, plus ground 0.0)
      if (px >= -14.85 && px <= -10.95 && pz >= 50.25 && pz <= 52.35) {
        let bestMid = 0.0;
        for (let fl = 0; fl < 3; fl++) {
          const my = fl * FH + FH * 0.5;
          if (my <= py + 0.65) bestMid = my;
        }
        return bestMid;
      }

      // 4. Exterior Emergency Door Landings (x in [-14.85..-10.85], z in [43.0..45.55])
      if (px >= -14.85 && px <= -10.85 && pz >= 43.0 && pz <= 45.55) {
        const flBelow = Math.max(0, Math.min(3, Math.floor((py + 0.65) / FH)));
        return flBelow * FH;
      }

      // 5. Interior Hospital Floors (Floors 1..4)
      if (px >= -10.95 && px <= 10.95 && pz >= 33.4 && pz <= 56.5) {
        // Inside open stairwell shaft (not on a flight): fall to floor directly below
        if (px > 8.05 && pz > 48.25 && pz < 54.85) {
          const flBelow = Math.max(0, Math.min(3, Math.floor((py + 0.15) / FH)));
          return flBelow * FH;
        }
        const flBelow = Math.max(0, Math.min(3, Math.floor((py + 0.65) / FH)));
        return flBelow * FH;
      }
      return 0.0;
    }

    // --- FLOORS 2, 3 & 4 ABANDONED INTERIOR DETAILS (UTI, Necrotério, Centro Cirúrgico + Broken Ceiling Panels) ---
    // Floor 2 (UTI & Isolamento)
    {
      const fy = FH;
      wBox(-3.5, fy + 0.44, 42.0, 1.0, 0.84, 0.65, 'chromePolished', { color: [0.48, 0.50, 0.50], collide: true }); // Med cart
      wBox( 4.5, fy + 0.40, 38.2, 1.3, 0.78, 0.72, 'woodFurniture', { color: [0.30, 0.24, 0.19], collide: true }); // Nursing station desk
      wBox( 0.0, fy + 0.44, 46.0, 0.85, 0.82, 1.95, 'chromePolished', { color: [0.48, 0.50, 0.50], collide: true }); // Gurney
      wBox( 0.0, fy + 0.90, 46.0, 0.80, 0.10, 1.90, 'whitePorcelain', { color: [0.58, 0.60, 0.58] });
      // UTI patient beds along East & West walls + oxygen tanks + fallen ceiling tiles & hanging cable
      [36.5, 40.8].forEach((uz, ui) => {
        wBox(9.1, fy + 0.42, uz, 1.92, 0.12, 0.94, 'chromePolished', { color: [0.46, 0.48, 0.48], collide: true });
        wBox(9.1, fy + 0.54, uz, 1.82, 0.14, 0.86, 'whitePorcelain', { color: [0.56, 0.58, 0.56] });
        wBox(8.8, fy + 0.62, uz, 1.18, 0.04, 0.86, 'clothesFabric', { color: ui === 0 ? [0.22, 0.38, 0.42] : [0.42, 0.18, 0.18] });
        engine.addNode({ pos: [9.8, fy + 0.54, uz + 0.65], mesh: engine.cylinder(0.10, 0.10, 1.06, 10), tex: 'metal', color: [0.16, 0.36, 0.22] });
        engine.addNode({ pos: [8.4, fy + 0.96, uz - 0.58], mesh: engine.cylinder(0.015, 0.015, 1.92, 8), tex: 'chromePolished' });
      });
      wBox(-8.9, fy + 0.42, 37.8, 1.90, 0.12, 0.92, 'chromePolished', { color: [0.46, 0.48, 0.48], collide: true });
      wBox(-8.9, fy + 0.54, 37.8, 1.80, 0.14, 0.84, 'whitePorcelain', { color: [0.56, 0.58, 0.56] });
      wBox(-10.1, fy + 1.05, 41.2, 0.48, 2.08, 1.25, 'metal', { color: [0.22, 0.26, 0.25] });
      wBox( 1.2, fy + 0.02, 41.4, 0.64, 0.02, 0.64, 'ceiling', { color: [0.38, 0.40, 0.38], rot: [0.04, 0.42, 0] }); // Fallen ceiling tile
      wBox(-1.4, fy + 2.85, 44.5, 0.03, 1.15, 0.03, 'metal', { color: [0.08, 0.08, 0.09], rot: [0.18, 0, -0.22] }); // Hanging conduit cable
    }

    // Floor 3 (Ala de Preparo & Necrotério — Stainless Morgue Body Drawers & Autopsy Tables!)
    {
      const fy = FH * 2;
      wBox(-3.5, fy + 0.44, 42.0, 1.0, 0.84, 0.65, 'chromePolished', { color: [0.48, 0.50, 0.50], collide: true });
      wBox( 4.5, fy + 0.40, 38.2, 1.3, 0.78, 0.72, 'woodFurniture', { color: [0.28, 0.22, 0.18], collide: true });
      wBox( 0.0, fy + 0.44, 46.0, 0.85, 0.82, 1.95, 'chromePolished', { color: [0.48, 0.50, 0.50], collide: true });
      wBox( 0.0, fy + 0.90, 46.0, 0.80, 0.10, 1.90, 'whitePorcelain', { color: [0.56, 0.58, 0.56] });
      // Stainless-steel Morgue Body Locker Wall along East wall (x=9.85, z=36.0..44.0)
      wBox(9.95, fy + 1.35, 39.8, 1.40, 2.70, 5.4, 'metal', { color: [0.28, 0.31, 0.32], collide: true });
      for (let col = 0; col < 3; col++) {
        for (let row = 0; row < 2; row++) {
          const mz = 37.8 + col * 1.95;
          const my = fy + 0.68 + row * 1.24;
          const pulledOut = (col === 1 && row === 0) ? -0.78 : 0.0;
          wBox(9.22 + pulledOut, my, mz, 0.08, 1.02, 1.65, 'chromePolished', { color: [0.46, 0.50, 0.52] });
          wBox(9.14 + pulledOut, my, mz, 0.04, 0.08, 0.28, 'metal', { color: [0.16, 0.18, 0.18] });
          if (pulledOut < 0) {
            // Slid-out empty steel autopsy tray stained red
            wBox(8.75, my - 0.18, mz, 1.15, 0.05, 1.48, 'chromePolished', { color: [0.44, 0.46, 0.46] });
          }
        }
      }
      // Autopsy stainless table on West side (x=-6.8, z=44.6) + formalin crates
      wBox(-6.8, fy + 0.44, 44.6, 0.92, 0.84, 2.10, 'chromePolished', { color: [0.48, 0.52, 0.54], collide: true });
      wBox(-6.8, fy + 0.88, 44.6, 0.88, 0.06, 2.04, 'chromePolished', { color: [0.58, 0.62, 0.64] });
      wBox(-9.5, fy + 0.32, 36.8, 0.72, 0.64, 0.72, 'woodFurniture', { color: [0.24, 0.20, 0.16] });
      wBox(-9.5, fy + 0.92, 36.8, 0.62, 0.56, 0.62, 'woodFurniture', { color: [0.28, 0.22, 0.17], rot: [0, 0.24, 0] });
    }

    // FLOOR 4 (y = 10.80): CENTRO CIRÚRGICO EM RUÍNAS + MASSACRE VICTIMS + MONSTER DEVOURING BODY!
    const f4Y = FH * 3;
    wBox(-3.1, f4Y + 1.80, 47.4, 2.8, 3.55, 0.18, 'abandonedHospWall', { color: [0.76, 0.78, 0.76], uvScale: [2, 2], collide: true });
    wBox( 3.1, f4Y + 1.80, 47.4, 2.8, 3.55, 0.18, 'abandonedHospWall', { color: [0.76, 0.78, 0.76], uvScale: [2, 2], collide: true });
    wBox( 0.0, f4Y + 2.66, 47.28, 1.4, 0.18, 0.12, 'lampGlow', { color: [0.95, 0.18, 0.16], emissive: 0.65 });
    // Center Operating Table
    engine.addNode({ pos: [0, f4Y + 0.42, 52.0], mesh: engine.cylinder(0.24, 0.30, 0.84, 14), tex: 'chromePolished' });
    wBox(0, f4Y + 0.88, 52.0, 0.82, 0.14, 2.20, 'metal', { color: [0.20, 0.24, 0.26], collide: true });
    wBox(0, f4Y + 0.98, 52.0, 0.78, 0.08, 2.12, 'clothesFabric', { color: [0.16, 0.38, 0.36] });
    // Hanging crooked surgical reflector + broken monitor cart + surgical tray stand + overturned carts
    engine.addNode({ pos: [0, f4Y + 2.48, 52.0], rot: [0.14, 0, -0.22], mesh: engine.cylinder(0.46, 0.18, 0.16, 16), tex: 'whitePorcelain', color: [0.56, 0.60, 0.62] });
    engine.addNode({ pos: [0, f4Y + 2.39, 52.0], rot: [0.14, 0, -0.22], mesh: engine.cylinder(0.36, 0.36, 0.03, 16), tex: 'lampGlow', color: [0.78, 0.88, 0.90], emissive: 0.16 });
    wBox(-1.65, f4Y + 0.68, 52.1, 0.56, 1.32, 0.52, 'chromePolished', { color: [0.46, 0.49, 0.48], collide: true });
    wBox(-1.65, f4Y + 1.52, 52.1, 0.52, 0.40, 0.38, 'metal', { color: [0.14, 0.16, 0.18] });
    wBox(-1.65, f4Y + 1.52, 51.90, 0.42, 0.28, 0.02, 'lampGlow', { color: [0.90, 0.18, 0.16], emissive: 0.42 }); // Flatline red monitor!
    wBox( 1.52, f4Y + 0.48, 51.9, 0.68, 0.92, 0.48, 'chromePolished', { color: [0.46, 0.48, 0.48] });
    wBox(-3.6,  f4Y + 0.02, 50.4, 0.66, 0.02, 0.66, 'ceiling', { color: [0.36, 0.38, 0.36], rot: [0, 0.62, 0] });
    wBox( 2.2,  f4Y + 2.90, 49.4, 0.03, 1.25, 0.03, 'metal', { color: [0.08, 0.09, 0.10], rot: [0.22, 0, 0.16] }); // Dangling cable in OR!

    // Organic curved multi-lobe volumetric blood puddles + arterial splash droplets (NEVER blocky rectangles!)
    function makeBloodPuddleMesh(rx, rz, seed) {
      const segs = 26;
      const pos = [0, 0, 0], nrm = [0, 1, 0], uv = [0.5, 0.5], idx = [];
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const lobe = 0.78 + 0.22 * Math.sin(a * 3 + seed) + 0.14 * Math.cos(a * 5 - seed * 1.7) + 0.08 * Math.sin(a * 7 + seed * 2.3);
        const vx = Math.cos(a) * rx * lobe;
        const vz = Math.sin(a) * rz * lobe;
        pos.push(vx, 0, vz);
        nrm.push(0, 1, 0);
        uv.push(0.5 + 0.46 * Math.cos(a) * lobe, 0.5 + 0.46 * Math.sin(a) * lobe);
        if (i > 0) idx.push(0, i + 1, i);
      }
      return engine.customMesh(pos, nrm, uv, idx, [-rx * 1.3, -0.02, -rz * 1.3], [rx * 1.3, 0.02, rz * 1.3]);
    }
    function spawnBloodPuddle(bx, by, bz, rx, rz, seed = 1.1) {
      const m = makeBloodPuddleMesh(rx, rz, seed);
      engine.addNode({ pos: [bx, by + 0.012, bz], mesh: m, tex: 'bloodPool', color: [0.95, 0.85, 0.85], doubleSided: true });
      // Surrounding arterial splatter droplets
      for (let di = 0; di < 4; di++) {
        const ang = seed * 1.9 + di * 1.55;
        const dist = (0.75 + 0.45 * ((di * 37) % 10) / 10);
        const dx = Math.cos(ang) * rx * dist;
        const dz = Math.sin(ang) * rz * dist;
        const dr = 0.07 + 0.04 * (di % 3);
        engine.addNode({
          pos: [bx + dx, by + 0.010, bz + dz],
          mesh: engine.cylinder(dr, dr * 1.12, 0.004, 10),
          tex: 'bloodPool',
          color: [0.78, 0.65, 0.65]
        });
      }
    }

    // Realistic Posed 3D Massacre Victims + Organic Blood Puddles across ALL Floors (with Floor 4 Victim being eaten!)
    function spawnVictimBody(vx, vy, vz, rotY, poseKey) {
      if (global.CorpseFactory && global.CorpseFactory.spawnCorpse) {
        global.CorpseFactory.spawnCorpse(engine, poseKey || 'michelleProne', {
          pos: [vx, vy, vz],
          rot: [0, rotY, 0],
          scale: [1, 1, 1]
        });
      }
      spawnBloodPuddle(vx + 0.08, vy, vz + 0.06, 0.82, 0.68, vx + vz);
    }
    // 6 Completely Unique Massacre Victims Thrown on the Hospital Floor (Zero Clones!)
    spawnVictimBody( 1.25, 0,       37.6,  0.65, 'victim_lobby');   // Nurse face-down near Lobby
    spawnVictimBody(-2.35, 0,       41.8, -1.15, 'victim_hall');    // Tactical security guard slumped in Floor 1 Hall
    spawnVictimBody( 6.45, 0,       41.4,  1.85, 'victim_ward');    // Patient curled in cream coat on Floor 1 Ward
    spawnVictimBody( 2.40, FH,      44.2,  2.15, 'victim_floor2');  // Bearded HGP Doctor in white lab coat (Floor 2)
    spawnVictimBody(-2.80, FH * 2,  46.8, -0.75, 'victim_floor3');  // Paramedic in red jacket & cap (Floor 3)
    // Devoured Doctor Corpse sprawled dead flat on Floor 4 right beneath the feeding monster!
    let floor4DoctorCorpse = null;
    if (global.DoctorCorpseFactory && global.DoctorCorpseFactory.spawn) {
      floor4DoctorCorpse = global.DoctorCorpseFactory.spawn(engine, {
        pos: [-0.45, f4Y, 50.65],
        rot: [0, 0.45, 0],
        scale: [1, 1, 1]
      });
      spawnBloodPuddle(-0.45, f4Y, 50.65, 1.15, 0.95, 5.7);
    } else {
      spawnVictimBody(0.00, f4Y, 50.8, 0.35, 'victim_floor4');
    }

    [
      [0.6, 0, 40.2, 0.58, 0.72, 1.3], [-0.4, 0, 44.5, 0.48, 0.85, 2.4],
      [1.2, FH, 40.8, 0.62, 0.55, 3.1], [-1.8, FH * 2, 42.4, 0.68, 0.58, 4.2],
      [0.0, f4Y, 51.8, 1.18, 1.05, 5.1], [0.2, f4Y, 48.8, 0.70, 0.82, 6.2]
    ].forEach(([bx, by, bz, rx, rz, sd]) => spawnBloodPuddle(bx, by, bz, rx, rz, sd));

    // Multi-Circuit Abandoned Hospital Fluorescent Fixtures (initially OFF until Giant HGP Generator runs!)
    // Circuits: 'steady' (works cleanly), 'dead' (burnt out permanently), 'coupled_a' & 'coupled_b' (fail together in synchronized waves!)
    const hospitalLights = [];
    const lightDefs = [
      // Floor 1 (Lobby, Mid Hall, East Ward, Rear Corridor)
      { fl: 0, x: 0.0, z: 36.6, circuit: 'steady',    range: 4.8 },
      { fl: 0, x: 0.0, z: 42.6, circuit: 'coupled_a', range: 4.5 },
      { fl: 0, x: 6.0, z: 42.6, circuit: 'dead',      range: 4.2 },
      { fl: 0, x: 0.0, z: 50.6, circuit: 'coupled_a', range: 4.4 },
      // Floor 2 (UTI)
      { fl: 1, x: 0.0, z: 36.6, circuit: 'coupled_a', range: 4.5 },
      { fl: 1, x: 0.0, z: 42.6, circuit: 'steady',    range: 4.6 },
      { fl: 1, x: 6.0, z: 42.6, circuit: 'coupled_b', range: 4.2 },
      { fl: 1, x: 0.0, z: 50.6, circuit: 'dead',      range: 4.2 },
      // Floor 3 (Preparo & Necrotério)
      { fl: 2, x: 0.0, z: 36.6, circuit: 'dead',      range: 4.2 },
      { fl: 2, x: 0.0, z: 42.6, circuit: 'coupled_b', range: 4.5 },
      { fl: 2, x: 6.0, z: 42.6, circuit: 'steady',    range: 4.4 },
      { fl: 2, x: 0.0, z: 50.6, circuit: 'coupled_b', range: 4.4 },
      // Floor 4 (Centro Cirúrgico)
      { fl: 3, x: 0.0, z: 36.6, circuit: 'coupled_b', range: 4.4 },
      { fl: 3, x: 0.0, z: 42.6, circuit: 'steady',    range: 4.6 },
      { fl: 3, x: 6.0, z: 42.6, circuit: 'dead',      range: 4.2 },
      { fl: 3, x: 0.0, z: 50.6, circuit: 'steady',    range: 4.3, isOR: true }
    ];
    lightDefs.forEach((ld, idx) => {
      const floorY = ld.fl * FH;
      const ly = floorY + 3.28;
      // Ceiling metal ballast troffer housing
      wBox(ld.x, ly + 0.24, ld.z, 1.32, 0.06, 0.30, 'metal', { color: [0.22, 0.24, 0.24] });
      const baseCol = ld.isOR ? [0.74, 0.30, 0.28] : [0.60, 0.72, 0.75];
      const bulb1 = wBox(ld.x, ly + 0.19, ld.z - 0.055, 1.20, 0.04, 0.045, 'lampGlow', { color: baseCol, emissive: 0.01, dynamic: true });
      const bulb2 = wBox(ld.x, ly + 0.19, ld.z + 0.055, 1.20, 0.04, 0.045, 'lampGlow', { color: baseCol, emissive: 0.01, dynamic: true });
      const lCol = ld.isOR ? [0.64, 0.22, 0.20] : [0.46, 0.58, 0.62];
      const ptLight = engine.addLight([ld.x, ly, ld.z], lCol, ld.range, false);
      const shards = engine.addNode({ pos: [ld.x, floorY + 0.012, ld.z], visible: false });
      for (let si = 0; si < 5; si++) {
        wBox((si - 2) * 0.22, 0, ((si * 37) % 10 - 5) * 0.06, 0.08, 0.008, 0.04, 'lampGlow', { color: [0.65, 0.74, 0.76], rot: [0, si * 0.9, 0], parent: shards });
      }
      hospitalLights.push({
        light: ptLight,
        bulb: bulb1,
        bulb2,
        shards,
        floor: ld.fl,
        pos: [ld.x, ly, ld.z],
        circuit: ld.circuit,
        broken: false,
        currentlyLit: false,
        seed: idx * 2.31 + 0.7,
        baseRange: ld.range
      });
    });
    state.hospitalLights = hospitalLights;

    // --- 3D MONSTER STARTING ON FLOOR 4 EATING A VICTIM ([-0.65, 10.80, 51.4]) ---
    if (global.MonsterFactory && global.MonsterFactory.createMonster) {
      state.hospitalMonster = global.MonsterFactory.createMonster(engine, {
        pos: [-0.65, f4Y, 51.4],
        rot: [0, Math.PI, 0],
        scale: 1.06,
        visible: true
      });
      if (state.hospitalMonster && state.hospitalMonster.root) state.hospitalMonster.root.dynamic = true;
    }

    function triggerSoundEvent(sx, sy, sz, radius) {
      state.monsterState.soundTarget = [sx, sy, sz];
      state.monsterState.soundTimer = 14.0;
      if (state.hospitalMonster) {
        const mPos = state.hospitalMonster.root.pos;
        const d = Math.hypot(mPos[0] - sx, (mPos[1] - sy) * 1.4, mPos[2] - sz);
        if (d <= (radius || 28)) {
          if (!state.monsterState.hasNoticed) {
            state.monsterState.hasNoticed = true;
            if (global.SoundEngine.playMonsterSound) global.SoundEngine.playMonsterSound('notice');
          }
        }
      }
    }

    // Updater: 5000W Energy Drain, Giant HGP Tractor Generator, Elevator & Stairs Physics, Flickering Lights, Guarita & Monster AI!
    let timeAcc = 0;
    let monsterSkinDt = 0;
    function update(dt, loadInfo) {
      timeAcc += dt;
      const clDt = Math.min(0.05, dt);

      const totalWatts = (loadInfo && typeof loadInfo.totalWatts === 'number') ? loadInfo.totalWatts : 0;
      const items = (loadInfo && Array.isArray(loadInfo.items)) ? loadInfo.items : [];
      state.lastBreakers = (loadInfo && loadInfo.breakers) ? loadInfo.breakers : state.lastBreakers;
      const camsLive = state.powerOn && (!state.lastBreakers || state.lastBreakers.cameras);
      for (let ci = 0; ci < state.cameras.length; ci++) {
        const camLed = state.cameras[ci].led;
        if (camLed) camLed.emissive = camsLive ? 0.95 : 0.0;
      }
      state.currentWatts = state.powerOn ? totalWatts : 0;
      state.activeLoads = state.powerOn ? items : [];

      if (state.powerOn && state.energy > 0) {
        if (totalWatts > 0.0001) {
          state.energy = Math.max(0, state.energy - totalWatts * clDt);
        }
        state.fuel = (state.energy / state.maxEnergy) * 100;
        redrawFuelPanel(false);

        if (!state.lowFuelWarned && state.fuel <= 22 && state.fuel > 10) {
          state.lowFuelWarned = true;
          callbacks.onSubtitle && callbacks.onSubtitle('⚠ Carga do motor abaixo de 22% (<1100W)! Pegue um galão, encha e abasteça nos fundos.');
        }
        if (!state.critFuelWarned && state.fuel <= 8 && state.fuel > 0) {
          state.critFuelWarned = true;
          callbacks.onSubtitle && callbacks.onSubtitle('🚨 CRÍTICO: Motor quase sem carga! A energia da casa vai cair!');
        }

        const sputter = state.fuel < 12 ? (0.45 + 0.55 * Math.abs(Math.sin(timeAcc * 14))) : 1.0;
        genFlywheel.rot[0] += clDt * 18.0 * sputter;
        genVibeRoot.pos[1] = Math.sin(timeAcc * 62) * 0.0012 * sputter;
        genVibeRoot.pos[0] = 0;

        if (state.fuel <= 22) {
          const pulse = 0.55 + 0.45 * Math.sin(timeAcc * 8);
          beaconBulb.color = [1.0, 0.65, 0.15];
          beaconBulb.emissive = pulse;
          beaconLight.color = [0.95, 0.58, 0.12];
        } else {
          beaconBulb.color = [0.30, 1.0, 0.58];
          beaconBulb.emissive = 0.95;
          beaconLight.color = [0.25, 0.95, 0.55];
        }

        if (global.SoundEngine.setGeneratorSound) {
          const d = Math.hypot(engine.player.x, engine.player.z - (-10.82));
          const vol = Math.max(0.02, 0.26 * Math.max(0, 1 - d / 16.5)) * sputter;
          global.SoundEngine.setGeneratorSound(true, vol);
        }

        if (state.energy <= 0) {
          state.energy = 0;
          state.fuel = 0;
          state.currentWatts = 0;
          state.activeLoads = [];
          state.powerOn = false;
          genVibeRoot.pos[0] = 0;
          genVibeRoot.pos[1] = 0;
          applyPowerState(false);
          redrawFuelPanel(true);
          if (global.SoundEngine.setGeneratorSound) global.SoundEngine.setGeneratorSound(false);
          if (global.SoundEngine.playPowerOutage) global.SoundEngine.playPowerOutage();
          callbacks.onPowerChange && callbacks.onPowerChange(false);
          callbacks.onSubtitle && callbacks.onSubtitle('⚡ OS 5000W ACABARAM! Pegue um galão, encha e abasteça o motor atrás da casa!');
        }
      } else {
        redrawFuelPanel(false);
        const redPulse = 0.45 + 0.55 * Math.abs(Math.sin(timeAcc * 3.5));
        beaconBulb.color = [1.0, 0.18, 0.15];
        beaconBulb.emissive = redPulse;
        beaconLight.range = 2.0 * redPulse;
      }

      // Giant 5x Hospital Tractor Generator animation & massive distance-attenuated roar!
      if (state.hospitalPowerOn && state.hospitalFuel > 0) {
        hGenFlywheel.rot[0] += clDt * 22.0;
        hGenVibe.pos[1] = Math.sin(timeAcc * 48) * 0.005;
        state.hospitalFuel = Math.max(0, state.hospitalFuel - clDt * 0.08);
        if (global.SoundEngine.setHospitalGeneratorSound) {
          const dH = Math.hypot(engine.player.x - (-14.8), engine.player.z - 39.5, engine.player.y * 0.45);
          const volH = Math.max(0.04, 0.85 * Math.max(0, 1 - dH / 38.0));
          global.SoundEngine.setHospitalGeneratorSound(true, volH);
        }
        if (state.hospitalFuel <= 0) {
          state.hospitalPowerOn = false;
          if (global.SoundEngine.setHospitalGeneratorSound) global.SoundEngine.setHospitalGeneratorSound(false);
        }
      } else {
        hGenVibe.pos[1] = 0;
        if (global.SoundEngine.setHospitalGeneratorSound) global.SoundEngine.setHospitalGeneratorSound(false);
      }

      // Smooth 4-Floor Sliding Elevator Doors + Fluid Cab Travel + Live 7-Segment Digital Display!
      const targetElevY = state.elevatorTargetFloor * FH;
      const needsMove = Math.abs(targetElevY - state.elevatorY) > 0.015;
      let maxOpenSlide = 0;
      for (let ei = 0; ei < elevatorFronts.length; ei++) {
        const ef = elevatorFronts[ei];
        const cabHere = !needsMove && Math.abs(state.elevatorY - ef.floor * FH) < 0.08;
        const tgtSlide = cabHere ? 1.0 : 0.0;
        ef.slide += (tgtSlide - ef.slide) * Math.min(1, clDt * 5.8);
        if (Math.abs(tgtSlide - ef.slide) < 0.005) ef.slide = tgtSlide;
        if (ef.doorL) { ef.doorL.pos[0] = -ef.slide * 0.82; ef.doorL.scale[0] = 1.0 - ef.slide * 0.48; }
        if (ef.doorR) { ef.doorR.pos[0] =  ef.slide * 0.82; ef.doorR.scale[0] = 1.0 - ef.slide * 0.48; }
        if (ef.slide > maxOpenSlide) maxOpenSlide = ef.slide;
      }
      // Sync the cab's OWN rusty & moldy interior sliding doors (closed tight while moving, telescoped cleanly behind surround when open!)
      cabDoorL.pos[2]   =  0.42 + maxOpenSlide * 0.61;
      cabDoorR.pos[2]   = -0.42 - maxOpenSlide * 0.61;
      cabDoorL.scale[2] =  1.0 - maxOpenSlide * 0.54;
      cabDoorR.scale[2] =  1.0 - maxOpenSlide * 0.54;

      let elevDir = 0;
      if (needsMove) {
        elevDir = Math.sign(targetElevY - state.elevatorY);
        // Wait smoothly until sliding doors are nearly shut before gliding cab!
        if (maxOpenSlide < 0.18) {
          const step = elevDir * Math.min(Math.abs(targetElevY - state.elevatorY), clDt * 2.5);
          const prevElevY = state.elevatorY;
          state.elevatorY += step;
          const pxE = engine.player.x, pyE = engine.player.y, pzE = engine.player.z;
          if (pxE >= -10.6 && pxE <= -7.3 && pzE >= 48.6 && pzE <= 51.6 && Math.abs(pyE - prevElevY) < 0.7) {
            engine.player.y = state.elevatorY;
          }
        }
      } else {
        state.elevatorY = targetElevY;
        state.elevatorFloor = state.elevatorTargetFloor;
        if (pendingCallFloor === state.elevatorFloor) {
          pendingCallFloor = null;
          pendingCallDir = 0;
        }
        // If more stops are queued in FIFO order, dwell briefly with doors open (2.4s) then proceed to the next stop!
        if (state.elevatorQueue.length > 0) {
          if (elevStopDwell <= 0) elevStopDwell = 2.4;
          else {
            elevStopDwell -= clDt;
            if (elevStopDwell <= 0) {
              elevStopDwell = 0;
              state.elevatorTargetFloor = state.elevatorQueue.shift();
            }
          }
        } else {
          elevStopDwell = 0;
        }
      }
      elevatorCab.pos[1] = state.elevatorY;
      const curIdx = Math.max(-1, Math.min(3, Math.round(state.elevatorY / FH)));
      state.elevatorFloor = curIdx;
      // Update illuminated feedback on exterior call arrows (▲/▼) and interior cab buttons (S, T, 1, 2, 3)!
      for (let ei = 0; ei < elevatorFronts.length; ei++) {
        const ef = elevatorFronts[ei];
        if (ef.btnUp) ef.btnUp.emissive = (pendingCallFloor === ef.floor && pendingCallDir > 0) ? 0.95 : 0.25;
        if (ef.btnDn) ef.btnDn.emissive = (pendingCallFloor === ef.floor && pendingCallDir < 0) ? 0.95 : 0.25;
      }
      for (let bi = 0; bi < cabButtons.length; bi++) {
        const cb = cabButtons[bi];
        const isQueued = state.elevatorQueue.includes(cb.fl);
        const isActiveTarget = (state.elevatorTargetFloor === cb.fl && needsMove);
        const lit = isActiveTarget || isQueued;
        // Smooth physical button press-in effect (-1.1cm inward) + warm amber backlit glow on the real 3D button!
        const tgtPress = lit ? 1.0 : 0.0;
        cb.press = (cb.press || 0) + (tgtPress - (cb.press || 0)) * Math.min(1, clDt * 14.0);
        if (cb.node) {
          cb.node.pos[2] = -cb.press * 0.011;
          cb.node.emissive = cb.press * 0.72;
          cb.node.color = lit ? [1.0, 0.86, 0.54] : [0.96, 0.96, 0.96];
        }
      }
      const curDispCode = curIdx === -1 ? 'S' : (curIdx === 0 ? 'T' : String(curIdx));
      redrawElevatorDisplay(curDispCode, elevDir, !!(state.hospitalPowerOn || elevDir !== 0));

      // Walkable 4-Story Interior, Subsolo & Switchback Emergency Fire-Escape Staircases (unified with main.js via getSupportY!)
      const px = engine.player.x, pz = engine.player.z;
      let py = engine.player.y;
      if (py > -4.5 && pz >= 33.0 && !(engine.player.vy > 0.5) && !engine.player.noclip) {
        const supY = getSupportY(px, py, pz);
        if (supY > py && (supY - py) <= 0.65) {
          engine.player.y += (supY - py) * Math.min(1, clDt * 26);
          if (Math.abs(supY - engine.player.y) < 0.01) engine.player.y = supY;
          engine.player.vy = 0;
          py = engine.player.y;
        } else if (py > supY && (py - supY) <= 0.55) {
          engine.player.y += (supY - py) * Math.min(1, clDt * 22);
          py = engine.player.y;
        }
      }

      // Multi-Circuit Hospital Lighting (OFF when generator is off; mixed steady, dead & coupled failing circuits when ON!)
      const hospPower = !!(state.hospitalPowerOn && state.hospitalFuel > 0);
      const calcCoupled = (cycLen, phaseOffset) => {
        if (!hospPower) return { on: false, mult: 0.0, justDropped: false };
        const ph = (timeAcc + phaseOffset) % cycLen;
        if (ph > cycLen - 2.4) {
          // Synchronized blackout across all fixtures on this coupled circuit!
          return { on: false, mult: 0.0, justDropped: ph < (cycLen - 2.4 + clDt * 1.6) };
        }
        if (ph > cycLen - 3.6) {
          // Electrical sag & rapid 60Hz stutter right before synchronized trip
          const sag = 0.25 + 0.45 * Math.abs(Math.sin(timeAcc * 34.0));
          return { on: true, mult: sag, justDropped: false };
        }
        return { on: true, mult: 0.78 + 0.08 * Math.sin(timeAcc * 19.0 + phaseOffset), justDropped: false };
      };
      const circA = calcCoupled(9.2, 0.4);
      const circB = calcCoupled(11.4, 4.7);
      const pNearHosp = (engine.player.z >= 32.0 && engine.player.z <= 57.0);
      if (hospPower && pNearHosp && (circA.justDropped || circB.justDropped)) {
        if (global.SoundEngine.playCircuitFlicker) global.SoundEngine.playCircuitFlicker(0.14);
      }

      for (const hl of hospitalLights) {
        if (hl.shards && !hl._shardsSyncDone) {
          setTreeVisible(hl.shards, hl.broken);
          hl._shardsSyncDone = true;
        }
        if (hl.broken || !hospPower || hl.circuit === 'dead') {
          hl.light.enabled = false;
          hl.light.range = 0;
          hl.currentlyLit = false;
          hl.bulb.emissive = hl.broken ? 0.0 : 0.01;
          if (hl.bulb2) hl.bulb2.emissive = hl.broken ? 0.0 : 0.01;
          continue;
        }
        let mult = 0.0;
        let lit = true;
        if (hl.circuit === 'steady') {
          mult = 0.78 + 0.06 * Math.sin(timeAcc * 14.0 + hl.seed);
        } else if (hl.circuit === 'coupled_a') {
          lit = circA.on;
          mult = circA.mult;
        } else if (hl.circuit === 'coupled_b') {
          lit = circB.on;
          mult = circB.mult;
        }
        hl.currentlyLit = lit && mult > 0.14;
        hl.light.enabled = hl.currentlyLit;
        hl.light.range = hl.currentlyLit ? hl.baseRange * mult : 0;
        const bEm = lit ? (0.22 + 0.52 * mult) : 0.02;
        hl.bulb.emissive = bEm;
        if (hl.bulb2) hl.bulb2.emissive = bEm;
      }

      // Eerie flickering sodium-vapor streetlight pole along the dirt road!
      const flickWave = Math.sin(timeAcc * 2.1) + 0.6 * Math.sin(timeAcc * 13.7) + 0.35 * Math.sin(timeAcc * 31.3);
      const isDroppedOut = (timeAcc % 5.4) > 4.92 && (timeAcc % 5.4) < 5.18;
      const lampInt = isDroppedOut ? 0.08 : Math.max(0.25, Math.min(1.0, 0.72 + flickWave * 0.28));
      streetLampBulb.emissive = lampInt;
      streetLampLight.enabled = lampInt > 0.15;
      streetLampLight.range = 13.5 * lampInt;

      // HGP rooftop aircraft warning beacon pulse, sliding glass doors & 4-floor Emergency Exit doors animation
      hgpBeacon.emissive = (Math.sin(timeAcc * 2.8) > 0.1) ? 0.95 : 0.08;
      const targetSlide = hgpDoorsOpen ? 1.0 : 0.0;
      hgpDoorSlide += (targetSlide - hgpDoorSlide) * Math.min(1, clDt * 4.5);
      hgpDoorLeft.pos[0]  = -0.64 - hgpDoorSlide * 1.18;
      hgpDoorRight.pos[0] =  0.64 + hgpDoorSlide * 1.18;
      for (let edi = 0; edi < emergencyDoors.length; edi++) {
        const ed = emergencyDoors[edi];
        const edTarget = ed.open ? 1.0 : 0.0;
        ed.prog += (edTarget - ed.prog) * Math.min(1, clDt * 5.2);
        ed.pivot.rot[1] = -ed.prog * 1.48;
      }

      // Smooth 3D Iron Gate Leaves & Fluid Swinging Chains + Brass Padlock animation
      const gTarget = state.gateOpen ? 1.42 : 0.0;
      leftGatePivot.rot[1]  += (gTarget - leftGatePivot.rot[1]) * Math.min(1, clDt * 4.5);
      rightGatePivot.rot[1] += (-gTarget - rightGatePivot.rot[1]) * Math.min(1, clDt * 4.5);
      const chainBaseZ = state.gateUnlocked ? -0.45 : 0.0;
      chainHangPivot.rot[2] += (chainBaseZ - chainHangPivot.rot[2]) * Math.min(1, clDt * 6.0);
      chainHangPivot.rot[0] = Math.sin(timeAcc * 2.15) * (state.gateOpen ? 0.12 : 0.055);
      padlockRoot.visible = !state.gateUnlocked;
      for (const ch of padlockRoot.children) ch.visible = !state.gateUnlocked;

      // Guarita Guard leaves & closes window curtain as soon as the player finds the key!
      if (state.keyFound) {
        if (!guaritaLeftTriggered) {
          guaritaLeftTriggered = true;
          setTreeVisible(guaritaGuardChar.root, false);
          guaritaLight.enabled = false;
          guaritaBulb.emissive = 0.0;
        }
        guaritaCurtainClosedProg = Math.min(1, guaritaCurtainClosedProg + clDt * 2.6);
        const sY = 0.08 + guaritaCurtainClosedProg * 0.92;
        guaritaCurtain.scale[1] = sY;
        guaritaCurtain.pos[1] = 2.09 - (1.06 * (sY - 0.08)) * 0.5;
      } else if (guaritaGuardChar) {
        guaritaGuardChar.update(clDt, { mode: 'idle', npcIdle: true, seated: true, talking: guardTalking });
        guaritaGuardChar.root.rot[1] = Math.PI + (guardTalking ? Math.sin(timeAcc * 1.4) * 0.05 : Math.sin(timeAcc * 0.75) * 0.14);
      }

      if (visitorChar && porchVisitor.visible) {
        visitorChar.update(clDt, { mode: 'idle', npcIdle: true });
      }

      // --- INTELLIGENT 4-STORY HOSPITAL MONSTER AI + REAL GRAVITY/STAIR PHYSICS + STRICT HOSPITAL BOUNDARY ---
      if (state.hospitalMonster) {
        const ms = state.monsterState;
        const mRoot = state.hospitalMonster.root;
        const HOSP_MIN_X = -10.22, HOSP_MAX_X = 10.22;
        const HOSP_MIN_Z = 34.25, HOSP_MAX_Z = 55.72; // Strict limit: main entrance glass doors sit at z=33.48 — monster never leaves hospital!
        const M_RAD = 0.54;

        const clampHospitalXZ = (x, z) => [
          Math.max(HOSP_MIN_X, Math.min(HOSP_MAX_X, x)),
          Math.max(HOSP_MIN_Z, Math.min(HOSP_MAX_Z, z))
        ];

        const sampleSupportY = (cx, curY, cz) => {
          if (cx >= 8.02 && cx <= 10.78 && cz >= 48.22 && cz <= 55.78) {
            let bestY = null, bestDiff = 999;
            for (let si = 0; si < mainStairFlights.length; si++) {
              const sf = mainStairFlights[si];
              const tRamp = Math.max(0, Math.min(1, (cz - sf.z1) / (sf.z2 - sf.z1)));
              const rY = sf.y0 + tRamp * (sf.y1 - sf.y0);
              const diff = Math.abs(curY - rY);
              if (diff < bestDiff) { bestDiff = diff; bestY = rY; }
            }
            if (bestY !== null && bestDiff <= 2.35) return bestY;
          }
          const fl = Math.max(0, Math.min(3, Math.round(curY / FH)));
          return fl * FH;
        };

        const applyVerticalPhysics = (dtSec) => {
          const [cx, cz] = clampHospitalXZ(mRoot.pos[0], mRoot.pos[2]);
          mRoot.pos[0] = cx;
          mRoot.pos[2] = cz;
          const supY = sampleSupportY(cx, mRoot.pos[1], cz);
          const dySup = mRoot.pos[1] - supY;
          if (dySup > 0.025) {
            ms.velY = Math.max(-18.0, (ms.velY || 0) - 24.0 * dtSec);
            mRoot.pos[1] += ms.velY * dtSec;
            if (mRoot.pos[1] <= supY) { mRoot.pos[1] = supY; ms.velY = 0; }
          } else if (dySup < -0.005) {
            const lift = Math.min(-dySup, Math.max(0.06, 7.5 * dtSec));
            mRoot.pos[1] += lift;
            ms.velY = 0;
          } else {
            mRoot.pos[1] = supY;
            ms.velY = 0;
          }
        };

        if (!state._hospNav) {
          const nodes = [];
          const edges = {};
          const addN = (id, x, y, z) => {
            const idx = nodes.length;
            nodes.push({ id, x, y, z, fl: Math.round(y / FH) });
            edges[idx] = [];
            return idx;
          };
          const link = (a, b) => {
            const na = nodes[a], nb = nodes[b];
            const w = Math.hypot(nb.x - na.x, (nb.y - na.y) * 1.35, nb.z - na.z);
            edges[a].push({ to: b, w });
            edges[b].push({ to: a, w });
          };

          const f0Door   = addN('f0_door',   0.0,  0, 34.55);
          const f0LobW   = addN('f0_lobW',  -2.6,  0, 36.8);
          const f0LobE   = addN('f0_lobE',   2.6,  0, 36.8);
          const f0RecW   = addN('f0_recW',  -2.4,  0, 39.2);
          const f0RecE   = addN('f0_recE',   2.4,  0, 39.2);
          const f0Con1D  = addN('f0_con1D', -4.4,  0, 37.3);
          const f0Con1   = addN('f0_con1',  -6.8,  0, 37.8);
          const f0MidC   = addN('f0_midC',   0.0,  0, 43.2);
          const f0Con2D  = addN('f0_con2D', -4.4,  0, 44.6);
          const f0Con2   = addN('f0_con2',  -6.8,  0, 44.2);
          const f0WardD  = addN('f0_wardD',  4.4,  0, 44.8);
          const f0Ward   = addN('f0_ward',   6.8,  0, 43.2);
          const f0WardN  = addN('f0_wardN',  6.8,  0, 37.3);
          const f0RearC  = addN('f0_rearC',  0.0,  0, 48.3);
          const f0Elev   = addN('f0_elev',  -5.6,  0, 50.1);
          const f0StPre  = addN('f0_stPre',  6.5,  0, 48.2);
          link(f0Door, f0LobW); link(f0Door, f0LobE);
          link(f0LobW, f0RecW); link(f0LobE, f0RecE);
          link(f0LobW, f0Con1D); link(f0RecW, f0Con1D); link(f0Con1D, f0Con1);
          link(f0RecW, f0MidC); link(f0RecE, f0MidC);
          link(f0MidC, f0Con2D); link(f0Con2D, f0Con2);
          link(f0MidC, f0WardD); link(f0WardD, f0Ward); link(f0Ward, f0WardN); link(f0WardN, f0LobE);
          link(f0MidC, f0RearC); link(f0RearC, f0Elev); link(f0RearC, f0StPre);

          const stairEntries = [f0StPre];
          const stairTopLandings = [null];
          for (let fl = 1; fl <= 2; fl++) {
            const fy = fl * FH;
            const cFront = addN(`f${fl}_front`, 0.0,  fy, 36.8);
            const cWest  = addN(`f${fl}_west`, -6.2,  fy, 41.0);
            const cMid   = addN(`f${fl}_mid`,   0.0,  fy, 42.6);
            const cEast  = addN(`f${fl}_east`,  6.4,  fy, 42.6);
            const cElev  = addN(`f${fl}_elev`, -5.4,  fy, 50.1);
            const cRear  = addN(`f${fl}_rear`,  0.0,  fy, 50.6);
            const cStPre = addN(`f${fl}_stPre`, 6.5,  fy, 48.0);
            const cTopL  = addN(`f${fl}_topL`,  6.8,  fy, 55.2);
            link(cFront, cMid); link(cFront, cWest); link(cFront, cEast);
            link(cMid, cWest); link(cMid, cEast);
            link(cWest, cElev); link(cElev, cRear); link(cMid, cRear);
            link(cRear, cStPre); link(cEast, cStPre); link(cRear, cTopL);
            stairEntries[fl] = cStPre;
            stairTopLandings[fl] = cTopL;
          }

          const fy3 = 3 * FH;
          const f3Front = addN('f3_front',  0.0, fy3, 37.8);
          const f3WestF = addN('f3_westF', -6.2, fy3, 44.0);
          const f3EastF = addN('f3_eastF',  6.2, fy3, 44.0);
          const f3Arch  = addN('f3_arch',   0.0, fy3, 47.4);
          const f3WestR = addN('f3_westR', -5.4, fy3, 50.8);
          const f3OrW   = addN('f3_orW',   -1.8, fy3, 51.4);
          const f3OrE   = addN('f3_orE',    2.4, fy3, 51.4);
          const f3TopL  = addN('f3_topL',   6.8, fy3, 55.2);
          link(f3Front, f3Arch); link(f3Front, f3WestF); link(f3Front, f3EastF);
          link(f3WestF, f3WestR); link(f3WestR, f3OrW);
          link(f3Arch, f3OrW); link(f3Arch, f3OrE);
          link(f3EastF, f3OrE); link(f3OrE, f3TopL);
          stairTopLandings[3] = f3TopL;

          for (let fl = 0; fl < 3; fl++) {
            const fyB = fl * FH, fyT = (fl + 1) * FH;
            const stBot = addN(`st${fl}_bot`, 9.45, fyB, 48.45);
            const stMid = addN(`st${fl}_mid`, 9.45, fyB + FH * 0.5, 52.0);
            const stTop = addN(`st${fl}_top`, 9.45, fyT, 55.45);
            link(stairEntries[fl], stBot);
            link(stBot, stMid);
            link(stMid, stTop);
            link(stTop, stairTopLandings[fl + 1]);
          }

          const patrolIds = [f0Door, f0Con2, f0Ward, 16, 24, f3OrW, f3Front]
            .filter((idx) => idx >= 0 && idx < nodes.length);
          state._hospNav = { nodes, edges, patrolIds, f0Door };
        }

        const nav = state._hospNav;
        const nearestNavNode = (x, y, z) => {
          const curFl = Math.max(0, Math.min(3, Math.round(y / FH)));
          let best = 0, bestD = 1e9;
          for (let i = 0; i < nav.nodes.length; i++) {
            const n = nav.nodes[i];
            const flPen = Math.abs(n.y - y) > 1.75 ? 18.0 + Math.abs(n.fl - curFl) * 10.0 : 0;
            const d = Math.hypot(n.x - x, n.y - y, n.z - z) + flPen;
            if (d < bestD) { bestD = d; best = i; }
          }
          return best;
        };

        const computeNextWaypoint = (fromPos, goalPos) => {
          const sIdx = nearestNavNode(fromPos[0], fromPos[1], fromPos[2]);
          const gIdx = nearestNavNode(goalPos[0], goalPos[1], goalPos[2]);
          if (sIdx === gIdx) return goalPos;

          const N = nav.nodes.length;
          const dist = new Float32Array(N).fill(1e9);
          const prev = new Int16Array(N).fill(-1);
          const vis = new Uint8Array(N);
          dist[sIdx] = 0;

          for (let step = 0; step < N; step++) {
            let u = -1, best = 1e9;
            for (let i = 0; i < N; i++) {
              if (!vis[i] && dist[i] < best) { best = dist[i]; u = i; }
            }
            if (u === -1 || u === gIdx) break;
            vis[u] = 1;
            const adj = nav.edges[u];
            for (let k = 0; k < adj.length; k++) {
              const e = adj[k];
              if (!vis[e.to] && dist[u] + e.w < dist[e.to]) {
                dist[e.to] = dist[u] + e.w;
                prev[e.to] = u;
              }
            }
          }

          if (prev[gIdx] === -1) return goalPos;
          const chain = [];
          let cur = gIdx;
          while (cur !== -1) {
            chain.push(nav.nodes[cur]);
            cur = prev[cur];
          }
          chain.reverse();

          // Advance to furthest same-floor node in path with unobstructed Line of Sight (prevents waypoint oscillation & cuts corners through doorways cleanly!)
          let chosen = chain.length > 1 ? chain[1] : chain[0];
          const fEye = [fromPos[0], fromPos[1] + 1.35, fromPos[2]];
          let foundForward = false;
          for (let k = Math.min(chain.length - 1, 3); k >= 1; k--) {
            const nk = chain[k];
            if (Math.abs(nk.y - fromPos[1]) > 1.9) continue;
            // Don't skip stairwell nodes horizontally while entering/on stairs
            if (nk.id.startsWith('st') && Math.hypot(nk.x - fromPos[0], nk.z - fromPos[2]) > 5.5) continue;
            const nEye = [nk.x, nk.y + 1.35, nk.z];
            const los = engine.hasLineOfSight ? engine.hasLineOfSight(fEye, nEye) : true;
            if (los) {
              chosen = nk;
              foundForward = true;
              break;
            }
          }
          if (!foundForward && chain.length > 1) {
            const c0 = chain[0];
            const d0 = Math.hypot(c0.x - fromPos[0], c0.z - fromPos[2]);
            chosen = (d0 > 0.75 && Math.abs(c0.y - fromPos[1]) < 1.35) ? c0 : chain[1];
          }
          return [chosen.x, chosen.y, chosen.z];
        };

        if (ms.attackCooldown > 0) ms.attackCooldown = Math.max(0, ms.attackCooldown - clDt);
        if (ms.lastSeenTimer > 0) ms.lastSeenTimer = Math.max(0, ms.lastSeenTimer - clDt);
        if (ms.justUnparalyzedTimer > 0) ms.justUnparalyzedTimer = Math.max(0, ms.justUnparalyzedTimer - clDt);
        if (ms.psychCooldown > 0) ms.psychCooldown = Math.max(0, ms.psychCooldown - clDt);
        if (ms.smashCooldown > 0) ms.smashCooldown = Math.max(0, ms.smashCooldown - clDt);
        if (ms.whisperTimer > 0) ms.whisperTimer = Math.max(0, ms.whisperTimer - clDt);
        if (ms.soundTimer > 0) {
          ms.soundTimer = Math.max(0, ms.soundTimer - clDt);
          if (ms.soundTimer <= 0) ms.soundTarget = null;
        }
        const devIgnoreMobs = !!engine.player.devGhost;
        const playerInsideHospital = !devIgnoreMobs && (px >= -10.85 && px <= 10.85 && pz >= 33.42 && pz <= 56.35 && py >= -0.2);

        const smelly = !devIgnoreMobs && !!(loadInfo && loadInfo.unwashed);
        // As soon as anyone reaches Floor 4 (py >= 9.4) or smells unwashed >1 day, creature notices!
        if (!devIgnoreMobs && !ms.hasNoticed && ((py >= 9.4 && pz >= 33.0) || smelly)) {
          ms.hasNoticed = true;
          if (global.SoundEngine.playMonsterSound) global.SoundEngine.playMonsterSound('notice');
          callbacks.onSubtitle && callbacks.onSubtitle(
            smelly
              ? '👁🩸 A criatura sentiu seu cheiro de longe (>1 dia sem banho) e está espreitando no escuro...'
              : '👁🩸 A criatura no 4º andar percebeu você! Aponte a lanterna no rosto dela para paralisá-la!'
          );
        }

        if (!ms.hasNoticed) {
          ms.mode = 'feed';
          ms.aiState = 'feed';
          applyVerticalPhysics(clDt);
          const mdx = mRoot.pos[0] - px, mdy = mRoot.pos[1] - py, mdz = mRoot.pos[2] - pz;
          const veryFar = (mdx * mdx + mdy * mdy + mdz * mdz) > 1600.0;
          if (veryFar) {
            monsterSkinDt += clDt;
            if (monsterSkinDt >= 0.12) {
              state.hospitalMonster.update(monsterSkinDt, { mode: 'feed' });
              if (floor4DoctorCorpse) floor4DoctorCorpse.update(monsterSkinDt, true);
              monsterSkinDt = 0;
            }
          } else {
            monsterSkinDt = 0;
            state.hospitalMonster.update(clDt, { mode: 'feed' });
            if (floor4DoctorCorpse) floor4DoctorCorpse.update(clDt, true);
          }
        } else {
          if (floor4DoctorCorpse) floor4DoctorCorpse.update(clDt, false);
          ms.chaseAge += clDt;
          // Check if player's flashlight beam hits head/upper torso WITHOUT being blocked by a wall or floor slab!
          let paralyzed = false;
          const eye = engine.getEyePos();
          const fwd = engine.getForwardDir();
          const headPos = state.hospitalMonster.getHeadWorldPos();
          const torsoPos = [mRoot.pos[0], mRoot.pos[1] + 1.08, mRoot.pos[2]];
          const fPow = (engine.player.flashlightPower !== undefined) ? engine.player.flashlightPower : 1.0;
          if (engine.player.flashlight && fPow > 0.15) {
            const aimsAt = (pt) => {
              const adx = pt[0] - eye[0], ady = pt[1] - eye[1], adz = pt[2] - eye[2];
              const d = Math.hypot(adx, ady, adz);
              if (d >= 18.0 || d < 0.05) return false;
              const dotAim = (fwd[0] * adx + fwd[1] * ady + fwd[2] * adz) / d;
              if (dotAim <= 0.87) return false;
              return engine.hasLineOfSight ? engine.hasLineOfSight(eye, pt) : true;
            };
            if (aimsAt(headPos) || aimsAt(torsoPos)) {
              paralyzed = true;
            }
          }

          if (paralyzed) {
            ms.mode = 'paralyzed';
            ms.justUnparalyzedTimer = 2.6;
            ms.psychTimer = 0;
            ms.smashTimer = 0;
            applyVerticalPhysics(clDt);
            if (!ms.paralyzedSoundPlayed) {
              ms.paralyzedSoundPlayed = true;
              if (global.SoundEngine.playMonsterSound) global.SoundEngine.playMonsterSound('freeze');
            }
            // Do NOT move or turn mRoot when frozen by flashlight!
            state.hospitalMonster.update(clDt, { mode: 'paralyzed' });
          } else {
            ms.paralyzedSoundPlayed = false;
            const mx = mRoot.pos[0], my = mRoot.pos[1], mz = mRoot.pos[2];

            // Line-of-sight & close proximity awareness inside the hospital
            const monsterEyes = [mx, my + 1.48, mz];
            const playerEyes = [px, Math.max(0, py) + 1.45, pz];
            const distPlayer3D = Math.hypot(px - mx, py - my, pz - mz);
            const hasDirectLoS = (distPlayer3D < 24.0) &&
              (engine.hasLineOfSight ? engine.hasLineOfSight(monsterEyes, playerEyes) : true);
            const closeHearing = (playerInsideHospital && Math.abs(py - my) < 1.5 && distPlayer3D < 7.5);

            if (playerInsideHospital && (hasDirectLoS || closeHearing || smelly)) {
              const [cx, cz] = clampHospitalXZ(px, pz);
              ms.lastKnownPos = [cx, Math.max(0, Math.min(3, Math.round(py / FH))) * FH, cz];
              ms.lastSeenTimer = 9.0;
              ms.ambushTimer = 0;
            }

            // Light-Smashing Acquisition: break nearby lit corridor/room lights to advance under darkness!
            if (ms.targetLight) {
              if (ms.targetLight.broken || !ms.targetLight.currentlyLit || Math.abs(ms.targetLight.floor * FH - my) > 2.2) {
                ms.targetLight = null;
                ms.smashTimer = 0;
              }
            }
            if (!ms.targetLight && ms.justUnparalyzedTimer <= 0 && ms.smashCooldown <= 0 && ms.psychTimer <= 0 && distPlayer3D > 2.2) {
              const playerOnSameFloor = playerInsideHospital && Math.abs(py - my) < 1.8;
              const maxLightSeek = playerOnSameFloor ? 9.5 : 3.2;
              let bestLight = null, bestScore = 1e9;
              for (let li = 0; li < hospitalLights.length; li++) {
                const hl = hospitalLights[li];
                if (hl.broken || !hl.currentlyLit) continue;
                if (Math.abs(hl.floor * FH - my) > 1.8) continue;
                const dMon = Math.hypot(hl.pos[0] - mx, hl.pos[2] - mz);
                if (dMon > maxLightSeek) continue;
                const dPl = Math.hypot(hl.pos[0] - px, hl.pos[2] - pz);
                const score = dMon + dPl * 0.35;
                if (score < bestScore) { bestScore = score; bestLight = hl; }
              }
              if (bestLight) ms.targetLight = bestLight;
            }

            // Smart Psychological Horror + Light-Smashing AI State Machine (never crosses Main Doors!)
            let finalGoal = null;
            let forceStop = false;
            if (ms.targetLight) {
              ms.aiState = 'break_light';
              const lPos = ms.targetLight.pos;
              finalGoal = [lPos[0], Math.max(0, Math.min(3, Math.round(my / FH))) * FH, lPos[2]];
              const dToLight = Math.hypot(lPos[0] - mx, lPos[2] - mz);
              if (dToLight < 1.85) {
                forceStop = true;
                ms.smashTimer += clDt;
                if (ms.smashTimer >= 0.42) {
                  const hl = ms.targetLight;
                  hl.broken = true;
                  hl.currentlyLit = false;
                  hl.light.enabled = false;
                  hl.light.range = 0;
                  hl.bulb.rot[2] = 0.26;
                  hl.bulb.emissive = 0.0;
                  if (hl.bulb2) { hl.bulb2.rot[2] = -0.32; hl.bulb2.emissive = 0.0; }
                  if (hl.shards) setTreeVisible(hl.shards, true);
                  ms.smashedCount++;
                  ms.targetLight = null;
                  ms.smashTimer = 0;
                  ms.smashCooldown = 4.2;
                  if (global.SoundEngine.playMonsterSound) global.SoundEngine.playMonsterSound('smash');
                  if (playerInsideHospital && distPlayer3D < 26.0) {
                    callbacks.onSubtitle && callbacks.onSubtitle('💡💥 A criatura estilhaçou a lâmpada acima dela para se esconder nas sombras!');
                  }
                }
              }
            } else if (playerInsideHospital && (hasDirectLoS || closeHearing || smelly)) {
              ms.aiState = 'hunt';
              const [cx, cz] = clampHospitalXZ(px, pz);
              finalGoal = [cx, Math.max(0, Math.min(3, Math.round(py / FH))) * FH, cz];

              // Psychological horror peek/stare intimidation before lunging!
              if (ms.psychTimer > 0) {
                ms.psychTimer -= clDt;
                if (distPlayer3D < 3.4) {
                  ms.psychTimer = 0;
                  ms.psychPhase = 'none';
                } else {
                  forceStop = true;
                }
              } else if (ms.psychCooldown <= 0 && ms.justUnparalyzedTimer <= 0 && ms.chaseAge > 1.3 &&
                         hasDirectLoS && Math.abs(py - my) < 1.35 && distPlayer3D >= 5.2 && distPlayer3D <= 15.8) {
                ms.psychPhase = (distPlayer3D > 9.5) ? 'peek' : 'stare';
                ms.psychTimer = ms.psychPhase === 'peek' ? 1.25 : 1.45;
                ms.psychCooldown = 16.0;
                forceStop = true;
                if (global.SoundEngine.playMonsterSound) global.SoundEngine.playMonsterSound('whisper');
                callbacks.onSubtitle && callbacks.onSubtitle(
                  ms.psychPhase === 'peek'
                    ? '👁... A criatura inclinou a cabeça na sombra apenas observando cada movimento seu...'
                    : '💀 Ela parou no escuro encarando você com os olhos vidrados antes de avançar!'
                );
              }
            } else if (!playerInsideHospital && ms.lastSeenTimer > 0 && pz >= 26.5 && pz < 33.42 && my < 1.8 && mz < 43.0) {
              // Player stepped outside main doors: stalk up to glass doors & watch them, NEVER crossing z < HOSP_MIN_Z!
              ms.aiState = 'guard_door';
              ms.ambushTimer += clDt;
              if (ms.ambushTimer < 6.5) {
                finalGoal = [Math.max(-1.05, Math.min(1.05, px)), 0, HOSP_MIN_Z + 0.12];
              } else {
                ms.lastSeenTimer = 0;
                ms.aiState = 'patrol';
              }
            } else if (ms.soundTarget && ms.soundTimer > 0 && ms.soundTarget[2] >= 33.0) {
              ms.aiState = 'investigate';
              const [sx, sz] = clampHospitalXZ(ms.soundTarget[0], ms.soundTarget[2]);
              finalGoal = [sx, Math.max(0, Math.min(3, Math.round(ms.soundTarget[1] / FH))) * FH, sz];
            } else if (ms.lastSeenTimer > 0 && ms.lastKnownPos) {
              ms.aiState = 'investigate';
              finalGoal = ms.lastKnownPos;
              if (Math.hypot(mx - finalGoal[0], mz - finalGoal[2]) < 1.1 && Math.abs(my - finalGoal[1]) < 1.2) {
                ms.lastSeenTimer = Math.min(ms.lastSeenTimer, 1.0);
              }
            } else if (smelly) {
              ms.aiState = 'guard_door';
              finalGoal = [0.0, 0.0, HOSP_MIN_Z + 0.15];
            } else {
              ms.aiState = 'patrol';
              const pNode = nav.nodes[nav.patrolIds[ms.patrolIdx % nav.patrolIds.length]];
              finalGoal = [pNode.x, pNode.y, pNode.z];
              if (Math.hypot(mx - pNode.x, mz - pNode.z) < 1.25 && Math.abs(my - pNode.y) < 1.2) {
                ms.patrolWait += clDt;
                if (ms.patrolWait > 1.4) {
                  ms.patrolWait = 0;
                  ms.patrolIdx = (ms.patrolIdx + 1) % nav.patrolIds.length;
                }
              }
            }

            // Pick direct unobstructed pursuit on same floor OR 4-story Dijkstra waypoint across doors & stairs
            const sameFloor = Math.abs(finalGoal[1] - my) < 1.35;
            const onStairRamp = (mx >= 8.02 && mx <= 10.78 && mz >= 48.22 && mz <= 55.78 && (my % FH) > 0.28);
            const clearDirect = !onStairRamp && sameFloor &&
              (engine.hasLineOfSight ? engine.hasLineOfSight(monsterEyes, [finalGoal[0], finalGoal[1] + 1.45, finalGoal[2]]) : true);
            const waypoint = clearDirect ? finalGoal : computeNextWaypoint([mx, my, mz], finalGoal);

            // Hospital lighting speed check (under bright light -> stalk slowly; in shadow -> sprint!)
            let inLight = false;
            for (let li = 0; li < engine.lights.length; li++) {
              const lt = engine.lights[li];
              if (!lt.enabled || lt.range < 3.6) continue;
              const d2 = (lt.pos[0] - mx) ** 2 + (lt.pos[1] - (my + 1.2)) ** 2 + (lt.pos[2] - mz) ** 2;
              if (d2 < (lt.range * lt.range * 0.58)) {
                inLight = true;
                break;
              }
            }
            const baseSpeed = ms.aiState === 'patrol' ? 2.15 : (inLight ? 1.60 : 4.45);
            const guardPaused = (ms.aiState === 'guard_door' && Math.hypot(mx - finalGoal[0], mz - finalGoal[2]) < 1.0);
            const speed = (forceStop || guardPaused) ? 0 : baseSpeed;

            if (ms.aiState === 'break_light' && forceStop) {
              ms.mode = 'smash';
            } else if (ms.psychTimer > 0 && forceStop) {
              ms.mode = ms.psychPhase === 'peek' ? 'peek' : 'stare';
            } else {
              ms.mode = (ms.aiState === 'patrol' || inLight || speed === 0) ? 'stalk' : 'run';
            }

            // Creepy invisible whisper cues while stalking player in hospital shadows
            if (playerInsideHospital && !inLight && ms.whisperTimer <= 0 && distPlayer3D < 15.0 && distPlayer3D > 2.5) {
              ms.whisperTimer = 6.5 + (ms.smashedCount % 3) * 1.5;
              if (global.SoundEngine.playMonsterSound) global.SoundEngine.playMonsterSound('whisper');
            }

            const dx = waypoint[0] - mx, dz = waypoint[2] - mz;
            const dHoriz = Math.hypot(dx, dz);
            if (speed > 0 && dHoriz > 0.25) {
              const step = Math.min(dHoriz, speed * clDt);
              const wallHitsAt = (cx, cy, cz) => {
                let hits = 0;
                const cols = engine.colliders || [];
                for (let ci = 0; ci < cols.length; ci++) {
                  const c = cols[ci];
                  const act = (typeof c.active === 'function') ? c.active() : (c.active !== false);
                  if (!act) continue;
                  if ((c.maxY - c.minY) < 1.45) continue;
                  if ((cy + 0.30) > c.maxY || (cy + 1.65) < c.minY) continue;
                  if ((cx + M_RAD) > c.minX && (cx - M_RAD) < c.maxX && (cz + M_RAD) > c.minZ && (cz - M_RAD) < c.maxZ) {
                    hits++;
                  }
                }
                if (cx < HOSP_MIN_X || cx > HOSP_MAX_X || cz < HOSP_MIN_Z || cz > HOSP_MAX_Z) hits += 5;
                return hits;
              };
              const baseHits = wallHitsAt(mx, my, mz);
              const stepX = (dx / dHoriz) * step;
              const stepZ = (dz / dHoriz) * step;
              let [nextX, nextZ] = clampHospitalXZ(mx, mz);
              if (wallHitsAt(mx + stepX, my, mz) <= baseHits) nextX = mx + stepX;
              if (wallHitsAt(nextX, my, mz + stepZ) <= wallHitsAt(nextX, my, mz)) nextZ = mz + stepZ;

              const moved = Math.hypot(nextX - mx, nextZ - mz);
              if (moved < step * 0.25) {
                ms.stuckTimer += clDt;
                const perpX = -dz / dHoriz, perpZ = dx / dHoriz;
                const sign = ((Math.floor(timeAcc * 0.7) % 2 === 0) ? 1 : -1);
                const tryA = [mx + perpX * sign * step * 0.85, mz + perpZ * sign * step * 0.85];
                const tryB = [mx - perpX * sign * step * 0.85, mz - perpZ * sign * step * 0.85];
                if (wallHitsAt(tryA[0], my, tryA[1]) <= baseHits) {
                  nextX = tryA[0]; nextZ = tryA[1];
                } else if (wallHitsAt(tryB[0], my, tryB[1]) <= baseHits) {
                  nextX = tryB[0]; nextZ = tryB[1];
                } else {
                  const corrDir = Math.abs(mx) > 0.5 ? Math.sign(-mx) : (waypoint[0] >= mx ? 1 : -1);
                  const steerX = corrDir * step * 0.88;
                  if (wallHitsAt(mx + steerX, my, mz) <= baseHits) nextX = mx + steerX;
                }
              } else {
                ms.stuckTimer = 0;
              }

              [nextX, nextZ] = clampHospitalXZ(nextX, nextZ);
              mRoot.pos[0] = nextX;
              mRoot.pos[2] = nextZ;
              const actualDx = nextX - mx, actualDz = nextZ - mz;
              const faceDx = Math.hypot(actualDx, actualDz) > 0.002 ? actualDx : dx;
              const faceDz = Math.hypot(actualDx, actualDz) > 0.002 ? actualDz : dz;
              const desiredYaw = Math.atan2(faceDx, faceDz);
              let diffYaw = desiredYaw - mRoot.rot[1];
              while (diffYaw > Math.PI) diffYaw -= Math.PI * 2;
              while (diffYaw < -Math.PI) diffYaw += Math.PI * 2;
              mRoot.rot[1] += diffYaw * Math.min(1, clDt * 9.0);
            } else if (ms.aiState === 'guard_door' || (ms.psychTimer > 0 && forceStop) || ms.aiState === 'break_light') {
              const lookTargetX = (ms.aiState === 'break_light' && ms.targetLight) ? ms.targetLight.pos[0] : px;
              const lookTargetZ = (ms.aiState === 'break_light' && ms.targetLight) ? ms.targetLight.pos[2] : pz;
              const desiredYaw = Math.atan2(lookTargetX - mx, lookTargetZ - mz);
              let diffYaw = desiredYaw - mRoot.rot[1];
              while (diffYaw > Math.PI) diffYaw -= Math.PI * 2;
              while (diffYaw < -Math.PI) diffYaw += Math.PI * 2;
              mRoot.rot[1] += diffYaw * Math.min(1, clDt * 7.0);
            }

            applyVerticalPhysics(clDt);
            state.hospitalMonster.update(clDt, { mode: ms.mode });

            // Attack only if player is inside the hospital and not mid-psychological stare/light-smash!
            const dPlayer = Math.hypot(px - mRoot.pos[0], pz - mRoot.pos[2]);
            if (playerInsideHospital && !forceStop && dPlayer < 1.15 && Math.abs(py - mRoot.pos[1]) < 1.4 && ms.attackCooldown <= 0) {
              ms.attackCooldown = 2.6;
              if (global.SoundEngine.playMonsterSound) global.SoundEngine.playMonsterSound('bite');
              callbacks.onMonsterHit && callbacks.onMonsterHit();
            }
          }
        }
      }

      // --- PHASE 4 POSSESSED SCARECROW WALKING & STALKING AI (Backyard & Exterior Grounds!) ---
      if (state.scarecrow.awake && state.scarecrowActor) {
        const sc = state.scarecrow;
        const sRoot = state.scarecrowActor.root;
        if (sc.attackCooldown > 0) sc.attackCooldown = Math.max(0, sc.attackCooldown - clDt);

        const sx = sRoot.pos[0], sz = sRoot.pos[2];
        const playerInHouse = (px > -7.2 && px < 7.2 && pz > -8.2 && pz < 7.6 && py < 3.0);
        const playerOutYard = !engine.player.devGhost && !playerInHouse && pz < 32.5 && py > -1.0;
        const dToPl = Math.hypot(px - sx, pz - sz);

        const scWaypoints = [
          [ 3.2, -11.6], [-4.5, -11.6], [-9.0, -6.5], [-9.0,  3.5],
          [-4.2,  10.8], [ 4.2,  10.8], [ 8.5,  3.5], [ 8.5, -6.5]
        ];

        let gx = sx, gz = sz;
        if (playerOutYard && dToPl < 17.5) {
          gx = px; gz = pz;
          sc.mode = dToPl < 10.5 ? 'run' : 'stalk';
        } else {
          const wp = scWaypoints[sc.patrolIdx % scWaypoints.length];
          gx = wp[0]; gz = wp[1];
          sc.mode = 'stalk';
          if (Math.hypot(gx - sx, gz - sz) < 1.1) {
            sc.patrolIdx = (sc.patrolIdx + 1) % scWaypoints.length;
          }
        }

        const dx = gx - sx, dz = gz - sz;
        const dist = Math.hypot(dx, dz);
        const spd = sc.mode === 'run' ? 3.55 : 1.75;
        if (dist > 0.35) {
          const step = Math.min(dist, spd * clDt);
          let nx = sx + (dx / dist) * step;
          let nz = sz + (dz / dist) * step;
          // Steer cleanly around house exterior walls (x in [-7.55..7.55], z in [-8.55..7.85])
          const inHouseBox = (tx, tz) => (tx > -7.55 && tx < 7.55 && tz > -8.55 && tz < 7.85);
          if (inHouseBox(nx, nz)) {
            if (!inHouseBox(nx, sz)) nz = sz;
            else if (!inHouseBox(sx, nz)) nx = sx;
            else {
              // Slide laterally around the nearest house edge
              nx = sx + (sx >= 0 ? 1 : -1) * step;
              nz = sz + (sz >= 0 ? 1 : -1) * step;
            }
          }
          sRoot.pos[0] = Math.max(-10.5, Math.min(10.5, nx));
          sRoot.pos[1] = -0.04;
          sRoot.pos[2] = Math.max(-12.6, Math.min(28.5, nz));
          const targetYaw = Math.atan2(sRoot.pos[0] - sx || dx, sRoot.pos[2] - sz || dz);
          let diff = targetYaw - sRoot.rot[1];
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          sRoot.rot[1] += diff * Math.min(1, clDt * 6.5);
        }

        state.scarecrowActor.update(clDt, { mode: sc.mode });

        if (playerOutYard && dToPl < 1.2 && Math.abs(py) < 1.5 && sc.attackCooldown <= 0) {
          sc.attackCooldown = 2.8;
          if (global.SoundEngine.playMonsterSound) global.SoundEngine.playMonsterSound('bite');
          callbacks.onMonsterHit && callbacks.onMonsterHit();
        }
      }
    }

    function dropHeldCan() {
      if (!state.heldCan.hasCan) return;
      state.heldCan.hasCan = false;
      state.heldCan.fuel = 0;
      for (let i = 0; i < restingCans.length; i++) {
        if (!restingCans[i].node.visible) {
          setTreeVisible(restingCans[i].node, true);
          break;
        }
      }
      callbacks.onInventoryChanged && callbacks.onInventoryChanged();
    }

    function unlockAllDev() {
      state.keyFound = true;
      state.gateUnlocked = true;
      state.gateOpen = true;
      hgpDoorsOpen = true;
      state.elevatorParts.gear1 = true;
      state.elevatorParts.gear2 = true;
      state.elevatorParts.spring = true;
      state.elevatorParts.wiring = true;
      Object.keys(elevatorPartNodes).forEach((k) => {
        if (elevatorPartNodes[k]) setTreeVisible(elevatorPartNodes[k], false);
      });
      state.energy = state.maxEnergy;
      state.fuel = 100;
      state.powerOn = true;
      state.hospitalFuel = 100;
      state.hospitalPowerOn = true;
      state.heldCan.hasCan = true;
      state.heldCan.fuel = 100;
      callbacks.onPowerChange && callbacks.onPowerChange(true);
      callbacks.onInventoryChanged && callbacks.onInventoryChanged();
    }

    function setGuardTalking(on) {
      guardTalking = !!on;
    }

    return {
      state,
      update,
      getSupportY,
      refuelGenerator: pourIntoGenerator,
      dropHeldCan,
      triggerSoundEvent,
      waterScarecrow,
      advanceDay,
      setScarecrowPhase,
      unlockAllDev,
      setGuardTalking
    };
  }

  global.ExteriorBuilder = { buildCena2 };
})(window);
