/* js/characters.js — Modular 15-Bone Skeletal 3D Character Models (Ready for Online Multiplayer & NPCs!) */
(function (global) {
  'use strict';

  // 4 Distinct Selectable Character Presets (for local avatar, online remote players, and NPCs!)
  const PRESETS = [
    {
      id: 'lucas',
      name: 'Lucas (Sobrevivente)',
      skin: [0.92, 0.79, 0.68],
      hairColor: [0.20, 0.14, 0.10],
      hairStyle: 'swept',
      jacketColor: [0.22, 0.30, 0.27],
      lapelColor: [0.16, 0.22, 0.20],
      shirtColor: [0.90, 0.91, 0.88],
      pantsColor: [0.17, 0.21, 0.30],
      shoeColor: [0.15, 0.16, 0.18],
      coatLong: false,
      accessory: 'none'
    },
    {
      id: 'elena',
      name: 'Elena (Médica HGP)',
      skin: [0.94, 0.82, 0.73],
      hairColor: [0.14, 0.11, 0.10],
      hairStyle: 'ponytail',
      jacketColor: [0.90, 0.94, 0.95],
      lapelColor: [0.80, 0.86, 0.88],
      shirtColor: [0.20, 0.56, 0.54],
      pantsColor: [0.16, 0.24, 0.28],
      shoeColor: [0.18, 0.20, 0.22],
      coatLong: true,
      accessory: 'stethoscope'
    },
    {
      id: 'rafael',
      name: 'Rafael (Técnico)',
      skin: [0.82, 0.66, 0.54],
      hairColor: [0.12, 0.10, 0.09],
      hairStyle: 'cap',
      jacketColor: [0.18, 0.24, 0.36],
      lapelColor: [0.82, 0.66, 0.26],
      shirtColor: [0.32, 0.36, 0.40],
      pantsColor: [0.22, 0.22, 0.20],
      shoeColor: [0.28, 0.19, 0.12],
      coatLong: false,
      accessory: 'cap'
    },
    {
      id: 'maya',
      name: 'Maya (Exploradora)',
      skin: [0.88, 0.74, 0.64],
      hairColor: [0.26, 0.13, 0.10],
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

  // Shared smooth skeletal meshes cached per engine instance for high FPS (multiplayer-ready!)
  function getSharedMeshes(engine) {
    if (engine._charMeshes) return engine._charMeshes;
    const sphere = (r) => engine.lathe([
      [0.001, -r], [r * 0.68, -r * 0.72], [r, 0], [r * 0.68, r * 0.72], [0.001, r]
    ], 14);
    engine._charMeshes = {
      pelvis: engine.lathe([
        [0.128, 0.00], [0.145, 0.06], [0.140, 0.13], [0.125, 0.16]
      ], 18, { scaleX: 1.18, scaleZ: 0.80 }),
      chest: engine.lathe([
        [0.126, 0.00], [0.148, 0.12], [0.174, 0.30], [0.162, 0.39], [0.064, 0.43]
      ], 20, { scaleX: 1.24, scaleZ: 0.78 }),
      neck: engine.cylinder(0.048, 0.056, 0.10, 14),
      head: engine.lathe([
        [0.001, 0.00], [0.052, 0.018], [0.082, 0.058], [0.096, 0.118],
        [0.098, 0.176], [0.082, 0.222], [0.046, 0.244], [0.001, 0.250]
      ], 22, { scaleX: 1.0, scaleZ: 1.08 }),
      facePlate: engine.box(0.142, 0.162, 0.014, true),
      hairCap: engine.lathe([
        [0.098, 0.00], [0.108, 0.038], [0.102, 0.078], [0.072, 0.108], [0.001, 0.118]
      ], 22, { scaleX: 1.06, scaleZ: 1.12 }),
      jointShoulder: sphere(0.052),
      jointElbow: sphere(0.039),
      jointHip: sphere(0.062),
      jointKnee: sphere(0.048),
      upperArm: engine.cylinder(0.048, 0.040, 0.28, 14),
      forearm: engine.cylinder(0.039, 0.031, 0.26, 14),
      hand: engine.lathe([
        [0.001, -0.055], [0.030, -0.035], [0.034, 0.0], [0.028, 0.032], [0.001, 0.042]
      ], 12, { scaleX: 0.85, scaleZ: 1.15 }),
      thigh: engine.cylinder(0.068, 0.052, 0.40, 14),
      shin: engine.cylinder(0.050, 0.038, 0.38, 14),
      shoeBody: engine.box(0.105, 0.072, 0.215, true),
      shoeSole: engine.box(0.112, 0.022, 0.222, true),
      ear: engine.cylinder(0.020, 0.016, 0.020, 10)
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
    // Belt + brushed brass buckle
    add(engine.cylinder(0.144, 0.144, 0.048, 18), 'doorTrim', [0.22, 0.16, 0.12], [0, 0.11, 0], null, [1.26, 1, 0.82], hips);
    add(engine.box(0.048, 0.042, 0.016, true), 'brassPolished', [1, 0.96, 0.85], [0, 0.11, -0.122], null, null, hips);

    // 2. SPINE & CHEST BONES
    const spine = engine.addNode({ pos: [0, 0.13, 0] }, hips);
    const chest = engine.addNode({ pos: [0, 0.04, 0] }, spine);
    // Inner crew-neck shirt torso
    add(M.chest, 'bedSheet', preset.shirtColor, [0, -0.02, 0], null, null, chest);
    // Layered open jacket / lab coat panels & lapels
    const jLen = preset.coatLong ? 0.68 : 0.44;
    const jY = preset.coatLong ? 0.08 : 0.19;
    add(engine.box(0.155, jLen, 0.23, true), 'clothesFabric', preset.jacketColor, [-0.132, jY, -0.008], null, null, chest);
    add(engine.box(0.155, jLen, 0.23, true), 'clothesFabric', preset.jacketColor, [ 0.132, jY, -0.008], null, null, chest);
    add(engine.box(0.39,  jLen, 0.15, true), 'clothesFabric', preset.jacketColor, [ 0.000, jY,  0.042], null, null, chest);
    // Sculpted jacket lapels & collar
    add(engine.box(0.072, 0.13, 0.055, true), 'clothesFabric', preset.lapelColor, [-0.082, 0.36, -0.082], [0, 0, -0.24], null, chest);
    add(engine.box(0.072, 0.13, 0.055, true), 'clothesFabric', preset.lapelColor, [ 0.082, 0.36, -0.082], [0, 0,  0.24], null, chest);
    add(engine.cylinder(0.080, 0.094, 0.068, 16), 'clothesFabric', preset.lapelColor, [0, 0.375, 0.008], null, [1.1, 1, 1.0], chest);

    // Optional character chest accessories
    if (preset.accessory === 'stethoscope') {
      add(engine.torus(0.082, 0.009, 16, 8), 'metal', [0.16, 0.18, 0.20], [0, 0.38, -0.01], [0.22, 0, 0], null, chest);
      add(engine.cylinder(0.018, 0.018, 0.012, 12), 'chromePolished', [1, 1, 1], [0.065, 0.24, -0.125], [Math.PI * 0.5, 0, 0], null, chest);
    } else if (preset.accessory === 'scarf') {
      add(engine.torus(0.092, 0.032, 18, 10), 'clothesFabric', [0.76, 0.66, 0.52], [0, 0.40, 0.0], null, null, chest);
      add(engine.box(0.068, 0.24, 0.028, true), 'clothesFabric', [0.76, 0.66, 0.52], [0.06, 0.26, -0.122], [0, 0, -0.08], null, chest);
    }

    // 3. NECK & HEAD BONES (with expressive face + distinct 3D hairstyles!)
    const neck = engine.addNode({ pos: [0, 0.42, 0] }, chest);
    add(M.neck, 'pillow', preset.skin, [0, 0.03, 0], null, null, neck);
    const head = engine.addNode({ pos: [0, 0.06, 0] }, neck);
    add(M.head, 'pillow', preset.skin, [0, 0, 0], null, null, head);
    // Expressive face plate facing -Z (front of character!)
    add(M.facePlate, 'avatarFace', [1, 1, 1], [0, 0.118, -0.101], null, null, head, { stretchUV: true });
    // Sculpted ears
    add(M.ear, 'pillow', preset.skin, [-0.098, 0.122, 0.008], [0, 0, Math.PI * 0.5], null, head);
    add(M.ear, 'pillow', preset.skin, [ 0.098, 0.122, 0.008], [0, 0, Math.PI * 0.5], null, head);

    // Distinct 3D Hairstyles per character preset
    add(M.hairCap, 'woodDark', preset.hairColor, [0, 0.162, 0.008], null, null, head);
    if (preset.hairStyle === 'swept') {
      add(engine.box(0.188, 0.145, 0.082, true), 'woodDark', preset.hairColor, [0, 0.142, 0.072], null, null, head);
      add(engine.box(0.036, 0.098, 0.135, true), 'woodDark', preset.hairColor, [-0.092, 0.162, -0.008], null, null, head);
      add(engine.box(0.036, 0.098, 0.135, true), 'woodDark', preset.hairColor, [ 0.092, 0.162, -0.008], null, null, head);
      add(engine.box(0.095, 0.040, 0.052, true), 'woodDark', preset.hairColor, [-0.042, 0.206, -0.088], [0.15,  0.18, -0.22], null, head);
      add(engine.box(0.098, 0.036, 0.050, true), 'woodDark', preset.hairColor, [ 0.038, 0.212, -0.090], [0.12, -0.16,  0.18], null, head);
    } else if (preset.hairStyle === 'ponytail') {
      add(engine.box(0.195, 0.15, 0.085, true), 'woodDark', preset.hairColor, [0, 0.145, 0.074], null, null, head);
      add(engine.box(0.034, 0.14, 0.11, true), 'woodDark', preset.hairColor, [-0.094, 0.132, -0.015], null, null, head);
      add(engine.box(0.034, 0.14, 0.11, true), 'woodDark', preset.hairColor, [ 0.094, 0.132, -0.015], null, null, head);
      // Sculpted ponytail hanging gracefully down the back
      add(engine.cylinder(0.032, 0.018, 0.24, 12), 'woodDark', preset.hairColor, [0, 0.09, 0.145], [0.28, 0, 0], null, head);
    } else if (preset.hairStyle === 'bob') {
      add(engine.box(0.208, 0.22, 0.095, true), 'woodDark', preset.hairColor, [0, 0.115, 0.068], null, null, head);
      add(engine.box(0.042, 0.19, 0.155, true), 'woodDark', preset.hairColor, [-0.098, 0.115, -0.005], null, null, head);
      add(engine.box(0.042, 0.19, 0.155, true), 'woodDark', preset.hairColor, [ 0.098, 0.115, -0.005], null, null, head);
      add(engine.box(0.155, 0.038, 0.048, true), 'woodDark', preset.hairColor, [0, 0.205, -0.090], [0.14, 0, 0.08], null, head);
    } else if (preset.hairStyle === 'cap') {
      add(engine.box(0.184, 0.11, 0.075, true), 'woodDark', preset.hairColor, [0, 0.145, 0.068], null, null, head);
      // Stylish 3D work cap with visor facing -Z
      add(engine.lathe([[0.106, 0], [0.112, 0.04], [0.102, 0.08], [0.001, 0.098]], 20, { scaleX: 1.05, scaleZ: 1.12 }), 'clothesFabric', preset.jacketColor, [0, 0.19, 0.004], null, null, head);
      add(engine.box(0.185, 0.016, 0.115, true), 'clothesFabric', preset.jacketColor, [0, 0.196, -0.122], [0.14, 0, 0], null, head);
    }

    // 4. LEFT & RIGHT ARTICULATED ARM CHAINS (Shoulder -> UpperArm -> Elbow -> Forearm -> Hand)
    function buildArm(side) {
      const shoulder = engine.addNode({ pos: [side * 0.245, 0.355, 0] }, chest);
      add(M.jointShoulder, 'clothesFabric', preset.jacketColor, [0, 0, 0], null, null, shoulder);
      add(M.upperArm, 'clothesFabric', preset.jacketColor, [side * 0.01, -0.14, 0], [0, 0, side * 0.06], null, shoulder);

      const elbow = engine.addNode({ pos: [side * 0.018, -0.28, 0] }, shoulder);
      add(M.jointElbow, 'clothesFabric', preset.jacketColor, [0, 0, 0], null, null, elbow);
      add(M.forearm, 'clothesFabric', preset.jacketColor, [0, -0.13, 0], null, null, elbow);

      const hand = engine.addNode({ pos: [0, -0.27, 0] }, elbow);
      add(M.hand, 'pillow', preset.skin, [0, -0.02, -0.006], null, null, hand);
      return { shoulder, elbow, hand };
    }
    const armL = buildArm(-1);
    const armR = buildArm( 1);

    // 5. LEFT & RIGHT ARTICULATED LEG CHAINS (Hip -> Thigh -> Knee -> Shin -> Foot/Shoe)
    function buildLeg(side) {
      const thigh = engine.addNode({ pos: [side * 0.105, -0.01, 0] }, hips);
      add(M.jointHip, 'clothesFabric', preset.pantsColor, [0, 0, 0], null, null, thigh);
      add(M.thigh, 'clothesFabric', preset.pantsColor, [0, -0.20, 0], null, null, thigh);

      const knee = engine.addNode({ pos: [0, -0.40, 0] }, thigh);
      add(M.jointKnee, 'clothesFabric', preset.pantsColor, [0, 0, 0], null, null, knee);
      add(M.shin, 'clothesFabric', preset.pantsColor, [0, -0.19, 0], null, null, knee);

      const foot = engine.addNode({ pos: [0, -0.39, 0] }, knee);
      add(M.shoeBody, 'clothesFabric', preset.shoeColor, [0, -0.012, -0.032], null, null, foot);
      add(M.shoeSole, 'bedSheet', [0.92, 0.92, 0.90], [0, -0.044, -0.032], null, null, foot);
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

    // Procedural Skeletal Animation Controller (idle, walk, run, sit, pitch/yaw look, smooth blending!)
    const anim = {
      time: Math.random() * 6.28,
      walkBlend: 0,
      walkPhase: 0
    };

    function lerp(a, b, t) { return a + (b - a) * t; }

    function update(dt, state = {}) {
      const cDt = Math.min(0.05, dt);
      anim.time += cDt;
      const mode = state.mode || 'idle'; // 'idle' | 'walk' | 'run' | 'sit'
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

      // Natural hip vertical bob + weight shift during stride
      bones.hips.pos[1] = 0.84 + Math.abs(c) * 0.032 * w + breath * 0.006;
      bones.hips.rot[1] = s * 0.07 * w;

      // Spine breathing & counter-rotation against hip twist
      bones.spine.rot[0] = -0.03 * w + breath * 0.012;
      bones.spine.rot[1] = -s * 0.08 * w;
      bones.chest.pos[1] = 0.04 + breath * 0.004;

      // Articulated Legs: Thigh swing + realistic Knee flexion on lift phase + Foot counter-pitch!
      const thL =  s * 0.52 * w;
      const thR = -s * 0.52 * w;
      bones.thighL.rot[0] = thL;
      bones.thighR.rot[0] = thR;
      bones.kneeL.rot[0] = -Math.max(0, c * 0.68 + 0.14) * w - 0.04 * (1 - Math.min(1, w));
      bones.kneeR.rot[0] = -Math.max(0, -c * 0.68 + 0.14) * w - 0.04 * (1 - Math.min(1, w));
      bones.footL.rot[0] = -thL * 0.35;
      bones.footR.rot[0] = -thR * 0.35;

      // Articulated Arms: Natural opposite swing + relaxed elbow bend!
      bones.shoulderL.rot[0] = -s * 0.44 * w;
      bones.shoulderR.rot[0] =  s * 0.44 * w;
      bones.shoulderL.rot[2] = -0.05 - breath * 0.015;
      bones.shoulderR.rot[2] =  0.05 + breath * 0.015;
      bones.elbowL.rot[0] = 0.18 + Math.max(0, -s) * 0.45 * w;
      bones.elbowR.rot[0] = 0.18 + Math.max(0,  s) * 0.45 * w;

      // Head pitch/yaw tracking (mirrors player look or gentle NPC look-around!)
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
