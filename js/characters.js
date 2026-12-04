/* js/characters.js — Sculpted Anatomical 15-Bone Skeletal 3D Human Characters
 * Realistic 3D faces (contoured jawline/cheekbones/nose/lips/orbital eye sockets/irises/eyelids/brows),
 * layered curved 3D hair, tailored contoured jackets/lab coats, sculpted limbs, hands & sneakers.
 */
(function (global) {
  'use strict';

  const PRESETS = [
    {
      id: 'lucas',
      name: 'Lucas (Sobrevivente)',
      skin: [0.92, 0.78, 0.67],
      lipColor: [0.68, 0.42, 0.39],
      irisColor: [0.28, 0.22, 0.14],
      hairColor: [0.16, 0.11, 0.08],
      hairStyle: 'swept',
      jacketColor: [0.22, 0.31, 0.28],
      lapelColor: [0.16, 0.23, 0.21],
      shirtColor: [0.90, 0.90, 0.86],
      pantsColor: [0.17, 0.22, 0.32],
      shoeColor: [0.16, 0.17, 0.19],
      coatLong: false,
      accessory: 'none'
    },
    {
      id: 'elena',
      name: 'Elena (Médica HGP)',
      skin: [0.94, 0.81, 0.72],
      lipColor: [0.74, 0.38, 0.38],
      irisColor: [0.18, 0.36, 0.26],
      hairColor: [0.13, 0.10, 0.09],
      hairStyle: 'ponytail',
      jacketColor: [0.90, 0.94, 0.95],
      lapelColor: [0.80, 0.86, 0.88],
      shirtColor: [0.18, 0.54, 0.52],
      pantsColor: [0.16, 0.24, 0.29],
      shoeColor: [0.20, 0.22, 0.24],
      coatLong: true,
      accessory: 'stethoscope'
    },
    {
      id: 'rafael',
      name: 'Rafael (Técnico)',
      skin: [0.81, 0.64, 0.52],
      lipColor: [0.58, 0.35, 0.32],
      irisColor: [0.20, 0.14, 0.10],
      hairColor: [0.11, 0.09, 0.08],
      hairStyle: 'cap',
      jacketColor: [0.18, 0.24, 0.36],
      lapelColor: [0.82, 0.66, 0.26],
      shirtColor: [0.32, 0.36, 0.40],
      pantsColor: [0.21, 0.21, 0.19],
      shoeColor: [0.28, 0.19, 0.12],
      coatLong: false,
      accessory: 'cap'
    },
    {
      id: 'maya',
      name: 'Maya (Exploradora)',
      skin: [0.88, 0.73, 0.63],
      lipColor: [0.70, 0.34, 0.35],
      irisColor: [0.32, 0.24, 0.15],
      hairColor: [0.24, 0.11, 0.09],
      hairStyle: 'bob',
      jacketColor: [0.48, 0.15, 0.20],
      lapelColor: [0.34, 0.10, 0.14],
      shirtColor: [0.16, 0.17, 0.20],
      pantsColor: [0.14, 0.15, 0.18],
      shoeColor: [0.22, 0.15, 0.12],
      coatLong: true,
      accessory: 'scarf'
    }
  ];

  function computeSmoothNormals(pos, idx) {
    const nrm = new Float32Array(pos.length);
    for (let t = 0; t < idx.length; t += 3) {
      const i0 = idx[t], i1 = idx[t + 1], i2 = idx[t + 2];
      const ax = pos[i1 * 3] - pos[i0 * 3], ay = pos[i1 * 3 + 1] - pos[i0 * 3 + 1], az = pos[i1 * 3 + 2] - pos[i0 * 3 + 2];
      const bx = pos[i2 * 3] - pos[i0 * 3], by = pos[i2 * 3 + 1] - pos[i0 * 3 + 1], bz = pos[i2 * 3 + 2] - pos[i0 * 3 + 2];
      const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      nrm[i0 * 3] += nx; nrm[i0 * 3 + 1] += ny; nrm[i0 * 3 + 2] += nz;
      nrm[i1 * 3] += nx; nrm[i1 * 3 + 1] += ny; nrm[i1 * 3 + 2] += nz;
      nrm[i2 * 3] += nx; nrm[i2 * 3 + 1] += ny; nrm[i2 * 3 + 2] += nz;
    }
    for (let i = 0; i < nrm.length; i += 3) {
      const l = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) || 1;
      nrm[i] /= l; nrm[i + 1] /= l; nrm[i + 2] /= l;
    }
    return nrm;
  }

  function makeMeshFromGrid(rings, uSegs, evalPt) {
    const pos = [], uv = [], col = [], idx = [];
    let minX = 9, maxX = -9, minY = 9, maxY = -9, minZ = 9, maxZ = -9;
    for (let r = 0; r <= rings; r++) {
      const v = r / rings;
      for (let s = 0; s <= uSegs; s++) {
        const u = s / uSegs;
        const p = evalPt(u, v);
        pos.push(p[0], p[1], p[2]);
        uv.push(u, v);
        col.push(p[3] !== undefined ? p[3] : 1, p[4] !== undefined ? p[4] : 1, p[5] !== undefined ? p[5] : 1);
        if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
        if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1];
        if (p[2] < minZ) minZ = p[2]; if (p[2] > maxZ) maxZ = p[2];
      }
    }
    const stride = uSegs + 1;
    for (let r = 0; r < rings; r++) {
      for (let s = 0; s < uSegs; s++) {
        const a = r * stride + s, b = a + 1, c = a + stride, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    const posF = new Float32Array(pos);
    const idxU = new Uint16Array(idx);
    const nrmF = computeSmoothNormals(posF, idxU);
    return { pos: posF, nrm: nrmF, uv: new Float32Array(uv), col: new Float32Array(col), idx: idxU, min: [minX, minY, minZ], max: [maxX, maxY, maxZ] };
  }

  // Sculpted 3D Human Head (brow overhang, orbital sockets, cheekbones, tapered jaw & chin, sculpted nasal bridge!)
  function buildHumanHeadMesh(engine) {
    const g = makeMeshFromGrid(24, 32, (u, v) => {
      const phi = v * Math.PI; // 0 = chin bottom (y=0), PI = crown top (y=0.245)
      const th = u * Math.PI * 2; // 0 = +Z back, PI = -Z face!
      const sp = Math.sin(phi), cp = Math.cos(phi);
      const y = 0.122 - cp * 0.122; // 0 .. 0.244

      // Anatomical skull width (X) & depth (Z): wider at temples, narrower tapered jaw/chin
      const jawTaper = y < 0.115 ? (0.52 + 0.48 * Math.pow(y / 0.115, 0.72)) : 1.0;
      const crownTaper = y > 0.18 ? (1.0 - (y - 0.18) * 1.15) : 1.0;
      let rx = 0.088 * sp * jawTaper * Math.max(0.45, crownTaper);
      let rz = 0.104 * sp * (y < 0.09 ? (0.72 + 0.28 * (y / 0.09)) : 1.0);

      let x = Math.sin(th) * rx;
      let z = Math.cos(th) * rz;
      let cr = 1.0, cg = 1.0, cb = 1.0;

      // Sculpt anterior facial hemisphere (z < 0, since character faces -Z!)
      if (z < 0) {
        const frontW = Math.min(1, -z / (Math.abs(rz) + 1e-4));
        // Flatten facial plane gently & push chin forward slightly
        z *= 0.92;
        if (y < 0.052 && Math.abs(x) < 0.032) {
          const kChin = (1 - Math.abs(x) / 0.032) * (1 - y / 0.052);
          z -= kChin * 0.014;
          cr *= 0.98; cg *= 0.96; cb *= 0.95;
        }
        // Subtle under-jaw throat shadow
        if (y < 0.032) {
          const sh = 0.76 + 0.24 * (y / 0.032);
          cr *= sh; cg *= sh * 0.95; cb *= sh * 0.94;
        }
        // Soft orbital eye sockets (x = +-0.032, y = 0.134)
        const dEyeL = Math.hypot((x + 0.032) / 0.019, (y - 0.134) / 0.014);
        const dEyeR = Math.hypot((x - 0.032) / 0.019, (y - 0.134) / 0.014);
        const dEye = Math.min(dEyeL, dEyeR);
        if (dEye < 1.15 && frontW > 0.45) {
          const s = Math.pow(Math.max(0, 1 - dEye / 1.15), 1.4);
          z += s * 0.011; // Push inward (+Z)
          const ao = 1.0 - s * 0.24;
          cr *= ao; cg *= ao * 0.94; cb *= ao * 0.92;
        }
        // Brow ridge overhang (y = 0.150..0.168)
        if (y >= 0.146 && y <= 0.172 && Math.abs(x) < 0.052) {
          const wb = Math.max(0, 1 - Math.abs(y - 0.158) / 0.014) * (1 - Math.abs(x) / 0.052);
          z -= wb * 0.0065;
        }
        // Zygomatic cheekbones + natural warm blush tint
        const dCk = Math.min(
          Math.hypot((x + 0.044) / 0.022, (y - 0.106) / 0.018),
          Math.hypot((x - 0.044) / 0.022, (y - 0.106) / 0.018)
        );
        if (dCk < 1.0 && frontW > 0.35) {
          const s = (1 - dCk) * frontW;
          z -= s * 0.0055;
          cr *= 1.02 + s * 0.03; cg *= 0.96; cb *= 0.94;
        }
        // Hollowed cheek taper below cheekbones (y = 0.065..0.095)
        if (y >= 0.055 && y <= 0.098 && Math.abs(x) > 0.028 && Math.abs(x) < 0.068) {
          const s = (1 - Math.abs(y - 0.078) / 0.022) * frontW * 0.5;
          z += s * 0.004;
          x *= (1 - s * 0.04);
        }
        // Sculpted nose bridge & tip integrated smoothly on center line!
        if (y >= 0.086 && y <= 0.148 && Math.abs(x) < 0.016) {
          const nxW = Math.max(0, 1 - Math.abs(x) / 0.016);
          const nyW = y < 0.100 ? Math.max(0, (y - 0.086) / 0.014) : Math.max(0, 1 - (y - 0.100) / 0.048);
          const nPush = nxW * nxW * nyW * 0.019;
          z -= nPush;
          // Underside nostril shadow
          if (y < 0.094) { cr *= 0.84; cg *= 0.78; cb *= 0.76; }
          else if (Math.abs(x) < 0.005) { cr *= 1.04; cg *= 1.02; cb *= 1.0; }
        }
        // Gentle mouth crease indentation at y = 0.064
        if (y >= 0.056 && y <= 0.072 && Math.abs(x) < 0.024) {
          const mw = (1 - Math.abs(x) / 0.024) * (1 - Math.abs(y - 0.064) / 0.008);
          z += mw * 0.003;
          cr *= 1 - mw * 0.14; cg *= 1 - mw * 0.18; cb *= 1 - mw * 0.18;
        }
      }
      return [x, y, z, cr, cg, cb];
    });
    return engine.customMesh(g.pos, g.nrm, g.uv, g.idx, g.min, g.max, g.col);
  }

  // Sculpted Tailored Anatomical Jacket Half Shell (left/right side wrapping chest, sloped shoulder & open front lapel!)
  function buildJacketHalfMesh(engine, side, coatLong) {
    const botY = coatLong ? -0.26 : -0.02;
    const topY = 0.42;
    const g = makeMeshFromGrid(16, 18, (u, v) => {
      const y = botY + v * (topY - botY);
      // Horizontal angle spanning from back center (0) -> outer shoulder/rib side -> front lapel opening!
      const thStart = 0.0;
      const thEnd = side > 0 ? Math.PI * 0.87 : -Math.PI * 0.87;
      const th = thStart + u * (thEnd - thStart);
      // Anatomical torso silhouette: sloped trapezius down to shoulder, trim waist, flared hem!
      let wX = 0.172;
      let dZ = 0.124;
      if (y > 0.34) {
        const t = (y - 0.34) / 0.08; // Collar slope
        wX = 0.212 * (1 - t) + 0.082 * t;
        dZ = 0.122 * (1 - t) + 0.084 * t;
      } else if (y > 0.22) {
        const t = (y - 0.22) / 0.12; // Ribcage -> shoulder
        wX = 0.172 * (1 - t) + 0.212 * t;
        dZ = 0.124 * (1 - t) + 0.122 * t;
      } else if (y > 0.06) {
        const t = (y - 0.06) / 0.16; // Waist -> ribcage
        wX = 0.156 * (1 - t) + 0.172 * t;
        dZ = 0.112 * (1 - t) + 0.124 * t;
      } else {
        const t = Math.max(0, (0.06 - y) / 0.32); // Skirt/coat tail flare
        wX = 0.156 + t * 0.042;
        dZ = 0.112 + t * 0.032;
      }
      // Smooth super-ellipse cross-section
      const st = Math.sin(th), ct = Math.cos(th);
      const sx = Math.sign(st) * Math.pow(Math.abs(st), 0.78);
      const cz = Math.sign(ct) * Math.pow(Math.abs(ct), 0.78);
      // Slight open V-spread at upper front chest
      const chestOpen = (u > 0.75 && y > 0.18) ? ((y - 0.18) / 0.24) * 0.025 * side : 0;
      const x = sx * wX + chestOpen;
      const z = cz * dZ;
      // Subtle cloth fold AO at waist/hem/inner seam
      const shade = 0.86 + 0.14 * Math.sin(v * Math.PI) * (u > 0.9 ? 0.90 : 1.0);
      return [x, y, z, shade, shade, shade];
    });
    return engine.customMesh(g.pos, g.nrm, g.uv, g.idx, g.min, g.max, g.col);
  }

  // Sculpted 3D Sneaker / Boot Mesh (rounded toe, arched vamp, ankle collar)
  function buildShoeMesh(engine) {
    const g = makeMeshFromGrid(10, 14, (u, v) => {
      const a = u * Math.PI * 2;
      const y = -0.052 + v * 0.088;
      const topTaper = v > 0.65 ? (1.0 - (v - 0.65) * 0.45) : 1.0;
      const sa = Math.sin(a), ca = Math.cos(a);
      const rx = 0.050 * topTaper * (ca < -0.2 ? 0.86 : 1.0);
      const rzFwd = 0.132 * (v < 0.35 ? 1.0 : (1.0 - (v - 0.35) * 0.48));
      const rzBack = 0.062 * topTaper;
      const z = (ca < 0 ? ca * rzFwd : ca * rzBack) - 0.026;
      const x = sa * rx;
      const shade = v < 0.22 ? 0.75 : (0.90 + 0.10 * v);
      return [x, y, z, shade, shade, shade];
    });
    return engine.customMesh(g.pos, g.nrm, g.uv, g.idx, g.min, g.max, g.col);
  }

  // Sculpted Anatomical Hand Mesh (tapered palm + thumb + curled finger cluster)
  function buildHandMesh(engine, side) {
    const g = makeMeshFromGrid(10, 12, (u, v) => {
      const a = u * Math.PI * 2;
      const y = 0.010 - v * 0.118; // wrist -> fingertips
      const sa = Math.sin(a), ca = Math.cos(a);
      const wProfile = v < 0.25 ? (0.024 + v * 0.04) : (v < 0.62 ? 0.036 : 0.034 * (1 - (v - 0.62) * 1.4));
      const dProfile = v < 0.55 ? 0.017 : 0.014 * (1 - (v - 0.55) * 0.9);
      // Natural gentle palm curl inward (-Z/-X)
      const curlX = -side * Math.max(0, v - 0.45) * 0.018;
      const thumbBulge = (v > 0.22 && v < 0.55 && ca < -0.45) ? 0.014 : 0;
      const x = ca * dProfile + curlX;
      const z = sa * wProfile - thumbBulge;
      const sh = 0.88 + 0.12 * (1 - v);
      return [x, y, z, sh, sh, sh];
    });
    return engine.customMesh(g.pos, g.nrm, g.uv, g.idx, g.min, g.max, g.col);
  }

  // Curved Tapered Hair Lock / Fringe / Eyebrow Arch Helper (symmetric curve centered at v=0.5!)
  function buildHairLockMesh(engine, len, rW, rD, archY, archZ) {
    const g = makeMeshFromGrid(8, 10, (u, v) => {
      const a = u * Math.PI * 2;
      const d = (v - 0.5) * 2; // -1..+1
      const sc = Math.max(0.12, Math.sqrt(Math.max(0.02, 1 - d * d * 0.88)));
      const cx = (v - 0.5) * len;
      const cy = (0.25 - (v - 0.5) * (v - 0.5)) * archY * 2.4;
      const cz = (0.25 - (v - 0.5) * (v - 0.5)) * archZ * 2.4;
      const sh = 0.80 + 0.20 * sc;
      return [cx, cy + Math.sin(a) * rD * sc, cz + Math.cos(a) * rW * sc, sh, sh, sh];
    });
    return engine.customMesh(g.pos, g.nrm, g.uv, g.idx, g.min, g.max, g.col);
  }

  // Shared sculpted skeletal meshes cached once per engine instance for high FPS
  function getSharedMeshes(engine) {
    if (engine._charMeshes) return engine._charMeshes;
    const sphere = (r) => engine.lathe([
      [0.001, -r], [r * 0.72, -r * 0.72], [r, 0], [r * 0.72, r * 0.72], [0.001, r]
    ], 14);
    engine._charMeshes = {
      pelvis: engine.lathe([
        [0.122, 0.00], [0.146, 0.055], [0.140, 0.125], [0.124, 0.165]
      ], 22, { scaleX: 1.15, scaleZ: 0.78, superExp: 0.52 }),
      chest: engine.lathe([
        [0.122, 0.00], [0.145, 0.11], [0.170, 0.28], [0.158, 0.37], [0.062, 0.425]
      ], 24, { scaleX: 1.18, scaleZ: 0.76, superExp: 0.50 }),
      jacketL: buildJacketHalfMesh(engine, -1, false),
      jacketR: buildJacketHalfMesh(engine,  1, false),
      coatL:   buildJacketHalfMesh(engine, -1, true),
      coatR:   buildJacketHalfMesh(engine,  1, true),
      neck: engine.cylinder(0.044, 0.053, 0.105, 16),
      head: buildHumanHeadMesh(engine),
      sclera: engine.lathe([
        [0.001, -0.0085], [0.0075, -0.0055], [0.0095, 0], [0.0075, 0.0055], [0.001, 0.0085]
      ], 14, { scaleX: 1.48, scaleZ: 0.65 }),
      irisDisc: engine.cylinder(0.0054, 0.0054, 0.0025, 14),
      pupilDisc: engine.cylinder(0.0026, 0.0026, 0.0028, 12),
      browArc: buildHairLockMesh(engine, 0.032, 0.0038, 0.0042, 0.004, 0.002),
      upperLip: buildHairLockMesh(engine, 0.036, 0.0048, 0.0038, 0.003, 0.002),
      lowerLip: buildHairLockMesh(engine, 0.031, 0.0052, 0.0046, -0.002, 0.002),
      ear: engine.lathe([
        [0.001, -0.022], [0.013, -0.012], [0.015, 0.004], [0.010, 0.019], [0.001, 0.024]
      ], 12, { scaleX: 0.45, scaleZ: 0.92 }),
      hairCrown: engine.lathe([
        [0.094, -0.035], [0.102, 0.015], [0.098, 0.060], [0.072, 0.096], [0.001, 0.112]
      ], 24, { scaleX: 1.03, scaleZ: 1.09, superExp: 0.62 }),
      hairBackDrape: engine.lathe([
        [0.088, 0.0], [0.096, 0.055], [0.098, 0.115], [0.078, 0.155], [0.001, 0.165]
      ], 22, { scaleX: 1.04, scaleZ: 0.85, superExp: 0.6 }),
      hairLockSwept: buildHairLockMesh(engine, 0.115, 0.022, 0.018, 0.022, 0.014),
      hairLockSide:  buildHairLockMesh(engine, 0.125, 0.020, 0.018, 0.045, 0.012),
      jointShoulder: sphere(0.054),
      jointElbow: sphere(0.038),
      jointHip: sphere(0.062),
      jointKnee: sphere(0.046),
      upperArm: engine.lathe([
        [0.038, -0.14], [0.047, -0.03], [0.051, 0.08], [0.046, 0.14]
      ], 16, { scaleX: 0.95, scaleZ: 1.05 }),
      forearm: engine.lathe([
        [0.031, -0.13], [0.036, -0.04], [0.042, 0.06], [0.038, 0.13]
      ], 16, { scaleX: 0.94, scaleZ: 1.04 }),
      handL: buildHandMesh(engine, -1),
      handR: buildHandMesh(engine,  1),
      thigh: engine.lathe([
        [0.050, -0.20], [0.062, -0.04], [0.070, 0.12], [0.066, 0.20]
      ], 16, { scaleX: 0.95, scaleZ: 1.06 }),
      shin: engine.lathe([
        [0.038, -0.19], [0.045, -0.04], [0.052, 0.08], [0.047, 0.19]
      ], 16, { scaleX: 0.96, scaleZ: 1.04 }),
      shoe: buildShoeMesh(engine)
    };
    return engine._charMeshes;
  }

  /**
   * Build a fully articulated 15-bone skeletal 3D character instance.
   * Bones: root -> hips -> [spine -> chest -> (neck -> head), (shoulderL/R -> upperArm -> forearm -> hand)],
   *        [thighL/R -> shinL/R -> footL/R]
   */
  function createCharacter(engine, presetId, opts = {}) {
    const preset = PRESETS.find((p) => p.id === presetId) || PRESETS[0];
    const M = getSharedMeshes(engine);

    const add = (mesh, tex, color, pos, rot, scale, parent, extra = {}) => engine.addNode(Object.assign({
      pos: pos || [0, 0, 0],
      rot: rot || [0, 0, 0],
      scale: scale || [1, 1, 1],
      mesh,
      tex,
      color: color || [1, 1, 1]
    }, extra), parent);

    const root = engine.addNode({
      pos: opts.pos || [0, 0, 0],
      rot: opts.rot || [0, 0, 0],
      visible: opts.visible !== undefined ? opts.visible : true
    }, opts.parent);

    // 1. HIPS (Pelvis root bone at y = 0.84)
    const hips = engine.addNode({ pos: [0, 0.84, 0] }, root);
    add(M.pelvis, 'clothesFabric', preset.pantsColor, [0, -0.02, 0], null, null, hips);
    // Tailored leather belt + brass buckle
    add(engine.cylinder(0.142, 0.142, 0.042, 20), 'doorTrim', [0.22, 0.16, 0.12], [0, 0.11, 0], null, [1.20, 1, 0.78], hips);
    add(engine.box(0.042, 0.038, 0.014, true), 'brassPolished', [1, 0.96, 0.85], [0, 0.11, -0.114], null, null, hips);

    // 2. SPINE & CHEST BONES (Sculpted contoured jacket/coat — NO boxy square shoulder bricks!)
    const spine = engine.addNode({ pos: [0, 0.13, 0] }, hips);
    const chest = engine.addNode({ pos: [0, 0.04, 0] }, spine);
    // Inner crew-neck shirt torso
    add(M.chest, 'bedSheet', preset.shirtColor, [0, -0.02, 0], null, null, chest);
    // Tailored contoured open jacket / lab coat halves hugging shoulders & waist
    const jMeshL = preset.coatLong ? M.coatL : M.jacketL;
    const jMeshR = preset.coatLong ? M.coatR : M.jacketR;
    add(jMeshL, 'clothesFabric', preset.jacketColor, [0, 0, 0], null, null, chest, { doubleSided: true });
    add(jMeshR, 'clothesFabric', preset.jacketColor, [0, 0, 0], null, null, chest, { doubleSided: true });
    // Sculpted rolled collar & curved front lapels
    add(engine.torus(0.072, 0.020, 18, 10), 'clothesFabric', preset.lapelColor, [0, 0.405, 0.008], [Math.PI * 0.5 - 0.18, 0, 0], null, chest);
    add(M.browArc, 'clothesFabric', preset.lapelColor, [-0.056, 0.345, -0.095], [0.2, 0.35, -1.25], [2.4, 2.2, 2.2], chest);
    add(M.browArc, 'clothesFabric', preset.lapelColor, [ 0.056, 0.345, -0.095], [0.2, -0.35, 1.25], [2.4, 2.2, 2.2], chest);

    // Character chest accessories
    if (preset.accessory === 'stethoscope') {
      add(engine.torus(0.080, 0.0085, 16, 8), 'metal', [0.16, 0.18, 0.20], [0, 0.385, -0.01], [0.22, 0, 0], null, chest);
      add(engine.cylinder(0.017, 0.017, 0.010, 12), 'chromePolished', [1, 1, 1], [0.062, 0.24, -0.118], [Math.PI * 0.5, 0, 0], null, chest);
    } else if (preset.accessory === 'scarf') {
      add(engine.torus(0.088, 0.028, 18, 10), 'clothesFabric', [0.76, 0.66, 0.52], [0, 0.40, 0.0], [Math.PI * 0.5, 0, 0], null, chest);
    }

    // 3. NECK & TRUE 3D SCULPTED HEAD + EYES + NOSE + LIPS + LAYERED HAIR
    const neck = engine.addNode({ pos: [0, 0.42, 0] }, chest);
    add(M.neck, 'pillow', preset.skin, [0, 0.032, 0], null, null, neck);
    const head = engine.addNode({ pos: [0, 0.062, 0] }, neck);
    add(M.head, 'pillow', preset.skin, [0, 0, 0], null, null, head);

    // Sculpted 3D Eyes (White sclera + Colored iris + Dark pupil + Specular glint + Upper eyelid crease!)
    [-1, 1].forEach((side) => {
      const ex = side * 0.0315;
      const ey = 0.133;
      const ez = -0.088;
      add(M.sclera, 'whitePorcelain', [0.95, 0.95, 0.93], [ex, ey, ez], null, null, head);
      add(M.irisDisc, 'whitePorcelain', preset.irisColor, [ex, ey, ez - 0.0056], [Math.PI * 0.5, 0, 0], null, head);
      add(M.pupilDisc, 'metal', [0.04, 0.03, 0.03], [ex, ey, ez - 0.0063], [Math.PI * 0.5, 0, 0], null, head);
      // Tiny bright cornea catchlight glint making eyes look alive!
      add(M.pupilDisc, 'whitePorcelain', [1.0, 1.0, 1.0], [ex - 0.0022, ey + 0.0022, ez - 0.0068], [Math.PI * 0.5, 0, 0], [0.55, 1, 0.55], head, { emissive: 0.35 });
      // Upper lash/eyelid rim + expressive curved 3D eyebrow resting flush on orbital brow
      add(M.browArc, 'woodDark', [preset.hairColor[0] * 0.7, preset.hairColor[1] * 0.7, preset.hairColor[2] * 0.7], [ex, ey + 0.0065, ez - 0.0040], [0.1, 0, side * -0.06], [0.95, 0.75, 0.85], head);
      add(M.browArc, 'woodDark', preset.hairColor, [ex, ey + 0.019, ez - 0.0095], [0, 0, side * -0.10], [1.10, 1.0, 1.0], head);
    });

    // Natural Sculpted 3D Lips set cleanly on front face surface (z ~ -0.0755)
    const lipTint = preset.lipColor || [0.68, 0.40, 0.38];
    add(M.upperLip, 'pillow', lipTint, [0, 0.066, -0.0755], [0, 0, 0], [1.0, 1.0, 1.0], head);
    add(M.lowerLip, 'pillow', [lipTint[0] * 1.05, lipTint[1] * 0.98, lipTint[2] * 0.98], [0, 0.059, -0.0748], [0, 0, 0], [1.0, 1.0, 1.0], head);

    // Sculpted Ears tucked cleanly against temples
    add(M.ear, 'pillow', preset.skin, [-0.087, 0.122, 0.008], [0, -0.18, 0.08], null, head);
    add(M.ear, 'pillow', preset.skin, [ 0.087, 0.122, 0.008], [0,  0.18, -0.08], null, head);

    // Smooth Layered Curved 3D Hairstyles (NO square hair boxes!)
    add(M.hairCrown, 'clothesFabric', preset.hairColor, [0, 0.172, 0.006], null, null, head);
    if (preset.hairStyle === 'swept') {
      add(M.hairBackDrape, 'clothesFabric', preset.hairColor, [0, 0.072, 0.032], [0.14, 0, 0], null, head);
      add(M.hairLockSwept, 'clothesFabric', preset.hairColor, [-0.025, 0.214, -0.072], [0.18, 0.28, -0.22], null, head);
      add(M.hairLockSwept, 'clothesFabric', preset.hairColor, [ 0.028, 0.218, -0.072], [0.15, -0.24, 0.18], null, head);
      add(M.hairLockSide,  'clothesFabric', preset.hairColor, [-0.082, 0.165, -0.015], [0, 0, 1.42], null, head);
      add(M.hairLockSide,  'clothesFabric', preset.hairColor, [ 0.082, 0.165, -0.015], [0, 0, -1.42], null, head);
    } else if (preset.hairStyle === 'ponytail') {
      add(M.hairBackDrape, 'clothesFabric', preset.hairColor, [0, 0.072, 0.034], [0.14, 0, 0], null, head);
      add(M.hairLockSwept, 'clothesFabric', preset.hairColor, [-0.035, 0.205, -0.070], [0.22, 0.35, -0.30], null, head);
      add(M.hairLockSwept, 'clothesFabric', preset.hairColor, [ 0.035, 0.205, -0.070], [0.22, -0.35, 0.30], null, head);
      add(M.hairLockSide,  'clothesFabric', preset.hairColor, [-0.084, 0.162, -0.015], [0, 0, 1.44], null, head);
      add(M.hairLockSide,  'clothesFabric', preset.hairColor, [ 0.084, 0.162, -0.015], [0, 0, -1.44], null, head);
      // Graceful curved ponytail flowing down back of neck
      add(engine.lathe([[0.001, -0.22], [0.022, -0.11], [0.030, -0.02], [0.018, 0.02], [0.001, 0.03]], 14), 'clothesFabric', preset.hairColor, [0, 0.145, 0.118], [0.34, 0, 0], null, head);
    } else if (preset.hairStyle === 'bob') {
      add(M.hairBackDrape, 'clothesFabric', preset.hairColor, [0, 0.050, 0.034], [0.12, 0, 0], [1.05, 1.18, 1.05], head);
      add(M.hairLockSide,  'clothesFabric', preset.hairColor, [-0.088, 0.168, -0.012], [0, 0, 1.48], [1.35, 1.15, 1.15], head);
      add(M.hairLockSide,  'clothesFabric', preset.hairColor, [ 0.088, 0.168, -0.012], [0, 0, -1.48], [1.35, 1.15, 1.15], head);
      add(M.hairLockSwept, 'clothesFabric', preset.hairColor, [ 0.010, 0.208, -0.076], [0.20, 0.12, 0.14], [1.15, 1.0, 1.0], head);
    } else if (preset.hairStyle === 'cap') {
      add(M.hairBackDrape, 'clothesFabric', preset.hairColor, [0, 0.085, 0.032], [0.14, 0, 0], [0.98, 0.85, 0.98], head);
      // Sleek contoured cap crown + curved visor facing -Z
      add(engine.lathe([[0.098, 0], [0.105, 0.038], [0.095, 0.078], [0.001, 0.096]], 22, { scaleX: 1.04, scaleZ: 1.10 }), 'clothesFabric', preset.jacketColor, [0, 0.184, 0.004], null, null, head);
      add(engine.lathe([[0.001, -0.06], [0.082, -0.04], [0.086, 0.0], [0.001, 0.01]], 16, { scaleX: 1.05, scaleZ: 1.12 }), 'clothesFabric', preset.jacketColor, [0, 0.190, -0.095], [0.12, 0, 0], [1.0, 0.16, 1.1], head);
    }

    // 4. LEFT & RIGHT ARTICULATED ARM CHAINS (Contoured sleeves + anatomical hands)
    function buildArm(side) {
      const shoulder = engine.addNode({ pos: [side * 0.212, 0.342, 0] }, chest);
      add(M.jointShoulder, 'clothesFabric', preset.jacketColor, [0, 0, 0], null, null, shoulder);
      add(M.upperArm, 'clothesFabric', preset.jacketColor, [side * 0.008, -0.14, 0], [0, 0, side * 0.05], null, shoulder);

      const elbow = engine.addNode({ pos: [side * 0.015, -0.28, 0] }, shoulder);
      add(M.jointElbow, 'clothesFabric', preset.jacketColor, [0, 0, 0], null, null, elbow);
      add(M.forearm, 'clothesFabric', preset.jacketColor, [0, -0.13, 0], null, null, elbow);

      const hand = engine.addNode({ pos: [0, -0.265, 0] }, elbow);
      add(side < 0 ? M.handL : M.handR, 'pillow', preset.skin, [0, 0.002, -0.004], null, null, hand);
      return { shoulder, elbow, hand };
    }
    const armL = buildArm(-1);
    const armR = buildArm( 1);

    // 5. LEFT & RIGHT ARTICULATED LEG CHAINS (Contoured trousers + sculpted 3D sneakers/boots)
    function buildLeg(side) {
      const thigh = engine.addNode({ pos: [side * 0.102, -0.01, 0] }, hips);
      add(M.jointHip, 'clothesFabric', preset.pantsColor, [0, 0, 0], null, null, thigh);
      add(M.thigh, 'clothesFabric', preset.pantsColor, [0, -0.20, 0], null, null, thigh);

      const knee = engine.addNode({ pos: [0, -0.40, 0] }, thigh);
      add(M.jointKnee, 'clothesFabric', preset.pantsColor, [0, 0, 0], null, null, knee);
      add(M.shin, 'clothesFabric', preset.pantsColor, [0, -0.19, 0], null, null, knee);

      const foot = engine.addNode({ pos: [0, -0.39, 0] }, knee);
      add(M.shoe, 'clothesFabric', preset.shoeColor, [0, 0.008, 0], null, null, foot);
      return { thigh, knee, foot };
    }
    const legL = buildLeg(-1);
    const legR = buildLeg( 1);

    const bones = {
      root, hips, spine, chest, neck, head,
      shoulderL: armL.shoulder, elbowL: armL.elbow, handL: armL.hand,
      shoulderR: armR.shoulder, elbowR: armR.elbow, handR: armR.hand,
      thighL: legL.thigh, kneeL: legL.knee, footL: legL.foot,
      thighR: legR.thigh, kneeR: legR.knee, footR: legR.foot
    };

    const anim = {
      time: Math.random() * 6.28,
      walkBlend: 0,
      walkPhase: 0
    };

    function lerp(a, b, t) { return a + (b - a) * t; }

    function update(dt, state = {}) {
      const cDt = Math.min(0.05, dt);
      anim.time += cDt;
      const mode = state.mode || 'idle';
      const speed = state.speed || 0;
      const moving = mode === 'walk' || mode === 'run' || speed > 0.05;
      const targetBlend = moving ? (mode === 'run' ? 1.35 : 1.0) : 0.0;
      anim.walkBlend = lerp(anim.walkBlend, targetBlend, Math.min(1, cDt * 10));

      if (state.phase !== undefined) {
        anim.walkPhase = state.phase;
      } else if (moving) {
        anim.walkPhase += cDt * (mode === 'run' ? 11.5 : 8.2);
      }

      const w = anim.walkBlend;
      const p = anim.walkPhase;
      const s = Math.sin(p);
      const c = Math.cos(p);
      const breath = Math.sin(anim.time * 2.1);

      if (mode === 'sit') {
        bones.hips.pos[1] = 0.56;
        bones.thighL.rot[0] =  1.42;
        bones.thighR.rot[0] =  1.42;
        bones.kneeL.rot[0]  = -1.35;
        bones.kneeR.rot[0]  = -1.35;
        bones.spine.rot[0]  = -0.06 + breath * 0.015;
        bones.shoulderL.rot[0] = 0.35;
        bones.shoulderR.rot[0] = 0.35;
        bones.elbowL.rot[0] = 0.55;
        bones.elbowR.rot[0] = 0.55;
        bones.head.rot[1] = Math.sin(anim.time * 0.65) * 0.24;
        bones.head.rot[0] = Math.sin(anim.time * 0.42) * 0.06;
        return;
      }

      bones.hips.pos[1] = 0.84 + Math.abs(c) * 0.032 * w + breath * 0.006;
      bones.hips.rot[1] = s * 0.07 * w;

      bones.spine.rot[0] = -0.03 * w + breath * 0.012;
      bones.spine.rot[1] = -s * 0.08 * w;
      bones.chest.pos[1] = 0.04 + breath * 0.004;

      const thL =  s * 0.52 * w;
      const thR = -s * 0.52 * w;
      bones.thighL.rot[0] = thL;
      bones.thighR.rot[0] = thR;
      bones.kneeL.rot[0] = -Math.max(0, c * 0.68 + 0.14) * w - 0.04 * (1 - Math.min(1, w));
      bones.kneeR.rot[0] = -Math.max(0, -c * 0.68 + 0.14) * w - 0.04 * (1 - Math.min(1, w));
      bones.footL.rot[0] = -thL * 0.35;
      bones.footR.rot[0] = -thR * 0.35;

      bones.shoulderL.rot[0] = -s * 0.44 * w;
      bones.shoulderR.rot[0] =  s * 0.44 * w;
      bones.shoulderL.rot[2] = -0.05 - breath * 0.015;
      bones.shoulderR.rot[2] =  0.05 + breath * 0.015;
      bones.elbowL.rot[0] = 0.18 + Math.max(0, -s) * 0.45 * w;
      bones.elbowR.rot[0] = 0.18 + Math.max(0,  s) * 0.45 * w;

      const lookPitch = state.lookPitch !== undefined ? state.lookPitch : (Math.sin(anim.time * 0.55) * 0.05);
      const lookYaw = state.lookYaw !== undefined ? state.lookYaw : (state.npcIdle ? Math.sin(anim.time * 0.72) * 0.22 : 0);
      bones.head.rot[0] = Math.max(-0.45, Math.min(0.45, lookPitch * 0.55));
      bones.head.rot[1] = lookYaw;
    }

    return {
      preset,
      root,
      bones,
      update
    };
  }

  global.CharacterFactory = {
    PRESETS,
    createCharacter
  };
})(window);
