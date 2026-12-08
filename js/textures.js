/* js/textures.js — Procedural high-detail Canvas textures for WebGL (zero CORS issues on file://) */
(function (global) {
  'use strict';

  function makeCanvas(w, h, drawFn) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    drawFn(ctx, w, h);
    return c;
  }

  function addNoise(ctx, w, h, amount) {
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * amount;
      d[i]     = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
    ctx.putImageData(img, 0, 0);
  }

  function buildTextures(gl) {
    const map = {};

    function upload(name, canvas, repeat) {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      gl.generateMipmap(gl.TEXTURE_2D);
      const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      map[name] = tex;
    }

    // 1. Dark Worn Wood Floorboards
    upload('woodFloor', makeCanvas(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#332419';
      ctx.fillRect(0, 0, w, h);
      const planks = 6;
      const pw = w / planks;
      for (let i = 0; i < planks; i++) {
        const shade = 42 + ((i * 19) % 18);
        ctx.fillStyle = `rgb(${shade + 14}, ${shade}, ${Math.max(12, shade - 12)})`;
        ctx.fillRect(i * pw + 1, 0, pw - 2, h);
        // grain lines
        ctx.strokeStyle = 'rgba(18, 10, 6, 0.35)';
        ctx.lineWidth = 1;
        for (let g = 0; g < 10; g++) {
          const gx = i * pw + 4 + Math.random() * (pw - 8);
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.bezierCurveTo(gx + 3, h * 0.33, gx - 3, h * 0.66, gx, h);
          ctx.stroke();
        }
        // plank seam
        ctx.fillStyle = '#150d08';
        ctx.fillRect(i * pw, 0, 2, h);
        const jointY = ((i * 97) % (h - 20)) + 10;
        ctx.fillRect(i * pw, jointY, pw, 2);
      }
      addNoise(ctx, w, h, 22);
    }), true);

    // 2. Seamless Exotic Molded Emerald-Obsidian Damask Hallway Wallpaper (512x512, zero horizontal tile seam)
    upload('wallpaperDark', makeCanvas(512, 512, (ctx, w, h) => {
      ctx.fillStyle = '#1b2b20';
      ctx.fillRect(0, 0, w, h);
      // Tactile silk strié vertical bands
      for (let x = 0; x < w; x += 32) {
        ctx.fillStyle = x % 64 === 0 ? 'rgba(8, 14, 10, 0.42)' : 'rgba(98, 128, 92, 0.16)';
        ctx.fillRect(x, 0, 16, h);
        ctx.fillStyle = 'rgba(170, 210, 155, 0.07)';
        ctx.fillRect(x + 15, 0, 2, h);
      }
      // Sculpted Art-Nouveau / Exotic Embossed Medallions repeating seamlessly on 64px grid
      for (let y = 32; y < h; y += 64) {
        for (let x = 32; x < w; x += 64) {
          ctx.strokeStyle = 'rgba(12, 18, 12, 0.65)';
          ctx.lineWidth = 3.0;
          ctx.beginPath();
          ctx.moveTo(x, y - 20);
          ctx.bezierCurveTo(x + 18, y - 8, x + 18, y + 8, x, y + 20);
          ctx.bezierCurveTo(x - 18, y + 8, x - 18, y - 8, x, y - 20);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(135, 165, 112, 0.34)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(x - 1, y - 21);
          ctx.bezierCurveTo(x + 17, y - 9, x + 17, y + 7, x - 1, y + 19);
          ctx.bezierCurveTo(x - 19, y + 7, x - 19, y - 9, x - 1, y - 21);
          ctx.stroke();
          ctx.fillStyle = 'rgba(165, 150, 96, 0.18)';
          ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill();
        }
      }
      // Organic resinous patina blobs kept cleanly away from Y=0/512 wrap border
      ctx.fillStyle = 'rgba(24, 32, 18, 0.24)';
      ctx.beginPath(); ctx.ellipse(140, 150, 52, 74, 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(390, 355, 62, 82, -0.1, 0, Math.PI * 2); ctx.fill();
      addNoise(ctx, w, h, 20);
    }), true);

    // 3. Seamless Exotic Venetian Plaster & Filigree Gold-Ochre Room Wallpaper (512x512)
    upload('wallpaperRoom', makeCanvas(512, 512, (ctx, w, h) => {
      ctx.fillStyle = '#3b3328';
      ctx.fillRect(0, 0, w, h);
      // Deep textured plaster swirls tiled smoothly inside interior
      for (let i = 0; i < 48; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 232, 188, 0.04)' : 'rgba(18, 12, 8, 0.06)';
        const px = 48 + ((i * 83) % (w - 96));
        const py = 48 + ((i * 119) % (h - 96));
        ctx.beginPath();
        ctx.ellipse(px, py, 44, 28, (i % 6) * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
      // Intricate ornamental double-diamond filigree motif
      for (let y = 32; y < h; y += 64) {
        for (let x = 32; x < w; x += 64) {
          ctx.strokeStyle = 'rgba(22, 16, 12, 0.45)';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(x, y - 19); ctx.lineTo(x + 15, y); ctx.lineTo(x, y + 19); ctx.lineTo(x - 15, y);
          ctx.closePath();
          ctx.stroke();
          ctx.strokeStyle = 'rgba(168, 144, 98, 0.34)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(x - 1, y - 19); ctx.lineTo(x + 14, y); ctx.lineTo(x - 1, y + 19); ctx.lineTo(x - 16, y);
          ctx.closePath();
          ctx.stroke();
          ctx.fillStyle = 'rgba(195, 165, 108, 0.25)';
          ctx.fillRect(x - 3, y - 3, 6, 6);
        }
      }
      addNoise(ctx, w, h, 18);
    }), true);

    // 4. Exotic Glazed Emerald-Jade Ceramic Bathroom Tiles with Ornamental Center Veining (512x512)
    upload('tileBath', makeCanvas(512, 512, (ctx, w, h) => {
      ctx.fillStyle = '#1d2724'; // Deep recessed mortar grout
      ctx.fillRect(0, 0, w, h);
      const step = 64;
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          const offset = (Math.floor(y / step) % 2) * (step * 0.5);
          const tx = (x + offset) % w;
          const v = 58 + (((x + y) / step) % 2) * 10 + (Math.random() * 8 | 0);
          ctx.fillStyle = `rgb(${v - 6}, ${v + 18}, ${v + 12})`;
          ctx.fillRect(tx + 3, y + 3, step - 6, step - 6);
          // Ornamental tile inset rhombus
          ctx.strokeStyle = 'rgba(175, 232, 222, 0.14)';
          ctx.lineWidth = 1;
          ctx.strokeRect(tx + 10, y + 10, step - 20, step - 20);
          // Beveled ceramic specular edge
          ctx.fillStyle = 'rgba(220, 250, 244, 0.20)';
          ctx.fillRect(tx + 3, y + 3, step - 6, 2);
          ctx.fillRect(tx + 3, y + 3, 2, step - 6);
          ctx.fillStyle = 'rgba(8, 14, 12, 0.35)';
          ctx.fillRect(tx + 3, y + step - 5, step - 6, 2);
        }
      }
      addNoise(ctx, w, h, 13);
    }), true);

    // 5. Kitchen Checkerboard Tile
    upload('tileKitchen', makeCanvas(256, 256, (ctx, w, h) => {
      const step = 32;
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          const dark = ((x / step) + (y / step)) % 2 === 0;
          ctx.fillStyle = dark ? '#242925' : '#4f4c41';
          ctx.fillRect(x, y, step, step);
          ctx.strokeStyle = '#151815';
          ctx.strokeRect(x, y, step, step);
        }
      }
      addNoise(ctx, w, h, 24);
    }), true);

    // 6. Basement Concrete
    upload('concrete', makeCanvas(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#2b2f2c';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(15, 22, 16, 0.35)';
      for (let i = 0; i < 14; i++) {
        ctx.beginPath();
        ctx.arc(Math.random() * w, Math.random() * h, 10 + Math.random() * 35, 0, Math.PI * 2);
        ctx.fill();
      }
      addNoise(ctx, w, h, 34);
    }), true);

    // 7. Dark Brown Wood-Paneled Ceiling (Forro Amadeirado Marrom Escuro)
    upload('ceiling', makeCanvas(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#24160e';
      ctx.fillRect(0, 0, w, h);
      const slats = 8;
      const sh = h / slats;
      for (let i = 0; i < slats; i++) {
        const y = i * sh;
        const baseR = 46 + ((i * 11) % 10);
        const baseG = 28 + ((i * 7) % 8);
        const baseB = 18 + ((i * 5) % 6);
        ctx.fillStyle = `rgb(${baseR}, ${baseG}, ${baseB})`;
        ctx.fillRect(0, y + 1, w, sh - 2);

        // Wood grain waves along each slat
        ctx.strokeStyle = 'rgba(18, 9, 5, 0.42)';
        ctx.lineWidth = 1;
        for (let g = 0; g < 6; g++) {
          const gy = y + 4 + (g / 6) * (sh - 8);
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.bezierCurveTo(w * 0.33, gy + 2, w * 0.66, gy - 2, w, gy);
          ctx.stroke();
        }

        // Tongue-and-groove dark bevel & seam
        ctx.fillStyle = '#120a05';
        ctx.fillRect(0, y, w, 2);
        ctx.fillStyle = 'rgba(78, 48, 30, 0.25)';
        ctx.fillRect(0, y + 2, w, 1);

        // Occasional end joint
        const jointX = ((i * 83 + 35) % (w - 30)) + 15;
        ctx.fillStyle = '#140b06';
        ctx.fillRect(jointX, y, 2, sh);
      }
      addNoise(ctx, w, h, 18);
    }), true);

    // 8. Elegant Interior Paneled Hardwood Door (512x1024)
    upload('woodDoor', makeCanvas(512, 1024, (ctx, w, h) => {
      // Rich varnished walnut base gradient
      const baseGrad = ctx.createLinearGradient(0, 0, w, h);
      baseGrad.addColorStop(0, '#5a3a24');
      baseGrad.addColorStop(0.45, '#4b2f1c');
      baseGrad.addColorStop(1, '#3b2314');
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, w, h);

      // Fine vertical wood grain across stiles & rails
      const drawWoodGrain = (x, y, gw, gh, vertical, density, alpha) => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, gw, gh);
        ctx.clip();
        for (let i = 0; i < density; i++) {
          const isLight = i % 3 === 0;
          ctx.strokeStyle = isLight
            ? `rgba(138, 92, 58, ${alpha * 0.55})`
            : `rgba(24, 12, 6, ${alpha})`;
          ctx.lineWidth = 1 + (i % 2) * 0.8;
          ctx.beginPath();
          if (vertical) {
            const gx = x + (i / density) * gw + Math.sin(i * 1.7) * 3;
            ctx.moveTo(gx, y);
            ctx.bezierCurveTo(
              gx + Math.sin(i * 0.9) * 5, y + gh * 0.33,
              gx - Math.cos(i * 1.1) * 5, y + gh * 0.66,
              gx + Math.sin(i * 0.5) * 3, y + gh
            );
          } else {
            const gy = y + (i / density) * gh + Math.cos(i * 1.3) * 2;
            ctx.moveTo(x, gy);
            ctx.bezierCurveTo(
              x + gw * 0.33, gy + Math.sin(i) * 4,
              x + gw * 0.66, gy - Math.cos(i) * 4,
              x + gw, gy
            );
          }
          ctx.stroke();
        }
        ctx.restore();
      };

      drawWoodGrain(0, 0, w, h, true, 90, 0.28);

      // Horizontal rails wood grain (top rail, lock rail, bottom rail)
      const rails = [
        [0, 0, w, 78],
        [0, 442, w, 96],
        [0, 916, w, 108]
      ];
      rails.forEach(([rx, ry, rw, rh]) => {
        ctx.fillStyle = 'rgba(38, 22, 12, 0.25)';
        ctx.fillRect(rx, ry, rw, rh);
        drawWoodGrain(rx, ry, rw, rh, false, 18, 0.26);
        // Subtle miter/joinery seam lines
        ctx.fillStyle = 'rgba(18, 9, 4, 0.55)';
        ctx.fillRect(rx, ry, rw, 2);
        ctx.fillRect(rx, ry + rh - 2, rw, 2);
      });

      // Vertical stiles subtle sheen (left, center mullion, right)
      const sheen = ctx.createLinearGradient(0, 0, w, 0);
      sheen.addColorStop(0, 'rgba(0,0,0,0.28)');
      sheen.addColorStop(0.08, 'rgba(255,215,170,0.06)');
      sheen.addColorStop(0.5, 'rgba(255,220,180,0.09)');
      sheen.addColorStop(0.92, 'rgba(255,215,170,0.05)');
      sheen.addColorStop(1, 'rgba(0,0,0,0.32)');
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, w, h);

      // Sculpted architectural raised panels with multi-step ogee bevels
      const drawElegantPanel = (x, y, pw, ph, archedTop) => {
        ctx.save();
        const r = archedTop ? Math.min(pw * 0.48, 52) : 6;

        const traceShape = (ox, oy, sw, sh, rr) => {
          ctx.beginPath();
          if (archedTop) {
            ctx.moveTo(ox, oy + sh);
            ctx.lineTo(ox, oy + rr);
            ctx.quadraticCurveTo(ox, oy, ox + sw * 0.5, oy);
            ctx.quadraticCurveTo(ox + sw, oy, ox + sw, oy + rr);
            ctx.lineTo(ox + sw, oy + sh);
            ctx.closePath();
          } else {
            ctx.rect(ox, oy, sw, sh);
          }
        };

        // Outer recessed channel shadow
        traceShape(x, y, pw, ph, r);
        ctx.fillStyle = '#24140b';
        ctx.fill();

        // Outer molding rim (warm illuminated wood)
        traceShape(x + 6, y + 6, pw - 12, ph - 12, Math.max(4, r - 6));
        const rimGrad = ctx.createLinearGradient(x, y, x + pw, y + ph);
        rimGrad.addColorStop(0, '#785134');
        rimGrad.addColorStop(0.45, '#593923');
        rimGrad.addColorStop(1, '#2b180d');
        ctx.fillStyle = rimGrad;
        ctx.fill();

        // Deep inner shadow groove
        traceShape(x + 15, y + 15, pw - 30, ph - 30, Math.max(4, r - 15));
        ctx.fillStyle = '#1e1008';
        ctx.fill();

        // Raised center panel face with bevel highlight
        traceShape(x + 22, y + 22, pw - 44, ph - 44, Math.max(4, r - 22));
        const faceGrad = ctx.createLinearGradient(x + 22, y + 22, x + pw - 22, y + ph - 22);
        faceGrad.addColorStop(0, '#6a462c');
        faceGrad.addColorStop(0.35, '#543520');
        faceGrad.addColorStop(0.85, '#3e2515');
        faceGrad.addColorStop(1, '#2f1b0e');
        ctx.fillStyle = faceGrad;
        ctx.fill();

        // Fine cathedral wood grain inside the raised panel
        ctx.save();
        traceShape(x + 22, y + 22, pw - 44, ph - 44, Math.max(4, r - 22));
        ctx.clip();
        drawWoodGrain(x + 20, y + 20, pw - 40, ph - 40, true, 26, 0.24);
        // Subtle satin varnish specular highlight
        const spec = ctx.createLinearGradient(x + 22, y + 22, x + 22, y + ph - 22);
        spec.addColorStop(0, 'rgba(255, 224, 185, 0.14)');
        spec.addColorStop(0.25, 'rgba(255, 224, 185, 0.02)');
        spec.addColorStop(1, 'rgba(0, 0, 0, 0.18)');
        ctx.fillStyle = spec;
        ctx.fillRect(x + 22, y + 22, pw - 44, ph - 44);
        ctx.restore();

        // Crisp bevel highlight line (top/left) & subtle gold-walnut hairline
        traceShape(x + 22, y + 22, pw - 44, ph - 44, Math.max(4, r - 22));
        ctx.strokeStyle = 'rgba(176, 128, 82, 0.42)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Fine dark outer outline
        traceShape(x, y, pw, ph, r);
        ctx.strokeStyle = 'rgba(12, 6, 3, 0.72)';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.restore();
      };

      // Classic elegant 4-panel layout with graceful arched top panels
      drawElegantPanel(52, 92, 182, 336, true);
      drawElegantPanel(278, 92, 182, 336, true);
      drawElegantPanel(52, 554, 182, 344, false);
      drawElegantPanel(278, 554, 182, 344, false);

      // Subtle decorative center trim inlay on the lock rail
      ctx.strokeStyle = 'rgba(168, 128, 74, 0.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(48, 460, w - 96, 60);

      // Edge bevel shading around entire door perimeter
      ctx.strokeStyle = 'rgba(15, 8, 4, 0.65)';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.strokeStyle = 'rgba(165, 118, 76, 0.25)';
      ctx.lineWidth = 2;
      ctx.strokeRect(10, 10, w - 20, h - 20);

      addNoise(ctx, w, h, 14);
    }), false);

    // 9. Grand Reinforced Front Door with Elegant Moldings, Brass Accents & Peephole (512x1024)
    upload('frontDoor', makeCanvas(512, 1024, (ctx, w, h) => {
      // Deep espresso-mahogany hardwood base
      const baseGrad = ctx.createLinearGradient(0, 0, w, h);
      baseGrad.addColorStop(0, '#3e2418');
      baseGrad.addColorStop(0.5, '#2f1a11');
      baseGrad.addColorStop(1, '#21120b');
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, w, h);

      // Rich mahogany wood grain
      for (let i = 0; i < 110; i++) {
        const gx = (i / 110) * w;
        ctx.strokeStyle = i % 3 === 0 ? 'rgba(115, 70, 44, 0.22)' : 'rgba(14, 6, 3, 0.36)';
        ctx.lineWidth = 1 + (i % 2) * 0.9;
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.bezierCurveTo(
          gx + Math.sin(i * 0.7) * 6, h * 0.33,
          gx - Math.cos(i * 0.9) * 6, h * 0.66,
          gx, h
        );
        ctx.stroke();
      }

      // Outer ornate brass-accented framing border
      ctx.strokeStyle = '#140a05';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, w - 10, h - 10);
      ctx.strokeStyle = 'rgba(182, 144, 76, 0.38)';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(22, 22, w - 44, h - 44);

      const drawGrandPanel = (x, y, pw, ph, arched) => {
        ctx.save();
        const r = arched ? Math.min(pw * 0.45, 72) : 0;
        const trace = (ox, oy, sw, sh, rr) => {
          ctx.beginPath();
          if (arched) {
            ctx.moveTo(ox, oy + sh);
            ctx.lineTo(ox, oy + rr);
            ctx.quadraticCurveTo(ox, oy, ox + sw * 0.5, oy);
            ctx.quadraticCurveTo(ox + sw, oy, ox + sw, oy + rr);
            ctx.lineTo(ox + sw, oy + sh);
            ctx.closePath();
          } else {
            ctx.rect(ox, oy, sw, sh);
          }
        };

        // Deep shadow recess
        trace(x, y, pw, ph, r);
        ctx.fillStyle = '#150a05';
        ctx.fill();

        // Sculpted mahogany molding
        trace(x + 7, y + 7, pw - 14, ph - 14, Math.max(4, r - 7));
        const mg = ctx.createLinearGradient(x, y, x + pw, y + ph);
        mg.addColorStop(0, '#5e3925');
        mg.addColorStop(0.5, '#3e2316');
        mg.addColorStop(1, '#1d0f08');
        ctx.fillStyle = mg;
        ctx.fill();

        // Inner dark step
        trace(x + 17, y + 17, pw - 34, ph - 34, Math.max(4, r - 17));
        ctx.fillStyle = '#130905';
        ctx.fill();

        // Raised center bevel
        trace(x + 25, y + 25, pw - 50, ph - 50, Math.max(4, r - 25));
        const fg = ctx.createLinearGradient(x + 25, y + 25, x + pw - 25, y + ph - 25);
        fg.addColorStop(0, '#513120');
        fg.addColorStop(0.45, '#3a2115');
        fg.addColorStop(1, '#22120a');
        ctx.fillStyle = fg;
        ctx.fill();

        // Thin antique gold/brass inlay pinstripe inside molding
        trace(x + 25, y + 25, pw - 50, ph - 50, Math.max(4, r - 25));
        ctx.strokeStyle = 'rgba(186, 148, 80, 0.42)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      };

      // Grand arched top panel (around peephole) + twin tall lower panels
      drawGrandPanel(58, 72, w - 116, 360, true);
      drawGrandPanel(58, 490, 180, 385, false);
      drawGrandPanel(274, 490, 180, 385, false);

      // Decorative horizontal carved lock rail with subtle brass line
      ctx.fillStyle = 'rgba(15, 7, 3, 0.5)';
      ctx.fillRect(34, 448, w - 68, 26);
      ctx.fillStyle = 'rgba(182, 144, 76, 0.32)';
      ctx.fillRect(58, 460, w - 116, 2);

      // Ornate Antique Brass Peephole Rosette at eye height (~31% from top)
      const py = 315;
      const pGrad = ctx.createRadialGradient(w / 2 - 4, py - 4, 4, w / 2, py, 28);
      pGrad.addColorStop(0, '#e5c678');
      pGrad.addColorStop(0.55, '#9d7d38');
      pGrad.addColorStop(1, '#4c3a16');
      ctx.fillStyle = pGrad;
      ctx.beginPath(); ctx.arc(w / 2, py, 26, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#2a1e0a';
      ctx.lineWidth = 3;
      ctx.stroke();
      // Peephole dark optical glass lens + tiny specular glint
      ctx.fillStyle = '#07130d';
      ctx.beginPath(); ctx.arc(w / 2, py, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(165, 240, 210, 0.45)';
      ctx.beginPath(); ctx.arc(w / 2 - 4, py - 4, 3.5, 0, Math.PI * 2); ctx.fill();

      // Brushed brass kickplate along bottom of front door
      const kpGrad = ctx.createLinearGradient(0, h - 108, 0, h - 22);
      kpGrad.addColorStop(0, '#c8a65a');
      kpGrad.addColorStop(0.35, '#9c7c39');
      kpGrad.addColorStop(0.7, '#b5944b');
      kpGrad.addColorStop(1, '#685122');
      ctx.fillStyle = kpGrad;
      ctx.fillRect(36, h - 104, w - 72, 76);
      ctx.strokeStyle = '#33250e';
      ctx.lineWidth = 3;
      ctx.strokeRect(36, h - 104, w - 72, 76);
      // Corner rivets on kickplate
      ctx.fillStyle = '#4a3817';
      [[48, h - 92], [w - 48, h - 92], [48, h - 40], [w - 48, h - 40]].forEach(([rx, ry]) => {
        ctx.beginPath(); ctx.arc(rx, ry, 4, 0, Math.PI * 2); ctx.fill();
      });

      addNoise(ctx, w, h, 14);
    }), false);

    // 9b. Elegant Door Trim / Molded Hardwood Frame Texture
    upload('doorTrim', makeCanvas(128, 256, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, '#23150c');
      g.addColorStop(0.22, '#3d2516');
      g.addColorStop(0.5, '#4b2f1c');
      g.addColorStop(0.78, '#362013');
      g.addColorStop(1, '#1d1009');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 36; i++) {
        const x = (i / 36) * w;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(18, 9, 4, 0.35)' : 'rgba(120, 82, 52, 0.16)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + Math.sin(i) * 2, h);
        ctx.stroke();
      }
      addNoise(ctx, w, h, 10);
    }), true);

    // 9c. Brushed Antique Brass / Gold Hardware Texture
    upload('brassPolished', makeCanvas(128, 128, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#e3c578');
      g.addColorStop(0.35, '#b89445');
      g.addColorStop(0.65, '#d6b667');
      g.addColorStop(1, '#7d6126');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 2) {
        ctx.fillStyle = y % 4 === 0 ? 'rgba(255, 244, 200, 0.08)' : 'rgba(40, 28, 8, 0.09)';
        ctx.fillRect(0, y, w, 1);
      }
      addNoise(ctx, w, h, 8);
    }), true);

    // 10. Luxury Black Velvet / Heavy Blackout Pleated Curtain Fabric (512x512)
    upload('curtain', makeCanvas(512, 512, (ctx, w, h) => {
      // Deep charcoal-black velvet with clear readable satin fold crests in both Night & Day lighting
      const base = ctx.createLinearGradient(0, 0, 0, h);
      base.addColorStop(0, '#22242a');
      base.addColorStop(0.5, '#191b20');
      base.addColorStop(1, '#111216');
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);

      // Rich sculptural vertical drapery pleats with velvety sheen on crests
      const pleatW = 32;
      for (let x = 0; x < w; x += pleatW) {
        const g = ctx.createLinearGradient(x, 0, x + pleatW, 0);
        g.addColorStop(0.0, 'rgba(4, 4, 6, 0.88)');
        g.addColorStop(0.28, 'rgba(38, 41, 48, 0.65)');
        g.addColorStop(0.48, 'rgba(78, 84, 96, 0.72)');
        g.addColorStop(0.68, 'rgba(34, 37, 44, 0.62)');
        g.addColorStop(1.0, 'rgba(3, 3, 5, 0.92)');
        ctx.fillStyle = g;
        ctx.fillRect(x, 0, pleatW, h);
      }

      // Fine woven velvet micro-texture lines
      ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
      for (let y = 0; y < h; y += 3) {
        ctx.fillRect(0, y, w, 1);
      }
      ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
      for (let x = 0; x < w; x += 4) {
        ctx.fillRect(x, 0, 1, h);
      }

      // Tailored header band & double-stitched bottom weighted hem
      ctx.fillStyle = 'rgba(56, 60, 70, 0.45)';
      ctx.fillRect(0, 0, w, 26);
      ctx.strokeStyle = 'rgba(105, 112, 126, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 26); ctx.lineTo(w, 26);
      ctx.moveTo(0, h - 22); ctx.lineTo(w, h - 22);
      ctx.moveTo(0, h - 16); ctx.lineTo(w, h - 16);
      ctx.stroke();

      // Soft bottom drape weight gradient
      const hem = ctx.createLinearGradient(0, h * 0.74, 0, h);
      hem.addColorStop(0, 'rgba(0,0,0,0)');
      hem.addColorStop(1, 'rgba(4,4,6,0.58)');
      ctx.fillStyle = hem;
      ctx.fillRect(0, 0, w, h);

      addNoise(ctx, w, h, 9);
    }), true);

    // 11. Sleek Black Waterproof Bathroom Shower Curtain (512x512)
    upload('showerCurtain', makeCanvas(512, 512, (ctx, w, h) => {
      const base = ctx.createLinearGradient(0, 0, 0, h);
      base.addColorStop(0, '#262930');
      base.addColorStop(0.6, '#1c1f25');
      base.addColorStop(1, '#121418');
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);

      // Sleek waterproof satin vertical folds & subtle waffle weave
      const step = 32;
      for (let x = 0; x < w; x += step) {
        const g = ctx.createLinearGradient(x, 0, x + step, 0);
        g.addColorStop(0, 'rgba(5, 6, 8, 0.85)');
        g.addColorStop(0.45, 'rgba(84, 92, 102, 0.58)');
        g.addColorStop(1, 'rgba(5, 6, 8, 0.88)');
        ctx.fillStyle = g;
        ctx.fillRect(x, 0, step, h);
      }
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
      ctx.lineWidth = 1;
      for (let y = 0; y < h; y += 16) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(92, 100, 112, 0.45)';
      ctx.fillRect(0, 0, w, 24);
      addNoise(ctx, w, h, 8);
    }), true);

    // 11b. Glossy Ceramic Porcelain (for realistic 3D toilet & bathtub)
    upload('porcelainGloss', makeCanvas(256, 256, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#eef5f3');
      g.addColorStop(0.35, '#dce7e4');
      g.addColorStop(0.68, '#e8f1ef');
      g.addColorStop(1, '#bccbc7');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // Soft porcelain glaze sheen band
      const sheen = ctx.createRadialGradient(w * 0.32, h * 0.28, 12, w * 0.35, h * 0.32, w * 0.65);
      sheen.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
      sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, w, h);
      addNoise(ctx, w, h, 4);
    }), true);

    // 11c. Polished Mirror Chrome (faucets, shower column, flush lever, drain, curtain rings)
    upload('chromePolished', makeCanvas(128, 128, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0.0, '#6e7978');
      g.addColorStop(0.22, '#dbe8e6');
      g.addColorStop(0.42, '#99a8a6');
      g.addColorStop(0.62, '#eef7f6');
      g.addColorStop(0.84, '#5a6564');
      g.addColorStop(1.0, '#8e9c9a');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      addNoise(ctx, w, h, 4);
    }), true);

    // 11d. Showerhead Nozzle Face Plate (metallic disc with water jet micro-nozzles)
    upload('showerNozzles', makeCanvas(256, 256, (ctx, w, h) => {
      const cx = w / 2, cy = h / 2;
      const bg = ctx.createRadialGradient(cx, cy, 10, cx, cy, w * 0.5);
      bg.addColorStop(0, '#cfdcd9');
      bg.addColorStop(0.82, '#8b9997');
      bg.addColorStop(1, '#4b5655');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      // Concentric rings of dark silicone water jet nozzles
      [26, 52, 78, 102].forEach((rad, ri) => {
        const count = 8 + ri * 6;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2;
          const nx = cx + Math.cos(a) * rad;
          const ny = cy + Math.sin(a) * rad;
          ctx.fillStyle = '#253130';
          ctx.beginPath(); ctx.arc(nx, ny, 4.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#6f8582';
          ctx.beginPath(); ctx.arc(nx - 1, ny - 1, 1.5, 0, Math.PI * 2); ctx.fill();
        }
      });
    }), false);

    // 11e. Swirling Animated Water Texture (Toilet Bowl Vortex & Shower Water)
    upload('waterSwirl', makeCanvas(256, 256, (ctx, w, h) => {
      const cx = w / 2, cy = h / 2;
      const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, w * 0.52);
      g.addColorStop(0, '#1e5b6e');
      g.addColorStop(0.35, '#3b8da3');
      g.addColorStop(0.75, '#6ec3d4');
      g.addColorStop(1, '#a9e6f0');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // Spiral water streaks & white foam highlights for realistic flush swirl!
      for (let arm = 0; arm < 7; arm++) {
        const baseA = (arm / 7) * Math.PI * 2;
        ctx.strokeStyle = arm % 2 === 0 ? 'rgba(235, 252, 255, 0.55)' : 'rgba(18, 68, 84, 0.42)';
        ctx.lineWidth = arm % 2 === 0 ? 5 : 4;
        ctx.beginPath();
        for (let s = 0; s <= 40; s++) {
          const t = s / 40;
          const r = 10 + t * (w * 0.46);
          const a = baseA + t * 3.8;
          const x = cx + Math.cos(a) * r;
          const y = cy + Math.sin(a) * r;
          if (s === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      // Specular water shimmer droplets
      ctx.fillStyle = 'rgba(240, 255, 255, 0.45)';
      for (let i = 0; i < 42; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = 18 + Math.random() * 98;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1.5 + Math.random() * 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }), true);

    // 11f. Falling Shower Water Stream Texture
    upload('waterStream', makeCanvas(128, 256, (ctx, w, h) => {
      ctx.fillStyle = '#7ecde0';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 24; i++) {
        const x = (i / 24) * w;
        const g = ctx.createLinearGradient(x, 0, x, h);
        g.addColorStop(0, 'rgba(230, 252, 255, 0.9)');
        g.addColorStop(0.5, 'rgba(145, 224, 240, 0.55)');
        g.addColorStop(1, 'rgba(240, 255, 255, 0.95)');
        ctx.fillStyle = g;
        ctx.fillRect(x, 0, 3, h);
      }
      addNoise(ctx, w, h, 14);
    }), true);

    // 12. Persian Rug
    upload('rug', makeCanvas(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#4c1f1c';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#8b6a3a';
      ctx.lineWidth = 10;
      ctx.strokeRect(12, 12, w - 24, h - 24);
      ctx.strokeStyle = '#22362a';
      ctx.lineWidth = 5;
      ctx.strokeRect(26, 26, w - 52, h - 52);
      // center medallion
      ctx.fillStyle = '#28362a';
      ctx.beginPath();
      ctx.moveTo(w / 2, 48); ctx.lineTo(w - 48, h / 2);
      ctx.lineTo(w / 2, h - 48); ctx.lineTo(48, h / 2);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#9b7b48';
      ctx.lineWidth = 3;
      ctx.stroke();
      addNoise(ctx, w, h, 28);
    }), false);

    // 13. Trapdoor Wood/Iron
    upload('trapdoor', makeCanvas(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#2c1e14';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 42) {
        ctx.fillStyle = '#18100a';
        ctx.fillRect(0, y, w, 3);
      }
      ctx.strokeStyle = '#535852';
      ctx.lineWidth = 8;
      ctx.strokeRect(6, 6, w - 12, h - 12);
      // iron pull ring
      ctx.beginPath();
      ctx.arc(w / 2, h - 46, 18, 0, Math.PI * 2);
      ctx.stroke();
      addNoise(ctx, w, h, 24);
    }), false);

    // 14. Eerie Night Exterior Backdrop (seen through windows!)
    upload('exteriorNight', makeCanvas(512, 256, (ctx, w, h) => {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#020b07');
      sky.addColorStop(0.6, '#072216');
      sky.addColorStop(1, '#04120c');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
      // distant favela hill silhouette
      ctx.fillStyle = '#030d09';
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, 145);
      ctx.lineTo(80, 105);
      ctx.lineTo(175, 118);
      ctx.lineTo(260, 155);
      ctx.lineTo(512, 148);
      ctx.lineTo(512, h);
      ctx.closePath();
      ctx.fill();
      // glowing tiny green windows on the hill
      ctx.fillStyle = '#58f2a8';
      [[42, 130], [64, 120], [92, 118], [116, 132], [148, 128], [164, 142]].forEach(([wx, wy]) => {
        ctx.fillRect(wx, wy, 7, 5);
      });
      // HGP Hospital building silhouette on right
      ctx.fillStyle = '#05160e';
      ctx.fillRect(300, 92, 175, 120);
      ctx.fillStyle = '#3ee08f';
      ctx.fillRect(338, 106, 14, 14); // cross vertical
      ctx.fillRect(333, 111, 24, 5);  // cross horiz
      ctx.font = 'bold 20px monospace';
      ctx.fillText('HGP', 366, 121);
      ctx.fillStyle = '#6cf7b5';
      ctx.fillRect(318, 155, 22, 14);
      ctx.fillRect(352, 155, 22, 14);
      ctx.fillRect(428, 145, 24, 18);
      addNoise(ctx, w, h, 14);
    }), false);

    // 15. CRT TV Screen (Emergency HGP Broadcast)
    upload('tvAlert', makeCanvas(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#05150e';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#48f0a4';
      ctx.font = 'bold 16px monospace';
      ctx.fillText('ALERTA EMERGENCY', 38, 56);
      ctx.fillStyle = '#8efce0';
      ctx.font = '13px monospace';
      ctx.fillText('FIQUEM EM CASA.', 56, 102);
      ctx.fillText('TRANQUEM AS PORTAS.', 42, 132);
      ctx.fillText('FECHEM AS CORTINAS.', 40, 162);
      ctx.fillStyle = '#38a872';
      ctx.font = '11px monospace';
      ctx.fillText('HGP URGENCIA - CANAL 03', 38, 212);
      // scanlines
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 2);
      addNoise(ctx, w, h, 30);
    }), false);

    // 16. CRT TV Off / Static
    upload('tvOff', makeCanvas(128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#090d0b';
      ctx.fillRect(0, 0, w, h);
      addNoise(ctx, w, h, 18);
    }), false);

    // 17. Corkboard with Notes & Symptom Guide
    upload('corkboard', makeCanvas(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#6f5033';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#3b2817';
      ctx.lineWidth = 10;
      ctx.strokeRect(0, 0, w, h);
      // pinned papers
      ctx.fillStyle = '#cfc7ae';
      ctx.fillRect(22, 30, 92, 145);
      ctx.fillRect(134, 34, 96, 114);
      ctx.fillStyle = '#9cc0a8';
      ctx.fillRect(138, 162, 86, 64);
      ctx.fillStyle = '#222';
      ctx.font = 'bold 10px monospace';
      ctx.fillText('SINTOMAS HGP:', 28, 54);
      ctx.font = '9px monospace';
      ctx.fillText('- Dentes brancos', 28, 76);
      ctx.fillText('- Olhos vermelhos', 28, 96);
      ctx.fillText('- Unhas sujas', 28, 116);
      ctx.fillText('- Nao confie', 28, 136);
      ctx.fillText('LIGAR: 192-HGP', 142, 60);
      // red pins
      ctx.fillStyle = '#a33';
      [[66, 36], [180, 40], [178, 168]].forEach(([px, py]) => {
        ctx.beginPath(); ctx.arc(px, py, 4, 0, Math.PI * 2); ctx.fill();
      });
      addNoise(ctx, w, h, 18);
    }), false);

    // 18. Fridge Interior
    upload('fridgeInside', makeCanvas(128, 256, (ctx, w, h) => {
      ctx.fillStyle = '#9eb6ae';
      ctx.fillRect(0, 0, w, h);
      // shelves
      ctx.fillStyle = '#5f766f';
      [60, 120, 180].forEach((y) => ctx.fillRect(4, y, w - 8, 5));
      // items
      ctx.fillStyle = '#d7e3dd'; ctx.fillRect(18, 26, 22, 34); // milk
      ctx.fillStyle = '#a44842'; ctx.fillRect(54, 34, 18, 26); // can
      ctx.fillStyle = '#4e7a5a'; ctx.fillRect(84, 24, 20, 36); // bottle
      ctx.fillStyle = '#c8aa64'; ctx.fillRect(26, 88, 32, 32); // jar
      ctx.fillStyle = '#8b493f'; ctx.fillRect(72, 146, 34, 34); // food box
      addNoise(ctx, w, h, 14);
    }), false);

    // 19. Simple Generic Materials
    function solidTex(name, baseHex, noiseAmt) {
      upload(name, makeCanvas(128, 128, (ctx, w, h) => {
        ctx.fillStyle = baseHex;
        ctx.fillRect(0, 0, w, h);
        addNoise(ctx, w, h, noiseAmt || 18);
      }), true);
    }

    solidTex('woodFurniture', '#4a3222', 20);
    solidTex('woodDark', '#2b1d13', 18);
    solidTex('fabricSofa', '#3b4a3e', 24);
    solidTex('fabricBed', '#4a534d', 24);
    solidTex('pillow', '#9da69e', 16);
    solidTex('metal', '#4e5552', 20);
    solidTex('whitePorcelain', '#9aa8a0', 14);
    solidTex('mirror', '#4a685e', 16);
    solidTex('painting1', '#222b24', 22);
    solidTex('cardboard', '#6d573d', 24);
    solidTex('lampGlow', '#d8f7cc', 8);

    // 20. Exterior Cena 2 & HGP Textures
    upload('grassDark', makeCanvas(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#0e2316';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 420; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        ctx.strokeStyle = i % 3 === 0 ? '#1c3d26' : '#09170e';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (Math.random() - 0.5) * 6, y - 6 - Math.random() * 8);
        ctx.stroke();
      }
      addNoise(ctx, w, h, 24);
    }), true);

    upload('dirtPath', makeCanvas(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#242b23';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 160; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(54, 65, 50, 0.35)' : 'rgba(12, 16, 12, 0.4)';
        ctx.beginPath();
        ctx.arc(Math.random() * w, Math.random() * h, 1.5 + Math.random() * 5, 0, Math.PI * 2);
        ctx.fill();
      }
      addNoise(ctx, w, h, 26);
    }), true);

    upload('wallGraffiti', makeCanvas(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#384038';
      ctx.fillRect(0, 0, w, h);
      // Weathering & grime
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, 'rgba(10,14,10,0.45)');
      g.addColorStop(0.5, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(8,14,9,0.7)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // Spray-paint crown + CV tag (from cena 1.jpg / Cena 2.jpg)
      ctx.strokeStyle = '#090b09';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(95, 76); ctx.lineTo(88, 52); ctx.lineTo(110, 66);
      ctx.lineTo(128, 44); ctx.lineTo(146, 66); ctx.lineTo(168, 52); ctx.lineTo(160, 76);
      ctx.closePath();
      ctx.stroke();
      ctx.font = 'bold 92px sans-serif';
      ctx.fillStyle = '#090b09';
      ctx.fillText('CV', 62, 174);
      addNoise(ctx, w, h, 28);
    }), false);

    upload('basketball', makeCanvas(128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#5a321d';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, h / 2, w * 0.38, -1.2, 1.2); ctx.stroke();
      ctx.beginPath(); ctx.arc(w, h / 2, w * 0.38, Math.PI - 1.2, Math.PI + 1.2); ctx.stroke();
      addNoise(ctx, w, h, 24);
    }), false);

    upload('carPaint', makeCanvas(128, 128, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#2a414b');
      g.addColorStop(0.5, '#1d3038');
      g.addColorStop(1, '#121f24');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      addNoise(ctx, w, h, 10);
    }), true);

    upload('carGlass', makeCanvas(128, 128, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#071210');
      g.addColorStop(0.45, '#19352c');
      g.addColorStop(0.55, '#0c1c18');
      g.addColorStop(1, '#040a08');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#050908';
      ctx.lineWidth = 6;
      ctx.strokeRect(2, 2, w - 4, h - 4);
      addNoise(ctx, w, h, 8);
    }), false);

    upload('carSideWindow', makeCanvas(256, 128, (ctx, w, h) => {
      // Dark tinted glass with central black B-pillar
      ctx.fillStyle = '#091512';
      ctx.fillRect(0, 0, w, h);
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, 'rgba(35, 72, 58, 0.35)');
      g.addColorStop(1, 'rgba(4, 10, 8, 0.2)');
      ctx.fillStyle = g;
      ctx.fillRect(8, 8, w - 16, h - 16);
      // Black B-pillar divider & door frame trim
      ctx.fillStyle = '#050807';
      ctx.fillRect(w * 0.45, 0, 22, h);
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#060a08';
      ctx.strokeRect(0, 0, w, h);
      addNoise(ctx, w, h, 8);
    }), false);

    upload('carRear', makeCanvas(512, 256, (ctx, w, h) => {
      // Metallic HB20 slate body
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#253841');
      bg.addColorStop(0.45, '#1b2b33');
      bg.addColorStop(1, '#101a1f');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Sculpted tailgate crease & bumper step
      ctx.strokeStyle = 'rgba(8, 14, 16, 0.7)';
      ctx.lineWidth = 4;
      ctx.strokeRect(44, 6, w - 88, 154);

      // Iconic Hyundai HB20 angular wraparound taillights (left & right)
      const drawTail = (left) => {
        ctx.save();
        if (!left) {
          ctx.translate(w, 0);
          ctx.scale(-1, 1);
        }
        ctx.fillStyle = '#6d2525';
        ctx.beginPath();
        ctx.moveTo(10, 14);
        ctx.lineTo(132, 34);
        ctx.lineTo(116, 74);
        ctx.lineTo(14, 64);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#140c0c';
        ctx.lineWidth = 3;
        ctx.stroke();
        // Inner white/amber reverse strip
        ctx.fillStyle = '#8faaa0';
        ctx.beginPath();
        ctx.moveTo(64, 38);
        ctx.lineTo(116, 44);
        ctx.lineTo(108, 60);
        ctx.lineTo(60, 54);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      };
      drawTail(true);
      drawTail(false);

      // Chrome Hyundai (H) Emblem centered
      ctx.strokeStyle = '#9cc0b4';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(w / 2, 46, 22, 13, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(w / 2 - 11, 54); ctx.lineTo(w / 2 - 6, 38);
      ctx.moveTo(w / 2 + 6, 54);  ctx.lineTo(w / 2 + 11, 38);
      ctx.moveTo(w / 2 - 8, 46);  ctx.lineTo(w / 2 + 8, 46);
      ctx.stroke();

      // HB20 & HYUNDAI small badges
      ctx.fillStyle = '#85a89d';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('HB20', 76, 124);
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('HYUNDAI', w - 134, 124);

      // Recessed license plate pocket & plate (V0S008 / HGP)
      ctx.fillStyle = '#0d1619';
      ctx.fillRect(w / 2 - 76, 112, 152, 54);
      ctx.fillStyle = '#4c6d5f';
      ctx.fillRect(w / 2 - 64, 122, 128, 36);
      ctx.strokeStyle = '#21352d';
      ctx.lineWidth = 2;
      ctx.strokeRect(w / 2 - 64, 122, 128, 36);
      ctx.fillStyle = '#08140e';
      ctx.font = 'bold 21px monospace';
      ctx.fillText('VOS008', w / 2 - 42, 148);

      // Lower dark diffuser & reflectors
      ctx.fillStyle = '#090e10';
      ctx.fillRect(28, 198, w - 56, 48);
      ctx.fillStyle = '#5c2020';
      ctx.fillRect(46, 206, 42, 10);
      ctx.fillRect(w - 88, 206, 42, 10);

      addNoise(ctx, w, h, 10);
    }), false);

    upload('carFrontGrille', makeCanvas(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#1b2b33';
      ctx.fillRect(0, 0, w, h);
      // Hyundai Hexagonal Grille
      ctx.fillStyle = '#080e0f';
      ctx.beginPath();
      ctx.moveTo(64, 34); ctx.lineTo(w - 64, 34);
      ctx.lineTo(w - 46, 74); ctx.lineTo(w - 68, 112);
      ctx.lineTo(68, 112); ctx.lineTo(46, 74);
      ctx.closePath();
      ctx.fill();
      // Grille slats & Hyundai badge
      ctx.strokeStyle = '#25383c';
      ctx.lineWidth = 3;
      for (let y = 52; y < 104; y += 14) {
        ctx.beginPath(); ctx.moveTo(58, y); ctx.lineTo(w - 58, y); ctx.stroke();
      }
      ctx.strokeStyle = '#90b6aa';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(w / 2, 46, 16, 9, 0, 0, Math.PI * 2); ctx.stroke();
      addNoise(ctx, w, h, 10);
    }), false);

    upload('carWheel', makeCanvas(128, 128, (ctx, w, h) => {
      const cx = w / 2, cy = h / 2;
      ctx.fillStyle = '#0b0e0d';
      ctx.fillRect(0, 0, w, h);
      // Alloy rim circle
      ctx.fillStyle = '#52635d';
      ctx.beginPath(); ctx.arc(cx, cy, 38, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#141a18';
      ctx.beginPath(); ctx.arc(cx, cy, 31, 0, Math.PI * 2); ctx.fill();
      // 5 twin-spoke HB20 alloy spokes
      ctx.strokeStyle = '#7c928a';
      ctx.lineWidth = 5;
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 8, cy + Math.sin(a) * 8);
        ctx.lineTo(cx + Math.cos(a) * 33, cy + Math.sin(a) * 33);
        ctx.stroke();
      }
      ctx.fillStyle = '#90a89f';
      ctx.beginPath(); ctx.arc(cx, cy, 9, 0, Math.PI * 2); ctx.fill();
      addNoise(ctx, w, h, 10);
    }), false);

    upload('hgpSign', makeCanvas(512, 256, (ctx, w, h) => {
      // Weathered, rain-streaked, rusted abandoned HGP signboard
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#121815');
      bg.addColorStop(0.65, '#19211d');
      bg.addColorStop(1, '#101412');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#3a2b20';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, w - 10, h - 10);
      // Faded Hospital Green Cross with peeling paint
      ctx.fillStyle = '#247a4b';
      ctx.fillRect(110, 32, 28, 78);
      ctx.fillRect(85, 57, 78, 28);
      // Grimy stenciled Hospital Text
      ctx.fillStyle = '#c8d1cb';
      ctx.font = 'bold 84px sans-serif';
      ctx.fillText('HGP', 184, 100);
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText('HOSPITAL GERAL DE URGENCIA', 64, 152);
      ctx.fillStyle = '#8fa899';
      ctx.font = 'bold 23px sans-serif';
      ctx.fillText('PORTE III — ALA INTERDITADA', 102, 186);
      // Vertical rainwater, rust streaks & mildew blotches
      for (let i = 0; i < 24; i++) {
        const sx = (i * 23 + (i % 5) * 11) % w;
        const sh = 65 + (i % 4) * 48;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(82, 42, 20, 0.34)' : 'rgba(10, 14, 11, 0.38)';
        ctx.fillRect(sx, (i % 3) * 14, 4 + (i % 5), sh);
      }
      // Hairline cracks across sign face
      ctx.strokeStyle = 'rgba(8, 10, 9, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(42, 18); ctx.lineTo(74, 96); ctx.lineTo(62, 168); ctx.lineTo(94, 240);
      ctx.moveTo(420, 12); ctx.lineTo(395, 88); ctx.lineTo(418, 174);
      ctx.stroke();
      addNoise(ctx, w, h, 24);
    }), false);

    upload('favelaWall', makeCanvas(128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#262b26';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(10, 14, 11, 0.45)';
      for (let y = 0; y < h; y += 22) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }
      addNoise(ctx, w, h, 28);
    }), true);

    // Natural warm tungsten indoor lit window glass (no neon green!)
    upload('windowGlowGreen', makeCanvas(64, 64, (ctx, w, h) => {
      ctx.fillStyle = '#ded1ad';
      ctx.fillRect(4, 4, w - 8, h - 8);
      ctx.strokeStyle = '#221c18';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, w - 4, h - 4);
      ctx.beginPath();
      ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h);
      ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2);
      ctx.stroke();
    }), false);

    upload('warningSign', makeCanvas(128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#6d5e34';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#c4a63a';
      ctx.lineWidth = 6;
      ctx.strokeRect(6, 6, w - 12, h - 12);
      ctx.fillStyle = '#efe3ba';
      ctx.font = 'bold 14px monospace';
      ctx.fillText('INTERDITADO', 16, 40);
      ctx.font = '11px monospace';
      ctx.fillText('HGP URGENCIA', 18, 66);
      ctx.fillText('PORTE III', 28, 86);
      addNoise(ctx, w, h, 18);
    }), false);

    // 21. Exterior House Facade Plaster / Stucco (Reboco envelhecido realista)
    upload('houseExteriorWall', makeCanvas(512, 512, (ctx, w, h) => {
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#4f544c');
      bg.addColorStop(0.18, '#62675d');
      bg.addColorStop(0.78, '#585d54');
      bg.addColorStop(1, '#3b4038');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle plaster trowel patches & weathered masonry variation
      for (let i = 0; i < 65; i++) {
        const px = Math.random() * w;
        const py = Math.random() * h;
        const r = 18 + Math.random() * 55;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 252, 238, 0.035)' : 'rgba(14, 18, 14, 0.065)';
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle vertical rain streaks beneath eaves
      for (let x = 14; x < w; x += 28) {
        const sg = ctx.createLinearGradient(0, 0, 0, h * 0.55);
        sg.addColorStop(0, 'rgba(10, 14, 10, 0.24)');
        sg.addColorStop(1, 'rgba(10, 14, 10, 0)');
        ctx.fillStyle = sg;
        ctx.fillRect(x + (x % 7), 0, 4 + (x % 5), h * (0.3 + (x % 4) * 0.08));
      }
      addNoise(ctx, w, h, 20);
    }), true);

    // 22. Exterior Stone / Concrete Foundation Plinth (Embasamento)
    upload('houseStoneBase', makeCanvas(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#2d312e';
      ctx.fillRect(0, 0, w, h);
      const rowH = 32;
      for (let row = 0; row < h / rowH; row++) {
        const y = row * rowH;
        const offset = (row % 2) * 32;
        for (let x = -32; x < w; x += 64) {
          const shade = 44 + ((row * 17 + x * 7) % 18);
          ctx.fillStyle = `rgb(${shade}, ${shade + 3}, ${shade + 1})`;
          ctx.fillRect(x + offset + 2, y + 2, 60, rowH - 4);
          ctx.strokeStyle = '#181b19';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + offset + 2, y + 2, 60, rowH - 4);
        }
      }
      addNoise(ctx, w, h, 22);
    }), true);

    // 23. Colonial Clay Roof Tiles (Telhas Coloniais)
    upload('roofTiles', makeCanvas(512, 512, (ctx, w, h) => {
      ctx.fillStyle = '#381e15';
      ctx.fillRect(0, 0, w, h);
      const colW = 32;
      const rowH = 44;
      for (let y = 0; y < h; y += rowH) {
        for (let x = 0; x < w; x += colW) {
          const g = ctx.createLinearGradient(x, 0, x + colW, 0);
          g.addColorStop(0.0, '#1c0e09');
          g.addColorStop(0.28, '#4e2a1d');
          g.addColorStop(0.50, '#643827');
          g.addColorStop(0.78, '#3f2116');
          g.addColorStop(1.0, '#190c08');
          ctx.fillStyle = g;
          ctx.fillRect(x, y, colW, rowH);
          // Overlapping course lip shadow
          const lip = ctx.createLinearGradient(0, y + rowH - 10, 0, y + rowH);
          lip.addColorStop(0, 'rgba(0,0,0,0)');
          lip.addColorStop(1, 'rgba(6, 3, 2, 0.82)');
          ctx.fillStyle = lip;
          ctx.fillRect(x, y + rowH - 10, colW, 10);
          // Subtle warm highlight at top curve of each tile
          ctx.fillStyle = 'rgba(175, 110, 78, 0.14)';
          ctx.fillRect(x + 8, y + 2, 14, 3);
        }
      }
      // Occasional dark weathering / moss spots
      for (let i = 0; i < 36; i++) {
        ctx.fillStyle = 'rgba(18, 28, 16, 0.22)';
        ctx.beginPath();
        ctx.arc(Math.random() * w, Math.random() * h, 8 + Math.random() * 20, 0, Math.PI * 2);
        ctx.fill();
      }
      addNoise(ctx, w, h, 18);
    }), true);

    // 24. Realistic Exterior Window Glass showing the CLOSED BLACK PLEATED CURTAIN inside!
    upload('windowClosedCurtain', makeCanvas(512, 512, (ctx, w, h) => {
      // Dark interior room backing behind window glass
      ctx.fillStyle = '#07090b';
      ctx.fillRect(0, 0, w, h);

      // Subtle warm interior room light softly leaking along the outer perimeter slits around the closed curtain
      const edgeGlowL = ctx.createLinearGradient(0, 0, 42, 0);
      edgeGlowL.addColorStop(0, 'rgba(205, 220, 175, 0.42)');
      edgeGlowL.addColorStop(0.35, 'rgba(145, 165, 130, 0.14)');
      edgeGlowL.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = edgeGlowL;
      ctx.fillRect(0, 0, 42, h);

      const edgeGlowR = ctx.createLinearGradient(w, 0, w - 42, 0);
      edgeGlowR.addColorStop(0, 'rgba(205, 220, 175, 0.42)');
      edgeGlowR.addColorStop(0.35, 'rgba(145, 165, 130, 0.14)');
      edgeGlowR.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = edgeGlowR;
      ctx.fillRect(w - 42, 0, 42, h);

      const edgeGlowT = ctx.createLinearGradient(0, 0, 0, 36);
      edgeGlowT.addColorStop(0, 'rgba(195, 215, 170, 0.34)');
      edgeGlowT.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = edgeGlowT;
      ctx.fillRect(0, 0, w, 36);

      // Closed Black Pleated Curtain drawn cleanly across the inside of the window!
      const cX = 16, cY = 14, cW = w - 32, cH = h - 22;
      const pleatCount = 10;
      const pw = cW / pleatCount;
      for (let i = 0; i < pleatCount; i++) {
        const px = cX + i * pw;
        const pg = ctx.createLinearGradient(px, 0, px + pw, 0);
        pg.addColorStop(0.0, '#07080a');
        pg.addColorStop(0.26, '#1a1d23');
        pg.addColorStop(0.48, '#323741');
        pg.addColorStop(0.72, '#181b21');
        pg.addColorStop(1.0, '#050608');
        ctx.fillStyle = pg;
        ctx.fillRect(px, cY, pw + 1, cH);
      }

      // Subtle central vertical curtain parting shadow + tiny sliver of warm indoor light
      ctx.fillStyle = '#030405';
      ctx.fillRect(w * 0.5 - 4, cY, 8, cH);
      ctx.fillStyle = 'rgba(215, 225, 185, 0.22)';
      ctx.fillRect(w * 0.5 - 1, cY + 12, 2, cH - 24);

      // Subtle horizontal fabric weave grain across the closed black curtain
      ctx.fillStyle = 'rgba(255, 255, 255, 0.028)';
      for (let y = cY; y < cY + cH; y += 4) {
        ctx.fillRect(cX, y, cW, 1);
      }

      // Dark recessed glass tint + realistic diagonal night-sky specular reflections
      const glassGrad = ctx.createLinearGradient(0, 0, w, h);
      glassGrad.addColorStop(0.0, 'rgba(95, 155, 138, 0.14)');
      glassGrad.addColorStop(0.28, 'rgba(130, 195, 175, 0.04)');
      glassGrad.addColorStop(0.42, 'rgba(175, 235, 215, 0.15)');
      glassGrad.addColorStop(0.49, 'rgba(120, 180, 165, 0.03)');
      glassGrad.addColorStop(0.76, 'rgba(160, 220, 200, 0.11)');
      glassGrad.addColorStop(1.0, 'rgba(12, 22, 18, 0.24)');
      ctx.fillStyle = glassGrad;
      ctx.fillRect(0, 0, w, h);

      // Crisp diagonal glass reflection streaks
      ctx.save();
      ctx.strokeStyle = 'rgba(190, 240, 224, 0.16)';
      ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.moveTo(40, h * 0.65); ctx.lineTo(w * 0.65, 30);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(190, 240, 224, 0.09)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(110, h * 0.85); ctx.lineTo(w * 0.88, 95);
      ctx.stroke();
      ctx.restore();

      // Deep inner shadow around the window sash perimeter (gives genuine depth behind the 3D frame!)
      const frameShadow = ctx.createLinearGradient(0, 0, 0, 28);
      frameShadow.addColorStop(0, 'rgba(0,0,0,0.78)');
      frameShadow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = frameShadow;
      ctx.fillRect(0, 0, w, 28);

      ctx.strokeStyle = 'rgba(5, 8, 7, 0.85)';
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, w - 14, h - 14);

      addNoise(ctx, w, h, 8);
    }), false);

    // 25. Expressive Stylized-Realistic Character Face Texture (for Bathroom Mirror Reflection!)
    upload('avatarFace', makeCanvas(256, 256, (ctx, w, h) => {
      // Warm natural skin gradient with soft facial sculpting
      const skin = ctx.createRadialGradient(w * 0.5, h * 0.46, 18, w * 0.5, h * 0.52, w * 0.55);
      skin.addColorStop(0, '#e8c4a6');
      skin.addColorStop(0.65, '#d5ab8a');
      skin.addColorStop(1, '#a97d5e');
      ctx.fillStyle = skin;
      ctx.fillRect(0, 0, w, h);

      // Soft under-chin & jawline contour + forehead hairline shadow
      const topSh = ctx.createLinearGradient(0, 0, 0, 68);
      topSh.addColorStop(0, 'rgba(32, 20, 14, 0.72)');
      topSh.addColorStop(1, 'rgba(32, 20, 14, 0)');
      ctx.fillStyle = topSh;
      ctx.fillRect(0, 0, w, 68);

      // Subtle warm cheeks & nose bridge highlight
      ctx.fillStyle = 'rgba(205, 115, 95, 0.14)';
      ctx.beginPath(); ctx.ellipse(72, 152, 26, 16, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(184, 152, 26, 16, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255, 232, 210, 0.22)';
      ctx.beginPath(); ctx.ellipse(128, 134, 8, 28, 0, 0, Math.PI * 2); ctx.fill();

      // Natural dark sculpted eyebrows
      ctx.strokeStyle = '#241812';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(64, 96); ctx.quadraticCurveTo(88, 86, 112, 95); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(144, 95); ctx.quadraticCurveTo(168, 86, 192, 96); ctx.stroke();

      // Detailed expressive eyes (sclera, dark iris, pupil, bright specular catchlight, upper lash line)
      const drawEye = (cx) => {
        // Soft eye socket shading
        ctx.fillStyle = 'rgba(95, 62, 46, 0.22)';
        ctx.beginPath(); ctx.ellipse(cx, 116, 22, 13, 0, 0, Math.PI * 2); ctx.fill();
        // Sclera
        ctx.fillStyle = '#f2f0ec';
        ctx.beginPath(); ctx.ellipse(cx, 115, 17, 9, 0, 0, Math.PI * 2); ctx.fill();
        // Iris
        const ig = ctx.createRadialGradient(cx, 115, 2, cx, 115, 8.5);
        ig.addColorStop(0, '#1c120d');
        ig.addColorStop(0.55, '#4b3424');
        ig.addColorStop(1, '#22150e');
        ctx.fillStyle = ig;
        ctx.beginPath(); ctx.arc(cx, 115, 8.2, 0, Math.PI * 2); ctx.fill();
        // Pupil & crisp catchlight glint
        ctx.fillStyle = '#090706';
        ctx.beginPath(); ctx.arc(cx, 115, 4.0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.beginPath(); ctx.arc(cx - 2.6, 112.4, 2.2, 0, Math.PI * 2); ctx.fill();
        // Upper eyelid crease
        ctx.strokeStyle = '#1d120c';
        ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(cx - 18, 115); ctx.quadraticCurveTo(cx, 102, cx + 18, 115); ctx.stroke();
      };
      drawEye(88);
      drawEye(168);

      // Subtle nose shadow & nostrils
      ctx.fillStyle = 'rgba(115, 76, 54, 0.36)';
      ctx.beginPath(); ctx.ellipse(128, 158, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(65, 38, 25, 0.45)';
      ctx.beginPath(); ctx.ellipse(121, 157, 3.5, 2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(135, 157, 3.5, 2, 0, 0, Math.PI * 2); ctx.fill();

      // Natural calm lips
      ctx.fillStyle = 'rgba(166, 94, 82, 0.65)';
      ctx.beginPath();
      ctx.moveTo(104, 188);
      ctx.quadraticCurveTo(128, 181, 152, 188);
      ctx.quadraticCurveTo(128, 200, 104, 188);
      ctx.fill();
      ctx.strokeStyle = 'rgba(92, 46, 40, 0.65)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(103, 188); ctx.quadraticCurveTo(128, 191, 153, 188);
      ctx.stroke();

      addNoise(ctx, w, h, 5);
    }), false);

    // 26. Quilted Luxury Duvet / Comforter Texture (Edredom Matelassê 3D)
    upload('bedDuvet', makeCanvas(512, 512, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#2c3a44');
      g.addColorStop(0.5, '#222f38');
      g.addColorStop(1, '#18222a');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // Diamond quilted stitching pattern with puffy shaded centers
      const step = 64;
      for (let y = -step; y < h + step; y += step) {
        for (let x = -step; x < w + step; x += step) {
          const cx = x + step * 0.5;
          const cy = y + step * 0.5;
          const puff = ctx.createRadialGradient(cx - 5, cy - 5, 4, cx, cy, step * 0.55);
          puff.addColorStop(0, 'rgba(140, 175, 195, 0.14)');
          puff.addColorStop(0.7, 'rgba(0, 0, 0, 0)');
          puff.addColorStop(1, 'rgba(5, 10, 14, 0.35)');
          ctx.fillStyle = puff;
          ctx.fillRect(x, y, step, step);
        }
      }
      ctx.strokeStyle = 'rgba(10, 16, 22, 0.52)';
      ctx.lineWidth = 2;
      for (let i = -h; i < w + h; i += step) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + h, h); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i - h, h); ctx.stroke();
      }
      addNoise(ctx, w, h, 10);
    }), true);

    // 27. Crisp Soft Cotton Bedsheet & Pillow Weave
    upload('bedSheet', makeCanvas(256, 256, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#d6d4cc');
      g.addColorStop(0.5, '#c4c2b8');
      g.addColorStop(1, '#adaaa0');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
      for (let x = 0; x < w; x += 4) ctx.fillRect(x, 0, 1, h);
      addNoise(ctx, w, h, 8);
    }), true);

    // 28. Vintage Bedroom Radio Front Panel (Speaker Grille + Glowing Tuning Dial)
    upload('radioFront', makeCanvas(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#2d1c12';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#8b6d3c';
      ctx.lineWidth = 5;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      // Left metallic woven speaker grille
      ctx.fillStyle = '#181411';
      ctx.fillRect(16, 18, 118, 92);
      ctx.fillStyle = '#6f624c';
      for (let y = 24; y < 104; y += 7) {
        for (let x = 22; x < 128; x += 7) {
          ctx.fillRect(x, y, 3, 3);
        }
      }
      // Right glowing green AM/FM tuning dial window
      ctx.fillStyle = '#10281c';
      ctx.fillRect(146, 20, 94, 44);
      ctx.strokeStyle = '#7ea68e';
      ctx.lineWidth = 2;
      ctx.strokeRect(146, 20, 94, 44);
      // Frequency scale markings + red needle
      ctx.fillStyle = '#7bf5b8';
      for (let x = 154; x < 234; x += 8) {
        ctx.fillRect(x, 34, 2, (x % 16 === 0) ? 14 : 8);
      }
      ctx.fillStyle = '#e8483c';
      ctx.fillRect(194, 22, 3, 40);
      // Lower rotary knobs circles
      [168, 218].forEach((kx) => {
        ctx.fillStyle = '#8f7748';
        ctx.beginPath(); ctx.arc(kx, 90, 14, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#241a12';
        ctx.beginPath(); ctx.arc(kx, 90, 9, 0, Math.PI * 2); ctx.fill();
      });
    }), false);

    // 29. Woven Clothing Fabric Texture (tintable for hanging coats, shirts & jackets!)
    upload('clothesFabric', makeCanvas(256, 256, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0.0, '#b5b8bc');
      g.addColorStop(0.25, '#d8dce0');
      g.addColorStop(0.50, '#c6cacf');
      g.addColorStop(0.75, '#e2e6ea');
      g.addColorStop(1.0, '#aeb2b6');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // Fine diagonal twill fabric weave & subtle vertical drape folds
      ctx.fillStyle = 'rgba(0, 0, 0, 0.06)';
      for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1);
      for (let x = 0; x < w; x += 3) ctx.fillRect(x, 0, 1, h);
      addNoise(ctx, w, h, 8);
    }), true);

    // 30. Realistic Stamped Metal Jerrycan Body & Hazard Label
    upload('jerrycanBody', makeCanvas(256, 256, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0.0, '#c8261e');
      g.addColorStop(0.45, '#a61812');
      g.addColorStop(1.0, '#720d09');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // Welded perimeter seam border
      ctx.strokeStyle = 'rgba(35, 4, 4, 0.72)';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.strokeStyle = 'rgba(255, 130, 110, 0.25)';
      ctx.lineWidth = 3;
      ctx.strokeRect(14, 14, w - 28, h - 28);

      // Stamped X-groove reinforcement on Jerrycan sides
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(38, 5, 5, 0.75)';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(42, 46); ctx.lineTo(w - 42, h - 46);
      ctx.moveTo(w - 42, 46); ctx.lineTo(42, h - 46);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 120, 95, 0.42)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(40, 44); ctx.lineTo(w - 44, h - 48);
      ctx.moveTo(w - 44, 44); ctx.lineTo(40, h - 48);
      ctx.stroke();

      // Center embossed oval
      ctx.fillStyle = '#8b1410';
      ctx.beginPath();
      ctx.ellipse(w / 2, h / 2, 24, 30, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 125, 100, 0.38)';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Weathering scuffs & dark grime near bottom
      const bot = ctx.createLinearGradient(0, h * 0.72, 0, h);
      bot.addColorStop(0, 'rgba(0,0,0,0)');
      bot.addColorStop(1, 'rgba(14, 8, 6, 0.52)');
      ctx.fillStyle = bot;
      ctx.fillRect(0, 0, w, h);
      addNoise(ctx, w, h, 14);
    }), false);

    upload('jerrycanLabel', makeCanvas(128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#d9b226';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#141414';
      ctx.lineWidth = 7;
      ctx.strokeRect(5, 5, w - 10, h - 10);
      // Flame icon
      ctx.fillStyle = '#c42218';
      ctx.beginPath();
      ctx.moveTo(w / 2, 16);
      ctx.quadraticCurveTo(w / 2 + 20, 42, w / 2 + 12, 60);
      ctx.quadraticCurveTo(w / 2, 70, w / 2 - 12, 60);
      ctx.quadraticCurveTo(w / 2 - 20, 42, w / 2, 16);
      ctx.fill();
      ctx.fillStyle = '#121212';
      ctx.font = 'bold 16px monospace';
      ctx.fillText('GASOLINA', 19, 86);
      ctx.font = 'bold 13px monospace';
      ctx.fillText('20 LITROS', 23, 106);
      addNoise(ctx, w, h, 10);
    }), false);

    // 27. Gnarled Tropical Tree Bark Texture (for 3D realistic trees)
    upload('treeBark', makeCanvas(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#382a1e';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 64; i++) {
        const x = (i * 19) % w;
        const bw = 3 + (i % 6);
        ctx.fillStyle = (i % 3 === 0) ? '#221810' : ((i % 2 === 0) ? '#4b3828' : '#2e2217');
        ctx.fillRect(x, 0, bw, h);
      }
      for (let k = 0; k < 42; k++) {
        const fx = (k * 37) % w;
        const fy = (k * 59) % h;
        ctx.strokeStyle = 'rgba(18, 12, 8, 0.72)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.bezierCurveTo(fx + 5, fy + 24, fx - 6, fy + 48, fx + 2, fy + 74);
        ctx.stroke();
      }
      // Subtle moss flecks on bark
      ctx.fillStyle = 'rgba(46, 76, 36, 0.35)';
      for (let m = 0; m < 18; m++) {
        ctx.beginPath();
        ctx.ellipse((m * 47) % w, (m * 73) % h, 8 + (m % 9), 14 + (m % 12), 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      addNoise(ctx, w, h, 16);
    }), true);

    // 28. Organic Layered Foliage Leaf Canopy Texture (for 3D trees & sculpted bushes)
    upload('foliageLeaf', makeCanvas(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#183418';
      ctx.fillRect(0, 0, w, h);
      const shades = ['#122913', '#1f441d', '#2b5824', '#386b2d', '#16351a'];
      for (let i = 0; i < 240; i++) {
        const lx = (Math.sin(i * 12.9898) * 43758.5453 % 1 + 1) % 1 * w;
        const ly = (Math.cos(i * 78.233) * 19341.123 % 1 + 1) % 1 * h;
        const ang = (i * 0.7) % (Math.PI * 2);
        ctx.fillStyle = shades[i % shades.length];
        ctx.beginPath();
        ctx.ellipse(lx, ly, 11 + (i % 8), 6 + (i % 5), ang, 0, Math.PI * 2);
        ctx.fill();
      }
      addNoise(ctx, w, h, 12);
    }), true);

    // 29. Tall Wild Grass & Weed Fronds Texture (for sculpted 3D mato clumps)
    upload('matoBlades', makeCanvas(256, 256, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, h, 0, 0);
      grad.addColorStop(0, '#13220f');
      grad.addColorStop(0.45, '#26481c');
      grad.addColorStop(1, '#446d2c');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 95; i++) {
        const gx = (i / 95) * w;
        const lean = ((i % 7) - 3) * 5;
        ctx.strokeStyle = (i % 3 === 0) ? '#537c34' : ((i % 2 === 0) ? '#2b501f' : '#1b3514');
        ctx.lineWidth = 2.5 + (i % 3);
        ctx.beginPath();
        ctx.moveTo(gx, h);
        ctx.quadraticCurveTo(gx + lean * 0.5, h * 0.5, gx + lean, 6 + (i % 34));
        ctx.stroke();
      }
      addNoise(ctx, w, h, 10);
    }), false);

    // 30. Weathered Exposed Red Clay Brick Masonry (Guarita "só no tijolo" & gate piers)
    upload('redBrick', makeCanvas(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#4f4a44'; // Gray mortar base
      ctx.fillRect(0, 0, w, h);
      const rows = 8, cols = 4;
      const bw = w / cols, bh = h / rows;
      const shades = ['#7a3425', '#883c2b', '#6d2d20', '#924432', '#64291d'];
      for (let r = 0; r < rows; r++) {
        const off = (r % 2 === 1) ? bw * 0.5 : 0;
        for (let c = -1; c <= cols; c++) {
          const x = c * bw + off + 3;
          const y = r * bh + 3;
          ctx.fillStyle = shades[(r * 5 + c + 4) % shades.length];
          ctx.fillRect(x, y, bw - 6, bh - 5);
          ctx.fillStyle = 'rgba(255, 190, 150, 0.12)';
          ctx.fillRect(x, y, bw - 6, 3);
        }
      }
      addNoise(ctx, w, h, 20);
    }), true);

    // 31. Warm Residential Oak Chest Paneling (Kitchen Storage Chest "Baú de Casa")
    upload('chestOak', makeCanvas(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#6b472b';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 3) {
        ctx.fillStyle = (y % 6 === 0) ? 'rgba(32, 18, 9, 0.16)' : 'rgba(190, 140, 95, 0.10)';
        ctx.fillRect(0, y, w, 2);
      }
      ctx.strokeStyle = '#3c2414';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.strokeStyle = 'rgba(215, 165, 110, 0.28)';
      ctx.lineWidth = 2;
      ctx.strokeRect(22, 22, w - 44, h - 44);
      addNoise(ctx, w, h, 10);
    }), false);

    // 32. Desiccated Charcoal Muscle & Sinew Texture (3D Hospital Monster)
    upload('monsterSkin', makeCanvas(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#191d1b';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 120; i++) {
        const y = (i * 17) % h;
        ctx.strokeStyle = (i % 3 === 0) ? 'rgba(58, 66, 61, 0.55)' : 'rgba(8, 10, 9, 0.80)';
        ctx.lineWidth = 1.5 + (i % 3);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(w * 0.3, y + Math.sin(i) * 14, w * 0.7, y - Math.cos(i) * 14, w, y + ((i % 5) - 2) * 3);
        ctx.stroke();
      }
      addNoise(ctx, w, h, 14);
    }), true);

    // 33. Realistic Rich Glossy Crimson Arterial Blood Pool (Hospital Invasion Scene)
    upload('bloodPool', makeCanvas(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#3c0406';
      ctx.fillRect(0, 0, w, h);
      const grad = ctx.createRadialGradient(w * 0.48, h * 0.46, 10, w * 0.5, h * 0.5, w * 0.52);
      grad.addColorStop(0, '#720609');
      grad.addColorStop(0.38, '#550406');
      grad.addColorStop(0.75, '#340204');
      grad.addColorStop(1, '#1d0203');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      // Coagulated dark arterial veins & wet glossy surface pockets
      for (let i = 0; i < 32; i++) {
        const ang = (i / 32) * Math.PI * 2 + (i % 3) * 0.17;
        const r = 18 + (i % 7) * 14;
        const ex = w * 0.5 + Math.cos(ang) * r;
        const ey = h * 0.5 + Math.sin(ang) * r;
        ctx.fillStyle = (i % 3 === 0) ? 'rgba(135, 12, 16, 0.42)' : 'rgba(28, 2, 3, 0.55)';
        ctx.beginPath();
        ctx.ellipse(ex, ey, 16 + (i % 11), 8 + (i % 7), ang, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle wet specular glints on pooled crimson
      for (let s = 0; s < 14; s++) {
        const sx = w * 0.25 + ((s * 67) % 128);
        const sy = h * 0.25 + ((s * 97) % 128);
        ctx.fillStyle = 'rgba(195, 58, 56, 0.20)';
        ctx.beginPath();
        ctx.ellipse(sx, sy, 5 + (s % 4), 2.5, s * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
      addNoise(ctx, w, h, 10);
    }), false);

    // 34. Abandoned Stained & Cracked Clinical Porcelain Tile (Hospital Geral de Urgência)
    upload('hospitalTile', makeCanvas(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#8b958f';
      ctx.fillRect(0, 0, w, h);
      // Subtle tile-to-tile discoloration & mildew grime
      for (let ty = 0; ty < 4; ty++) {
        for (let tx = 0; tx < 4; tx++) {
          const shade = ((tx * 7 + ty * 13) % 5) - 2;
          ctx.fillStyle = `rgb(${132 + shade * 4}, ${142 + shade * 4}, ${136 + shade * 3})`;
          ctx.fillRect(tx * 64 + 2, ty * 64 + 2, 60, 60);
          if ((tx + ty) % 3 === 0) {
            ctx.fillStyle = 'rgba(34, 44, 34, 0.16)';
            ctx.beginPath();
            ctx.arc(tx * 64 + 32, ty * 64 + 34, 20, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.strokeStyle = '#3a423e';
      ctx.lineWidth = 3;
      for (let i = 0; i <= 4; i++) {
        const p = (i * w) / 4;
        ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, h); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(w, p); ctx.stroke();
      }
      // Diagonal cracks in old floor tiles
      ctx.strokeStyle = 'rgba(20, 24, 22, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(16, 20); ctx.lineTo(44, 48); ctx.lineTo(58, 42);
      ctx.moveTo(148, 134); ctx.lineTo(176, 178); ctx.lineTo(188, 184);
      ctx.moveTo(74, 202); ctx.lineTo(116, 232);
      ctx.stroke();
      addNoise(ctx, w, h, 20);
    }), true);

    // 34b. Decaying Abandoned Hospital Interior Plaster (peeling paint, damp mold & clinical wainscoting line)
    upload('abandonedHospWall', makeCanvas(512, 512, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#5a635e');
      grad.addColorStop(0.56, '#6e7770');
      grad.addColorStop(0.58, '#414c48');
      grad.addColorStop(1, '#313935');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      // Clinical dado rail seam
      ctx.fillStyle = '#2b322e';
      ctx.fillRect(0, Math.floor(h * 0.56), w, 10);
      // Damp water leaks from ceiling + black mold patches
      for (let i = 0; i < 22; i++) {
        const x = (i * 29 + 13) % w;
        const dropH = 90 + (i % 5) * 65;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(24, 30, 24, 0.24)' : 'rgba(54, 48, 34, 0.20)';
        ctx.fillRect(x, 0, 8 + (i % 7), dropH);
      }
      for (let i = 0; i < 18; i++) {
        const cx = (i * 53 + 27) % w;
        const cy = (i * 89 + 41) % h;
        const rad = 18 + (i % 4) * 14;
        ctx.fillStyle = 'rgba(20, 26, 20, 0.22)';
        ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.fill();
      }
      // Peeling plaster hairline cracks
      ctx.strokeStyle = 'rgba(18, 20, 18, 0.52)';
      ctx.lineWidth = 1.6;
      for (let c = 0; c < 6; c++) {
        const sx = 35 + c * 82;
        ctx.beginPath();
        ctx.moveTo(sx, 20);
        ctx.lineTo(sx - 12, 135);
        ctx.lineTo(sx + 16, 245);
        ctx.lineTo(sx - 6, 360);
        ctx.stroke();
      }
      addNoise(ctx, w, h, 22);
    }), true);

    // 34c. Corroded Rusted Steel / Moldy Abandoned Exterior Concrete
    upload('abandonedConcrete', makeCanvas(512, 512, (ctx, w, h) => {
      ctx.fillStyle = '#4a4f4a';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 64) {
        ctx.fillStyle = 'rgba(16, 18, 16, 0.25)';
        ctx.fillRect(0, y, w, 3);
      }
      for (let i = 0; i < 32; i++) {
        const rx = (i * 37) % w;
        const ry = (i * 61) % h;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(72, 40, 22, 0.25)' : 'rgba(22, 28, 22, 0.26)';
        ctx.fillRect(rx, ry, 10 + (i % 14), 48 + (i % 5) * 24);
      }
      addNoise(ctx, w, h, 26);
    }), true);

    // 35. Battery Labels: Green Alkaline (100W), Red Pro (250W), Blue Max (500W)
    function makeBatteryTex(name, topCol, botCol, label) {
      upload(name, makeCanvas(128, 128, (ctx, w, h) => {
        ctx.fillStyle = botCol;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = topCol;
        ctx.fillRect(0, 0, w, Math.floor(h * 0.48));
        ctx.fillStyle = '#d4af37';
        ctx.fillRect(0, Math.floor(h * 0.45), w, 8);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 20px monospace';
        ctx.fillText(label, 14, 42);
        ctx.font = 'bold 14px monospace';
        ctx.fillText('1.5V POWER', 18, 96);
      }), false);
    }
    makeBatteryTex('batteryGreen', '#1e8a42', '#171c19', '100W');
    makeBatteryTex('batteryRed',   '#b52222', '#1b1414', '250W');
    makeBatteryTex('batteryBlue',  '#1d5ec4', '#131924', '500W');

    // 36. Water Bottle Label & Hospital Tractor/Elevator Assets
    upload('waterBottleTex', makeCanvas(128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#a8dbf2';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#1c74b8';
      ctx.fillRect(0, 36, w, 54);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('AGUA PURA', 12, 68);
    }), false);
    solidTex('elevatorMetal', '#5e6569', 14);
    solidTex('mechGearTex', '#474c52', 22);
    solidTex('mechWireTex', '#a64d28', 18);

    // 37. Hospital Emergency Exit Steel Door ('SAÍDA DE EMERGÊNCIA') & Overhead Illuminated Exit Sign
    upload('emergencyExitDoor', makeCanvas(256, 512, (ctx, w, h) => {
      // Heavy weathered hospital fire-rated steel door
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#3a4240');
      bg.addColorStop(0.5, '#47504d');
      bg.addColorStop(1, '#2b312f');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      // Recessed door steel border frame
      ctx.strokeStyle = '#1d2220';
      ctx.lineWidth = 10;
      ctx.strokeRect(10, 10, w - 20, h - 20);
      // Small reinforced wired-glass vision window near top
      ctx.fillStyle = '#182422';
      ctx.fillRect(72, 46, 112, 92);
      ctx.strokeStyle = '#242b29';
      ctx.lineWidth = 5;
      ctx.strokeRect(72, 46, 112, 92);
      // Green & white regulatory 'SAÍDA DE EMERGÊNCIA' safety plate on door
      ctx.fillStyle = '#126e3c';
      ctx.fillRect(24, 168, w - 48, 92);
      ctx.strokeStyle = '#d8e6dd';
      ctx.lineWidth = 4;
      ctx.strokeRect(28, 172, w - 56, 84);
      ctx.fillStyle = '#eef7f1';
      ctx.textAlign = 'center';
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText('SAIDA DE', w / 2, 206);
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText('EMERGENCIA', w / 2, 240);
      // Red/white hazard stripe band below panic bar
      ctx.fillStyle = '#8c2320';
      ctx.fillRect(24, 294, w - 48, 32);
      ctx.fillStyle = '#e4dcd0';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText('EMPURRE PARA ABRIR', w / 2, 316);
      // Scuffs, rust streaks & kick-plate grime at bottom
      ctx.fillStyle = 'rgba(20, 22, 20, 0.35)';
      ctx.fillRect(14, h - 96, w - 28, 82);
      for (let i = 0; i < 14; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(74, 38, 18, 0.28)' : 'rgba(12, 14, 12, 0.25)';
        ctx.fillRect(18 + i * 16, 140 + (i % 4) * 35, 5, 65 + (i % 3) * 40);
      }
      ctx.textAlign = 'left';
      addNoise(ctx, w, h, 20);
    }), false);

    upload('emergencyExitSign', makeCanvas(256, 96, (ctx, w, h) => {
      ctx.fillStyle = '#0e5e32';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#dff5e8';
      ctx.lineWidth = 6;
      ctx.strokeRect(5, 5, w - 10, h - 10);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText('SAIDA DE', w / 2, 38);
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText('EMERGENCIA', w / 2, 72);
      ctx.textAlign = 'left';
      addNoise(ctx, w, h, 8);
    }), false);

    return map;
  }

  global.TextureFactory = { buildTextures };
})(window);
