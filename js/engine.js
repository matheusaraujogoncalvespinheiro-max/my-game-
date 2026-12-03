/* js/engine.js — Self-contained WebGL 3D Engine with Point Lights, Fog, Collision & Raycast Picking */
(function (global) {
  'use strict';

  const { M4, rayIntersectsOBB, clamp } = global.Math3D;

  const VS_SRC = `
    attribute vec3 aPos;
    attribute vec3 aNormal;
    attribute vec2 aUV;

    uniform mat4 uProj;
    uniform mat4 uView;
    uniform mat4 uModel;

    varying vec3 vWorldPos;
    varying vec3 vNormal;
    varying vec2 vUV;

    void main() {
      vec4 wp = uModel * vec4(aPos, 1.0);
      vWorldPos = wp.xyz;
      vNormal = normalize(mat3(uModel) * aNormal);
      vUV = aUV;
      gl_Position = uProj * uView * wp;
    }
  `;

  const FS_SRC = `
    precision mediump float;

    varying vec3 vWorldPos;
    varying vec3 vNormal;
    varying vec2 vUV;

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

    #define MAX_LIGHTS 12
    uniform vec3 uLightPos[MAX_LIGHTS];
    uniform vec3 uLightColor[MAX_LIGHTS];
    uniform float uLightRange[MAX_LIGHTS];

    void main() {
      vec2 uv = vUV * uUVScale;
      vec4 texSample = texture2D(uTex, uv);
      vec3 albedo = texSample.rgb * uColorTint;

      vec3 N = normalize(vNormal);
      vec3 totalLight = uAmbient;

      for (int i = 0; i < MAX_LIGHTS; i++) {
        float range = uLightRange[i];
        if (range > 0.01) {
          vec3 Lvec = uLightPos[i] - vWorldPos;
          float dist = length(Lvec);
          if (dist < range) {
            vec3 L = Lvec / max(dist, 0.0001);
            float att = clamp(1.0 - dist / range, 0.0, 1.0);
            att = att * att;
            float diff = max(dot(N, L), 0.12);
            totalLight += uLightColor[i] * diff * att;
          }
        }
      }

      vec3 color = albedo * (totalLight + vec3(uEmissive));

      // Interactive hover subtle green-cyan rim tint
      if (uHighlight > 0.01) {
        color += vec3(0.10, 0.34, 0.24) * uHighlight;
      }

      // Exponential distance fog
      float viewDist = length(uCamPos - vWorldPos);
      float fogFactor = exp(-pow(viewDist * uFogDensity, 1.6));
      fogFactor = clamp(fogFactor, 0.0, 1.0);
      color = mix(uFogColor, color, fogFactor);

      // Night-vision / analog horror subtle green-teal grading
      vec3 nightTint = vec3(color.r * 0.72, color.g * 1.08 + color.r * 0.14, color.b * 0.88 + color.g * 0.08);
      color = mix(color, nightTint, uNightFactor * 0.65);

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

  function uploadMesh(gl, positions, normals, uvs, indices, minB, maxB) {
    const posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);

    const normBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);

    const uvBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uvs), gl.STATIC_DRAW);

    const idxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

    return {
      posBuf, normBuf, uvBuf, idxBuf,
      count: indices.length,
      min: minB,
      max: maxB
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
      this.interactable = opts.interactable || null;
      this.children = [];
      this.parent = null;
      this.localMatrix = M4.identity();
      this.worldMatrix = M4.identity();
    }

    add(child) {
      child.parent = this;
      this.children.push(child);
      return child;
    }

    updateMatrices(parentWorld) {
      M4.fromTRS(this.pos, this.rot, this.scale, this.localMatrix);
      if (parentWorld) {
        M4.multiply(parentWorld, this.localMatrix, this.worldMatrix);
      } else {
        this.worldMatrix.set(this.localMatrix);
      }
      for (let i = 0; i < this.children.length; i++) {
        this.children[i].updateMatrices(this.worldMatrix);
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
      this.worldMeta = { fogNight: 0.068, fogDay: 0.042, ambientBoost: 0 };

      // Camera state
      this.player = {
        x: 0,
        y: 0,      // floor Y (0 = main floor, -3.2 = basement)
        z: 3.1,
        yaw: Math.PI, // looking toward North/Front or South? Let's start facing Front Door (+Z): yaw = Math.PI
        pitch: -0.04,
        eyeHeight: 1.62,
        crouch: false,
        radius: 0.34,
        flashlight: true
      };

      this.isNight = true;
      this.hoveredTarget = null;
      this.bobPhase = 0;

      // Attribute/Uniform locations
      this.locs = {
        aPos: gl.getAttribLocation(this.program, 'aPos'),
        aNormal: gl.getAttribLocation(this.program, 'aNormal'),
        aUV: gl.getAttribLocation(this.program, 'aUV'),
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
        uNightFactor: gl.getUniformLocation(this.program, 'uNightFactor')
      };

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
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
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

    customMesh(positions, normals, uvs, indices, minB, maxB) {
      return uploadMesh(this.gl, positions, normals, uvs, indices, minB, maxB);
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

    pickCenterInteractable(maxDist = 3.1) {
      const origin = this.getEyePos();
      const dir = this.getForwardDir();
      let best = null;
      let bestDist = maxDist;

      for (let i = 0; i < this.interactiveNodes.length; i++) {
        const n = this.interactiveNodes[i];
        if (!n.visible || !n.mesh || !n.interactable) continue;
        const t = rayIntersectsOBB(origin, dir, n.worldMatrix, n.mesh.min, n.mesh.max);
        if (t !== null && t < bestDist) {
          bestDist = t;
          best = n;
        }
      }
      return best;
    }

    render() {
      const gl = this.gl;
      this.root.updateMatrices(null);

      // Update highlight states
      for (let i = 0; i < this.interactiveNodes.length; i++) {
        const n = this.interactiveNodes[i];
        const target = n === this.hoveredTarget ? 1.0 : 0.0;
        n.highlight += (target - n.highlight) * 0.25;
      }

      const bg = this.isNight ? [0.01, 0.03, 0.02] : [0.04, 0.05, 0.04];
      const eye = this.getEyePos();

      gl.useProgram(this.program);
      gl.uniform1i(this.locs.uTex, 0);

      // Setup shared lights once for both mirror reflection passes and main pass
      const activeLights = [];
      if (this.player.flashlight) {
        const fwd = this.getForwardDir();
        activeLights.push({
          pos: [eye[0] + fwd[0] * 0.3, eye[1] + fwd[1] * 0.25, eye[2] + fwd[2] * 0.3],
          color: this.isNight ? [0.72, 0.96, 0.82] : [0.78, 0.76, 0.65],
          range: 7.5
        });
      }

      const sortedRoomLights = this.lights
        .filter((l) => l.enabled)
        .map((l) => {
          const dx = l.pos[0] - eye[0];
          const dy = l.pos[1] - eye[1];
          const dz = l.pos[2] - eye[2];
          return { l, d2: dx * dx + dy * dy + dz * dz };
        })
        .sort((a, b) => a.d2 - b.d2);

      for (let i = 0; i < sortedRoomLights.length && activeLights.length < 12; i++) {
        activeLights.push(sortedRoomLights[i].l);
      }

      for (let i = 0; i < 12; i++) {
        const slot = this.lightLocs[i];
        if (i < activeLights.length) {
          const al = activeLights[i];
          gl.uniform3fv(slot.pos, al.pos);
          gl.uniform3fv(slot.color, al.color);
          gl.uniform1f(slot.range, al.range);
        } else {
          gl.uniform3f(slot.pos, 0, 0, 0);
          gl.uniform3f(slot.color, 0, 0, 0);
          gl.uniform1f(slot.range, 0.0);
        }
      }

      const boost = this.worldMeta.ambientBoost || 0;
      const setLightingUniforms = (nightOverride) => {
        if (this.isNight) {
          gl.uniform3f(this.locs.uAmbient, 0.14 + boost * 0.5, 0.21 + boost, 0.17 + boost * 0.7);
          gl.uniform3f(this.locs.uFogColor, 0.01, 0.035, 0.025);
          gl.uniform1f(this.locs.uFogDensity, this.worldMeta.fogNight);
          gl.uniform1f(this.locs.uNightFactor, nightOverride !== undefined ? nightOverride : 1.0);
        } else {
          gl.uniform3f(this.locs.uAmbient, 0.34 + boost * 0.5, 0.33 + boost * 0.5, 0.29 + boost * 0.5);
          gl.uniform3f(this.locs.uFogColor, 0.05, 0.06, 0.05);
          gl.uniform1f(this.locs.uFogDensity, this.worldMeta.fogDay);
          gl.uniform1f(this.locs.uNightFactor, nightOverride !== undefined ? nightOverride : 0.15);
        }
      };

      // --- Pass 1: Real-Time Planar Reflection Mirrors (when player is in front of mirror & nearby) ---
      if (this.mirrors && this.mirrors.length && gl.bindFramebuffer) {
        for (let mi = 0; mi < this.mirrors.length; mi++) {
          const m = this.mirrors[mi];
          if (!m.fbo) continue;
          const distX = eye[0] - m.x;
          const d2 = distX * distX + (eye[1] - m.y) * (eye[1] - m.y) + (eye[2] - m.z) * (eye[2] - m.z);
          if (distX <= 0.08 || d2 > 36.0) continue;

          // Position hidden player reflection avatar at player coords ONLY during mirror pass
          if (this.mirrorAvatar) {
            this.mirrorAvatar.pos[0] = this.player.x;
            this.mirrorAvatar.pos[1] = this.player.y;
            this.mirrorAvatar.pos[2] = this.player.z;
            this.mirrorAvatar.rot[1] = this.player.yaw;
            this.mirrorAvatar.visible = true;
            this.mirrorAvatar.updateMatrices(this.root.worldMatrix);
          }

          m.node.visible = false;
          gl.bindFramebuffer(gl.FRAMEBUFFER, m.fbo);
          gl.viewport(0, 0, m.size, m.size);
          gl.clearColor(bg[0], bg[1], bg[2], 1.0);
          gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

          const eyeRef = [2 * m.x - eye[0], eye[1], eye[2]];
          const near = Math.max(0.08, distX);
          const mProj = M4.frustum(
            (m.z - m.hw) - eye[2],
            (m.z + m.hw) - eye[2],
            (m.y - m.hh) - eye[1],
            (m.y + m.hh) - eye[1],
            near,
            24.0
          );
          const mView = M4.viewFPS(eyeRef, -Math.PI * 0.5, 0);

          gl.uniformMatrix4fv(this.locs.uProj, false, mProj);
          gl.uniformMatrix4fv(this.locs.uView, false, mView);
          gl.uniform3fv(this.locs.uCamPos, eyeRef);
          setLightingUniforms(0.0); // main pass applies final night grading once!

          this.drawNodeRecursive(this.root);

          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          m.node.visible = true;
          if (this.mirrorAvatar) this.mirrorAvatar.visible = false;
        }
      }

      // --- Pass 2: Main Camera Render ---
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.clearColor(bg[0], bg[1], bg[2], 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      const aspect = this.canvas.width / Math.max(1, this.canvas.height);
      const proj = M4.perspective(66 * Math.PI / 180, aspect, 0.08, 95.0);
      const view = M4.viewFPS(eye, this.player.yaw, this.player.pitch);

      gl.uniformMatrix4fv(this.locs.uProj, false, proj);
      gl.uniformMatrix4fv(this.locs.uView, false, view);
      gl.uniform3fv(this.locs.uCamPos, eye);
      setLightingUniforms();

      this.drawNodeRecursive(this.root);
    }

    drawNodeRecursive(node) {
      if (!node.visible) return;
      if (node.mesh && !node.noDraw) {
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
        gl.uniform1f(this.locs.uHighlight, node.highlight);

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
