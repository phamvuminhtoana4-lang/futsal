(() => {
  // Hàm vẽ tia sét gọn dùng cho Haki & Zeus
  function drawBolt(ctx, x1, y1, x2, y2, color, width = 3, jag = 14) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    const steps = 6;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const mx = x1 + (x2 - x1) * t + (Math.random() - 0.5) * jag * 2;
      const my = y1 + (y2 - y1) * t + (Math.random() - 0.5) * jag;
      ctx.lineTo(mx, my);
    }
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // =========================================================================
  // 1. MONKEY D. LUFFY - Hoạt ảnh Chiêu cuối: GEAR 4 KING KONG GUN
  // =========================================================================
  window.registerStrawHat('luffy', {
    name: 'MONKEY D. LUFFY',
    shortName: 'LUFFY',
    role: 'Thuyền Trưởng',
    themeColor: '#dc2626',
    secondaryColor: '#facc15',
    speed: 5.4, jumpForce: 13.8, maxHp: 105,
    skillLabels: { k: 'PISTOL', u: 'GATLING', i: 'KING KONG' },
    ultMeta: {
      title: 'GEAR 4: KING KONG GUN!!',
      shortTitle: 'King Kong Gun',
      subtitle: 'HAKI BÁ VƯƠNG · ĐẤM KHỔNG LỒ',
      bg1: '#7f1d1d', bg2: '#f59e0b'
    },
    moves: {
      attack1: { dur: 17, active: [5, 11], dmg: 7, reach: 66, kbX: 4.5, kbY: -2, mpGain: 8, hitstop: 4, shake: 3, next: 'attack2' },
      attack2: { dur: 19, active: [6, 12], dmg: 9, reach: 74, kbX: 5.5, kbY: -3, mpGain: 10, hitstop: 5, shake: 4, next: 'attack3' },
      attack3: { dur: 25, active: [8, 15], dmg: 13, reach: 84, kbX: 10, kbY: -6, mpGain: 12, hitstop: 7, shake: 6, next: null },
      skill1:  { dur: 28, active: [9, 19], dmg: 18, reach: 175, kbX: 11, kbY: -4, mpCost: 25, hitstop: 8, shake: 7, label: 'GOMU GOMU NO PISTOL!' },
      skill2:  { dur: 42, active: [6, 36], dmg: 5, reach: 135, kbX: 2.2, kbY: -1, mpCost: 40, hitstop: 2, shake: 4, multiHit: 5, label: 'GOMU GOMU NO GATLING!' },
      ult:     { dmg: 42, kbX: 18, kbY: -10, mpCost: 70, ultDuration: 92, hitFrames: [44, 52, 60] }
    },
    drawPortrait(ctx) {
      ctx.fillStyle = '#7f1d1d'; ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = '#facc15'; ctx.fillRect(6, 16, 52, 8); ctx.fillRect(16, 4, 32, 14);
      ctx.fillStyle = '#dc2626'; ctx.fillRect(16, 12, 32, 5);
      ctx.fillStyle = '#111827'; ctx.fillRect(15, 22, 34, 10);
      ctx.fillStyle = '#f4c7a1'; ctx.fillRect(18, 26, 28, 24);
      ctx.fillStyle = '#111827'; ctx.fillRect(23, 33, 5, 5); ctx.fillRect(36, 33, 5, 5);
      ctx.fillStyle = '#991b1b'; ctx.fillRect(22, 41, 7, 2);
      ctx.fillStyle = '#fff'; ctx.fillRect(25, 43, 14, 4);
      ctx.fillStyle = '#dc2626'; ctx.fillRect(14, 50, 36, 14);
    },
    drawSprite(ctx, f) {
      const t = f.animTick;
      const bob = f.state === 'idle' ? Math.round(Math.sin(t * 0.14) * 2) : (f.state === 'run' ? Math.abs(Math.round(Math.sin(t * 0.4) * 4)) : 0);
      const leg = f.state === 'run' ? Math.round(Math.sin(t * 0.4) * 11) : 0;
      const lean = f.state === 'run' ? 4 : (f.state === 'dash' ? 9 : 0);

      // Chân & dép
      ctx.fillStyle = '#1d4ed8'; ctx.fillRect(-12 + lean/2, -28 + bob, 10, 14); ctx.fillRect(2 + lean/2, -28 + bob, 10, 14);
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(-12 + lean/2, -16 + bob, 10, 3); ctx.fillRect(2 + lean/2, -16 + bob, 10, 3);
      ctx.fillStyle = '#f4c7a1'; ctx.fillRect(-10 - leg, -13 + bob, 7, 11); ctx.fillRect(4 + leg, -13 + bob, 7, 11);
      ctx.fillStyle = '#7c2d12'; ctx.fillRect(-12 - leg, -3, 11, 4); ctx.fillRect(3 + leg, -3, 11, 4);

      // Thân áo đỏ & đai vàng
      ctx.fillStyle = '#dc2626'; ctx.fillRect(-13 + lean, -54 + bob, 26, 26);
      ctx.fillStyle = '#f4c7a1'; ctx.fillRect(-3 + lean, -52 + bob, 7, 18);
      ctx.fillStyle = '#eab308'; ctx.fillRect(-13 + lean, -32 + bob, 26, 6);

      // Đầu & Mũ rơm
      ctx.fillStyle = '#f4c7a1'; ctx.fillRect(-10 + lean, -74 + bob, 21, 20);
      ctx.fillStyle = '#111827'; ctx.fillRect(-12 + lean, -75 + bob, 23, 7); ctx.fillRect(-12 + lean, -70 + bob, 5, 8);
      ctx.fillStyle = '#111827'; ctx.fillRect(4 + lean, -66 + bob, 3, 4);
      ctx.fillStyle = '#991b1b'; ctx.fillRect(3 + lean, -60 + bob, 5, 1);
      ctx.fillStyle = '#facc15'; ctx.fillRect(-20 + lean, -77 + bob, 40, 5); ctx.fillRect(-12 + lean, -87 + bob, 24, 10);
      ctx.fillStyle = '#dc2626'; ctx.fillRect(-12 + lean, -80 + bob, 24, 3);

      // Tay & Đòn đánh
      if (f.state === 'skill1') {
        const ext = (f.stateTick >= 9 && f.stateTick <= 19) ? 155 : 22;
        ctx.fillStyle = '#f4c7a1'; ctx.fillRect(6, -48 + bob, ext, 8);
        ctx.fillStyle = '#1f2937'; ctx.fillRect(6 + ext - 6, -53 + bob, 17, 17);
      } else if (f.state === 'skill2') {
        for (let i = 0; i < 6; i++) {
          const rx = 25 + Math.random() * 105, ry = -62 + Math.random() * 34;
          ctx.fillStyle = 'rgba(244,199,161,0.75)'; ctx.fillRect(8, ry + 2, rx, 6);
          ctx.fillStyle = '#e5a97c'; ctx.fillRect(8 + rx - 4, ry - 2, 13, 13);
        }
      } else if (f.state.startsWith('attack')) {
        const ext = (f.stateTick >= 5 && f.stateTick <= 14) ? (f.state === 'attack3' ? 58 : 42) : 12;
        ctx.fillStyle = '#f4c7a1'; ctx.fillRect(8, -48 + bob, ext, 9);
        ctx.fillStyle = '#facc15'; if (ext > 20) ctx.fillRect(8 + ext, -51 + bob, 12, 14);
      } else {
        ctx.fillStyle = '#f4c7a1'; ctx.fillRect(-16 + lean, -50 + bob, 6, 18); ctx.fillRect(11 + lean, -50 + bob, 6, 18);
      }
    },
    drawUltScene(ctx, caster, target, p, tick, W, H) {
      const tx = target.x, ty = target.y - 35;
      // Hào quang Haki đỏ-đen quanh Luffy
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(caster.x, caster.y - 45, 40 + Math.sin(tick * 0.5) * 14, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 3; i++) {
        drawBolt(ctx, caster.x, caster.y - 45, caster.x + (Math.random()-0.5)*160, caster.y - 120 + Math.random()*120, i % 2 ? '#111' : '#ef4444', 3);
      }
      // Giai đoạn 1: Gồng nắm đấm khổng lồ trên không -> Lao xuống đập
      const fistY = p < 0.42 ? (110 - p * 60) : (p < 0.62 ? 85 + ((p - 0.42) / 0.2) * (ty - 65) : ty + 20);
      const fistR = 46 + Math.min(26, p * 45);
      // Cánh tay khổng lồ nối từ trời xuống
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(tx - fistR * 0.65, -20, fistR * 1.3, fistY + 20);
      ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 5;
      ctx.strokeRect(tx - fistR * 0.65, -20, fistR * 1.3, fistY + 20);

      // Nắm đấm Haki khổng lồ
      ctx.fillStyle = '#111827';
      ctx.beginPath(); ctx.arc(tx, fistY, fistR, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 6; ctx.stroke();
      // Đốt ngón tay ánh đỏ
      ctx.fillStyle = '#b91c1c';
      for (let k = -2; k <= 1; k++) ctx.fillRect(tx + k * 20 + 2, fistY + fistR * 0.35, 16, 18);

      // Giai đoạn 2: Sóng xung kích vỡ mặt đất + sét Bá Vương
      if (p >= 0.45) {
        const ep = (p - 0.45) / 0.55;
        ctx.strokeStyle = `rgba(250, 204, 21, ${1 - ep})`;
        ctx.lineWidth = 10 * (1 - ep) + 2;
        ctx.beginPath(); ctx.ellipse(tx, 382, 40 + ep * 320, 14 + ep * 50, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = `rgba(239, 68, 68, ${(1 - ep) * 0.45})`;
        ctx.fillRect(tx - 60 - ep * 90, 40, 120 + ep * 180, 345);
        for (let b = 0; b < 5; b++) {
          drawBolt(ctx, tx, 360, tx + (Math.random() - 0.5) * 420, 80 + Math.random() * 240, b % 2 ? '#ef4444' : '#facc15', 4, 22);
        }
      }
    }
  });

  // =========================================================================
  // 2. RORONOA ZORO - Hoạt ảnh Chiêu cuối: SANTORYU OGI: SANZEN SEKAI
  // =========================================================================
  window.registerStrawHat('zoro', {
    name: 'RORONOA ZORO',
    shortName: 'ZORO',
    role: 'Kiếm Sĩ Tam Kiếm',
    themeColor: '#16a34a',
    secondaryColor: '#a855f7',
    speed: 5.1, jumpForce: 13.4, maxHp: 110,
    skillLabels: { k: '108 POUND', u: 'ONI GIRI', i: 'SANZEN' },
    ultMeta: {
      title: 'SANTORYU OGI: SANZEN SEKAI!!',
      shortTitle: 'Sanzen Sekai',
      subtitle: 'TAM KIẾM PHÁI · TAM THIÊN THẾ GIỚI',
      bg1: '#052e16', bg2: '#7e22ce'
    },
    moves: {
      attack1: { dur: 17, active: [5, 11], dmg: 8, reach: 78, kbX: 4.5, kbY: -2, mpGain: 8, hitstop: 4, shake: 3, next: 'attack2' },
      attack2: { dur: 19, active: [6, 12], dmg: 10, reach: 84, kbX: 5.5, kbY: -3, mpGain: 10, hitstop: 5, shake: 4, next: 'attack3' },
      attack3: { dur: 25, active: [8, 15], dmg: 15, reach: 94, kbX: 11, kbY: -6, mpGain: 12, hitstop: 7, shake: 6, next: null },
      skill1:  {
        dur: 26, active: [8, 16], fireFrame: 10, dmg: 19, kbX: 9, kbY: -4, mpCost: 25, hitstop: 6, shake: 6,
        label: '108 POUND PHOENIX!',
        projectile: {
          speed: 10.5, w: 34, h: 58, life: 55, color: '#22c55e',
          draw(ctx) {
            ctx.strokeStyle = '#86efac'; ctx.lineWidth = 7;
            ctx.beginPath(); ctx.arc(-10, 0, 28, -1.25, 1.25); ctx.stroke();
            ctx.strokeStyle = '#16a34a'; ctx.lineWidth = 4;
            ctx.beginPath(); ctx.arc(-4, 0, 24, -1.1, 1.1); ctx.stroke();
          }
        }
      },
      skill2:  { dur: 30, active: [8, 22], dmg: 24, reach: 120, lunge: 13.5, kbX: 12, kbY: -5, mpCost: 40, hitstop: 9, shake: 8, label: 'ONI GIRI!!' },
      ult:     { dmg: 45, kbX: 19, kbY: -9, mpCost: 70, ultDuration: 96, hitFrames: [28, 42, 56, 78] }
    },
    drawPortrait(ctx) {
      ctx.fillStyle = '#052e16'; ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = '#22c55e'; ctx.fillRect(14, 8, 36, 18); ctx.fillRect(10, 14, 44, 10);
      ctx.fillStyle = '#f4c7a1'; ctx.fillRect(17, 24, 30, 26);
      ctx.fillStyle = '#111827'; ctx.fillRect(36, 31, 6, 5); // mắt phải mở
      ctx.fillStyle = '#991b1b'; ctx.fillRect(21, 26, 3, 18); // sẹo mắt trái
      ctx.fillStyle = '#facc15'; ctx.fillRect(12, 39, 3, 9); // 3 khuyên tai vàng
      ctx.fillStyle = '#15803d'; ctx.fillRect(12, 50, 40, 14);
      ctx.fillStyle = '#dc2626'; ctx.fillRect(18, 56, 28, 8);
    },
    drawSprite(ctx, f) {
      const t = f.animTick;
      const bob = f.state === 'idle' ? Math.round(Math.sin(t * 0.12) * 2) : (f.state === 'run' ? Math.abs(Math.round(Math.sin(t * 0.4) * 4)) : 0);
      const leg = f.state === 'run' ? Math.round(Math.sin(t * 0.4) * 11) : 0;
      const lean = f.state === 'run' || f.state === 'skill2' ? 6 : 0;

      // Chân & ủng đen
      ctx.fillStyle = '#1f2937'; ctx.fillRect(-11 - leg, -28 + bob, 9, 28); ctx.fillRect(3 + leg, -28 + bob, 9, 28);
      // Áo khoác xanh rêu + đai đỏ
      ctx.fillStyle = '#15803d'; ctx.fillRect(-14 + lean, -56 + bob, 28, 30);
      ctx.fillStyle = '#b91c1c'; ctx.fillRect(-14 + lean, -33 + bob, 28, 7);
      // Đầu & tóc xanh lá
      ctx.fillStyle = '#f4c7a1'; ctx.fillRect(-10 + lean, -75 + bob, 20, 19);
      ctx.fillStyle = '#22c55e'; ctx.fillRect(-12 + lean, -83 + bob, 24, 11);
      ctx.fillStyle = '#111827'; ctx.fillRect(4 + lean, -67 + bob, 3, 4);

      // 3 thanh kiếm (ngậm 1 thanh + 2 tay cầm 2 thanh)
      ctx.fillStyle = '#e5e7eb';
      ctx.fillRect(6 + lean, -60 + bob, 32, 3); // Wado Ichimonji ngậm miệng
      if (f.state.startsWith('attack') || f.state === 'skill2') {
        const slashing = f.stateTick >= 5 && f.stateTick <= 20;
        ctx.strokeStyle = f.state === 'skill2' ? '#a855f7' : '#4ade80';
        ctx.lineWidth = f.state === 'skill2' ? 8 : 5;
        if (slashing) {
          ctx.beginPath(); ctx.arc(16, -42, f.state === 'skill2' ? 68 : 52, -1.3, 1.2); ctx.stroke();
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(16, -42, f.state === 'skill2' ? 62 : 46, -1.1, 1.0); ctx.stroke();
        }
        ctx.fillStyle = '#f8fafc'; ctx.fillRect(10, -48, 46, 4);
      } else {
        ctx.fillStyle = '#e5e7eb';
        ctx.fillRect(-26 + lean, -38 + bob, 30, 3);
        ctx.fillRect(8 + lean, -42 + bob, 32, 3);
      }
    },
    drawUltScene(ctx, caster, target, p, tick, W, H) {
      const tx = target.x, ty = target.y - 40;
      // Sương mù lục bảo + hào quang Haki tím Enma
      ctx.fillStyle = 'rgba(5, 46, 22, 0.35)';
      ctx.fillRect(0, 0, W, H);

      // Các đường chém Tam Kiếm cắt chéo toàn màn hình
      const slashes = [
        { at: 0.18, x1: 60, y1: 90, x2: W - 60, y2: 360, c: '#4ade80' },
        { at: 0.34, x1: W - 60, y1: 95, x2: 60, y2: 355, c: '#a855f7' },
        { at: 0.50, x1: 40, y1: ty, x2: W - 40, y2: ty - 15, c: '#86efac' }
      ];
      slashes.forEach(s => {
        if (p >= s.at) {
          const sp = Math.min(1, (p - s.at) / 0.14);
          const cx = s.x1 + (s.x2 - s.x1) * sp;
          const cy = s.y1 + (s.y2 - s.y1) * sp;
          ctx.strokeStyle = s.c; ctx.lineWidth = p > 0.78 ? 16 : 9;
          ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(cx, cy); ctx.stroke();
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(cx, cy); ctx.stroke();
        }
      });

      // Vòng xoáy kiếm khí quanh mục tiêu & Bùng nổ trễ chuẩn Anime!
      ctx.strokeStyle = '#22c55e'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(tx, ty, 30 + Math.sin(tick * 0.4) * 18, 0, Math.PI * 2); ctx.stroke();
      if (p >= 0.78) {
        const ep = (p - 0.78) / 0.22;
        ctx.fillStyle = `rgba(134, 239, 172, ${(1 - ep) * 0.7})`;
        ctx.beginPath(); ctx.arc(tx, ty, 30 + ep * 190, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 8 * (1 - ep) + 2;
        ctx.stroke();
      }
    }
  });

  // =========================================================================
  // 3. NAMI - Hoạt ảnh Chiêu cuối: ZEUS TEMPO THUNDERBOLT STORM
  // =========================================================================
  window.registerStrawHat('nami', {
    name: 'NAMI',
    shortName: 'NAMI',
    role: 'Hoa Tiêu · Gậy Thời Tiết',
    themeColor: '#f97316',
    secondaryColor: '#38bdf8',
    speed: 5.5, jumpForce: 13.8, maxHp: 95,
    skillLabels: { k: 'GUST SWORD', u: 'THUNDER', i: 'ZEUS STORM' },
    ultMeta: {
      title: 'ZEUS BREEZE TEMPO!!',
      shortTitle: 'Zeus Tempo',
      subtitle: 'GẬY THỜI TIẾT · SIÊU BÃO SẤM SÉT',
      bg1: '#1e1b4b', bg2: '#38bdf8'
    },
    moves: {
      attack1: { dur: 16, active: [4, 10], dmg: 6, reach: 76, kbX: 4, kbY: -2, mpGain: 9, hitstop: 4, shake: 3, next: 'attack2' },
      attack2: { dur: 18, active: [5, 11], dmg: 8, reach: 82, kbX: 5, kbY: -3, mpGain: 10, hitstop: 5, shake: 4, next: 'attack3' },
      attack3: { dur: 24, active: [7, 14], dmg: 12, reach: 90, kbX: 9, kbY: -6, mpGain: 12, hitstop: 6, shake: 5, next: null },
      skill1:  {
        dur: 25, active: [8, 15], fireFrame: 9, dmg: 16, kbX: 11, kbY: -4, mpCost: 25, hitstop: 6, shake: 5,
        label: 'GUST SWORD!',
        projectile: {
          speed: 11.5, w: 36, h: 24, life: 52, color: '#38bdf8',
          draw(ctx) {
            ctx.fillStyle = '#bae6fd'; ctx.fillRect(-18, -6, 36, 12);
            ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 4;
            ctx.beginPath(); ctx.arc(10, 0, 14, -1.2, 1.2); ctx.stroke();
          }
        }
      },
      skill2:  { dur: 32, active: [10, 24], dmg: 22, reach: 155, kbX: 8, kbY: -6, mpCost: 40, hitstop: 8, shake: 8, label: 'THUNDERBOLT TEMPO!' },
      ult:     { dmg: 44, kbX: 15, kbY: -10, mpCost: 70, ultDuration: 94, hitFrames: [28, 44, 60, 74] }
    },
    drawPortrait(ctx) {
      ctx.fillStyle = '#1e3a8a'; ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = '#f97316'; ctx.fillRect(10, 6, 44, 52); // tóc cam dài
      ctx.fillStyle = '#f4c7a1'; ctx.fillRect(18, 18, 28, 28);
      ctx.fillStyle = '#f97316'; ctx.fillRect(16, 12, 32, 11);
      ctx.fillStyle = '#7c2d12'; ctx.fillRect(23, 28, 5, 5); ctx.fillRect(36, 28, 5, 5);
      ctx.fillStyle = '#fb7185'; ctx.fillRect(28, 39, 8, 3);
      ctx.fillStyle = '#22c55e'; ctx.fillRect(18, 48, 28, 16);
    },
    drawSprite(ctx, f) {
      const t = f.animTick;
      const bob = f.state === 'idle' ? Math.round(Math.sin(t * 0.14) * 2) : (f.state === 'run' ? Math.abs(Math.round(Math.sin(t * 0.4) * 4)) : 0);
      const leg = f.state === 'run' ? Math.round(Math.sin(t * 0.4) * 10) : 0;

      // Quần jean xanh & chân
      ctx.fillStyle = '#2563eb'; ctx.fillRect(-10 - leg, -28 + bob, 8, 26); ctx.fillRect(2 + leg, -28 + bob, 8, 26);
      // Áo xanh lá & bụng
      ctx.fillStyle = '#f4c7a1'; ctx.fillRect(-10, -48 + bob, 20, 20);
      ctx.fillStyle = '#22c55e'; ctx.fillRect(-11, -52 + bob, 22, 12);
      // Tóc cam dài bay nhẹ
      ctx.fillStyle = '#f97316'; ctx.fillRect(-16, -74 + bob, 14, 34);
      ctx.fillStyle = '#f4c7a1'; ctx.fillRect(-8, -72 + bob, 18, 19);
      ctx.fillStyle = '#f97316'; ctx.fillRect(-11, -76 + bob, 22, 9);
      ctx.fillStyle = '#111827'; ctx.fillRect(4, -65 + bob, 3, 4);

      // Gậy thời tiết Sorcery Clima-Tact
      ctx.fillStyle = '#f97316';
      const reach = f.state.startsWith('attack') ? 54 : 36;
      ctx.fillRect(6, -46 + bob, reach, 4);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(6 + reach - 6, -48 + bob, 8, 8);

      // Sét từ skill2
      if (f.state === 'skill2' && f.stateTick >= 10 && f.stateTick <= 24) {
        ctx.fillStyle = '#334155'; ctx.fillRect(45, -165, 90, 26);
        drawBolt(ctx, 90, -140, 90, 0, '#fde047', 6, 16);
        drawBolt(ctx, 90, -140, 90, 0, '#fff', 2, 10);
      }
    },
    drawUltScene(ctx, caster, target, p, tick, W, H) {
      const tx = target.x;
      // Đám mây sấm khổng lồ Zeus trên đỉnh màn hình
      const cy = 92 + Math.sin(tick * 0.25) * 6;
      ctx.fillStyle = '#312e81';
      ctx.beginPath();
      ctx.arc(tx - 85, cy, 48, 0, Math.PI * 2);
      ctx.arc(tx, cy - 18, 62, 0, Math.PI * 2);
      ctx.arc(tx + 85, cy, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = 4; ctx.stroke();

      // Mũ bóng chày & đôi mắt giận dữ của Zeus
      ctx.fillStyle = '#f97316'; ctx.fillRect(tx - 24, cy - 82, 48, 14);
      ctx.fillStyle = '#fef08a'; ctx.fillRect(tx - 26, cy - 26, 14, 10); ctx.fillRect(tx + 12, cy - 26, 14, 10);
      ctx.fillStyle = '#ef4444'; ctx.fillRect(tx - 22, cy - 24, 6, 6); ctx.fillRect(tx + 16, cy - 24, 6, 6);

      // Siêu bão sấm sét giáng xuống liên tục!
      if (p > 0.2) {
        for (let i = -2; i <= 2; i++) {
          const bx = tx + i * 52;
          drawBolt(ctx, bx, cy + 25, tx + i * 24, 382, '#38bdf8', 9, 22);
          drawBolt(ctx, bx, cy + 25, tx + i * 24, 382, '#fef08a', 4, 16);
        }
        ctx.fillStyle = 'rgba(254, 240, 138, 0.28)';
        ctx.beginPath(); ctx.ellipse(tx, 382, 160, 26, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
  });

  // =========================================================================
  // 4. USOPP (SOGEKING) - Hoạt ảnh Chiêu cuối: HISSATSU FIRE BIRD STAR
  // =========================================================================
  window.registerStrawHat('usopp', {
    name: 'GOD USOPP',
    shortName: 'USOPP',
    role: 'Xạ Thủ Bắn Tỉa',
    themeColor: '#ca8a04',
    secondaryColor: '#f97316',
    speed: 5.2, jumpForce: 13.5, maxHp: 95,
    skillLabels: { k: 'GREEN STAR', u: 'IMPACT', i: 'FIRE BIRD' },
    ultMeta: {
      title: 'HISSATSU: FIRE BIRD STAR!!',
      shortTitle: 'Fire Bird Star',
      subtitle: 'XẠ THỦ THẦN THÁNH · PHƯỢNG HOÀNG LỬA',
      bg1: '#7c2d12', bg2: '#facc15'
    },
    moves: {
      attack1: { dur: 17, active: [5, 11], dmg: 6, reach: 68, kbX: 4, kbY: -2, mpGain: 8, hitstop: 4, shake: 3, next: 'attack2' },
      attack2: { dur: 19, active: [6, 12], dmg: 8, reach: 74, kbX: 5, kbY: -3, mpGain: 10, hitstop: 5, shake: 4, next: 'attack3' },
      attack3: { dur: 25, active: [8, 15], dmg: 12, reach: 82, kbX: 9, kbY: -6, mpGain: 12, hitstop: 6, shake: 5, next: null },
      skill1:  {
        dur: 26, active: [8, 16], fireFrame: 10, dmg: 17, kbX: 8, kbY: -4, mpCost: 25, hitstop: 6, shake: 5,
        label: 'POP GREEN: DEVIL!',
        projectile: {
          speed: 11, w: 30, h: 30, life: 58, color: '#22c55e',
          draw(ctx) {
            ctx.fillStyle = '#16a34a'; ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#facc15'; ctx.fillRect(4, -5, 8, 4); ctx.fillRect(4, 2, 8, 4);
          }
        }
      },
      skill2:  {
        dur: 30, active: [10, 20], fireFrame: 12, dmg: 24, kbX: 14, kbY: -6, mpCost: 40, hitstop: 8, shake: 8,
        label: 'IMPACT WOLF!!',
        projectile: {
          speed: 12.5, w: 46, h: 36, life: 56, color: '#4ade80', piercing: true,
          draw(ctx) {
            ctx.fillStyle = '#15803d'; ctx.fillRect(-22, -14, 44, 28);
            ctx.fillStyle = '#86efac'; ctx.fillRect(10, -18, 14, 10); ctx.fillRect(14, -6, 12, 12);
            ctx.fillStyle = '#ef4444'; ctx.fillRect(12, -10, 5, 4);
          }
        }
      },
      ult:     { dmg: 43, kbX: 18, kbY: -9, mpCost: 70, ultDuration: 92, hitFrames: [42, 54, 66] }
    },
    drawPortrait(ctx) {
      ctx.fillStyle = '#713f12'; ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(10, 8, 44, 14); // mũ trắng
      ctx.fillStyle = '#111827'; ctx.fillRect(10, 18, 12, 26); ctx.fillRect(42, 18, 12, 26); // tóc xoăn
      ctx.fillStyle = '#e8b992'; ctx.fillRect(18, 20, 28, 28);
      ctx.fillStyle = '#ca8a04'; ctx.fillRect(16, 18, 32, 8); // kính ngắm
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(20, 20, 9, 4); ctx.fillRect(35, 20, 9, 4);
      ctx.fillStyle = '#e8b992'; ctx.fillRect(30, 31, 18, 5); // mũi dài đặc trưng!
      ctx.fillStyle = '#ca8a04'; ctx.fillRect(14, 48, 36, 16);
    },
    drawSprite(ctx, f) {
      const t = f.animTick;
      const bob = f.state === 'idle' ? Math.round(Math.sin(t * 0.14) * 2) : (f.state === 'run' ? Math.abs(Math.round(Math.sin(t * 0.4) * 4)) : 0);
      const leg = f.state === 'run' ? Math.round(Math.sin(t * 0.4) * 11) : 0;

      // Quần vàng yếm & chân
      ctx.fillStyle = '#eab308'; ctx.fillRect(-11 - leg, -28 + bob, 9, 26); ctx.fillRect(2 + leg, -28 + bob, 9, 26);
      ctx.fillStyle = '#e8b992'; ctx.fillRect(-12, -52 + bob, 24, 24);
      ctx.fillStyle = '#eab308'; ctx.fillRect(-10, -52 + bob, 6, 24); ctx.fillRect(4, -52 + bob, 6, 24);
      // Tóc đen xù, mũ trắng & mũi dài
      ctx.fillStyle = '#111827'; ctx.fillRect(-16, -74 + bob, 16, 22);
      ctx.fillStyle = '#e8b992'; ctx.fillRect(-8, -73 + bob, 18, 19);
      ctx.fillStyle = '#e8b992'; ctx.fillRect(10, -64 + bob, 11, 4); // Mũi dài!
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(-13, -82 + bob, 26, 9);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(-4, -77 + bob, 14, 4);

      // Ná cao su khổng lồ Kabuto
      ctx.fillStyle = '#15803d'; ctx.fillRect(12, -62 + bob, 5, 42);
      ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(15, -66 + bob, 12, 0.2, Math.PI - 0.2); ctx.stroke();
    },
    drawUltScene(ctx, caster, target, p, tick, W, H) {
      const dir = caster.facing;
      const sx = caster.x + dir * 30;
      const ex = target.x + dir * 160;
      const bx = sx + (ex - sx) * Math.min(1, p * 1.35);
      const by = 270 - Math.sin(p * Math.PI) * 95;

      // Vệt lửa kéo dài từ súng cao su Kabuto
      const grad = ctx.createLinearGradient(sx, by, bx, by);
      grad.addColorStop(0, 'rgba(234,88,12,0.1)');
      grad.addColorStop(1, 'rgba(250,204,21,0.9)');
      ctx.fillStyle = grad;
      ctx.fillRect(Math.min(sx, bx), by - 22, Math.abs(bx - sx), 44);

      // Phượng Hoàng Lửa (Fire Bird Star) khổng lồ sải cánh!
      ctx.save();
      ctx.translate(bx, by);
      ctx.scale(dir, 1);
      const flap = Math.sin(tick * 0.7) * 26;
      // Cánh lửa
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.moveTo(-10, 0); ctx.lineTo(-70, -65 + flap); ctx.lineTo(15, -18);
      ctx.moveTo(-10, 0); ctx.lineTo(-70, 65 - flap); ctx.lineTo(15, 18);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.ellipse(0, 0, 44, 18, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.ellipse(12, 0, 22, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Vụ nổ lửa rực trời khi chạm mục tiêu
      if (p > 0.44) {
        const ep = (p - 0.44) / 0.56;
        ctx.fillStyle = `rgba(249, 115, 22, ${(1 - ep) * 0.65})`;
        ctx.beginPath(); ctx.arc(target.x, target.y - 45, 40 + ep * 185, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = `rgba(254, 240, 138, ${1 - ep})`;
        ctx.lineWidth = 8; ctx.stroke();
      }
    }
  });

  // =========================================================================
  // 5. VINSMOKE SANJI - Hoạt ảnh Chiêu cuối: IFRIT JAMBE BOEUF BURST
  // =========================================================================
  window.registerStrawHat('sanji', {
    name: 'VINSMOKE SANJI',
    shortName: 'SANJI',
    role: 'Đầu Bếp · Hắc Cước',
    themeColor: '#2563eb',
    secondaryColor: '#38bdf8',
    speed: 5.9, jumpForce: 14.4, maxHp: 105,
    skillLabels: { k: 'DIABLE', u: 'PARTY', i: 'IFRIT JAMBE' },
    ultMeta: {
      title: 'IFRIT JAMBE: BOEUF BURST!!',
      shortTitle: 'Ifrit Jambe',
      subtitle: 'MA PHONG CƯỚC · NGỌN LỬA XANH LAM',
      bg1: '#0c4a6e', bg2: '#38bdf8'
    },
    moves: {
      attack1: { dur: 15, active: [4, 10], dmg: 7, reach: 70, kbX: 4.5, kbY: -2, mpGain: 8, hitstop: 4, shake: 3, next: 'attack2' },
      attack2: { dur: 17, active: [5, 11], dmg: 9, reach: 76, kbX: 5.5, kbY: -3, mpGain: 10, hitstop: 5, shake: 4, next: 'attack3' },
      attack3: { dur: 22, active: [7, 14], dmg: 14, reach: 86, kbX: 10, kbY: -7, mpGain: 12, hitstop: 7, shake: 6, next: null },
      skill1:  { dur: 28, active: [7, 19], dmg: 20, reach: 112, lunge: 10.5, kbX: 11, kbY: -5, mpCost: 25, hitstop: 7, shake: 7, label: 'DIABLE JAMBE: SPECTRE!' },
      skill2:  { dur: 38, active: [6, 32], dmg: 6, reach: 105, kbX: 2.5, kbY: -2, mpCost: 40, hitstop: 3, shake: 4, multiHit: 5, label: 'PARTY TABLE KICK COURSE!' },
      ult:     { dmg: 44, kbX: 20, kbY: -10, mpCost: 70, ultDuration: 94, hitFrames: [24, 34, 44, 54, 72] }
    },
    drawPortrait(ctx) {
      ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = '#facc15'; ctx.fillRect(14, 6, 38, 24); // tóc vàng che 1 bên mắt
      ctx.fillStyle = '#f4c7a1'; ctx.fillRect(18, 22, 28, 28);
      ctx.fillStyle = '#facc15'; ctx.fillRect(16, 18, 16, 18); // mái xéo
      ctx.fillStyle = '#111827'; ctx.fillRect(36, 30, 5, 5);
      ctx.fillStyle = '#fff'; ctx.fillRect(34, 42, 16, 3); // điếu thuốc đặc trưng
      ctx.fillStyle = '#f97316'; ctx.fillRect(48, 42, 3, 3);
      ctx.fillStyle = '#111827'; ctx.fillRect(12, 50, 40, 14);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(28, 50, 8, 14); // áo sơ mi + cà vạt
    },
    drawSprite(ctx, f) {
      const t = f.animTick;
      const bob = f.state === 'idle' ? Math.round(Math.sin(t * 0.14) * 2) : (f.state === 'run' ? Math.abs(Math.round(Math.sin(t * 0.45) * 4)) : 0);
      const leg = f.state === 'run' ? Math.round(Math.sin(t * 0.45) * 12) : 0;

      // Bộ vest đen lịch lãm + chân đá lửa
      const kicking = f.state.startsWith('attack') || f.state === 'skill1' || f.state === 'skill2';
      ctx.fillStyle = '#111827';
      ctx.fillRect(-10 - leg, -30 + bob, 9, 30);
      if (kicking) {
        // Đá xoay tung lửa Diable Jambe
        ctx.fillStyle = '#111827'; ctx.fillRect(2, -38 + bob, 36, 9);
        ctx.fillStyle = f.state === 'skill1' ? '#f97316' : '#38bdf8';
        ctx.fillRect(24, -44 + bob, 26, 18);
        ctx.fillStyle = '#fef08a'; ctx.fillRect(30, -40 + bob, 16, 10);
      } else {
        ctx.fillRect(2 + leg, -30 + bob, 9, 30);
      }
      ctx.fillStyle = '#111827'; ctx.fillRect(-13, -56 + bob, 26, 28);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(-2, -54 + bob, 6, 16);
      // Đầu & tóc vàng
      ctx.fillStyle = '#f4c7a1'; ctx.fillRect(-9, -74 + bob, 19, 18);
      ctx.fillStyle = '#facc15'; ctx.fillRect(-12, -80 + bob, 24, 12); ctx.fillRect(-10, -70 + bob, 9, 9);
      ctx.fillStyle = '#111827'; ctx.fillRect(4, -66 + bob, 3, 4);
    },
    drawUltScene(ctx, caster, target, p, tick, W, H) {
      const tx = target.x, ty = target.y - 42;
      // Lốc xoáy lửa xanh lam plasma Ifrit Jambe bao trùm đối thủ!
      for (let i = 0; i < 6; i++) {
        const yy = 380 - i * 52;
        const rx = 55 + Math.sin(tick * 0.5 + i) * 32 + p * 40;
        ctx.strokeStyle = i % 2 === 0 ? '#38bdf8' : '#e0f2fe';
        ctx.lineWidth = 7;
        ctx.beginPath(); ctx.ellipse(tx, yy, rx, 15, 0, 0, Math.PI * 2); ctx.stroke();
      }
      // Tia sét plasma xanh + chuỗi đá liên hoàn rực sáng
      for (let k = 0; k < 4; k++) {
        drawBolt(ctx, tx - 90 + Math.random()*180, ty - 120, tx + (Math.random()-0.5)*140, 382, k % 2 ? '#38bdf8' : '#fff', 3, 18);
      }
      // Cú đá kết liễu Boeuf Burst nổ cột lửa xanh rực trời
      if (p > 0.7) {
        const ep = (p - 0.7) / 0.3;
        ctx.fillStyle = `rgba(56, 189, 248, ${(1 - ep) * 0.75})`;
        ctx.fillRect(tx - 75 - ep * 60, 35, 150 + ep * 120, 350);
        ctx.fillStyle = `rgba(255, 255, 255, ${(1 - ep) * 0.65})`;
        ctx.beginPath(); ctx.arc(tx, ty, 35 + ep * 170, 0, Math.PI * 2); ctx.fill();
      }
    }
  });
})();
