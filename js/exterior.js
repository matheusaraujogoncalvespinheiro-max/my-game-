/* js/exterior.js — Enclosed Exterior Perimeter Corridor, 3D Power Generator Engine & Live Fuel Gauge Panel */
(function (global) {
  'use strict';

  function buildCena2(engine, callbacks) {
    const state = {
      fuel: 78.0,          // Gasoline percentage (0..100). Power cuts out immediately at 0%!
      fuelDrainRate: 0.72, // ~0.72%/sec (~108s from 78% to 0%, easy to feel tension and refuel!)
      powerOn: true,
      lowFuelWarned: false,
      critFuelWarned: false,
      corridorLights: [],
      areas: [
        { id: 'porch',      name: 'Varanda / Entrada',       x1: -2.4, x2: 2.4,  z1: 5.2,   z2: 8.8,  spawn: [0, 0, 6.9, Math.PI] },
        { id: 'generator',  name: 'Corredor do Motor',       x1: -6.5, x2: -2.0, z1: 3.8,   z2: 8.8,  spawn: [-3.4, 0, 6.2, 0.2] },
        { id: 'west_corr',  name: 'Corredor Lateral Oeste',  x1: -9.6, x2: -7.0, z1: -12.4, z2: 8.8,  spawn: [-8.4, 0, -2.0, 0] },
        { id: 'north_corr', name: 'Corredor dos Fundos',     x1: -9.6, x2: 9.0,  z1: -12.4, z2: -9.8, spawn: [0, 0, -11.2, Math.PI * 0.5] },
        { id: 'east_corr',  name: 'Corredor Lateral Leste',  x1: 6.4,  x2: 9.0,  z1: -12.4, z2: 8.8,  spawn: [7.8, 0, 0.5, Math.PI] }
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

    // =========================================================================
    // 1. ENCLOSED CONCRETE PERIMETER CORRIDOR FLOOR & OUTER WALLS AROUND HOUSE
    //    (Cleanly split around the real house footprint & basement — ZERO interior clipping!)
    // =========================================================================
    const FY = -0.14; // Top floor surface at -0.06, cleanly below interior wooden floors (0.00)
    // South front corridor floor (z = 6.2 -> 9.0, x = -9.8 -> +9.2)
    wBox(-0.3, FY, 7.6, 19.0, 0.16, 2.8, 'concrete', { uvScale: [10, 2] });
    // Generator Bay & Bathroom-South corridor alcove (x = -7.2 -> -2.0, z = 3.8 -> 6.2)
    wBox(-4.6, FY, 5.0, 5.2, 0.16, 2.4, 'concrete', { uvScale: [3, 2] });
    // West corridor floor (x = -9.8 -> -7.2, z = -12.6 -> 6.2)
    wBox(-8.5, FY, -3.2, 2.6, 0.16, 18.8, 'concrete', { uvScale: [2, 10] });
    // East corridor floor (x = +6.6 -> +9.2, z = -12.6 -> 6.2)
    wBox(7.9, FY, -3.2, 2.6, 0.16, 18.8, 'concrete', { uvScale: [2, 10] });
    // North rear corridor floor (z = -12.6 -> -10.0, x = -9.8 -> +9.2)
    wBox(-0.3, FY, -11.3, 19.0, 0.16, 2.6, 'concrete', { uvScale: [10, 2] });
    // Small exterior concrete notch fills matching L-shaped house perimeter
    wBox(-6.4, FY, 1.8, 1.6, 0.16, 4.0, 'concrete', { uvScale: [1, 2] });
    wBox(-5.0, FY, -7.5, 4.4, 0.16, 5.0, 'concrete', { uvScale: [2, 2] });
    wBox( 4.7, FY, -7.5, 3.8, 0.16, 5.0, 'concrete', { uvScale: [2, 2] });
    wBox( 5.9, FY,  4.7, 1.4, 0.16, 3.0, 'concrete', { uvScale: [1, 2] });

    // Outer Perimeter Masonry Corridor Walls (enclosing ONLY a sleek ~2.5m service corridor around the house!)
    const wallH = 3.55;
    // South perimeter wall (z = 8.95)
    wBox(-0.3, wallH * 0.5 - 0.06, 8.95, 19.2, wallH, 0.32, 'houseStoneBase', { uvScale: [10, 2], collide: true });
    wBox(-0.3, wallH - 0.02, 8.95, 19.3, 0.14, 0.44, 'concrete');
    // West perimeter wall (x = -9.75)
    wBox(-9.75, wallH * 0.5 - 0.06, -1.8, 0.32, wallH, 21.8, 'houseStoneBase', { uvScale: [11, 2], collide: true });
    wBox(-9.75, wallH - 0.02, -1.8, 0.44, 0.14, 21.9, 'concrete');
    // East perimeter wall (x = +9.15)
    wBox(9.15, wallH * 0.5 - 0.06, -1.8, 0.32, wallH, 21.8, 'houseStoneBase', { uvScale: [11, 2], collide: true });
    wBox(9.15, wallH - 0.02, -1.8, 0.44, 0.14, 21.9, 'concrete');
    // North perimeter wall (z = -12.55)
    wBox(-0.3, wallH * 0.5 - 0.06, -12.55, 19.2, wallH, 0.32, 'houseStoneBase', { uvScale: [10, 2], collide: true });
    wBox(-0.3, wallH - 0.02, -12.55, 19.3, 0.14, 0.44, 'concrete');

    // Architectural Concrete Pilasters along the perimeter corridor walls for rich 3D depth
    for (let px = -8.2; px <= 7.8; px += 3.2) {
      wBox(px, wallH * 0.5 - 0.06, 8.76, 0.28, wallH, 0.16, 'concrete', { color: [0.78, 0.82, 0.80] });
      wBox(px, wallH * 0.5 - 0.06, -12.36, 0.28, wallH, 0.16, 'concrete', { color: [0.78, 0.82, 0.80] });
    }
    for (let pz = -10.0; pz <= 6.8; pz += 3.35) {
      wBox(-9.56, wallH * 0.5 - 0.06, pz, 0.16, wallH, 0.28, 'concrete', { color: [0.78, 0.82, 0.80] });
      wBox( 8.96, wallH * 0.5 - 0.06, pz, 0.16, wallH, 0.28, 'concrete', { color: [0.78, 0.82, 0.80] });
    }

    // Industrial Conduit Pipes running neatly along the upper perimeter corridor walls
    engine.addNode({ pos: [-0.3, 2.75, 8.76], rot: [0, 0, Math.PI * 0.5], mesh: engine.cylinder(0.026, 0.026, 18.8, 10), tex: 'metal', color: [0.42, 0.46, 0.44] });
    engine.addNode({ pos: [-9.56, 2.75, -1.8], rot: [Math.PI * 0.5, 0, 0], mesh: engine.cylinder(0.026, 0.026, 21.4, 10), tex: 'metal', color: [0.42, 0.46, 0.44] });
    engine.addNode({ pos: [ 8.96, 2.75, -1.8], rot: [Math.PI * 0.5, 0, 0], mesh: engine.cylinder(0.026, 0.026, 21.4, 10), tex: 'metal', color: [0.42, 0.46, 0.44] });

    // Helper: Caged Industrial Wall Bulkhead Lamp (turns off during power blackout!)
    function addCorridorLamp(x, y, z, lightPos, color, range) {
      wBox(x, y, z, 0.18, 0.24, 0.12, 'metal', { color: [0.28, 0.32, 0.30] });
      const bulb = wBox(x + (lightPos[0] - x) * 0.18, y, z + (lightPos[2] - z) * 0.18, 0.12, 0.16, 0.10, 'lampGlow', {
        color,
        emissive: 0.90
      });
      const light = engine.addLight(lightPos, color, range, true);
      state.corridorLights.push({ bulb, light, baseEmissive: 0.90 });
    }
    addCorridorLamp(-3.8, 2.55, 3.86, [-3.8, 2.35, 4.45], [0.95, 0.90, 0.68], 8.5); // Generator bay work light
    addCorridorLamp( 0.0, 2.40, 8.74, [ 0.0, 2.25, 8.10], [0.68, 0.92, 0.74], 7.5); // Front corridor light
    addCorridorLamp(-9.54, 2.40, -2.0, [-8.8, 2.25, -2.0], [0.72, 0.88, 0.72], 8.0); // West corridor light
    addCorridorLamp( 8.94, 2.40, -1.5, [ 8.2, 2.25, -1.5], [0.72, 0.88, 0.72], 8.0); // East corridor light
    addCorridorLamp( 0.0, 2.40, -12.34, [0.0, 2.25, -11.6], [0.72, 0.88, 0.72], 8.0); // North rear corridor light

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
          emissive: 0.22,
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

    // Hallway West Exposed Wall (REAL see-through window!)
    cladWall('x', -2.01, 3.70, 5.22, EH, [{ from: 3.20, to: 4.40, bottom: 0.85, top: 2.22 }]);
    buildExteriorWindow({ x: -2.02, y: 1.535, z: 3.80, axis: 'x', dir: -1, w: 1.18, h: 1.38, seeThrough: true });

    // Bathroom South Wall (Generator Bay Backdrop!) & West Wall
    cladWall('z', 3.81, -5.62, -1.98, EH, []);
    wBox(-3.80, 0.16, 3.83, 3.68, 0.42, 0.08, 'houseStoneBase', { uvScale: [3, 1] });
    cladWall('x', -5.61, 0.0, 3.82, EH, []);
    wBox(-5.63, 0.16, 1.91, 0.08, 0.42, 3.84, 'houseStoneBase', { uvScale: [3, 1] });
    buildExteriorWindow({ x: -5.62, y: 1.70, z: 2.80, axis: 'x', dir: -1, w: 0.92, h: 1.14, label: 'Janela do Banheiro (Cortina preta fechada)' });

    // Living Room, Bedroom, Office, Kitchen & Storage Exterior Cladding + Closed-Curtain Windows
    cladWall('z', -0.19, -7.22, -5.58, EH, []);
    cladWall('x', -7.21, -5.02, -0.18, EH, []);
    wBox(-7.23, 0.16, -2.60, 0.08, 0.42, 4.86, 'houseStoneBase', { uvScale: [3, 1] });
    buildExteriorWindow({ x: -7.22, y: 1.54, z: -2.60, axis: 'x', dir: -1, w: 1.76, h: 1.48, label: 'Janela da Sala (Cortina preta fechada)' });
    cladWall('z', -5.01, -7.22, -2.78, EH, []);

    cladWall('x', -2.81, -10.02, -5.00, EH, []);
    cladWall('z', -10.01, -2.82, 2.82, EH, []);
    wBox(0, 0.16, -10.03, 5.66, 0.42, 0.08, 'houseStoneBase', { uvScale: [4, 1] });
    buildExteriorWindow({ x: -1.35, y: 1.56, z: -10.02, axis: 'z', dir: -1, w: 1.18, h: 1.38, label: 'Janela do Quarto (Cortina preta fechada)' });
    buildExteriorWindow({ x:  1.35, y: 1.56, z: -10.02, axis: 'z', dir: -1, w: 1.18, h: 1.38, label: 'Janela do Quarto (Cortina preta fechada)' });
    cladWall('x', 2.81, -10.02, -5.00, EH, []);

    cladWall('z', -5.01, 2.78, 6.62, EH, []);
    cladWall('x', 6.61, -5.02, 3.22, EH, []);
    wBox(6.63, 0.16, -0.90, 0.08, 0.42, 8.26, 'houseStoneBase', { uvScale: [5, 1] });
    buildExteriorWindow({ x: 6.62, y: 1.56, z: -2.90, axis: 'x', dir: 1, w: 1.28, h: 1.38, label: 'Janela do Escritório (Cortina preta fechada)' });
    buildExteriorWindow({ x: 6.62, y: 1.60, z:  1.65, axis: 'x', dir: 1, w: 1.18, h: 1.30, label: 'Janela da Cozinha (Cortina preta fechada)' });
    cladWall('z', 3.21, 5.18, 6.62, EH, []);

    cladWall('z', 6.21, 1.98, 5.22, EH, []);
    wBox(3.60, 0.16, 6.23, 3.28, 0.42, 0.08, 'houseStoneBase', { uvScale: [3, 1] });
    buildExteriorWindow({ x: 3.60, y: 1.66, z: 6.22, axis: 'z', dir: 1, w: 1.12, h: 1.24, label: 'Janela da Despensa (Cortina preta fechada)' });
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
    wBox(roofCX, ridgeY + 0.08, mainZC, roofW + 0.1, 0.22, 0.28, 'doorTrim', { color: [0.68, 0.48, 0.36] });
    wBox(roofCX, eaveY - 0.02, mainZC + halfSpanZ + 0.22, roofW, 0.16, 0.08, 'doorTrim', { color: [0.76, 0.70, 0.64] });
    wBox(roofCX, eaveY - 0.04, mainZC + halfSpanZ + 0.28, roofW + 0.04, 0.09, 0.09, 'metal', { color: [0.36, 0.40, 0.38] });
    const gableH = ridgeY - 3.08;
    const westGable = engine.customMesh([0, 0, -halfSpanZ, 0, 0, halfSpanZ, 0, gableH, 0], [-1, 0, 0, -1, 0, 0, -1, 0, 0], [0, 1, 3, 1, 1.5, 0], [0, 1, 2], [-0.05, 0, -halfSpanZ], [0.05, gableH, halfSpanZ]);
    const eastGable = engine.customMesh([0, 0, halfSpanZ, 0, 0, -halfSpanZ, 0, gableH, 0], [1, 0, 0, 1, 0, 0, 1, 0, 0], [0, 1, 3, 1, 1.5, 0], [0, 1, 2], [-0.05, 0, -halfSpanZ], [0.05, gableH, halfSpanZ]);
    engine.addNode({ pos: [roofCX - roofW * 0.48, 3.08, mainZC], mesh: westGable, tex: 'houseExteriorWall' });
    engine.addNode({ pos: [roofCX + roofW * 0.48, 3.08, mainZC], mesh: eastGable, tex: 'houseExteriorWall' });
    wBox(-3.6, 5.25, -3.2, 0.82, 1.85, 0.82, 'houseStoneBase', { color: [0.78, 0.74, 0.70] });
    wBox(-3.6, 6.22, -3.2, 0.96, 0.12, 0.96, 'concrete', { color: [0.65, 0.68, 0.66] });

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
    // Porch hanging lantern (controlled by house generator power!)
    wBox(0, 2.66, 6.22, 0.03, 0.22, 0.03, 'metal');
    wBox(0, 2.52, 6.22, 0.20, 0.06, 0.20, 'metal', { color: [0.22, 0.24, 0.22] });
    const porchLanternBulb = wBox(0, 2.40, 6.22, 0.14, 0.16, 0.14, 'lampGlow', { color: [0.92, 1.0, 0.82], emissive: 0.92 });
    const porchLanternLight = engine.addLight([0, 2.28, 6.32], [0.68, 0.92, 0.72], 8.2, true);
    state.corridorLights.push({ bulb: porchLanternBulb, light: porchLanternLight, baseEmissive: 0.92 });

    // =========================================================================
    // 3. 3D INDUSTRIAL POWER GENERATOR ENGINE + LIVE FUEL GAUGE PANEL + JERRYCANS
    //    (Located in the illuminated concrete alcove right beside the porch at x = -3.95, z = 4.65!)
    // =========================================================================
    const genRoot = engine.addNode({ pos: [-3.95, -0.06, 4.65] });
    const genVibeRoot = engine.addNode({ pos: [0, 0, 0] }, genRoot);

    function refuelGenerator() {
      const wasDead = !state.powerOn || state.fuel <= 0.01;
      if (state.fuel >= 99.5 && state.powerOn) {
        callbacks.onSubtitle && callbacks.onSubtitle('⛽ O tanque de gasolina do motor gerador já está cheio (100%)!');
        return;
      }
      state.fuel = Math.min(100, state.fuel + 55);
      state.lowFuelWarned = false;
      state.critFuelWarned = false;
      if (global.SoundEngine.playGeneratorRefuel) {
        global.SoundEngine.playGeneratorRefuel(wasDead);
      }
      if (wasDead) {
        state.powerOn = true;
        applyPowerState(true);
        callbacks.onPowerChange && callbacks.onPowerChange(true);
        callbacks.onSubtitle && callbacks.onSubtitle(`⚡ Você abasteceu o motor (${Math.round(state.fuel)}%)! A energia da casa voltou!`);
      } else {
        callbacks.onSubtitle && callbacks.onSubtitle(`⛽ Você abasteceu o motor gerador. Gasolina atual: ${Math.round(state.fuel)}%.`);
      }
      redrawFuelPanel(true);
    }

    const genInteract = {
      getLabel: () => state.powerOn
        ? `⛽ Abastecer Motor Gerador (Gasolina: ${Math.round(state.fuel)}%)`
        : '⚡ Motor sem Gasolina! Abastecer p/ Religar Energia',
      onInteract: refuelGenerator
    };

    // Concrete generator pad & safety yellow curb border
    wBox(0, 0.05, 0, 1.56, 0.10, 1.02, 'concrete', { color: [0.68, 0.72, 0.70], parent: genRoot });
    wBox(0, 0.105, 0.50, 1.58, 0.03, 0.05, 'brassPolished', { color: [1.0, 0.85, 0.18], parent: genRoot });

    // Heavy steel vibration-mount skid frame + protective tubular cage
    wBox(0, 0.15, 0, 1.24, 0.08, 0.74, 'metal', { color: [0.18, 0.20, 0.22], parent: genRoot });
    [[-0.58, -0.34], [0.58, -0.34], [-0.58, 0.34], [0.58, 0.34]].forEach(([cx, cz]) => {
      engine.addNode({ pos: [cx, 0.52, cz], mesh: engine.cylinder(0.022, 0.022, 0.72, 10), tex: 'metal', color: [0.22, 0.24, 0.26] }, genRoot);
    });
    wBox(0, 0.88, -0.34, 1.20, 0.04, 0.04, 'metal', { color: [0.22, 0.24, 0.26], parent: genRoot });
    wBox(0, 0.88,  0.34, 1.20, 0.04, 0.04, 'metal', { color: [0.22, 0.24, 0.26], parent: genRoot });
    wBox(-0.58, 0.88, 0, 0.04, 0.04, 0.72, 'metal', { color: [0.22, 0.24, 0.26], parent: genRoot });
    wBox( 0.58, 0.88, 0, 0.04, 0.04, 0.72, 'metal', { color: [0.22, 0.24, 0.26], parent: genRoot });

    // Vibrating Engine Assembly: Crankcase + Finned Cylinder Block + Alternator Drum + Spinning Flywheel!
    wBox(-0.16, 0.44, 0, 0.52, 0.44, 0.44, 'metal', { color: [0.28, 0.32, 0.34], parent: genVibeRoot, interactable: genInteract });
    // Alternator stator drum (industrial blue-steel cylinder)
    engine.addNode({ pos: [0.28, 0.44, 0], rot: [0, 0, Math.PI * 0.5], mesh: engine.cylinder(0.21, 0.21, 0.42, 20), tex: 'metal', color: [0.24, 0.38, 0.48], interactable: genInteract }, genVibeRoot);
    // Spinning 3D Cooling Fan / Flywheel on left side of engine!
    const genFlywheel = engine.addNode({ pos: [-0.45, 0.44, 0] }, genVibeRoot);
    engine.addNode({ pos: [0, 0, 0], rot: [0, 0, Math.PI * 0.5], mesh: engine.cylinder(0.17, 0.17, 0.05, 18), tex: 'chromePolished', color: [0.75, 0.80, 0.80] }, genFlywheel);
    wBox(-0.025, 0, 0, 0.03, 0.31, 0.05, 'brassPolished', { color: [0.95, 0.75, 0.15], parent: genFlywheel });
    wBox(-0.025, 0, 0, 0.03, 0.05, 0.31, 'brassPolished', { color: [0.95, 0.75, 0.15], parent: genFlywheel });

    // Industrial Red Steel Top Gasoline Tank + Chrome Fuel Cap!
    wBox(-0.04, 0.78, 0, 0.86, 0.22, 0.48, 'clothesFabric', { color: [0.72, 0.14, 0.12], parent: genVibeRoot, interactable: genInteract });
    engine.addNode({ pos: [-0.28, 0.91, 0.06], mesh: engine.cylinder(0.042, 0.046, 0.04, 14), tex: 'chromePolished', interactable: genInteract }, genVibeRoot);

    // Exhaust Muffler & Vertical Pipe
    engine.addNode({ pos: [-0.36, 0.74, -0.26], mesh: engine.cylinder(0.055, 0.055, 0.28, 14), tex: 'metal', color: [0.24, 0.22, 0.20] }, genVibeRoot);
    engine.addNode({ pos: [-0.36, 1.08, -0.26], mesh: engine.cylinder(0.024, 0.024, 0.44, 12), tex: 'metal', color: [0.32, 0.30, 0.28] }, genVibeRoot);

    // Heavy Insulated Power Conduit Cables running from Generator into House Electrical Breaker Box (z = 3.85)!
    engine.addNode({ pos: [0.46, 0.42, -0.40], rot: [Math.PI * 0.5, 0, 0], mesh: engine.cylinder(0.028, 0.028, 0.82, 10), tex: 'metal', color: [0.10, 0.11, 0.12] }, genRoot);
    engine.addNode({ pos: [0.46, 0.88, -0.78], mesh: engine.cylinder(0.028, 0.028, 0.96, 10), tex: 'metal', color: [0.10, 0.11, 0.12] }, genRoot);
    wBox(-3.48, 1.46, 3.88, 0.44, 0.56, 0.16, 'metal', { color: [0.32, 0.36, 0.35] }); // Main breaker box on house wall

    // Red 3D Gasoline Jerrycans sitting beside the generator (clickable to refuel!)
    [[-5.05, 4.48, 0.18], [-5.28, 4.82, -0.24]].forEach(([jx, jz, jrot]) => {
      const jc = engine.addNode({ pos: [jx, -0.06, jz], rot: [0, jrot, 0] });
      wBox(0, 0.22, 0, 0.26, 0.42, 0.16, 'clothesFabric', { color: [0.78, 0.13, 0.11], parent: jc, interactable: genInteract });
      wBox(0, 0.46, 0, 0.18, 0.04, 0.04, 'clothesFabric', { color: [0.78, 0.13, 0.11], parent: jc }); // carry handle
      engine.addNode({ pos: [0.07, 0.46, 0], rot: [0, 0, -0.35], mesh: engine.cylinder(0.018, 0.024, 0.08, 10), tex: 'brassPolished', color: [0.95, 0.82, 0.22] }, jc);
    });

    engine.addCollider(-4.72, -3.18, 4.10, 5.18, { minY: 0, maxY: 1.2, active: true });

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
    if (pCanvas) { pCanvas.width = 256; pCanvas.height = 256; }
    const pCtx = pCanvas && pCanvas.getContext ? pCanvas.getContext('2d') : null;
    let lastDrawnFuel = -999;

    function redrawFuelPanel(force = false) {
      const rounded = Math.round(state.fuel);
      if (!force && rounded === lastDrawnFuel) return;
      lastDrawnFuel = rounded;
      if (!pCtx || !pCanvas) return;

      const w = 256, h = 256;
      const pct = Math.max(0, Math.min(100, state.fuel));
      const isOff = pct <= 0.1;
      const isLow = pct > 0.1 && pct <= 22;
      const accent = isOff ? '#ff3b30' : (isLow ? '#ffaa2b' : '#45f59c');

      pCtx.fillStyle = '#09110e';
      pCtx.fillRect(0, 0, w, h);
      pCtx.strokeStyle = accent;
      pCtx.lineWidth = 6;
      pCtx.strokeRect(6, 6, w - 12, h - 12);

      // Header
      pCtx.fillStyle = '#d6f5e6';
      pCtx.font = 'bold 16px monospace';
      pCtx.fillText('MOTOR GERADOR', 52, 32);
      pCtx.fillStyle = accent;
      pCtx.font = 'bold 13px monospace';
      pCtx.fillText(isOff ? 'SEM ENERGIA!' : (isLow ? 'GASOLINA BAIXA!' : 'ENERGIA ATIVA'), isOff ? 74 : 64, 52);

      // Analog semicircular fuel dial + rotating needle
      const cx = w * 0.5, cy = 128, r = 56;
      pCtx.strokeStyle = '#253a32';
      pCtx.lineWidth = 10;
      pCtx.beginPath();
      pCtx.arc(cx, cy, r, Math.PI, Math.PI * 2);
      pCtx.stroke();

      // Colored active arc
      pCtx.strokeStyle = accent;
      pCtx.lineWidth = 10;
      pCtx.beginPath();
      pCtx.arc(cx, cy, r, Math.PI, Math.PI + (pct / 100) * Math.PI);
      pCtx.stroke();

      // E / F labels
      pCtx.fillStyle = '#ff5247'; pCtx.font = 'bold 14px monospace'; pCtx.fillText('E', cx - r - 18, cy + 4);
      pCtx.fillStyle = '#45f59c'; pCtx.fillText('F', cx + r + 8, cy + 4);

      // Needle
      const ang = Math.PI + (pct / 100) * Math.PI;
      pCtx.strokeStyle = '#ffffff';
      pCtx.lineWidth = 3.5;
      pCtx.beginPath();
      pCtx.moveTo(cx, cy);
      pCtx.lineTo(cx + Math.cos(ang) * (r - 6), cy + Math.sin(ang) * (r - 6));
      pCtx.stroke();
      pCtx.fillStyle = accent;
      pCtx.beginPath(); pCtx.arc(cx, cy, 7, 0, Math.PI * 2); pCtx.fill();

      // Big crisp digital percentage readout
      pCtx.fillStyle = accent;
      pCtx.font = 'bold 34px monospace';
      const txt = `${rounded}%`;
      pCtx.fillText(txt, cx - (txt.length * 10), 174);

      // Segmented bar at bottom
      const segs = 10;
      const litSegs = Math.ceil((pct / 100) * segs);
      for (let i = 0; i < segs; i++) {
        pCtx.fillStyle = i < litSegs ? accent : '#1a2722';
        pCtx.fillRect(24 + i * 21, 196, 17, 22);
      }

      pCtx.fillStyle = '#8ec2ad';
      pCtx.font = '11px monospace';
      pCtx.fillText('[E] ABASTECER GASOLINA', 48, 238);

      panelGl.bindTexture(panelGl.TEXTURE_2D, panelTex);
      panelGl.texImage2D(panelGl.TEXTURE_2D, 0, panelGl.RGBA, panelGl.RGBA, panelGl.UNSIGNED_BYTE, pCanvas);
    }

    // 3D Control Cabinet + Live Screen + Top Status Beacon Light mounted right beside Generator on wall z = 3.86!
    wBox(-2.68, 1.48, 3.88, 0.72, 0.76, 0.14, 'metal', { color: [0.22, 0.26, 0.25] });
    wBox(-2.68, 1.48, 3.96, 0.60, 0.60, 0.02, 'generatorPanel', {
      stretchUV: true,
      emissive: 0.85,
      interactable: genInteract
    });
    const beaconBulb = engine.addNode({
      pos: [-2.68, 1.92, 3.89],
      mesh: engine.cylinder(0.045, 0.052, 0.10, 14),
      tex: 'lampGlow',
      color: [0.30, 1.0, 0.58],
      emissive: 0.95
    });
    const beaconLight = engine.addLight([-2.68, 1.95, 4.18], [0.25, 0.95, 0.55], 3.2, true);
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

    // Updater: Fuel Drain, Engine Vibration/Flywheel, Power Outage Trigger, Live Gauge & Rigged Visitor Animation
    let timeAcc = 0;
    function update(dt) {
      timeAcc += dt;

      if (state.powerOn && state.fuel > 0) {
        state.fuel = Math.max(0, state.fuel - state.fuelDrainRate * dt);
        redrawFuelPanel(false);

        // Low fuel warnings
        if (!state.lowFuelWarned && state.fuel <= 22 && state.fuel > 10) {
          state.lowFuelWarned = true;
          callbacks.onSubtitle && callbacks.onSubtitle('⚠ Gasolina do motor gerador abaixo de 22%! Vá ao corredor externo abastecer.');
        }
        if (!state.critFuelWarned && state.fuel <= 8 && state.fuel > 0) {
          state.critFuelWarned = true;
          callbacks.onSubtitle && callbacks.onSubtitle('🚨 CRÍTICO: Motor quase sem gasolina! A energia da casa vai cair!');
        }

        // Physical engine flywheel spin & realistic vibration chug (sputters below 12%)
        const sputter = state.fuel < 12 ? (0.45 + 0.55 * Math.abs(Math.sin(timeAcc * 14))) : 1.0;
        genFlywheel.rot[0] += dt * 16.0 * sputter;
        genVibeRoot.pos[1] = Math.sin(timeAcc * 58) * 0.0045 * sputter;
        genVibeRoot.pos[0] = Math.cos(timeAcc * 47) * 0.0025 * sputter;

        // Beacon pulse amber when low fuel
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

        // Distance-attenuated continuous generator engine sound
        if (global.SoundEngine.setGeneratorSound) {
          const d = Math.hypot(engine.player.x - (-3.95), engine.player.z - 4.65);
          const vol = Math.max(0.025, 0.28 * Math.max(0, 1 - d / 16.5)) * sputter;
          global.SoundEngine.setGeneratorSound(true, vol);
        }

        // BLACKOUT! Gasoline just hit 0%!
        if (state.fuel <= 0) {
          state.fuel = 0;
          state.powerOn = false;
          genVibeRoot.pos[0] = 0;
          genVibeRoot.pos[1] = 0;
          applyPowerState(false);
          redrawFuelPanel(true);
          if (global.SoundEngine.setGeneratorSound) global.SoundEngine.setGeneratorSound(false);
          if (global.SoundEngine.playPowerOutage) global.SoundEngine.playPowerOutage();
          callbacks.onPowerChange && callbacks.onPowerChange(false);
          callbacks.onSubtitle && callbacks.onSubtitle('⚡ A GASOLINA ACABOU! A energia da casa caiu! Saia pelo corredor externo e abasteça o motor gerador!');
        }
      } else {
        // Power is OUT: eerie pulsing red emergency LED on panel
        const redPulse = 0.45 + 0.55 * Math.abs(Math.sin(timeAcc * 3.5));
        beaconBulb.color = [1.0, 0.18, 0.15];
        beaconBulb.emissive = redPulse;
        beaconLight.range = 2.6 * redPulse;
      }

      // Live skeletal idle animation on Porch Visitor when present!
      if (visitorChar && porchVisitor.visible) {
        visitorChar.update(dt, { mode: 'idle', npcIdle: true });
      }
    }

    return { state, update, refuelGenerator };
  }

  global.ExteriorBuilder = { buildCena2 };
})(window);
