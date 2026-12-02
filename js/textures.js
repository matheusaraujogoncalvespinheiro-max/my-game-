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

    // 2. Grimy Hallway Wallpaper
    upload('wallpaperDark', makeCanvas(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#2e352b';
      ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 16) {
        ctx.fillStyle = x % 32 === 0 ? 'rgba(16, 22, 16, 0.35)' : 'rgba(65, 76, 58, 0.18)';
        ctx.fillRect(x, 0, 8, h);
      }
      // baseboard grime at bottom & top
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, 'rgba(8, 12, 9, 0.55)');
      grad.addColorStop(0.2, 'rgba(0,0,0,0)');
      grad.addColorStop(0.8, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(8, 10, 7, 0.65)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      // subtle water stains
      ctx.fillStyle = 'rgba(18, 20, 12, 0.25)';
      ctx.beginPath(); ctx.ellipse(70, 55, 28, 45, 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(195, 175, 36, 55, -0.1, 0, Math.PI * 2); ctx.fill();
      addNoise(ctx, w, h, 26);
    }), true);

    // 3. Muted Vintage Room Wallpaper
    upload('wallpaperRoom', makeCanvas(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#38342b';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(72, 66, 50, 0.25)';
      ctx.lineWidth = 1.5;
      for (let y = 16; y < h; y += 32) {
        for (let x = 16; x < w; x += 32) {
          ctx.beginPath();
          ctx.moveTo(x, y - 8); ctx.lineTo(x + 6, y); ctx.lineTo(x, y + 8); ctx.lineTo(x - 6, y);
          ctx.closePath();
          ctx.stroke();
        }
      }
      addNoise(ctx, w, h, 24);
    }), true);

    // 4. Bathroom Tiles
    upload('tileBath', makeCanvas(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#3d4c46';
      ctx.fillRect(0, 0, w, h);
      const step = 32;
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          const v = 54 + (((x + y) / step) % 2) * 12 + (Math.random() * 8 | 0);
          ctx.fillStyle = `rgb(${v - 6}, ${v + 8}, ${v + 2})`;
          ctx.fillRect(x + 2, y + 2, step - 3, step - 3);
        }
      }
      addNoise(ctx, w, h, 20);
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

    // 8. Interior Paneled Wood Door
    upload('woodDoor', makeCanvas(256, 512, (ctx, w, h) => {
      ctx.fillStyle = '#493120';
      ctx.fillRect(0, 0, w, h);
      // recessed panels
      const drawPanel = (x, y, pw, ph) => {
        ctx.fillStyle = '#322014';
        ctx.fillRect(x, y, pw, ph);
        ctx.strokeStyle = '#5e412b';
        ctx.lineWidth = 4;
        ctx.strokeRect(x + 4, y + 4, pw - 8, ph - 8);
        ctx.fillStyle = '#40291a';
        ctx.fillRect(x + 8, y + 8, pw - 16, ph - 16);
      };
      drawPanel(28, 30, 88, 185);
      drawPanel(140, 30, 88, 185);
      drawPanel(28, 255, 88, 210);
      drawPanel(140, 255, 88, 210);
      addNoise(ctx, w, h, 20);
    }), false);

    // 9. Reinforced Front Door with Peephole Plate
    upload('frontDoor', makeCanvas(256, 512, (ctx, w, h) => {
      ctx.fillStyle = '#2f2017';
      ctx.fillRect(0, 0, w, h);
      // vertical planks
      for (let x = 0; x < w; x += 42) {
        ctx.fillStyle = 'rgba(15, 9, 5, 0.45)';
        ctx.fillRect(x, 0, 3, h);
      }
      // top & bottom reinforcement bars
      ctx.fillStyle = '#1b1d1b';
      ctx.fillRect(14, 150, w - 28, 16);
      ctx.fillRect(14, 370, w - 28, 16);
      // peephole brass ring at eye height (~1.55m on 2.2m door => ~30% from top)
      ctx.fillStyle = '#8b7338';
      ctx.beginPath(); ctx.arc(w / 2, 168, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#07140d';
      ctx.beginPath(); ctx.arc(w / 2, 168, 7, 0, Math.PI * 2); ctx.fill();
      // chain lock
      ctx.strokeStyle = '#6c736d';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(20, 225); ctx.quadraticCurveTo(60, 248, 95, 225); ctx.stroke();
      addNoise(ctx, w, h, 22);
    }), false);

    // 10. Heavy Pleated Curtain Fabric
    upload('curtain', makeCanvas(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#25352d';
      ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 24) {
        const g = ctx.createLinearGradient(x, 0, x + 24, 0);
        g.addColorStop(0, 'rgba(10, 16, 13, 0.65)');
        g.addColorStop(0.45, 'rgba(58, 82, 68, 0.45)');
        g.addColorStop(1, 'rgba(10, 16, 13, 0.65)');
        ctx.fillStyle = g;
        ctx.fillRect(x, 0, 24, h);
      }
      // dusty bottom hem
      const hem = ctx.createLinearGradient(0, h * 0.7, 0, h);
      hem.addColorStop(0, 'rgba(0,0,0,0)');
      hem.addColorStop(1, 'rgba(10, 12, 8, 0.6)');
      ctx.fillStyle = hem;
      ctx.fillRect(0, 0, w, h);
      addNoise(ctx, w, h, 24);
    }), true);

    // 11. Bathroom Shower Curtain
    upload('showerCurtain', makeCanvas(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#76827a';
      ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 20) {
        ctx.fillStyle = x % 40 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(25, 35, 30, 0.22)';
        ctx.fillRect(x, 0, 10, h);
      }
      ctx.fillStyle = 'rgba(58, 52, 32, 0.35)';
      ctx.fillRect(0, h - 38, w, 38);
      addNoise(ctx, w, h, 26);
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
      ctx.fillText('HGP PACUJA - CANAL 03', 48, 212);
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
      ctx.fillStyle = '#121c17';
      ctx.fillRect(0, 0, w, h);
      // Glowing Green Hospital Cross
      ctx.fillStyle = '#38eb94';
      ctx.fillRect(110, 32, 28, 78);
      ctx.fillRect(85, 57, 78, 28);
      // HGP Text
      ctx.font = 'bold 84px sans-serif';
      ctx.fillText('HGP', 184, 100);
      ctx.font = 'bold 25px sans-serif';
      ctx.fillText('HOSPITAL GERAL DE PACUJA', 82, 152);
      ctx.font = 'bold 23px sans-serif';
      ctx.fillText('PORTE III', 198, 186);
      addNoise(ctx, w, h, 14);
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

    upload('windowGlowGreen', makeCanvas(64, 64, (ctx, w, h) => {
      ctx.fillStyle = '#59f2aa';
      ctx.fillRect(4, 4, w - 8, h - 8);
      ctx.strokeStyle = '#0b1811';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, w - 4, h - 4);
      ctx.beginPath();
      ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h);
      ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2);
      ctx.stroke();
    }), false);

    upload('warningSign', makeCanvas(128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#485242';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#92b84a';
      ctx.lineWidth = 6;
      ctx.strokeRect(6, 6, w - 12, h - 12);
      ctx.fillStyle = '#b4e890';
      ctx.font = 'bold 14px monospace';
      ctx.fillText('INTERDITADO', 16, 40);
      ctx.font = '11px monospace';
      ctx.fillText('HGP PACUJA', 24, 66);
      ctx.fillText('PORTE III', 28, 86);
      addNoise(ctx, w, h, 18);
    }), false);

    return map;
  }

  global.TextureFactory = { buildTextures };
})(window);
