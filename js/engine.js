/* js/engine.js — Self-contained WebGL 3D Engine with Point Lights, Fog, Collision & Raycast Picking */
(function (global) {
  'use strict';

  const { M4, rayIntersectsOBB, clamp } = global.Math3D;

  const VS_SRC = `
    attribute vec3 aPos;
    attribute vec3 aNormal;
    attribute vec2 aUV;
    attribute vec3 aColor;

    uniform mat4 uProj;
    uniform mat4 uView;
    uniform mat4 uModel;

    varying vec3 vWorldPos;
    varying vec3 vNormal;
    varying vec2 vUV;
    varying vec3 vColor;

    void main() {
      vec4 wp = uModel * vec4(aPos, 1.0);
      vWorldPos = wp.xyz;
      vNormal = normalize(mat3(uModel) * aNormal);
      vUV = aUV;
      vColor = aColor;
      gl_Position = uProj * uView * wp;
    }
  `;

  const FS_SRC = `
    precision mediump float;

    varying vec3 vWorldPos;
    varying vec3 vNormal;
    varying vec2 vUV;
    varying vec3 vColor;

    uniform sampler2D uTex;
    uniform vec3 uColorTint;
    uniform vec2 uUVScale;
    uniform vec3 uCamPos;
    uniform vec3 uAmbient;
    uniform vec3 uFogColor;
    uniform float uFogDensity;
    uniform float uEmissive;
    uniform float uHighlight;
    uniform float uNightFactor;
    uniform float uNightVision;

    uniform float uFlashOn;
    uniform vec3 uFlashPos;
    uniform vec3 uFlashDir;
    uniform vec3 uFlashColor;

    #define MAX_LIGHTS 12
    uniform int uLightCount;
    uniform vec3 uLightPos[MAX_LIGHTS];
    uniform vec3 uLightColor[MAX_LIGHTS];
    uniform float uLightRange[MAX_LIGHTS];

    void main() {
      vec2 uv = vUV * uUVScale;
      vec4 texSample = texture2D(uTex, uv);
      vec3 albedo = texSample.rgb * uColorTint * vColor;

      vec3 N = normalize(vNormal);
      vec3 totalLight = uAmbient;

      for (int i = 0; i < MAX_LIGHTS; i++) {
        if (i >= uLightCount) break;
        float range = uLightRange[i];
        vec3 Lvec = uLightPos[i] - vWorldPos;
        float distSq = dot(Lvec, Lvec);
        if (distSq < range * range) {
          float dist = sqrt(distSq);
          vec3 L = Lvec / max(dist, 0.0001);
          float att = clamp(1.0 - dist / range, 0.0, 1.0);
          att = att * sqrt(att);
          float diff = max(dot(N, L), 0.28);
          totalLight += uLightColor[i] * diff * att;
        }
      }

      // Strong tactical circular spotlight beam projected forward from player's flashlight
      float flashFogClear = 0.0;
      if (uFlashOn > 0.5) {
        vec3 fVec = vWorldPos - uFlashPos;
        float fDistSq = dot(fVec, fVec);
        float fRange = 38.0;
        if (fDistSq < 1444.0) {
          float fDist = sqrt(fDistSq);
          vec3 fDir = fVec / max(fDist, 0.0001);
          float cosAng = dot(fDir, normalize(uFlashDir));
          // Wide bright circular core (~12-20 deg) + generous outer spill halo (~32 deg) + lens ring
          float innerCone = smoothstep(0.928, 0.978, cosAng);
          float outerCone = smoothstep(0.848, 0.938, cosAng);
          float lensRing = smoothstep(0.918, 0.930, cosAng) * smoothstep(0.944, 0.930, cosAng) * 0.42;
          float fAtt = clamp(1.0 - fDist / fRange, 0.0, 1.0);
          fAtt = pow(fAtt, 0.80);
          float fDiff = max(dot(N, -fDir), 0.44);
          float beam = (innerCone * 1.45 + outerCone * 0.65 + lensRing * 0.65) * fAtt * fDiff;
          totalLight += uFlashColor * (beam * 1.18);
          flashFogClear = clamp((innerCone * 0.88 + outerCone * 0.48) * fAtt, 0.0, 0.90);
        }
      }

      vec3 rawLit = albedo * (totalLight + vec3(uEmissive));
      // Smooth photographic shoulder compression prevents blinding glare on white hospital walls under direct beam
      vec3 color = rawLit / (vec3(1.0) + rawLit * 0.36);

      // Exponential distance fog (flashlight beam clears darkness ahead so you see clearly!)
      float viewDist = length(uCamPos - vWorldPos);
      float fogFactor = clamp(exp(-pow(viewDist * uFogDensity, 1.6)), 0.0, 1.0);
      fogFactor = mix(fogFactor, 1.0, flashFogClear);
      color = mix(uFogColor, color, fogFactor);

      // Natural color output (slight gentle cool moonlight contrast at night without green tint)
      vec3 moonGrade = vec3(color.r * 0.97, color.g * 0.98, color.b * 1.03);
      color = mix(color, moonGrade, uNightFactor * 0.35);

      // Night-Vision IR Security Camera mode (active ONLY for TV CCTV camera feed pass!)
      if (uNightVision > 0.5) {
        float luma = dot(color, vec3(0.299, 0.587, 0.114));
        float boosted = clamp(pow(luma * 2.4 + 0.04, 0.78), 0.0, 1.0);
        float scan = 0.92 + 0.08 * sin(gl_FragCoord.y * 1.8);
        color = vec3(boosted * 0.16, boosted * 1.12, boosted * 0.24) * scan;
      }

      gl_FragColor = vec4(color, 1.0);
    }
  `;

  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      throw new Error('Shader error: ' + gl.getShaderInfoLog(sh));
    }
    return sh;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    const p = gl.createProgram();
    gl.attachShader(p, compileShader(gl, gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(p, compileShader(gl, gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error('Program link error: ' + gl.getProgramInfoLog(p));
    }
    return p;
  }

  // Geometry Builders
  function makeBoxMesh(gl, w, h, d, uvScaleOverride) {
    const hw = w / 2, hh = h / 2, hd = d / 2;
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];

    const faces = [
      // +Z front
      { n: [0, 0, 1],  v: [[-hw,-hh, hd], [ hw,-hh, hd], [ hw, hh, hd], [-hw, hh, hd]], uv: [w, h] },
      // -Z back
      { n: [0, 0,-1],  v: [[ hw,-hh,-hd], [-hw,-hh,-hd], [-hw, hh,-hd], [ hw, hh,-hd]], uv: [w, h] },
      // +X right
      { n: [1, 0, 0],  v: [[ hw,-hh, hd], [ hw,-hh,-hd], [ hw, hh,-hd], [ hw, hh, hd]], uv: [d, h] },
      // -X left
      { n: [-1, 0, 0], v: [[-hw,-hh,-hd], [-hw,-hh, hd], [-hw, hh, hd], [-hw, hh,-hd]], uv: [d, h] },
      // +Y top
      { n: [0, 1, 0],  v: [[-hw, hh, hd], [ hw, hh, hd], [ hw, hh,-hd], [-hw, hh,-hd]], uv: [w, d] },
      // -Y bottom
      { n: [0,-1, 0],  v: [[-hw,-hh,-hd], [ hw,-hh,-hd], [ hw,-hh, hd], [-hw,-hh, hd]], uv: [w, d] }
    ];

    faces.forEach((f, fi) => {
      const base = fi * 4;
      f.v.forEach((p) => {
        positions.push(p[0], p[1], p[2]);
        normals.push(f.n[0], f.n[1], f.n[2]);
      });
      const us = uvScaleOverride ? 1 : f.uv[0];
      const vs = uvScaleOverride ? 1 : f.uv[1];
      uvs.push(0, vs, us, vs, us, 0, 0, 0);
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    });

    return uploadMesh(gl, positions, normals, uvs, indices, [-hw, -hh, -hd], [hw, hh, hd]);
  }

  function makePleatedCurtainMesh(gl, width, height, depth, folds) {
    const f = Math.max(4, folds || 6);
    const segs = f * 6;
    const rows = 8;
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];

    // Symmetrical natural drapery pleats (zero directional sag into walls, crisp vertical folds)
    function sampleCloth(u, v) {
      const x = (u - 0.5) * width;
      const y = (0.5 - v) * height;
      const amp = (depth * 0.46) * (0.78 + 0.24 * Math.sin(v * Math.PI * 0.8) + 0.08 * v);
      const w1 = Math.sin(u * f * Math.PI * 2);
      const w2 = 0.14 * Math.sin(u * f * Math.PI * 4 + 0.4) * v;
      const z = (w1 + w2) * amp;
      return [x, y, z];
    }

    // Build front (+1) and back (-1) faces cleanly separated (8mm thickness) to prevent Z-fighting
    [1, -1].forEach((side) => {
      const base = positions.length / 3;
      const epsU = 1 / (segs * 2);
      const epsV = 1 / (rows * 2);
      for (let r = 0; r <= rows; r++) {
        const v = r / rows;
        for (let i = 0; i <= segs; i++) {
          const u = i / segs;
          const p = sampleCloth(u, v);
          const pu = sampleCloth(Math.min(1, u + epsU), v);
          const pu0 = sampleCloth(Math.max(0, u - epsU), v);
          const pv = sampleCloth(u, Math.min(1, v + epsV));
          const pv0 = sampleCloth(u, Math.max(0, v - epsV));

          const tx = pu[0] - pu0[0], ty = pu[1] - pu0[1], tz = pu[2] - pu0[2];
          const bx = pv[0] - pv0[0], by = pv[1] - pv0[1], bz = pv[2] - pv0[2];
          let nx = by * tz - bz * ty;
          let ny = bz * tx - bx * tz;
          let nz = bx * ty - by * tx;
          const nl = Math.hypot(nx, ny, nz) || 1;
          nx = (nx / nl) * side;
          ny = (ny / nl) * side;
          nz = (nz / nl) * side;

          positions.push(p[0], p[1], p[2] + side * 0.004);
          normals.push(nx, ny, nz);
          uvs.push(u, v);
        }
      }
      const stride = segs + 1;
      for (let r = 0; r < rows; r++) {
        for (let i = 0; i < segs; i++) {
          const a = base + r * stride + i;
          const b = a + 1;
          const c = a + stride;
          const d = c + 1;
          if (side > 0) {
            indices.push(a, c, d, a, d, b);
          } else {
            indices.push(a, d, c, a, b, d);
          }
        }
      }
    });

    return uploadMesh(
      gl, positions, normals, uvs, indices,
      [-width / 2, -height / 2, -depth],
      [width / 2, height / 2, depth]
    );
  }

  function makeCylinderMesh(gl, rTop, rBot, height, segs = 18, caps = true) {
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];
    const hh = height * 0.5;
    const slope = (rBot - rTop) / Math.max(0.0001, height);

    // Side wall
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const a = u * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const nl = Math.hypot(1, slope);
      const nx = ca / nl, ny = slope / nl, nz = sa / nl;

      positions.push(ca * rBot, -hh, sa * rBot);
      normals.push(nx, ny, nz);
      uvs.push(u, 1);

      positions.push(ca * rTop, hh, sa * rTop);
      normals.push(nx, ny, nz);
      uvs.push(u, 0);
    }
    for (let i = 0; i < segs; i++) {
      const a = i * 2;
      indices.push(a, a + 1, a + 3, a, a + 3, a + 2);
    }

    if (caps) {
      // Top cap (+Y)
      if (rTop > 0.0001) {
        const cIdx = positions.length / 3;
        positions.push(0, hh, 0);
        normals.push(0, 1, 0);
        uvs.push(0.5, 0.5);
        for (let i = 0; i <= segs; i++) {
          const a = (i / segs) * Math.PI * 2;
          positions.push(Math.cos(a) * rTop, hh, Math.sin(a) * rTop);
          normals.push(0, 1, 0);
          uvs.push(0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a));
        }
        for (let i = 0; i < segs; i++) {
          indices.push(cIdx, cIdx + 1 + i + 1, cIdx + 1 + i);
        }
      }
      // Bottom cap (-Y)
      if (rBot > 0.0001) {
        const cIdx = positions.length / 3;
        positions.push(0, -hh, 0);
        normals.push(0, -1, 0);
        uvs.push(0.5, 0.5);
        for (let i = 0; i <= segs; i++) {
          const a = (i / segs) * Math.PI * 2;
          positions.push(Math.cos(a) * rBot, -hh, Math.sin(a) * rBot);
          normals.push(0, -1, 0);
          uvs.push(0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a));
        }
        for (let i = 0; i < segs; i++) {
          indices.push(cIdx, cIdx + 1 + i, cIdx + 1 + i + 1);
        }
      }
    }

    const mr = Math.max(rTop, rBot);
    return uploadMesh(gl, positions, normals, uvs, indices, [-mr, -hh, -mr], [mr, hh, mr]);
  }

  // Smooth revolution / superellipse mesh (supports ovals, round bowls, hollow interiors & luxury tubs!)
  function makeLatheMesh(gl, points, segs = 24, opts = {}) {
    const scaleX = opts.scaleX || 1;
    const scaleZ = opts.scaleZ || 1;
    const superExp = opts.superExp || 1.0; // 1.0 = ellipse/circle, ~0.35 = rounded rectangle
    const invert = !!opts.invert;
    const slopeBackX = opts.slopeBackX || 0; // optional backrest lean along -X as y rises

    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];

    const rows = points.length;
    const minB = [Infinity, Infinity, Infinity];
    const maxB = [-Infinity, -Infinity, -Infinity];

    function shapeDir(a) {
      const ca = Math.cos(a), sa = Math.sin(a);
      if (superExp === 1.0) return [ca * scaleX, sa * scaleZ];
      const sx = Math.sign(ca) * Math.pow(Math.abs(ca), superExp) * scaleX;
      const sz = Math.sign(sa) * Math.pow(Math.abs(sa), superExp) * scaleZ;
      return [sx, sz];
    }

    const grid = [];
    for (let r = 0; r < rows; r++) {
      const [rad, y] = points[r];
      const rowPts = [];
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const [dx, dz] = shapeDir(a);
        let x = dx * rad;
        const z = dz * rad;
        if (slopeBackX && x < 0) {
          x += slopeBackX * y * (Math.abs(dx) / Math.max(0.001, scaleX));
        }
        rowPts.push([x, y, z]);
        if (x < minB[0]) minB[0] = x;
        if (y < minB[1]) minB[1] = y;
        if (z < minB[2]) minB[2] = z;
        if (x > maxB[0]) maxB[0] = x;
        if (y > maxB[1]) maxB[1] = y;
        if (z > maxB[2]) maxB[2] = z;
      }
      grid.push(rowPts);
    }

    for (let r = 0; r < rows; r++) {
      const v = r / Math.max(1, rows - 1);
      const rPrev = Math.max(0, r - 1);
      const rNext = Math.min(rows - 1, r + 1);
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const p = grid[r][i];
        const iPrev = (i - 1 + segs) % segs;
        const iNext = (i + 1) % segs;
        const pU1 = grid[r][iNext], pU0 = grid[r][iPrev];
        const pV1 = grid[rNext][i], pV0 = grid[rPrev][i];

        const tux = pU1[0] - pU0[0], tuy = pU1[1] - pU0[1], tuz = pU1[2] - pU0[2];
        const tvx = pV1[0] - pV0[0], tvy = pV1[1] - pV0[1], tvz = pV1[2] - pV0[2];
        // Outward normal: tv x tu (when points go bottom->top and angle goes 0..2pi)
        let nx = tvy * tuz - tvz * tuy;
        let ny = tvz * tux - tvx * tuz;
        let nz = tvx * tuy - tvy * tux;
        let nl = Math.hypot(nx, ny, nz);
        if (nl < 1e-5) {
          nx = 0; ny = (r === 0 ? -1 : 1); nz = 0;
        } else {
          nx /= nl; ny /= nl; nz /= nl;
        }
        if (invert) { nx = -nx; ny = -ny; nz = -nz; }

        positions.push(p[0], p[1], p[2]);
        normals.push(nx, ny, nz);
        uvs.push(u, v);
      }
    }

    const stride = segs + 1;
    for (let r = 0; r < rows - 1; r++) {
      for (let i = 0; i < segs; i++) {
        const a = r * stride + i;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        if (!invert) {
          indices.push(a, c, d, a, d, b);
        } else {
          indices.push(a, d, c, a, b, d);
        }
      }
    }

    return uploadMesh(gl, positions, normals, uvs, indices, minB, maxB);
  }

  function makeTorusMesh(gl, majorR, minorR, segsU = 26, segsV = 12, scaleX = 1, scaleZ = 1) {
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];
    const minB = [Infinity, Infinity, Infinity];
    const maxB = [-Infinity, -Infinity, -Infinity];

    for (let iu = 0; iu <= segsU; iu++) {
      const u = iu / segsU;
      const phi = u * Math.PI * 2;
      const cp = Math.cos(phi), sp = Math.sin(phi);
      for (let iv = 0; iv <= segsV; iv++) {
        const v = iv / segsV;
        const theta = v * Math.PI * 2;
        const ct = Math.cos(theta), st = Math.sin(theta);
        const r = majorR + minorR * ct;
        const x = r * cp * scaleX;
        const y = minorR * st;
        const z = r * sp * scaleZ;
        let nx = (ct * cp) / scaleX;
        let ny = st;
        let nz = (ct * sp) / scaleZ;
        const nl = Math.hypot(nx, ny, nz) || 1;
        positions.push(x, y, z);
        normals.push(nx / nl, ny / nl, nz / nl);
        uvs.push(u, v);
        if (x < minB[0]) minB[0] = x;
        if (y < minB[1]) minB[1] = y;
        if (z < minB[2]) minB[2] = z;
        if (x > maxB[0]) maxB[0] = x;
        if (y > maxB[1]) maxB[1] = y;
        if (z > maxB[2]) maxB[2] = z;
      }
    }

    const stride = segsV + 1;
    for (let iu = 0; iu < segsU; iu++) {
      for (let iv = 0; iv < segsV; iv++) {
        const a = iu * stride + iv;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        indices.push(a, b, d, a, d, c);
      }
    }

    return uploadMesh(gl, positions, normals, uvs, indices, minB, maxB);
  }

  let _nextMeshId = 1;
  function uploadMesh(gl, positions, normals, uvs, indices, minB, maxB, colors) {
    const posArr = positions instanceof Float32Array ? positions : new Float32Array(positions);
    const nrmArr = normals instanceof Float32Array ? normals : new Float32Array(normals);
    const uvArr  = uvs instanceof Float32Array ? uvs : new Float32Array(uvs);
    const idxArr = indices instanceof Uint16Array ? indices : new Uint16Array(indices);

    const posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, posArr, gl.STATIC_DRAW);

    const normBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
    gl.bufferData(gl.ARRAY_BUFFER, nrmArr, gl.STATIC_DRAW);

    const uvBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, uvArr, gl.STATIC_DRAW);

    let colorBuf = null;
    if (colors) {
      const colArr = colors instanceof Float32Array ? colors : new Float32Array(colors);
      colorBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, colorBuf);
      gl.bufferData(gl.ARRAY_BUFFER, colArr, gl.STATIC_DRAW);
    }

    const idxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idxArr, gl.STATIC_DRAW);

    const cx = (minB[0] + maxB[0]) * 0.5;
    const cy = (minB[1] + maxB[1]) * 0.5;
    const cz = (minB[2] + maxB[2]) * 0.5;
    const radius = Math.hypot(maxB[0] - cx, maxB[1] - cy, maxB[2] - cz) || 0.25;

    return {
      _id: _nextMeshId++,
      posBuf, normBuf, uvBuf, colorBuf, idxBuf,
      count: idxArr.length,
      min: minB,
      max: maxB,
      center: [cx, cy, cz],
      radius,
      _src: { positions: posArr, normals: nrmArr, uvs: uvArr, indices: idxArr }
    };
  }

  class SceneNode {
    constructor(opts = {}) {
      this.pos = opts.pos ? [...opts.pos] : [0, 0, 0];
      this.rot = opts.rot ? [...opts.rot] : [0, 0, 0];
      this.scale = opts.scale ? [...opts.scale] : [1, 1, 1];
      this.mesh = opts.mesh || null;
      this.tex = opts.tex || 'woodDark';
      this.color = opts.color ? [...opts.color] : [1, 1, 1];
      this.uvScale = opts.uvScale ? [...opts.uvScale] : [1, 1];
      this.emissive = opts.emissive || 0;
      this.highlight = 0;
      this.visible = opts.visible !== undefined ? opts.visible : true;
      this.noDraw = !!opts.noDraw;
      this.doubleSided = !!opts.doubleSided;
      this.dynamic = !!opts.dynamic;
      this.keepNode = !!opts.keepNode;
      this.maxDrawDist = opts.maxDrawDist || 0;
      this.skipSecondaryPass = !!opts.skipSecondaryPass;
      this.interactable = opts.interactable || null;
      this.children = [];
      this.parent = null;
      this.localMatrix = M4.identity();
      this.worldMatrix = M4.identity();
      this._trs = null;
      this.worldCenter = [0, 0, 0];
      this.worldRadius = 0;
    }

    add(child) {
      child.parent = this;
      this.children.push(child);
      return child;
    }

    updateMatrices(parentWorld, parentDirty = false) {
      const p = this.pos, r = this.rot, s = this.scale;
      let trsDirty = !this._trs;
      if (!trsDirty) {
        const t = this._trs;
        trsDirty = (
          t[0] !== p[0] || t[1] !== p[1] || t[2] !== p[2] ||
          t[3] !== r[0] || t[4] !== r[1] || t[5] !== r[2] ||
          t[6] !== s[0] || t[7] !== s[1] || t[8] !== s[2]
        );
      }
      if (trsDirty) {
        if (!this._trs) this._trs = new Float32Array(9);
        const t = this._trs;
        t[0] = p[0]; t[1] = p[1]; t[2] = p[2];
        t[3] = r[0]; t[4] = r[1]; t[5] = r[2];
        t[6] = s[0]; t[7] = s[1]; t[8] = s[2];
        M4.fromTRS(p, r, s, this.localMatrix);
      }
      const worldDirty = trsDirty || parentDirty;
      if (worldDirty) {
        if (parentWorld) {
          M4.multiply(parentWorld, this.localMatrix, this.worldMatrix);
        } else {
          this.worldMatrix.set(this.localMatrix);
        }
        if (this.mesh) {
          const wm = this.worldMatrix;
          const c = this.mesh.center || [0, 0, 0];
          this.worldCenter[0] = wm[0] * c[0] + wm[4] * c[1] + wm[8]  * c[2] + wm[12];
          this.worldCenter[1] = wm[1] * c[0] + wm[5] * c[1] + wm[9]  * c[2] + wm[13];
          this.worldCenter[2] = wm[2] * c[0] + wm[6] * c[1] + wm[10] * c[2] + wm[14];
          const sx = Math.hypot(wm[0], wm[1], wm[2]);
          const sy = Math.hypot(wm[4], wm[5], wm[6]);
          const sz = Math.hypot(wm[8], wm[9], wm[10]);
          const maxScale = sx > sy ? (sx > sz ? sx : sz) : (sy > sz ? sy : sz);
          this.worldRadius = (this.mesh.radius || 1.0) * maxScale;
        }
      }
      for (let i = 0; i < this.children.length; i++) {
        this.children[i].updateMatrices(this.worldMatrix, worldDirty);
      }
    }
  }

  class Engine3D {
    constructor(canvas) {
      this.canvas = canvas;
      const gl = canvas.getContext('webgl', { antialias: true, alpha: false });
      if (!gl) {
        throw new Error('WebGL não suportado neste navegador.');
      }
      this.gl = gl;
      this.program = createProgram(gl, VS_SRC, FS_SRC);
      this.textures = global.TextureFactory.buildTextures(gl);
      this.root = new SceneNode();
      this.lights = [];
      this.colliders = []; // { minX, maxX, minZ, maxZ, minY, maxY, active: fn|bool }
      this.interactiveNodes = [];
      this.mirrors = [];
      this.mirrorAvatar = null;
      this.handFlashlight = null;
      this.handRemote = null;
      this.handPlate = null;
      this.handBath = null;
      this.cctvMonitor = null;
      this.worldMeta = { fogNight: 0.068, fogDay: 0.042, ambientBoost: 0 };

      // Camera state
      this.player = {
        x: 0,
        y: 0,      // floor Y (0 = main floor, -3.2 = basement)
        vy: 0,
        z: 3.1,
        yaw: Math.PI, // looking toward Front Door (+Z)
        pitch: -0.04,
        eyeHeight: 1.62,
        crouch: false,
        radius: 0.34,
        hasFlashlight: false,
        flashlight: false,
        holdingRemote: false,
        holdingPlate: false,
        bathAnimActive: false,
        bathAnimPhase: 0,
        bathAnimMode: 'arms'
      };

      this.isNight = true;
      this.hoveredTarget = null;
      this.bobPhase = 0;

      // Attribute/Uniform locations
      this.locs = {
        aPos: gl.getAttribLocation(this.program, 'aPos'),
        aNormal: gl.getAttribLocation(this.program, 'aNormal'),
        aUV: gl.getAttribLocation(this.program, 'aUV'),
        aColor: gl.getAttribLocation(this.program, 'aColor'),
        uProj: gl.getUniformLocation(this.program, 'uProj'),
        uView: gl.getUniformLocation(this.program, 'uView'),
        uModel: gl.getUniformLocation(this.program, 'uModel'),
        uTex: gl.getUniformLocation(this.program, 'uTex'),
        uColorTint: gl.getUniformLocation(this.program, 'uColorTint'),
        uUVScale: gl.getUniformLocation(this.program, 'uUVScale'),
        uCamPos: gl.getUniformLocation(this.program, 'uCamPos'),
        uAmbient: gl.getUniformLocation(this.program, 'uAmbient'),
        uFogColor: gl.getUniformLocation(this.program, 'uFogColor'),
        uFogDensity: gl.getUniformLocation(this.program, 'uFogDensity'),
        uEmissive: gl.getUniformLocation(this.program, 'uEmissive'),
        uHighlight: gl.getUniformLocation(this.program, 'uHighlight'),
        uNightFactor: gl.getUniformLocation(this.program, 'uNightFactor'),
        uNightVision: gl.getUniformLocation(this.program, 'uNightVision'),
        uFlashOn: gl.getUniformLocation(this.program, 'uFlashOn'),
        uFlashPos: gl.getUniformLocation(this.program, 'uFlashPos'),
        uFlashDir: gl.getUniformLocation(this.program, 'uFlashDir'),
        uFlashColor: gl.getUniformLocation(this.program, 'uFlashColor'),
        uLightCount: gl.getUniformLocation(this.program, 'uLightCount')
      };

      this.cctvEnabled = false;
      this.tvPos = [-4.5, 0.99, -4.35];
      this._frameIdx = 0;
      this._cctvDirty = true;
      this._frustumPlanes = [
        new Float32Array(4), new Float32Array(4), new Float32Array(4),
        new Float32Array(4), new Float32Array(4), new Float32Array(4)
      ];
      this._pvMatrix = new Float32Array(16);
      this._passDrawList = [];

      this.lightLocs = [];
      for (let i = 0; i < 12; i++) {
        this.lightLocs.push({
          pos: gl.getUniformLocation(this.program, `uLightPos[${i}]`),
          color: gl.getUniformLocation(this.program, `uLightColor[${i}]`),
          range: gl.getUniformLocation(this.program, `uLightRange[${i}]`)
        });
      }

      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);

      this.resize();
      window.addEventListener('resize', () => this.resize());
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      const w = Math.max(1, Math.floor(this.canvas.clientWidth * dpr));
      const h = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
      this.gl.viewport(0, 0, w, h);
    }

    box(w, h, d, uvScaleOverride) {
      return makeBoxMesh(this.gl, w, h, d, uvScaleOverride);
    }

    curtainMesh(w, h, d, folds) {
      return makePleatedCurtainMesh(this.gl, w, h, d, folds);
    }

    cylinder(rTop, rBot, h, segs = 18, caps = true) {
      return makeCylinderMesh(this.gl, rTop, rBot, h, segs, caps);
    }

    lathe(points, segs = 24, opts = {}) {
      return makeLatheMesh(this.gl, points, segs, opts);
    }

    torus(majorR, minorR, segsU = 26, segsV = 12, scaleX = 1, scaleZ = 1) {
      return makeTorusMesh(this.gl, majorR, minorR, segsU, segsV, scaleX, scaleZ);
    }

    customMesh(positions, normals, uvs, indices, minB, maxB, colors) {
      return uploadMesh(this.gl, positions, normals, uvs, indices, minB, maxB, colors);
    }

    updateMesh(mesh, positions, normals) {
      const gl = this.gl;
      if (!mesh || !gl) return;
      if (positions && mesh.posBuf) {
        const pArr = positions instanceof Float32Array ? positions : new Float32Array(positions);
        gl.bindBuffer(gl.ARRAY_BUFFER, mesh.posBuf);
        if (mesh._dynReady && gl.bufferSubData) gl.bufferSubData(gl.ARRAY_BUFFER, 0, pArr);
        else gl.bufferData(gl.ARRAY_BUFFER, pArr, gl.DYNAMIC_DRAW || 0x88E8);
      }
      if (normals && mesh.normBuf) {
        const nArr = normals instanceof Float32Array ? normals : new Float32Array(normals);
        gl.bindBuffer(gl.ARRAY_BUFFER, mesh.normBuf);
        if (mesh._dynReady && gl.bufferSubData) gl.bufferSubData(gl.ARRAY_BUFFER, 0, nArr);
        else gl.bufferData(gl.ARRAY_BUFFER, nArr, gl.DYNAMIC_DRAW || 0x88E8);
      }
      mesh._dynReady = true;
    }

    createWorld(meta = {}) {
      return {
        root: new SceneNode(),
        lights: [],
        colliders: [],
        interactiveNodes: [],
        mirrors: [],
        mirrorAvatar: null,
        meta: {
          fogNight: meta.fogNight !== undefined ? meta.fogNight : 0.068,
          fogDay: meta.fogDay !== undefined ? meta.fogDay : 0.042,
          ambientBoost: meta.ambientBoost || 0
        }
      };
    }

    useWorld(world) {
      this.root = world.root;
      this.lights = world.lights;
      this.colliders = world.colliders;
      this.interactiveNodes = world.interactiveNodes;
      this.mirrors = world.mirrors;
      this.mirrorAvatar = world.mirrorAvatar;
      this.worldMeta = world.meta;
      this.hoveredTarget = null;
    }

    // Create a real-time WebGL FBO planar reflection mirror on a +X facing wall (e.g., bathroom mirror!)
    addPlanarMirror(cfg) {
      // cfg: { texKey, x, y, z, width, height, size, interactable }
      const gl = this.gl;
      const size = cfg.size || 512;
      const texKey = cfg.texKey || 'mirrorLive';

      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.textures[texKey] = tex;

      let fbo = null;
      if (gl.createFramebuffer && gl.createRenderbuffer) {
        fbo = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);

        const rb = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, size, size);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);

        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.bindRenderbuffer(gl.RENDERBUFFER, null);
      }

      // Dedicated +X facing quad whose UVs match off-axis FBO reflection coordinates exactly
      const hw = cfg.width * 0.5;
      const hh = cfg.height * 0.5;
      const quadMesh = this.customMesh(
        [0, -hh, hw,   0, -hh, -hw,   0, hh, -hw,   0, hh, hw],
        [1, 0, 0,      1, 0, 0,       1, 0, 0,      1, 0, 0],
        [1, 0,         0, 0,          0, 1,         1, 1],
        [0, 1, 2, 0, 2, 3],
        [-0.02, -hh, -hw], [0.02, hh, hw]
      );

      const node = this.addNode({
        pos: [cfg.x, cfg.y, cfg.z],
        mesh: quadMesh,
        tex: texKey,
        color: [0.88, 0.96, 0.94],
        emissive: 0.78,
        interactable: cfg.interactable || null
      });

      const mirror = {
        node, fbo, size,
        x: cfg.x, y: cfg.y, z: cfg.z,
        hw, hh
      };
      this.mirrors.push(mirror);
      return mirror;
    }

    setMirrorAvatar(node) {
      this.mirrorAvatar = node;
    }

    initCCTVMonitor(texKey = 'tvLiveFeed', size = 256) {
      const gl = this.gl;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.textures[texKey] = tex;

      let fbo = null;
      if (gl.createFramebuffer && gl.createRenderbuffer) {
        fbo = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        const rb = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, size, size);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.bindRenderbuffer(gl.RENDERBUFFER, null);
      }
      this.cctvMonitor = { fbo, texKey, size, activeCam: null };
      return this.cctvMonitor;
    }

    setCCTVCam(camCfg) {
      if (this.cctvMonitor) {
        if (this.cctvMonitor.activeCam !== (camCfg || null)) this._cctvDirty = true;
        this.cctvMonitor.activeCam = camCfg || null;
      }
    }

    setCCTVEnabled(on) {
      const next = !!on;
      if (this.cctvEnabled !== next) {
        this.cctvEnabled = next;
        if (next) this._cctvDirty = true;
      }
    }

    setTVPosition(x, y, z) {
      this.tvPos = [x, y, z];
    }

    bakeStaticGeometry(opts = {}) {
      const gl = this.gl;
      const cellXZ = opts.cellXZ || 18;
      const cellY = opts.cellY || 12;
      const maxVerts = opts.maxVerts || 52000;

      this.root.updateMatrices(null, true);

      const skipSet = new Set();
      if (this.handFlashlight) skipSet.add(this.handFlashlight);
      if (this.mirrorAvatar) skipSet.add(this.mirrorAvatar);
      if (this.mirrors) {
        for (let i = 0; i < this.mirrors.length; i++) {
          if (this.mirrors[i].node) skipSet.add(this.mirrors[i].node);
        }
      }

      const buckets = new Map();
      const mergedNodes = [];

      const visit = (node) => {
        if (!node || !node.visible || node.dynamic || skipSet.has(node)) return;
        const canBatchSelf = (
          node.mesh &&
          node.mesh._src &&
          !node.noDraw &&
          !node.interactable &&
          !node.keepNode &&
          node.emissive <= 0.001 &&
          node.tex !== 'bloodPool' &&
          !(node.tex === 'ceiling' && Math.abs(node.pos[1] - 3.06) < 0.05) &&
          !(this.cctvMonitor && node.tex === this.cctvMonitor.texKey)
        );
        if (canBatchSelf) {
          const cx = Math.floor(node.worldCenter[0] / cellXZ);
          const cy = Math.floor(node.worldCenter[1] / cellY);
          const cz = Math.floor(node.worldCenter[2] / cellXZ);
          const key = `${node.tex}|${node.doubleSided ? 1 : 0}|${cx},${cy},${cz}`;
          let arr = buckets.get(key);
          if (!arr) {
            arr = { tex: node.tex, doubleSided: node.doubleSided, nodes: [] };
            buckets.set(key, arr);
          }
          arr.nodes.push(node);
          mergedNodes.push(node);
        }
        for (let i = 0; i < node.children.length; i++) {
          visit(node.children[i]);
        }
      };
      visit(this.root);

      const batchRoot = new SceneNode({ dynamic: false });

      buckets.forEach((bucket) => {
        if (bucket.nodes.length < 2) return; // keep singletons intact

        let posOut = [], nrmOut = [], uvOut = [], colOut = [], idxOut = [];
        let minB = [Infinity, Infinity, Infinity];
        let maxB = [-Infinity, -Infinity, -Infinity];
        let vertBase = 0;

        const flushChunk = () => {
          if (idxOut.length === 0) return;
          const chunkMesh = uploadMesh(gl, posOut, nrmOut, uvOut, idxOut, minB, maxB, colOut);
          chunkMesh._src = null; // merged chunk never needs re-merging
          this.addNode({
            mesh: chunkMesh,
            tex: bucket.tex,
            doubleSided: bucket.doubleSided,
            color: [1, 1, 1],
            uvScale: [1, 1]
          }, batchRoot);
          posOut = []; nrmOut = []; uvOut = []; colOut = []; idxOut = [];
          minB = [Infinity, Infinity, Infinity];
          maxB = [-Infinity, -Infinity, -Infinity];
          vertBase = 0;
        };

        for (let ni = 0; ni < bucket.nodes.length; ni++) {
          const node = bucket.nodes[ni];
          const src = node.mesh._src;
          const vCount = src.positions.length / 3;
          if (vertBase + vCount > maxVerts) {
            flushChunk();
          }

          const wm = node.worldMatrix;
          const a00 = wm[0], a01 = wm[4], a02 = wm[8];
          const a10 = wm[1], a11 = wm[5], a12 = wm[9];
          const a20 = wm[2], a21 = wm[6], a22 = wm[10];
          const tx = wm[12], ty = wm[13], tz = wm[14];

          // Upper-3x3 cofactor matrix (= det * inverse-transpose) handles non-uniform scale normals cleanly!
          const c00 = a11 * a22 - a12 * a21;
          const c01 = a12 * a20 - a10 * a22;
          const c02 = a10 * a21 - a11 * a20;
          const c10 = a02 * a21 - a01 * a22;
          const c11 = a00 * a22 - a02 * a20;
          const c12 = a01 * a20 - a00 * a21;
          const c20 = a01 * a12 - a02 * a11;
          const c21 = a02 * a10 - a00 * a12;
          const c22 = a00 * a11 - a01 * a10;

          const cr = node.color[0], cg = node.color[1], cb = node.color[2];
          const uvs0 = node.uvScale[0], uvs1 = node.uvScale[1];
          const sp = src.positions, sn = src.normals, su = src.uvs, si = src.indices;

          for (let v = 0; v < vCount; v++) {
            const p3 = v * 3;
            const px = sp[p3], py = sp[p3 + 1], pz = sp[p3 + 2];
            const wx = a00 * px + a01 * py + a02 * pz + tx;
            const wy = a10 * px + a11 * py + a12 * pz + ty;
            const wz = a20 * px + a21 * py + a22 * pz + tz;
            posOut.push(wx, wy, wz);
            if (wx < minB[0]) minB[0] = wx;
            if (wy < minB[1]) minB[1] = wy;
            if (wz < minB[2]) minB[2] = wz;
            if (wx > maxB[0]) maxB[0] = wx;
            if (wy > maxB[1]) maxB[1] = wy;
            if (wz > maxB[2]) maxB[2] = wz;

            const nx = sn[p3], ny = sn[p3 + 1], nz = sn[p3 + 2];
            const wnx = c00 * nx + c01 * ny + c02 * nz;
            const wny = c10 * nx + c11 * ny + c12 * nz;
            const wnz = c20 * nx + c21 * ny + c22 * nz;
            const nl = Math.hypot(wnx, wny, wnz) || 1;
            nrmOut.push(wnx / nl, wny / nl, wnz / nl);

            const u2 = v * 2;
            uvOut.push(su[u2] * uvs0, su[u2 + 1] * uvs1);
            colOut.push(cr, cg, cb);
          }

          for (let k = 0; k < si.length; k++) {
            idxOut.push(vertBase + si[k]);
          }
          vertBase += vCount;

          node.mesh = null;
          node.noDraw = true;
        }
        flushChunk();
      });

      // Clear source arrays only after ALL shared mesh instances have been merged
      for (let i = 0; i < mergedNodes.length; i++) {
        // mesh references on mergedNodes were cleared; singletons keep _src only if small
      }

      // Prune dead leaf nodes whose meshes were merged so scene traversal stays tiny!
      const pruneEmpty = (node) => {
        for (let i = node.children.length - 1; i >= 0; i--) {
          const ch = node.children[i];
          pruneEmpty(ch);
          if (!ch.mesh && ch.children.length === 0 && !ch.interactable && !ch.dynamic && !ch.keepNode) {
            node.children.splice(i, 1);
          }
        }
      };
      pruneEmpty(this.root);

      this.root.add(batchRoot);
      this.root.updateMatrices(null, true);
      return mergedNodes.length;
    }

    addNode(opts, parent) {
      const node = new SceneNode(opts);
      (parent || this.root).add(node);
      if (node.interactable) {
        this.interactiveNodes.push(node);
      }
      return node;
    }

    addCollider(minX, maxX, minZ, maxZ, opts = {}) {
      this.colliders.push({
        minX, maxX, minZ, maxZ,
        minY: opts.minY !== undefined ? opts.minY : -0.5,
        maxY: opts.maxY !== undefined ? opts.maxY : 3.0,
        active: opts.active !== undefined ? opts.active : true
      });
    }

    addLight(pos, color, range, enabled = true) {
      const light = { pos: [...pos], color: [...color], range, enabled };
      this.lights.push(light);
      return light;
    }

    getEyePos() {
      const targetH = this.player.crouch ? 1.15 : 1.62;
      this.player.eyeHeight += (targetH - this.player.eyeHeight) * 0.2;
      const bob = Math.sin(this.bobPhase) * 0.028;
      return [this.player.x, this.player.y + this.player.eyeHeight + bob, this.player.z];
    }

    getForwardDir() {
      const cy = Math.cos(this.player.yaw), sy = Math.sin(this.player.yaw);
      const cp = Math.cos(this.player.pitch), sp = Math.sin(this.player.pitch);
      return [-sy * cp, sp, -cy * cp];
    }

    movePlayer(dx, dz) {
      if (this.player.noclip) {
        this.player.x += dx;
        this.player.z += dz;
        return;
      }
      const r = this.player.radius;
      const py = this.player.y;

      const collides = (nx, nz) => {
        for (let i = 0; i < this.colliders.length; i++) {
          const c = this.colliders[i];
          const isActive = typeof c.active === 'function' ? c.active() : c.active;
          if (!isActive) continue;
          if (py + 0.2 > c.maxY || py + 1.6 < c.minY) continue;
          const cx = clamp(nx, c.minX, c.maxX);
          const cz = clamp(nz, c.minZ, c.maxZ);
          const distSq = (nx - cx) * (nx - cx) + (nz - cz) * (nz - cz);
          if (distSq < r * r) return true;
        }
        return false;
      };

      // Separate axis sliding so player glides smoothly along walls & doorframes
      if (!collides(this.player.x + dx, this.player.z)) {
        this.player.x += dx;
      }
      if (!collides(this.player.x, this.player.z + dz)) {
        this.player.z += dz;
      }
    }

    hasLineOfSight(fromPos, toPos) {
      const dx = toPos[0] - fromPos[0];
      const dy = toPos[1] - fromPos[1];
      const dz = toPos[2] - fromPos[2];
      const invX = Math.abs(dx) > 1e-6 ? 1.0 / dx : 1e9;
      const invY = Math.abs(dy) > 1e-6 ? 1.0 / dy : 1e9;
      const invZ = Math.abs(dz) > 1e-6 ? 1.0 / dz : 1e9;

      for (let i = 0; i < this.colliders.length; i++) {
        const c = this.colliders[i];
        const active = typeof c.active === 'function' ? c.active() : c.active;
        if (!active) continue;
        // Block ONLY on real walls / closed doors (height >= 1.45m) or multi-story floor slabs (minY >= 2.0)
        const h = c.maxY - c.minY;
        if (h < 1.45 && c.minY < 2.0) continue;

        let tmin = 0.015;
        let tmax = 0.975;

        const tx1 = (c.minX - fromPos[0]) * invX;
        const tx2 = (c.maxX - fromPos[0]) * invX;
        tmin = Math.max(tmin, Math.min(tx1, tx2));
        tmax = Math.min(tmax, Math.max(tx1, tx2));
        if (tmax < tmin) continue;

        const ty1 = (c.minY - fromPos[1]) * invY;
        const ty2 = (c.maxY - fromPos[1]) * invY;
        tmin = Math.max(tmin, Math.min(ty1, ty2));
        tmax = Math.min(tmax, Math.max(ty1, ty2));
        if (tmax < tmin) continue;

        const tz1 = (c.minZ - fromPos[2]) * invZ;
        const tz2 = (c.maxZ - fromPos[2]) * invZ;
        tmin = Math.max(tmin, Math.min(tz1, tz2));
        tmax = Math.min(tmax, Math.max(tz1, tz2));
        if (tmax >= tmin) {
          return false; // blocked by solid wall / closed door / floor slab
        }
      }
      return true;
    }

    pickCenterInteractable(maxDist = 3.1) {
      const origin = this.getEyePos();
      const dir = this.getForwardDir();
      let best = null;
      let bestDist = maxDist;

      for (let i = 0; i < this.interactiveNodes.length; i++) {
        const n = this.interactiveNodes[i];
        if (!n.visible || !n.mesh || !n.interactable) continue;
        const wc = n.worldCenter;
        const reach = maxDist + (n.worldRadius || 1.5);
        const dx = wc[0] - origin[0], dy = wc[1] - origin[1], dz = wc[2] - origin[2];
        if (dx * dx + dy * dy + dz * dz > reach * reach) continue;
        const t = rayIntersectsOBB(origin, dir, n.worldMatrix, n.mesh.min, n.mesh.max);
        if (t !== null && t < bestDist) {
          bestDist = t;
          best = n;
        }
      }
      return best;
    }

    _extractFrustum(proj, view) {
      const pv = this._pvMatrix;
      M4.multiply(proj, view, pv);
      const planes = this._frustumPlanes;
      const setP = (idx, a, b, c, d) => {
        const l = Math.hypot(a, b, c) || 1;
        const p = planes[idx];
        p[0] = a / l; p[1] = b / l; p[2] = c / l; p[3] = d / l;
      };
      setP(0, pv[3] + pv[0], pv[7] + pv[4], pv[11] + pv[8],  pv[15] + pv[12]);
      setP(1, pv[3] - pv[0], pv[7] - pv[4], pv[11] - pv[8],  pv[15] - pv[12]);
      setP(2, pv[3] + pv[1], pv[7] + pv[5], pv[11] + pv[9],  pv[15] + pv[13]);
      setP(3, pv[3] - pv[1], pv[7] - pv[5], pv[11] - pv[9],  pv[15] - pv[13]);
      setP(4, pv[3] + pv[2], pv[7] + pv[6], pv[11] + pv[10], pv[15] + pv[14]);
      setP(5, pv[3] - pv[2], pv[7] - pv[6], pv[11] - pv[10], pv[15] - pv[14]);
    }

    _isSphereInFrustum(cx, cy, cz, r, camPos, maxDist) {
      const dx = cx - camPos[0], dy = cy - camPos[1], dz = cz - camPos[2];
      const lim = maxDist + r;
      if (dx * dx + dy * dy + dz * dz > lim * lim) return false;
      const planes = this._frustumPlanes;
      for (let i = 0; i < 6; i++) {
        const p = planes[i];
        if (p[0] * cx + p[1] * cy + p[2] * cz + p[3] < -r) return false;
      }
      return true;
    }

    _collectVisible(node, camPos, maxDist, out) {
      if (!node.visible) return;
      if (this._isSecondaryPass && node.skipSecondaryPass) return;
      if (node.mesh && !node.noDraw && !(this._skipTexKey && node.tex === this._skipTexKey)) {
        const limDist = (node.maxDrawDist && node.maxDrawDist < maxDist) ? node.maxDrawDist : maxDist;
        if (this._isSphereInFrustum(node.worldCenter[0], node.worldCenter[1], node.worldCenter[2], node.worldRadius || 1.0, camPos, limDist)) {
          out.push(node);
        }
      }
      for (let i = 0; i < node.children.length; i++) {
        this._collectVisible(node.children[i], camPos, maxDist, out);
      }
    }

    _drawPass(proj, view, camPos, maxDist) {
      const gl = this.gl;
      const list = this._passDrawList;
      list.length = 0;
      this._extractFrustum(proj, view);
      this._collectVisible(this.root, camPos, maxDist, list);
      if (list.length > 1) {
        list.sort((a, b) => (a.tex !== b.tex ? (a.tex < b.tex ? -1 : 1) : ((a.mesh._id || 0) - (b.mesh._id || 0))));
      }

      const locs = this.locs;
      let lastMesh = null;
      let lastTexKey = null;
      let lastDoubleSided = null;
      let colorAttribOn = null;

      gl.activeTexture(gl.TEXTURE0);

      for (let i = 0; i < list.length; i++) {
        const node = list[i];
        const m = node.mesh;

        if (m !== lastMesh) {
          lastMesh = m;
          gl.bindBuffer(gl.ARRAY_BUFFER, m.posBuf);
          gl.enableVertexAttribArray(locs.aPos);
          gl.vertexAttribPointer(locs.aPos, 3, gl.FLOAT, false, 0, 0);

          gl.bindBuffer(gl.ARRAY_BUFFER, m.normBuf);
          gl.enableVertexAttribArray(locs.aNormal);
          gl.vertexAttribPointer(locs.aNormal, 3, gl.FLOAT, false, 0, 0);

          gl.bindBuffer(gl.ARRAY_BUFFER, m.uvBuf);
          gl.enableVertexAttribArray(locs.aUV);
          gl.vertexAttribPointer(locs.aUV, 2, gl.FLOAT, false, 0, 0);

          if (locs.aColor >= 0) {
            if (m.colorBuf) {
              gl.bindBuffer(gl.ARRAY_BUFFER, m.colorBuf);
              if (colorAttribOn !== true) {
                gl.enableVertexAttribArray(locs.aColor);
                colorAttribOn = true;
              }
              gl.vertexAttribPointer(locs.aColor, 3, gl.FLOAT, false, 0, 0);
            } else if (colorAttribOn !== false) {
              gl.disableVertexAttribArray(locs.aColor);
              gl.vertexAttrib3f(locs.aColor, 1.0, 1.0, 1.0);
              colorAttribOn = false;
            }
          }
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.idxBuf);
        }

        if (node.tex !== lastTexKey) {
          lastTexKey = node.tex;
          gl.bindTexture(gl.TEXTURE_2D, this.textures[node.tex] || this.textures.woodDark);
        }

        if (node.doubleSided !== lastDoubleSided) {
          lastDoubleSided = node.doubleSided;
          if (node.doubleSided) gl.disable(gl.CULL_FACE);
          else gl.enable(gl.CULL_FACE);
        }

        gl.uniformMatrix4fv(locs.uModel, false, node.worldMatrix);
        gl.uniform3fv(locs.uColorTint, node.color);
        gl.uniform2fv(locs.uUVScale, node.uvScale);
        gl.uniform1f(locs.uEmissive, node.emissive);
        gl.uniform1f(locs.uHighlight, 0.0);

        gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
      }

      if (lastDoubleSided === true) gl.enable(gl.CULL_FACE);
      if (colorAttribOn === true && locs.aColor >= 0) {
        gl.disableVertexAttribArray(locs.aColor);
        gl.vertexAttrib3f(locs.aColor, 1.0, 1.0, 1.0);
      }
    }

    render() {
      const gl = this.gl;
      this._frameIdx++;
      const eye = this.getEyePos();
      const fwd = this.getForwardDir();

      // Update camera-locked 3D handheld flashlight when turned ON!
      if (this.handFlashlight) {
        this.handFlashlight.visible = !!this.player.flashlight;
        if (this.player.flashlight) {
          const yw = this.player.yaw, pt = this.player.pitch;
          const rx = Math.cos(yw), rz = -Math.sin(yw);
          const ux = Math.sin(yw) * Math.sin(pt), uy = Math.cos(pt), uz = Math.cos(yw) * Math.sin(pt);
          const bob = Math.sin(this.bobPhase || 0) * 0.008;
          this.handFlashlight.pos[0] = eye[0] + rx * 0.21 + ux * (-0.17 + bob) + fwd[0] * 0.38;
          this.handFlashlight.pos[1] = eye[1] + uy * (-0.17 + bob) + fwd[1] * 0.38;
          this.handFlashlight.pos[2] = eye[2] + rz * 0.21 + uz * (-0.17 + bob) + fwd[2] * 0.38;
          this.handFlashlight.rot[0] = pt + 0.04;
          this.handFlashlight.rot[1] = yw + 0.05;
          this.handFlashlight.rot[2] = 0;
        }
      }
      // Update camera-locked 3D handheld TV Remote in left hand when picked up!
      if (this.handRemote) {
        this.handRemote.visible = !!this.player.holdingRemote;
        if (this.player.holdingRemote) {
          const yw = this.player.yaw, pt = this.player.pitch;
          const rx = Math.cos(yw), rz = -Math.sin(yw);
          const ux = Math.sin(yw) * Math.sin(pt), uy = Math.cos(pt), uz = Math.cos(yw) * Math.sin(pt);
          const bob = Math.sin((this.bobPhase || 0) + 1.2) * 0.006;
          this.handRemote.pos[0] = eye[0] + rx * -0.22 + ux * (-0.18 + bob) + fwd[0] * 0.39;
          this.handRemote.pos[1] = eye[1] + uy * (-0.18 + bob) + fwd[1] * 0.39;
          this.handRemote.pos[2] = eye[2] + rz * -0.22 + uz * (-0.18 + bob) + fwd[2] * 0.39;
          this.handRemote.rot[0] = pt + 0.14;
          this.handRemote.rot[1] = yw - 0.08;
          this.handRemote.rot[2] = 0.08;
        }
      }
      // Update camera-locked 3D held Dinner Plate!
      if (this.handPlate) {
        this.handPlate.visible = !!this.player.holdingPlate;
        if (this.player.holdingPlate) {
          const yw = this.player.yaw, pt = this.player.pitch;
          const rx = Math.cos(yw), rz = -Math.sin(yw);
          const ux = Math.sin(yw) * Math.sin(pt), uy = Math.cos(pt), uz = Math.cos(yw) * Math.sin(pt);
          const bob = Math.sin(this.bobPhase || 0) * 0.006;
          this.handPlate.pos[0] = eye[0] + rx * 0.14 + ux * (-0.22 + bob) + fwd[0] * 0.42;
          this.handPlate.pos[1] = eye[1] + uy * (-0.22 + bob) + fwd[1] * 0.42;
          this.handPlate.pos[2] = eye[2] + rz * 0.14 + uz * (-0.22 + bob) + fwd[2] * 0.42;
          this.handPlate.rot[0] = pt * 0.35;
          this.handPlate.rot[1] = yw;
          this.handPlate.rot[2] = 0;
        }
      }
      // Update camera-locked 3D Bathing Scrub Arms Animation!
      if (this.handBath) {
        this.handBath.visible = !!this.player.bathAnimActive;
        if (this.player.bathAnimActive) {
          const yw = this.player.yaw, pt = this.player.pitch;
          const ux = Math.sin(yw) * Math.sin(pt), uy = Math.cos(pt), uz = Math.cos(yw) * Math.sin(pt);
          const ph = this.player.bathAnimPhase || 0;
          const isHead = this.player.bathAnimMode === 'head';
          const upOff = isHead ? (0.04 + Math.sin(ph) * 0.04) : (-0.20 + Math.cos(ph * 0.8) * 0.02);
          const sway = Math.sin(ph) * 0.045;
          const rx = Math.cos(yw), rz = -Math.sin(yw);
          this.handBath.pos[0] = eye[0] + rx * sway + ux * upOff + fwd[0] * 0.36;
          this.handBath.pos[1] = eye[1] + uy * upOff + fwd[1] * 0.36;
          this.handBath.pos[2] = eye[2] + rz * sway + uz * upOff + fwd[2] * 0.36;
          this.handBath.rot[0] = pt + (isHead ? 0.55 : 0.10);
          this.handBath.rot[1] = yw;
          this.handBath.rot[2] = Math.sin(ph * 1.4) * 0.14;
        }
      }

      this.root.updateMatrices(null);

      const bg = this.isNight ? [0.015, 0.017, 0.022] : [0.045, 0.048, 0.052];

      gl.useProgram(this.program);
      gl.uniform1i(this.locs.uTex, 0);

      // Setup shared lights + tactical circular spotlight beam (scaled by battery power!)
      const activeLights = [];
      const fPow = (this.player.flashlightPower !== undefined) ? Math.max(0, this.player.flashlightPower) : 1.0;
      const flashActuallyLit = !!this.player.flashlight && fPow > 0.02;
      if (flashActuallyLit) {
        activeLights.push({
          pos: [eye[0] + fwd[0] * 0.32, eye[1] - 0.10, eye[2] + fwd[2] * 0.32],
          color: this.isNight
            ? [0.22 * fPow, 0.28 * fPow, 0.25 * fPow]
            : [0.24 * fPow, 0.23 * fPow, 0.20 * fPow],
          range: Math.max(1.5, 4.4 * (0.45 + 0.55 * fPow))
        });
        gl.uniform1f(this.locs.uFlashOn, 1.0);
        gl.uniform3f(this.locs.uFlashPos, eye[0] + fwd[0] * 0.16, eye[1] - 0.10, eye[2] + fwd[2] * 0.16);
        gl.uniform3f(this.locs.uFlashDir, fwd[0], fwd[1], fwd[2]);
        const fc = this.player.flashlightColor || (this.isNight ? [1.0, 1.0, 0.92] : [1.0, 0.98, 0.86]);
        gl.uniform3f(this.locs.uFlashColor, fc[0] * fPow, fc[1] * fPow, fc[2] * fPow);
      } else {
        gl.uniform1f(this.locs.uFlashOn, 0.0);
        gl.uniform3f(this.locs.uFlashPos, 0, 0, 0);
        gl.uniform3f(this.locs.uFlashDir, 0, 0, -1);
        gl.uniform3f(this.locs.uFlashColor, 0, 0, 0);
      }

      const bindTopLights = (refPos, includeFlashFill) => {
        const candidates = [];
        for (let i = 0; i < this.lights.length; i++) {
          const l = this.lights[i];
          if (!l.enabled) continue;
          const dx = l.pos[0] - refPos[0];
          const dy = l.pos[1] - refPos[1];
          const dz = l.pos[2] - refPos[2];
          const maxR = l.range + 42.0;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 > maxR * maxR) continue;
          candidates.push({ l, d2 });
        }
        candidates.sort((a, b) => a.d2 - b.d2);

        const maxCount = 12;
        let count = 0;
        if (includeFlashFill && activeLights.length > 0) {
          const al = activeLights[0];
          const slot = this.lightLocs[0];
          gl.uniform3fv(slot.pos, al.pos);
          gl.uniform3fv(slot.color, al.color);
          gl.uniform1f(slot.range, al.range);
          count = 1;
        }
        for (let i = 0; i < candidates.length && count < maxCount; i++, count++) {
          const al = candidates[i].l;
          const slot = this.lightLocs[count];
          gl.uniform3fv(slot.pos, al.pos);
          gl.uniform3fv(slot.color, al.color);
          gl.uniform1f(slot.range, al.range);
        }
        if (this.locs.uLightCount !== null && this.locs.uLightCount !== undefined) {
          gl.uniform1i(this.locs.uLightCount, count);
        }
      };

      const boost = this.worldMeta.ambientBoost || 0;
      const setLightingUniforms = (nightOverride) => {
        if (this.player.devFullbright) {
          gl.uniform3f(this.locs.uAmbient, 0.95, 0.96, 0.98);
          gl.uniform3f(this.locs.uFogColor, 0.20, 0.24, 0.27);
          gl.uniform1f(this.locs.uFogDensity, 0.0002);
          gl.uniform1f(this.locs.uNightFactor, 0.0);
          return;
        }
        if (this.isNight) {
          gl.uniform3f(this.locs.uAmbient, 0.045 + boost * 0.5, 0.048 + boost * 0.5, 0.056 + boost * 0.6);
          gl.uniform3f(this.locs.uFogColor, 0.014, 0.016, 0.021);
          gl.uniform1f(this.locs.uFogDensity, this.worldMeta.fogNight);
          gl.uniform1f(this.locs.uNightFactor, nightOverride !== undefined ? nightOverride : 1.0);
        } else {
          gl.uniform3f(this.locs.uAmbient, 0.34 + boost * 0.5, 0.33 + boost * 0.5, 0.30 + boost * 0.5);
          gl.uniform3f(this.locs.uFogColor, 0.05, 0.055, 0.06);
          gl.uniform1f(this.locs.uFogDensity, this.worldMeta.fogDay);
          gl.uniform1f(this.locs.uNightFactor, nightOverride !== undefined ? nightOverride : 0.15);
        }
      };

      // --- Pass 0: Real-Time Exterior CCTV Camera Feed (only when TV ON & near Living Room, ~15fps!) ---
      const tvdx = eye[0] - this.tvPos[0], tvdy = eye[1] - this.tvPos[1], tvdz = eye[2] - this.tvPos[2];
      const nearTV = (tvdx * tvdx + tvdy * tvdy + tvdz * tvdz) < 110.0;
      const shouldRenderCCTV = (
        this.cctvEnabled &&
        this.cctvMonitor &&
        this.cctvMonitor.fbo &&
        this.cctvMonitor.activeCam &&
        gl.bindFramebuffer &&
        nearTV &&
        (this._cctvDirty || (this._frameIdx % 4 === 0))
      );
      if (shouldRenderCCTV) {
        this._cctvDirty = false;
        const cam = this.cctvMonitor.activeCam;
        const wasHandVis = this.handFlashlight ? this.handFlashlight.visible : false;
        const wasRemVis = this.handRemote ? this.handRemote.visible : false;
        const wasPlateVis = this.handPlate ? this.handPlate.visible : false;
        const wasBathVis = this.handBath ? this.handBath.visible : false;
        if (this.handFlashlight) this.handFlashlight.visible = false;
        if (this.handRemote) this.handRemote.visible = false;
        if (this.handPlate) this.handPlate.visible = false;
        if (this.handBath) this.handBath.visible = false;

        bindTopLights(cam.pos, false);
        gl.uniform1f(this.locs.uFlashOn, 0.0);
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.cctvMonitor.fbo);
        gl.viewport(0, 0, this.cctvMonitor.size, this.cctvMonitor.size);
        gl.clearColor(0.02, 0.025, 0.03, 1.0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        const cProj = M4.perspective((cam.fov || 70) * Math.PI / 180, 1.38, 0.25, 42.0);
        const cView = M4.viewFPS(cam.pos, cam.yaw, cam.pitch);
        gl.uniformMatrix4fv(this.locs.uProj, false, cProj);
        gl.uniformMatrix4fv(this.locs.uView, false, cView);
        gl.uniform3fv(this.locs.uCamPos, cam.pos);
        gl.uniform3f(this.locs.uAmbient, 0.42, 0.46, 0.44);
        gl.uniform3f(this.locs.uFogColor, 0.02, 0.06, 0.03);
        gl.uniform1f(this.locs.uFogDensity, 0.014);
        gl.uniform1f(this.locs.uNightFactor, 0.0);
        gl.uniform1f(this.locs.uNightVision, 1.0);
        this._skipTexKey = this.cctvMonitor.texKey;
        this._isSecondaryPass = true;
        this._drawPass(cProj, cView, cam.pos, 42.0);
        this._isSecondaryPass = false;
        this._skipTexKey = null;
        gl.uniform1f(this.locs.uNightVision, 0.0);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);

        gl.uniform1f(this.locs.uFlashOn, flashActuallyLit ? 1.0 : 0.0);
        if (this.handFlashlight) this.handFlashlight.visible = wasHandVis;
        if (this.handRemote) this.handRemote.visible = wasRemVis;
        if (this.handPlate) this.handPlate.visible = wasPlateVis;
        if (this.handBath) this.handBath.visible = wasBathVis;
      } else {
        gl.uniform1f(this.locs.uNightVision, 0.0);
      }

      bindTopLights(eye, flashActuallyLit);

      // --- Pass 1: Real-Time Planar Reflection Mirrors (updates whenever on reflecting side & potentially visible!) ---
      if (this.mirrors && this.mirrors.length && gl.bindFramebuffer && (this._frameIdx % 2 === 0)) {
        const wasHandMirrorVis = this.handFlashlight ? this.handFlashlight.visible : false;
        const wasRemMirrorVis = this.handRemote ? this.handRemote.visible : false;
        const wasPlateMirrorVis = this.handPlate ? this.handPlate.visible : false;
        if (this.handFlashlight) this.handFlashlight.visible = false;
        if (this.handRemote) this.handRemote.visible = false;
        if (this.handPlate) this.handPlate.visible = false;
        const fwd = this.getForwardDir();
        for (let mi = 0; mi < this.mirrors.length; mi++) {
          const m = this.mirrors[mi];
          if (!m.fbo) continue;
          const distX = eye[0] - m.x;
          if (distX <= 0.05 || distX > 13.5) continue;
          if (Math.abs(eye[2] - m.z) > 9.5 || Math.abs(eye[1] - m.y) > 3.2) continue;
          // Only skip if camera is pointing almost directly away from mirror and outside close range
          const toMx = m.x - eye[0], toMy = m.y - eye[1], toMz = m.z - eye[2];
          const dLen = Math.hypot(toMx, toMy, toMz) || 1;
          const viewDot = (fwd[0] * toMx + fwd[1] * toMy + fwd[2] * toMz) / dLen;
          if (distX > 3.8 && viewDot < -0.25) continue;

          if (this.mirrorAvatar) {
            this.mirrorAvatar.pos[0] = this.player.x;
            this.mirrorAvatar.pos[1] = this.player.y;
            this.mirrorAvatar.pos[2] = this.player.z;
            this.mirrorAvatar.rot[1] = this.player.yaw;
            this.mirrorAvatar.visible = true;
            this.mirrorAvatar.updateMatrices(this.root.worldMatrix, true);
          }

          m.node.visible = false;
          gl.bindFramebuffer(gl.FRAMEBUFFER, m.fbo);
          gl.viewport(0, 0, m.size, m.size);
          gl.clearColor(bg[0], bg[1], bg[2], 1.0);
          gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

          const eyeRef = [2 * m.x - eye[0], eye[1], eye[2]];
          const near = Math.max(0.08, distX);
          const farDist = Math.max(14.0, distX + 12.0);
          const mProj = M4.frustum(
            (m.z - m.hw) - eye[2],
            (m.z + m.hw) - eye[2],
            (m.y - m.hh) - eye[1],
            (m.y + m.hh) - eye[1],
            near,
            farDist
          );
          const mView = M4.viewFPS(eyeRef, -Math.PI * 0.5, 0);

          gl.uniformMatrix4fv(this.locs.uProj, false, mProj);
          gl.uniformMatrix4fv(this.locs.uView, false, mView);
          gl.uniform3fv(this.locs.uCamPos, eyeRef);
          setLightingUniforms(0.0);
          this._isSecondaryPass = true;
          this._drawPass(mProj, mView, eyeRef, farDist);
          this._isSecondaryPass = false;

          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          m.node.visible = true;
          if (this.mirrorAvatar) this.mirrorAvatar.visible = false;
        }
        if (this.handFlashlight) this.handFlashlight.visible = wasHandMirrorVis;
        if (this.handRemote) this.handRemote.visible = wasRemMirrorVis;
        if (this.handPlate) this.handPlate.visible = wasPlateMirrorVis;
      }

      // --- Pass 2: Main Camera Render ---
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.clearColor(bg[0], bg[1], bg[2], 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      const aspect = this.canvas.width / Math.max(1, this.canvas.height);
      const maxViewDist = this.isNight ? 66.0 : 85.0;
      const proj = M4.perspective(66 * Math.PI / 180, aspect, 0.08, maxViewDist);
      const view = M4.viewFPS(eye, this.player.yaw, this.player.pitch);

      gl.uniformMatrix4fv(this.locs.uProj, false, proj);
      gl.uniformMatrix4fv(this.locs.uView, false, view);
      gl.uniform3fv(this.locs.uCamPos, eye);
      setLightingUniforms();

      this._drawPass(proj, view, eye, maxViewDist);
    }

    drawNodeRecursive(node) {
      if (!node.visible) return;
      if (node.mesh && !node.noDraw && !(this._skipTexKey && node.tex === this._skipTexKey)) {
        const gl = this.gl;
        const m = node.mesh;
        gl.bindBuffer(gl.ARRAY_BUFFER, m.posBuf);
        gl.enableVertexAttribArray(this.locs.aPos);
        gl.vertexAttribPointer(this.locs.aPos, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, m.normBuf);
        gl.enableVertexAttribArray(this.locs.aNormal);
        gl.vertexAttribPointer(this.locs.aNormal, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, m.uvBuf);
        gl.enableVertexAttribArray(this.locs.aUV);
        gl.vertexAttribPointer(this.locs.aUV, 2, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.idxBuf);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.textures[node.tex] || this.textures.woodDark);
        gl.uniformMatrix4fv(this.locs.uModel, false, node.worldMatrix);
        gl.uniform3fv(this.locs.uColorTint, node.color);
        gl.uniform2fv(this.locs.uUVScale, node.uvScale);
        gl.uniform1f(this.locs.uEmissive, node.emissive);
        gl.uniform1f(this.locs.uHighlight, 0.0);
        if (node.doubleSided) gl.disable(gl.CULL_FACE);
        gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
        if (node.doubleSided) gl.enable(gl.CULL_FACE);
      }
      for (let i = 0; i < node.children.length; i++) {
        this.drawNodeRecursive(node.children[i]);
      }
    }
  }

  global.Engine3D = Engine3D;
})(window);
