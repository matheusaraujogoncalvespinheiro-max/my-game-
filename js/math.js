/* js/math.js — Vector, Matrix4, and Ray-OBB intersection helpers */
(function (global) {
  'use strict';

  const M4 = {
    identity() {
      return new Float32Array([
        1, 0, 0, 0,
        0, 1, 0, 0,
        0, 0, 1, 0,
        0, 0, 0, 1
      ]);
    },

    multiply(a, b, out) {
      out = out || new Float32Array(16);
      const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
      const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
      const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
      const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];

      let b0, b1, b2, b3;
      b0 = b[0]; b1 = b[1]; b2 = b[2]; b3 = b[3];
      out[0] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
      out[1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
      out[2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
      out[3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;

      b0 = b[4]; b1 = b[5]; b2 = b[6]; b3 = b[7];
      out[4] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
      out[5] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
      out[6] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
      out[7] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;

      b0 = b[8]; b1 = b[9]; b2 = b[10]; b3 = b[11];
      out[8]  = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
      out[9]  = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
      out[10] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
      out[11] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;

      b0 = b[12]; b1 = b[13]; b2 = b[14]; b3 = b[15];
      out[12] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
      out[13] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
      out[14] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
      out[15] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
      return out;
    },

    perspective(fovRad, aspect, near, far) {
      const f = 1.0 / Math.tan(fovRad / 2);
      const nf = 1 / (near - far);
      const out = new Float32Array(16);
      out[0] = f / aspect;
      out[5] = f;
      out[10] = (far + near) * nf;
      out[11] = -1;
      out[14] = (2 * far * near) * nf;
      return out;
    },

    frustum(left, right, bottom, top, near, far) {
      const rl = 1 / (right - left);
      const tb = 1 / (top - bottom);
      const nf = 1 / (near - far);
      const out = new Float32Array(16);
      out[0] = 2 * near * rl;
      out[5] = 2 * near * tb;
      out[8] = (right + left) * rl;
      out[9] = (top + bottom) * tb;
      out[10] = (far + near) * nf;
      out[11] = -1;
      out[14] = 2 * far * near * nf;
      return out;
    },

    fromTRS(pos, rot, scale, out) {
      out = out || new Float32Array(16);
      const sx = scale[0], sy = scale[1], sz = scale[2];
      const cx = Math.cos(rot[0]), sxr = Math.sin(rot[0]);
      const cy = Math.cos(rot[1]), syr = Math.sin(rot[1]);
      const cz = Math.cos(rot[2]), szr = Math.sin(rot[2]);

      // Rotation order: Y * X * Z (yaw, pitch, roll)
      const r00 = cy * cz + syr * sxr * szr;
      const r01 = cz * syr * sxr - cy * szr;
      const r02 = cx * syr;

      const r10 = cx * szr;
      const r11 = cx * cz;
      const r12 = -sxr;

      const r20 = -cz * syr + cy * sxr * szr;
      const r21 = syr * szr + cy * cz * sxr;
      const r22 = cy * cx;

      out[0] = r00 * sx; out[1] = r10 * sx; out[2]  = r20 * sx; out[3]  = 0;
      out[4] = r01 * sy; out[5] = r11 * sy; out[6]  = r21 * sy; out[7]  = 0;
      out[8] = r02 * sz; out[9] = r12 * sz; out[10] = r22 * sz; out[11] = 0;
      out[12] = pos[0];  out[13] = pos[1];  out[14] = pos[2];   out[15] = 1;
      return out;
    },

    viewFPS(eye, yaw, pitch) {
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      const cp = Math.cos(pitch), sp = Math.sin(pitch);

      // Forward vector when yaw=0 looks along -Z
      const fx = -sy * cp;
      const fy = sp;
      const fz = -cy * cp;

      // Right vector
      const rx = cy;
      const ry = 0;
      const rz = -sy;

      // Up = Right x Forward
      const ux = ry * fz - rz * fy;
      const uy = rz * fx - rx * fz;
      const uz = rx * fy - ry * fx;

      const out = new Float32Array(16);
      out[0] = rx; out[1] = ux; out[2]  = -fx; out[3]  = 0;
      out[4] = ry; out[5] = uy; out[6]  = -fy; out[7]  = 0;
      out[8] = rz; out[9] = uz; out[10] = -fz; out[11] = 0;
      out[12] = -(rx * eye[0] + ry * eye[1] + rz * eye[2]);
      out[13] = -(ux * eye[0] + uy * eye[1] + uz * eye[2]);
      out[14] = (fx * eye[0] + fy * eye[1] + fz * eye[2]);
      out[15] = 1;
      return out;
    },

    invert(m) {
      const out = new Float32Array(16);
      const m00 = m[0],  m01 = m[1],  m02 = m[2],  m03 = m[3];
      const m10 = m[4],  m11 = m[5],  m12 = m[6],  m13 = m[7];
      const m20 = m[8],  m21 = m[9],  m22 = m[10], m23 = m[11];
      const m30 = m[12], m31 = m[13], m32 = m[14], m33 = m[15];

      const b00 = m00 * m11 - m01 * m10;
      const b01 = m00 * m12 - m02 * m10;
      const b02 = m00 * m13 - m03 * m10;
      const b03 = m01 * m12 - m02 * m11;
      const b04 = m01 * m13 - m03 * m11;
      const b05 = m02 * m13 - m03 * m12;
      const b06 = m20 * m31 - m21 * m30;
      const b07 = m20 * m32 - m22 * m30;
      const b08 = m20 * m33 - m23 * m30;
      const b09 = m21 * m32 - m22 * m31;
      const b10 = m21 * m33 - m23 * m31;
      const b11 = m22 * m33 - m23 * m32;

      let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
      if (Math.abs(det) < 1e-10) return null;
      det = 1.0 / det;

      out[0]  = ( m11 * b11 - m12 * b10 + m13 * b09) * det;
      out[1]  = (-m01 * b11 + m02 * b10 - m03 * b09) * det;
      out[2]  = ( m31 * b05 - m32 * b04 + m33 * b03) * det;
      out[3]  = (-m21 * b05 + m22 * b04 - m23 * b03) * det;
      out[4]  = (-m10 * b11 + m12 * b08 - m13 * b07) * det;
      out[5]  = ( m00 * b11 - m02 * b08 + m03 * b07) * det;
      out[6]  = (-m30 * b05 + m32 * b02 - m33 * b01) * det;
      out[7]  = ( m20 * b05 - m22 * b02 + m23 * b01) * det;
      out[8]  = ( m10 * b10 - m11 * b08 + m13 * b06) * det;
      out[9]  = (-m00 * b10 + m01 * b08 - m03 * b06) * det;
      out[10] = ( m30 * b04 - m31 * b02 + m33 * b00) * det;
      out[11] = (-m20 * b04 + m21 * b02 - m23 * b00) * det;
      out[12] = (-m10 * b09 + m11 * b07 - m12 * b06) * det;
      out[13] = ( m00 * b09 - m01 * b07 + m02 * b06) * det;
      out[14] = (-m30 * b03 + m31 * b01 - m32 * b00) * det;
      out[15] = ( m20 * b03 - m21 * b01 + m22 * b00) * det;
      return out;
    },

    transformPoint(m, p) {
      return [
        m[0] * p[0] + m[4] * p[1] + m[8]  * p[2] + m[12],
        m[1] * p[0] + m[5] * p[1] + m[9]  * p[2] + m[13],
        m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]
      ];
    },

    transformDir(m, d) {
      return [
        m[0] * d[0] + m[4] * d[1] + m[8]  * d[2],
        m[1] * d[0] + m[5] * d[1] + m[9]  * d[2],
        m[2] * d[0] + m[6] * d[1] + m[10] * d[2]
      ];
    }
  };

  function rayIntersectsOBB(rayOrigin, rayDir, worldMatrix, localMin, localMax) {
    const inv = M4.invert(worldMatrix);
    if (!inv) return null;

    const o = M4.transformPoint(inv, rayOrigin);
    const d = M4.transformDir(inv, rayDir);

    let tmin = -Infinity;
    let tmax = Infinity;

    for (let i = 0; i < 3; i++) {
      if (Math.abs(d[i]) < 1e-8) {
        if (o[i] < localMin[i] || o[i] > localMax[i]) return null;
      } else {
        let t1 = (localMin[i] - o[i]) / d[i];
        let t2 = (localMax[i] - o[i]) / d[i];
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) return null;
      }
    }

    if (tmax < 0) return null;
    const t = tmin >= 0 ? tmin : tmax;
    return t;
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  global.Math3D = { M4, rayIntersectsOBB, clamp, lerp };
})(window);
