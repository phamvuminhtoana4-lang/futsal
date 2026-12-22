(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const FLOOR_Y = 588;
  const STAGE_PAD = 72;

  // ====== 1. ASSET MANAGER (TỰ CẮT 3x2, TỰ CANH CHÂN CHẠM ĐẤT & LỌC NỀN) ======
  const assetStore = {}; // assetStore[id] = { sheetCanvas, frames: [{sx,sy,sw,sh,footRatio}], skillsImg }
  let arenaBgImg = null;
  let stripWhiteBg = true;

  // Thử nạp nền tùy biến assets/arena.jpg nếu có
  (() => {
    const bg = new Image();
    bg.onload = () => { arenaBgImg = bg; };
    bg.onerror = () => {};
    bg.src = 'assets/arena.jpg';
  })();

  function cleanSpriteSheet(img) {
    const c = document.createElement('canvas');
    c.width = img.naturalWidth || img.width;
    c.height = img.naturalHeight || img.height;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);

    // Xóa nền trắng nếu người dùng dùng ảnh chụp / JPG hoặc PNG dính nền trắng
    if (stripWhiteBg) {
      try {
        const imgData = g.getImageData(0, 0, c.width, c.height);
        const d = imgData.data;
        // Flood-fill nhẹ từ viền các ô hoặc lọc trắng thuần cực sáng
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i], gr = d[i + 1], b = d[i + 2];
          if (d[i + 3] === 0) continue;
          if (r > 243 && gr > 243 && b > 243) {
            d[i + 3] = 0;
          } else if (r > 230 && gr > 230 && b > 230) {
            const diff = Math.max(Math.abs(r - gr), Math.abs(gr - b), Math.abs(r - b));
            if (diff < 8) d[i + 3] = Math.round(d[i + 3] * 0.25);
          }
        }
        g.putImageData(imgData, 0, 0);
      } catch (_) {
        // Trường hợp mở file:// bị taint canvas
      }
    }

    // Tự động đo bounding box của từng ô trong lưới 3x2 để chân luôn chạm đúng FLOOR_Y
    const cw = Math.floor(c.width / 3);
    const ch = Math.floor(c.height / 2);
    const frames = [];

    for (let idx = 0; idx < 6; idx++) {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const ox = col * cw;
      const oy = row * ch;
      let minX = cw, minY = ch, maxX = 0, maxY = 0;
      let found = false;

      try {
        const data = g.getImageData(ox, oy, cw, ch).data;
        for (let y = 0; y < ch; y += 2) {
          for (let x = 0; x < cw; x += 2) {
            if (data[(y * cw + x) * 4 + 3] > 28) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
              found = true;
            }
          }
        }
      } catch (_) {
        found = false;
      }

      if (found && maxX > minX + 10 && maxY > minY + 10) {
        const pad = 4;
        const sx = Math.max(ox, ox + minX - pad);
        const sy = Math.max(oy, oy + minY - pad);
        const ex = Math.min(ox + cw, ox + maxX + pad);
        const ey = Math.min(oy + ch, oy + maxY + pad);
        frames.push({ sx, sy, sw: ex - sx, sh: ey - sy });
      } else {
        frames.push({ sx: ox, sy: oy, sw: cw, sh: ch });
      }
    }

    return { sheetCanvas: c, frames };
  }

  function registerSheet(charId, img) {
    if (!assetStore[charId]) assetStore[charId] = {};
    const parsed = cleanSpriteSheet(img);
    assetStore[charId].sheetCanvas = parsed.sheetCanvas;
    assetStore[charId].frames = parsed.frames;
    assetStore[charId].rawSheet = img;
    updateSpriteStatus(charId);
    refreshAllHUD();
  }

  function registerSkillsImg(charId, img) {
    if (!assetStore[charId]) assetStore[charId] = {};
    assetStore[charId].skillsImg = img;
    updateSpriteStatus(charId);
    refreshAllHUD();
  }

  function autoLoadAllSprites() {
    window.CHARACTER_ORDER.forEach(id => {
      const def = window.CHARACTERS[id];
      const sImg = new Image();
      sImg.onload = () => registerSheet(id, sImg);
      sImg.onerror = () => {};
      sImg.src = def.sheet;

      const kImg = new Image();
      kImg.onload = () => registerSkillsImg(id, kImg);
      kImg.onerror = () => {};
      kImg.src = def.skillsImg;
    });
  }

  // ====== 2. GAME STATE & FIGHTER FACTORY ======
  let mode = 'cpu-normal'; // cpu-easy | cpu-normal | cpu-hard | pvp | training
  let aiController = window.FighterAI.create('normal');
  let paused = false;
  let roundNum = 1;
  let p1Wins = 0;
  let p2Wins = 0;
  let roundTimer = 99;
  let timerAcc = 0;
  let roundOver = false;
  let koSlowTimer = 0;
  let hitstop = 0;
  let obsSlowTimer = 0;
  let shakeMag = 0;
  let flashScreen = 0;

  let particles = [];
  let projectiles = [];
  let effects = [];
  let damageTexts = [];
  let afterimages = [];

  let comboHits = 0;
  let comboResetTimer = 0;
  let p1CharId = 'luffy';
  let p2CharId = 'zoro';

  const keys = {};
  const lastTap = { KeyA: 0, KeyD: 0, ArrowLeft: 0, ArrowRight: 0 };

  function createFighter(charId, x, facing, isP1) {
    const def = window.CHARACTERS[charId];
    return {
      isP1,
      def,
      x,
      y: FLOOR_Y,
      vx: 0,
      vy: 0,
      facing,
      onGround: true,
      jumpsUsed: 0,
      hp: def.maxHp,
      lagHp: def.maxHp,
      energy: 100,
      state: 'idle', // idle | run | jump | attack | guard | special | hit | ko
      stateTime: 0,
      basicStep: 0,
      basicCd: 0,
      dashTimer: 0,
      dashDir: 0,
      activeSkill: null,
      skillHitsDone: 0,
      skillHitAcc: 0,
      cds: [0, 0, 0, 0],
      hitstun: 0,
      flashWhite: 0,
      invuln: 0,
      slowTimer: 0,
      guardBreakTimer: 0
    };
  }

  let p1 = createFighter(p1CharId, 340, 1, true);
  let p2 = createFighter(p2CharId, 940, -1, false);

  // ====== 3. HUD & DOM BINDING ======
  function drawAvatar(canvasId, fighter) {
    const c = document.getElementById(canvasId);
    if (!c) return;
    const g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);

    const st = assetStore[fighter.def.id];
    if (st && st.sheetCanvas && st.frames && st.frames[0]) {
      const f = st.frames[0];
      const cropH = Math.min(f.sh * 0.48, f.sw * 0.9);
      const cropW = cropH;
      const sx = f.sx + (f.sw - cropW) * 0.52;
      const sy = f.sy + f.sh * 0.02;
      g.drawImage(st.sheetCanvas, sx, sy, cropW, cropH, 0, 0, c.width, c.height);
    } else {
      const grad = g.createRadialGradient(c.width / 2, c.height / 2, 6, c.width / 2, c.height / 2, c.width / 2);
      grad.addColorStop(0, fighter.def.secondary);
      grad.addColorStop(1, fighter.def.primary);
      g.fillStyle = grad;
      g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = '#fff';
      g.font = '900 30px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(fighter.def.name[0], c.width / 2, c.height / 2 + 2);
    }
  }

  function renderSkillsBar() {
    const bar = document.getElementById('skills-bar');
    bar.innerHTML = '';
    const st = assetStore[p1.def.id];

    p1.def.skills.forEach((sk, idx) => {
      const slot = document.createElement('div');
      slot.className = 'skill-slot' + (sk.ult ? ' ult' : '');
      slot.id = 'skill-slot-' + idx;
      slot.innerHTML = `
        <div class="skill-orb">
          <canvas width="80" height="80"></canvas>
          <div class="skill-cd-mask" id="skill-cd-${idx}"></div>
        </div>
        <div class="skill-key-cap">${sk.key.toUpperCase()}</div>
        <div class="skill-label">${sk.name}</div>
      `;
      const ic = slot.querySelector('canvas').getContext('2d');
      if (st && st.skillsImg) {
        const iw = st.skillsImg.naturalWidth / 2;
        const ih = st.skillsImg.naturalHeight / 2;
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        ic.drawImage(st.skillsImg, col * iw, row * ih, iw, ih, 0, 0, 80, 80);
      } else {
        const g = ic.createRadialGradient(40, 40, 6, 40, 40, 42);
        g.addColorStop(0, '#fff');
        g.addColorStop(0.45, sk.color);
        g.addColorStop(1, '#101824');
        ic.fillStyle = g;
        ic.fillRect(0, 0, 80, 80);
        ic.fillStyle = '#111';
        ic.font = '900 24px sans-serif';
        ic.textAlign = 'center';
        ic.textBaseline = 'middle';
        ic.fillText(sk.key.toUpperCase(), 40, 42);
      }
      slot.addEventListener('click', () => triggerSkill(p1, p2, idx));
      bar.appendChild(slot);
    });
  }

  function refreshAllHUD() {
    document.getElementById('p1-name').textContent = p1.def.name;
    document.getElementById('p2-name').textContent = p2.def.name;
    const tag = document.getElementById('p2-tag');
    tag.textContent = mode === 'pvp' ? 'P2' : 'CPU';
    tag.className = 'role-badge ' + (mode === 'pvp' ? 'p2' : 'cpu');
    document.getElementById('round-label').textContent = mode === 'training' ? 'TRAINING' : `ROUND ${roundNum}`;

    drawAvatar('p1-avatar', p1);
    drawAvatar('p2-avatar', p2);
    renderSkillsBar();
    updateWinPips();
  }

  function updateWinPips() {
    const setPips = (elId, wins, energy) => {
      const pips = document.querySelectorAll(`#${elId} .pip`);
      pips.forEach((pip, i) => {
        if (mode === 'training') {
          pip.classList.toggle('off', energy < (i + 1) * 33);
        } else {
          pip.classList.toggle('off', i >= wins);
        }
      });
    };
    setPips('p1-pips', p1Wins, p1.energy);
    setPips('p2-pips', p2Wins, p2.energy);
  }

  function flashComboKey(k) {
    const el = document.querySelector(`.cg-key[data-k="${k}"]`);
    if (!el) return;
    el.classList.add('lit');
    setTimeout(() => el.classList.remove('lit'), 300);
  }

  function showCutIn(fighter, skill) {
    const ov = document.getElementById('cutin-overlay');
    document.getElementById('cutin-char').textContent = fighter.def.fullName.toUpperCase();
    document.getElementById('cutin-skill').textContent = skill.name;
    drawAvatar('cutin-portrait', fighter);
    ov.classList.remove('hidden');
    setTimeout(() => ov.classList.add('hidden'), 650);
  }

  // ====== 4. VFX & PARTICLE SYSTEM ======
  function spawnParticles(x, y, color, count = 16, speed = 420, gravity = 650) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.2 + Math.random() * 0.8) * speed;
      particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 90,
        life: 0.22 + Math.random() * 0.34,
        maxLife: 0.56,
        r: 2.5 + Math.random() * 5.5,
        color,
        gravity
      });
    }
  }

  function spawnDamageText(x, y, text, color = '#ffe55c', size = 32) {
    damageTexts.push({
      x: x + (Math.random() * 24 - 12),
      y,
      text,
      color,
      size,
      life: 0.82,
      maxLife: 0.82,
      vy: -95
    });
  }

  function spawnSkillVFX(att, opp, sk) {
    const tx = sk.targetEnemy ? opp.x : att.x + att.facing * Math.min(sk.range * 0.55, 220);
    const ty = FLOOR_Y - 96;
    effects.push({
      type: sk.fx,
      x: tx,
      y: ty,
      ox: att.x,
      oy: att.y - 96,
      facing: att.facing,
      color: sk.color,
      range: sk.range,
      life: sk.ult ? 0.52 : 0.30,
      maxLife: sk.ult ? 0.52 : 0.30
    });
  }

  // ====== 5. COMBAT & HAKI MECHANICS ======
  function triggerDash(f, dir) {
    if (f.hitstun > 0 || f.activeSkill || f.dashTimer > 0) return;
    f.facing = dir;
    f.dashDir = dir;
    f.dashTimer = 0.16;
    f.invuln = 0.12;
    f.vx = dir * (f.def.speed * 2.35);
    window.SoundEngine.play('dash');
    spawnParticles(f.x, FLOOR_Y - 6, '#e2d7bd', 10, 220, 400);
  }

  function applyHit(att, def, opts) {
    if (def.hp <= 0 || def.invuln > 0) return false;

    // Kiểm tra Haki Quan Sát (Perfect Guard trong 0.20s đầu khi ấn S)
    if (def.state === 'guard' && def.stateTime <= 0.20) {
      obsSlowTimer = 0.65;
      def.invuln = 0.35;
      def.energy = Math.min(100, def.energy + 25);
      def.cds = def.cds.map(c => Math.max(0, c - 2.2));
      spawnDamageText(def.x, def.y - 175, 'HAKI QUAN SÁT!', '#38e8ff', 26);
      spawnParticles(def.x, def.y - 105, '#38e8ff', 24, 520, 120);
      window.SoundEngine.play('haki');
      return false;
    }

    const guarded = def.state === 'guard' && def.guardBreakTimer <= 0;
    let finalDmg = opts.dmg;

    if (guarded && opts.guardBreak) {
      // Vỡ giáp
      def.guardBreakTimer = 1.1;
      def.hitstun = 0.55;
      def.state = 'hit';
      finalDmg = Math.round(opts.dmg * 0.72);
      spawnDamageText(def.x, def.y - 170, 'VỠ GIÁP!', '#ff4d6d', 28);
      window.SoundEngine.play('heavy');
    } else if (guarded) {
      finalDmg = Math.round(opts.dmg * 0.22);
      def.energy = Math.max(0, def.energy - 12);
      def.vx = att.facing * (opts.kb * 0.32);
      hitstop = 0.03;
      shakeMag = Math.max(shakeMag, 4);
      spawnParticles(opts.fxX, opts.fxY, '#e0f7ff', 10, 260);
      spawnDamageText(opts.fxX, opts.fxY - 26, `-${finalDmg}`, '#b8e7ff', 24);
      window.SoundEngine.play('guard');
      def.hp = Math.max(1, def.hp - finalDmg);
      return true;
    }

    // Trúng đòn trực tiếp
    def.hp = Math.max(0, def.hp - finalDmg);
    def.energy = Math.min(100, def.energy + 9);
    att.energy = Math.min(100, att.energy + 12);
    def.vx = att.facing * opts.kb;
    def.vy = opts.launch || (-150 - Math.min(260, opts.kb * 0.28));
    def.onGround = false;
    def.hitstun = Math.min(0.58, 0.16 + finalDmg / 520);
    def.state = 'hit';
    def.flashWhite = 0.11;
    def.activeSkill = null;
    if (opts.slowTarget) def.slowTimer = opts.slowTarget;

    hitstop = opts.ult ? 0.12 : (finalDmg >= 120 ? 0.08 : 0.045);
    shakeMag = Math.max(shakeMag, opts.ult ? 24 : Math.min(18, finalDmg * 0.11));
    if (opts.ult) flashScreen = 0.35;

    spawnParticles(opts.fxX, opts.fxY, opts.color || '#ffd54f', opts.ult ? 34 : 18, opts.ult ? 640 : 440);
    spawnDamageText(opts.fxX, opts.fxY - 26, `-${finalDmg}`, opts.ult ? '#ff5252' : '#ffea61', finalDmg >= 130 ? 40 : 30);
    window.SoundEngine.play(opts.sfx || 'hit');

    if (att.isP1) {
      comboHits++;
      comboResetTimer = 2.1;
      const box = document.getElementById('combo-counter');
      document.getElementById('combo-num').textContent = comboHits;
      box.classList.toggle('hidden', comboHits < 2);
      box.style.transform = 'scale(1.18)';
      setTimeout(() => { box.style.transform = 'scale(1)'; }, 90);
    }

    // Kiểm tra K.O.
    if (def.hp <= 0) {
      if (mode === 'training') {
        setTimeout(() => {
          def.hp = def.def.maxHp;
          def.lagHp = def.def.maxHp;
        }, 700);
      } else {
        endRound(att.isP1 ? 'p1' : 'p2');
      }
    }
    return true;
  }

  function triggerBasic(f, opp) {
    if (roundOver || f.hitstun > 0 || f.activeSkill || f.basicCd > 0) return;
    f.state = 'attack';
    f.stateTime = 0;
    f.basicStep = (f.basicStep % 3) + 1;
    f.basicCd = 0.23;
    f.vx = f.facing * 185;
    if (f.isP1) flashComboKey('basic');

    const b = f.def.basic;
    effects.push({
      type: 'basic_arc',
      x: f.x + f.facing * 78,
      y: f.y - 95,
      facing: f.facing,
      color: b.color,
      life: 0.15,
      maxLife: 0.15,
      step: f.basicStep
    });

    const dx = (opp.x - f.x) * f.facing;
    if (dx > -25 && dx < b.range && Math.abs(opp.y - f.y) < 125) {
      applyHit(f, opp, {
        dmg: b.dmg + f.basicStep * 10,
        kb: b.kb + f.basicStep * 45,
        color: b.color,
        sfx: b.sfx,
        fxX: opp.x - f.facing * 18,
        fxY: opp.y - 96
      });
    } else {
      window.SoundEngine.play('dash');
    }
  }

  function triggerSkill(f, opp, idx) {
    const sk = f.def.skills[idx];
    if (roundOver || !sk || f.hitstun > 0 || f.activeSkill) return;
    if (mode !== 'training' && f.cds[idx] > 0) return;

    f.cds[idx] = mode === 'training' ? Math.min(2, sk.cd * 0.25) : sk.cd;
    f.activeSkill = { ...sk, idx, t: 0, vfxSpawned: false, projFired: false };
    f.skillHitsDone = 0;
    f.skillHitAcc = 0;
    f.state = 'special';
    f.stateTime = 0;

    if (f.isP1) {
      flashComboKey(sk.key);
      const slot = document.getElementById('skill-slot-' + idx);
      if (slot) {
        slot.classList.add('pulse');
        setTimeout(() => slot.classList.remove('pulse'), 180);
      }
    }

    if (sk.ult) {
      showCutIn(f, sk);
      hitstop = 0.28;
      window.SoundEngine.play('ult');
    } else {
      window.SoundEngine.play(sk.sfx || 'dash');
    }

    if (sk.dash) f.vx = f.facing * sk.dash;
    if (sk.backstep) {
      f.vx = f.facing * sk.backstep;
      f.invuln = 0.22;
    }
  }

  // ====== 6. ROUND & MATCH FLOW ======
  function resetRound(fullReset = false) {
    if (fullReset) {
      roundNum = 1;
      p1Wins = 0;
      p2Wins = 0;
    }
    p1 = createFighter(p1CharId, 340, 1, true);
    p2 = createFighter(p2CharId, 940, -1, false);
    roundTimer = 99;
    timerAcc = 0;
    roundOver = false;
    koSlowTimer = 0;
    projectiles = [];
    effects = [];
    particles = [];
    afterimages = [];
    comboHits = 0;
    document.getElementById('combo-counter').classList.add('hidden');
    document.getElementById('ko-banner').classList.add('hidden');
    refreshAllHUD();
  }

  function endRound(winner) {
    if (roundOver) return;
    roundOver = true;
    koSlowTimer = 1.4;
    shakeMag = 26;
    window.SoundEngine.play('ko');

    if (winner === 'p1') p1Wins++;
    else if (winner === 'p2') p2Wins++;
    updateWinPips();

    const banner = document.getElementById('ko-banner');
    const title = document.getElementById('ko-title');
    const sub = document.getElementById('ko-sub');
    const btn = document.getElementById('btn-rematch');

    const matchDone = p1Wins >= 2 || p2Wins >= 2;
    title.textContent = roundTimer <= 0 ? 'TIME UP!' : 'K.O.';
    const winName = winner === 'p1' ? p1.def.name : p2.def.name;
    sub.textContent = matchDone ? `${winName} CHIẾN THẮNG CHUNG CUỘC!` : `${winName} THẮNG ROUND ${roundNum}`;
    btn.textContent = matchDone ? 'ĐẤU TRẬN MỚI (ENTER)' : `SANG ROUND ${roundNum + 1} (ENTER)`;

    setTimeout(() => {
      banner.classList.remove('hidden');
    }, 900);
  }

  // ====== 7. FIGHTER UPDATE ======
  function updateFighter(f, opp, dt) {
    f.stateTime += dt;
    f.basicCd = Math.max(0, f.basicCd - dt);
    f.flashWhite = Math.max(0, f.flashWhite - dt);
    f.invuln = Math.max(0, f.invuln - dt);
    f.slowTimer = Math.max(0, f.slowTimer - dt);
    f.guardBreakTimer = Math.max(0, f.guardBreakTimer - dt);
    f.cds = f.cds.map(v => Math.max(0, v - dt));
    f.lagHp += (f.hp - f.lagHp) * Math.min(1, dt * 3.5);
    if (f.state !== 'guard') f.energy = Math.min(100, f.energy + dt * 5);

    if (f.dashTimer > 0) {
      f.dashTimer -= dt;
      afterimages.push({ fighterId: f.def.id, x: f.x, y: f.y, facing: f.facing, state: 'run', scale: f.def.scale, life: 0.16, color: f.def.aura });
    }

    if (f.hp <= 0) {
      f.state = 'ko';
      f.vx *= Math.pow(0.08, dt);
    } else if (f.hitstun > 0) {
      f.hitstun -= dt;
      f.vx *= Math.pow(0.07, dt);
      if (f.hitstun <= 0) f.state = 'idle';
    } else if (f.activeSkill) {
      const sk = f.activeSkill;
      sk.t += dt;
      f.vx *= Math.pow(0.14, dt);

      if (sk.t >= sk.startup && !sk.vfxSpawned) {
        sk.vfxSpawned = true;
        spawnSkillVFX(f, opp, sk);
        if (sk.proj && !sk.projFired) {
          sk.projFired = true;
          projectiles.push({
            owner: f,
            x: f.x + f.facing * 76,
            y: f.y - 98,
            vx: f.facing * sk.proj.speed,
            r: sk.proj.r,
            style: sk.proj.style,
            dmg: sk.dmg,
            kb: sk.kb,
            color: sk.color,
            sfx: sk.sfx,
            ult: !!sk.ult,
            guardBreak: !!sk.guardBreak,
            life: 1.1
          });
        }
      }

      if (!sk.proj && sk.t >= sk.startup && sk.t <= sk.startup + sk.active) {
        const hits = sk.hits || 1;
        f.skillHitAcc -= dt;
        if (f.skillHitsDone < hits && f.skillHitAcc <= 0) {
          f.skillHitAcc = sk.active / hits;
          f.skillHitsDone++;
          const dx = (opp.x - f.x) * f.facing;
          const inRange = sk.targetEnemy
            ? Math.abs(opp.x - f.x) < sk.range
            : (dx > -40 && dx < sk.range && Math.abs(opp.y - f.y) < 165);

          if (inRange) {
            applyHit(f, opp, {
              dmg: sk.dmg,
              kb: sk.kb,
              launch: sk.launch,
              color: sk.color,
              sfx: sk.sfx,
              ult: sk.ult,
              guardBreak: sk.guardBreak,
              slowTarget: sk.slowTarget,
              fxX: opp.x - f.facing * 12,
              fxY: opp.y - 98
            });
          }
        }
      }

      if (sk.t >= sk.startup + sk.active + sk.rec) {
        f.activeSkill = null;
        f.state = 'idle';
      }
    } else if (!roundOver) {
      let move = 0, jump = false, guard = false;
      const moveSpeed = f.def.speed * (f.slowTimer > 0 ? 0.55 : 1);

      if (f.isP1) {
        if (keys['KeyA']) move -= 1;
        if (keys['KeyD']) move += 1;
        if (keys['KeyW']) { jump = true; keys['KeyW'] = false; }
        if (keys['KeyS']) guard = true;
        if (keys['Space'] || keys['KeyE']) { keys['Space'] = false; keys['KeyE'] = false; triggerBasic(f, opp); }
        if (keys['KeyJ']) { keys['KeyJ'] = false; triggerSkill(f, opp, 0); }
        if (keys['KeyK']) { keys['KeyK'] = false; triggerSkill(f, opp, 1); }
        if (keys['KeyL']) { keys['KeyL'] = false; triggerSkill(f, opp, 2); }
        if (keys['KeyU']) { keys['KeyU'] = false; triggerSkill(f, opp, 3); }
      } else if (mode === 'pvp') {
        if (keys['ArrowLeft']) move -= 1;
        if (keys['ArrowRight']) move += 1;
        if (keys['ArrowUp']) { jump = true; keys['ArrowUp'] = false; }
        if (keys['ArrowDown']) guard = true;
        if (keys['Numpad0']) { keys['Numpad0'] = false; triggerBasic(f, opp); }
        if (keys['Numpad1']) { keys['Numpad1'] = false; triggerSkill(f, opp, 0); }
        if (keys['Numpad2']) { keys['Numpad2'] = false; triggerSkill(f, opp, 1); }
        if (keys['Numpad3']) { keys['Numpad3'] = false; triggerSkill(f, opp, 2); }
        if (keys['Numpad4']) { keys['Numpad4'] = false; triggerSkill(f, opp, 3); }
      } else if (mode.startsWith('cpu')) {
        const aiIn = aiController.update(f, opp, projectiles, dt, {
          skill: triggerSkill,
          basic: triggerBasic,
          dash: triggerDash
        });
        move = aiIn.move;
        jump = aiIn.jump;
        guard = aiIn.guard;
      }

      if (guard && f.onGround && f.guardBreakTimer <= 0) {
        if (f.state !== 'guard') f.stateTime = 0;
        f.state = 'guard';
        f.vx *= 0.72;
      } else if (f.dashTimer <= 0 && f.basicCd <= 0.06) {
        f.vx = move * moveSpeed;
        if (move !== 0) {
          f.facing = move > 0 ? 1 : -1;
          if (f.onGround) f.state = 'run';
        } else if (f.onGround) {
          f.state = 'idle';
        }
      }

      if (jump && f.jumpsUsed < f.def.maxJumps) {
        f.vy = f.def.jumpVel;
        f.onGround = false;
        f.jumpsUsed++;
        f.state = 'jump';
        spawnParticles(f.x, f.y - 4, f.jumpsUsed > 1 ? '#80d8ff' : '#d8ccb2', 8, 180, 320);
        window.SoundEngine.play('dash');
      }
    }

    // Vật lý rơi & Wall Bounce ở 2 rìa sân
    f.vy += 1900 * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;

    if (f.y >= FLOOR_Y) {
      f.y = FLOOR_Y;
      f.vy = 0;
      f.onGround = true;
      f.jumpsUsed = 0;
    } else if (!f.activeSkill && f.hitstun <= 0 && f.hp > 0) {
      f.state = 'jump';
    }

    if (f.x < STAGE_PAD) {
      f.x = STAGE_PAD;
      if (f.hitstun > 0 && Math.abs(f.vx) > 420) {
        f.vx = Math.abs(f.vx) * 0.55;
        f.vy = -240;
        shakeMag = Math.max(shakeMag, 10);
        spawnParticles(STAGE_PAD, f.y - 90, '#fff3c4', 12, 320);
      }
    } else if (f.x > W - STAGE_PAD) {
      f.x = W - STAGE_PAD;
      if (f.hitstun > 0 && Math.abs(f.vx) > 420) {
        f.vx = -Math.abs(f.vx) * 0.55;
        f.vy = -240;
        shakeMag = Math.max(shakeMag, 10);
        spawnParticles(W - STAGE_PAD, f.y - 90, '#fff3c4', 12, 320);
      }
    }

    // Tự động hướng mặt về đối thủ khi đứng chờ / đỡ
    if (f.state === 'idle' || f.state === 'guard') {
      f.facing = opp.x >= f.x ? 1 : -1;
    }
  }

  // ====== 8. RENDERING (SÂN ĐÊM TRĂNG RẰM + SPRITE + ANIME VFX) ======
  function drawArena(t) {
    if (arenaBgImg) {
      ctx.drawImage(arenaBgImg, 0, 0, W, H);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.fillRect(0, 0, W, H);
      return;
    }

    // Bầu trời đêm trăng tròn phong cách Wano / Onigashima
    const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
    sky.addColorStop(0, '#071624');
    sky.addColorStop(0.5, '#0f3644');
    sky.addColorStop(1, '#2f594c');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, FLOOR_Y);

    // Ánh trăng rằm khổng lồ giữa màn
    const moonX = W * 0.5;
    const moonY = 175;
    const glow = ctx.createRadialGradient(moonX, moonY, 45, moonX, moonY, 390);
    glow.addColorStop(0, 'rgba(255, 245, 200, 0.96)');
    glow.addColorStop(0.25, 'rgba(255, 224, 138, 0.45)');
    glow.addColorStop(0.65, 'rgba(130, 196, 158, 0.14)');
    glow.addColorStop(1, 'rgba(15, 45, 55, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, FLOOR_Y);

    ctx.beginPath();
    ctx.arc(moonX, moonY, 128, 0, Math.PI * 2);
    ctx.fillStyle = '#fff1b5';
    ctx.fill();

    // Mây trôi ngang trăng
    ctx.fillStyle = 'rgba(16, 48, 56, 0.42)';
    for (let i = 0; i < 4; i++) {
      const cx = ((t * (10 + i * 4) + i * 360) % (W + 320)) - 160;
      const cy = 125 + i * 42;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 135, 18, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dãy núi & bóng cổng Torii / mái ngói Wano xa
    ctx.fillStyle = '#0d2530';
    ctx.beginPath();
    ctx.moveTo(0, FLOOR_Y);
    for (let x = 0; x <= W; x += 64) {
      ctx.lineTo(x, 388 + Math.sin(x * 0.007) * 58 - Math.cos(x * 0.019) * 24);
    }
    ctx.lineTo(W, FLOOR_Y);
    ctx.closePath();
    ctx.fill();

    // Bóng rừng tre / mái chùa xa
    ctx.fillStyle = '#12312e';
    ctx.beginPath();
    ctx.moveTo(0, FLOOR_Y);
    for (let x = 0; x <= W; x += 48) {
      ctx.lineTo(x, 466 + Math.cos(x * 0.014) * 32);
    }
    ctx.lineTo(W, FLOOR_Y);
    ctx.closePath();
    ctx.fill();

    // Đền Torii bóng tối bên trái & phải tăng chiều sâu
    const drawTorii = (bx, sc) => {
      ctx.save();
      ctx.translate(bx, FLOOR_Y - 10);
      ctx.scale(sc, sc);
      ctx.fillStyle = '#0c1f24';
      ctx.fillRect(-46, -120, 12, 120);
      ctx.fillRect(34, -120, 12, 120);
      ctx.fillRect(-66, -126, 132, 14);
      ctx.fillRect(-52, -96, 104, 9);
      ctx.restore();
    };
    drawTorii(210, 0.95);
    drawTorii(1070, 0.82);

    // Mặt sàn chiến đấu
    const floorGrad = ctx.createLinearGradient(0, FLOOR_Y - 12, 0, H);
    floorGrad.addColorStop(0, '#725739');
    floorGrad.addColorStop(0.16, '#43311f');
    floorGrad.addColorStop(1, '#120d08');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, FLOOR_Y - 8, W, H - FLOOR_Y + 8);

    ctx.strokeStyle = 'rgba(255, 224, 148, 0.38)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, FLOOR_Y - 8);
    ctx.lineTo(W, FLOOR_Y - 8);
    ctx.stroke();

    // Đom đóm ánh vàng bay nhẹ
    ctx.fillStyle = 'rgba(255, 240, 160, 0.5)';
    for (let i = 0; i < 18; i++) {
      const fx = (i * 83 + t * 20) % W;
      const fy = 260 + Math.sin(t * 1.3 + i) * 145;
      ctx.beginPath();
      ctx.arc(fx, fy, 1.8 + (i % 2), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function stateToFrameIndex(state) {
    switch (state) {
      case 'run': return 1;
      case 'jump': return 2;
      case 'attack': return 3;
      case 'guard': return 4;
      case 'special': return 5;
      default: return 0;
    }
  }

  function drawFighter(f, t) {
    const bob = f.state === 'idle' ? Math.sin(t * 6.5) * 3.5 : 0;
    const shadowScale = Math.max(0.45, 1 - (FLOOR_Y - f.y) / 360);

    // Bóng chân
    ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
    ctx.beginPath();
    ctx.ellipse(f.x, FLOOR_Y + 4, 56 * f.def.scale * shadowScale, 12 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(f.x, f.y + bob);
    ctx.scale(f.facing, 1);

    if (f.state === 'hit') ctx.rotate(-0.16);
    if (f.state === 'ko') {
      ctx.translate(0, -24);
      ctx.rotate(-Math.PI * 0.48);
    }

    const st = assetStore[f.def.id];
    if (st && st.sheetCanvas && st.frames) {
      const idx = stateToFrameIndex(f.state);
      const fr = st.frames[idx] || st.frames[0];
      const targetH = 198 * f.def.scale;
      const drawW = targetH * (fr.sw / fr.sh);
      const drawH = targetH;

      // Hiệu ứng phát sáng khi dùng chiêu hoặc bị đóng băng
      if (f.activeSkill) {
        ctx.shadowColor = f.activeSkill.color;
        ctx.shadowBlur = 22;
      } else if (f.slowTimer > 0) {
        ctx.shadowColor = '#18ffff';
        ctx.shadowBlur = 18;
      }

      ctx.drawImage(st.sheetCanvas, fr.sx, fr.sy, fr.sw, fr.sh, -drawW / 2, -drawH + 6, drawW, drawH);

      if (f.flashWhite > 0) {
        ctx.globalAlpha = 0.65;
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(st.sheetCanvas, fr.sx, fr.sy, fr.sw, fr.sh, -drawW / 2, -drawH + 6, drawW, drawH);
      }
    } else {
      // Fallback rõ ràng khi chưa nạp file ảnh PNG của nhân vật đó
      ctx.fillStyle = f.def.primary;
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 3;
      ctx.fillRect(-34, -155, 68, 155);
      ctx.strokeRect(-34, -155, 68, 155);
      ctx.fillStyle = f.def.secondary;
      ctx.fillRect(-34, -155, 68, 28);
      ctx.fillStyle = '#fff';
      ctx.font = '900 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(f.def.name, 0, -86);
      ctx.font = '700 10px sans-serif';
      ctx.fillText('Nạp PNG', 0, -68);
    }

    // Vòng chắn khi đỡ đòn
    if (f.state === 'guard') {
      ctx.strokeStyle = f.stateTime < 0.2 ? '#38e8ff' : 'rgba(255, 240, 180, 0.75)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(28, -96, 68, -1.1, 1.1);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawVFX() {
    // Dư ảnh lúc dash
    afterimages.forEach(a => {
      const st = assetStore[a.fighterId];
      if (!st || !st.sheetCanvas) return;
      const fr = st.frames[1] || st.frames[0];
      const h = 198 * a.scale;
      const w = h * (fr.sw / fr.sh);
      ctx.save();
      ctx.globalAlpha = a.life * 2.4;
      ctx.translate(a.x, a.y);
      ctx.scale(a.facing, 1);
      ctx.drawImage(st.sheetCanvas, fr.sx, fr.sy, fr.sw, fr.sh, -w / 2, -h + 6, w, h);
      ctx.restore();
    });

    // Hiệu ứng chiêu thức
    effects.forEach(e => {
      const p = 1 - e.life / e.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - p * 0.9);
      ctx.strokeStyle = e.color;
      ctx.fillStyle = e.color;

      if (e.type === 'basic_arc') {
        ctx.lineWidth = 10 * (1 - p);
        ctx.beginPath();
        ctx.arc(e.x, e.y, 44 + p * 34, e.facing > 0 ? -1.0 : 2.1, e.facing > 0 ? 1.0 : 4.2);
        ctx.stroke();
      } else if (e.type === 'rubber_punch' || e.type === 'chain_fist') {
        ctx.lineWidth = 22 * (1 - p * 0.5);
        ctx.beginPath();
        ctx.moveTo(e.ox, e.oy);
        ctx.lineTo(e.ox + e.facing * e.range * (0.55 + p * 0.45), e.oy);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(e.ox + e.facing * e.range * (0.55 + p * 0.45), e.oy, 26, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === 'tornado') {
        for (let i = 0; i < 6; i++) {
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.ellipse(e.x, FLOOR_Y - 25 - i * 44, 48 + i * 18, 16, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (e.type === 'radical_beam' || e.type === 'air_cannon') {
        const beamH = e.type === 'radical_beam' ? 76 * (1 - p * 0.35) : 52;
        ctx.fillRect(e.facing > 0 ? e.ox : e.ox - e.range, e.oy - beamH / 2, e.range, beamH);
        ctx.fillStyle = '#fff';
        ctx.fillRect(e.facing > 0 ? e.ox : e.ox - e.range, e.oy - beamH * 0.24, e.range, beamH * 0.48);
      } else if (e.type === 'thunder_ult' || e.type === 'cloud_strike') {
        const bolts = e.type === 'thunder_ult' ? [-90, 0, 90] : [0];
        bolts.forEach(off => {
          ctx.lineWidth = e.type === 'thunder_ult' ? 18 : 10;
          ctx.beginPath();
          ctx.moveTo(e.x + off, 0);
          ctx.lineTo(e.x + off - 22, FLOOR_Y * 0.45);
          ctx.lineTo(e.x + off + 18, FLOOR_Y * 0.72);
          ctx.lineTo(e.x + off, FLOOR_Y);
          ctx.stroke();
        });
      } else if (e.type === 'iaido_dash' || e.type === 'ashura' || e.type === 'soul_dash') {
        const lines = e.type === 'ashura' ? 5 : 2;
        for (let i = 0; i < lines; i++) {
          ctx.lineWidth = 10 - i;
          ctx.beginPath();
          ctx.moveTo(e.ox - 120, e.oy - 70 + i * 35);
          ctx.lineTo(e.x + e.facing * 180, e.oy + 55 - i * 28);
          ctx.stroke();
        }
      } else {
        // Vòng nổ xung kích / quả cầu lửa / nắm đấm khổng lồ
        const r = (e.type === 'king_kong' || e.type === 'monster_palm' || e.type === 'hell_fire') ? 90 + p * 145 : 46 + p * 75;
        const g = ctx.createRadialGradient(e.x, e.y, 8, e.x, e.y, r);
        g.addColorStop(0, '#fff');
        g.addColorStop(0.45, e.color);
        g.addColorStop(1, 'transparent');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });

    // Đạn bay tầm xa
    projectiles.forEach(pr => {
      ctx.save();
      ctx.translate(pr.x, pr.y);
      ctx.scale(Math.sign(pr.vx), 1);
      const g = ctx.createRadialGradient(0, 0, 5, 0, 0, pr.r * 1.25);
      g.addColorStop(0, '#fff');
      g.addColorStop(0.5, pr.color);
      g.addColorStop(1, 'transparent');
      ctx.fillStyle = g;
      if (pr.style === 'crescent') {
        ctx.strokeStyle = pr.color;
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.arc(-10, 0, pr.r, -1.1, 1.1);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, pr.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });

    // Hạt lửa & khói
    particles.forEach(pt => {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    // Số sát thương bay lên
    damageTexts.forEach(dtItem => {
      ctx.globalAlpha = Math.min(1, (dtItem.life / dtItem.maxLife) * 1.6);
      ctx.font = `900 ${dtItem.size}px "Segoe UI", sans-serif`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 6;
      ctx.strokeText(dtItem.text, dtItem.x, dtItem.y);
      ctx.fillStyle = dtItem.color;
      ctx.fillText(dtItem.text, dtItem.x, dtItem.y);
    });
    ctx.globalAlpha = 1;
  }

  // ====== 9. MAIN LOOP ======
  let lastTime = performance.now();
  let elapsed = 0;

  function loop(now) {
    requestAnimationFrame(loop);
    let rawDt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (paused) return;

    let timeScale = 1;
    if (koSlowTimer > 0) { koSlowTimer -= rawDt; timeScale *= 0.28; }
    if (obsSlowTimer > 0) { obsSlowTimer -= rawDt; timeScale *= 0.35; }
    const dt = rawDt * timeScale;
    elapsed += dt;

    if (hitstop > 0) {
      hitstop -= rawDt;
    } else {
      updateFighter(p1, p2, dt);
      updateFighter(p2, p1, dt);

      // Đẩy tách 2 nhân vật không đứng trùng thân
      const dist = Math.abs(p1.x - p2.x);
      if (dist < 64 && Math.abs(p1.y - p2.y) < 110) {
        const push = (64 - dist) * 0.5;
        const dir = p1.x <= p2.x ? -1 : 1;
        p1.x = Math.max(STAGE_PAD, Math.min(W - STAGE_PAD, p1.x + dir * push));
        p2.x = Math.max(STAGE_PAD, Math.min(W - STAGE_PAD, p2.x - dir * push));
      }

      // Đồng hồ hiệp đấu
      if (!roundOver && mode !== 'training') {
        timerAcc += dt;
        if (timerAcc >= 1) {
          timerAcc = 0;
          roundTimer = Math.max(0, roundTimer - 1);
          if (roundTimer <= 0) {
            const p1Pct = p1.hp / p1.def.maxHp;
            const p2Pct = p2.hp / p2.def.maxHp;
            endRound(p1Pct >= p2Pct ? 'p1' : 'p2');
          }
        }
      }

      // Cập nhật đạn
      projectiles.forEach(pr => {
        pr.x += pr.vx * dt;
        pr.life -= dt;
        const target = pr.owner.isP1 ? p2 : p1;
        if (Math.abs(pr.x - target.x) < pr.r + 34 && Math.abs(pr.y - (target.y - 96)) < 98) {
          applyHit(pr.owner, target, {
            dmg: pr.dmg,
            kb: pr.kb,
            color: pr.color,
            sfx: pr.sfx,
            ult: pr.ult,
            guardBreak: pr.guardBreak,
            fxX: pr.x,
            fxY: pr.y
          });
          pr.life = 0;
        }
      });
      projectiles = projectiles.filter(p => p.life > 0);
      effects.forEach(e => { e.life -= dt; });
      effects = effects.filter(e => e.life > 0);
      afterimages.forEach(a => { a.life -= dt; });
      afterimages = afterimages.filter(a => a.life > 0);
      particles.forEach(pt => {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += pt.gravity * dt;
        pt.life -= dt;
      });
      particles = particles.filter(pt => pt.life > 0);
      damageTexts.forEach(d => { d.y += d.vy * dt; d.life -= dt; });
      damageTexts = damageTexts.filter(d => d.life > 0);

      if (comboResetTimer > 0) {
        comboResetTimer -= dt;
        if (comboResetTimer <= 0) {
          comboHits = 0;
          document.getElementById('combo-counter').classList.add('hidden');
        }
      }
    }

    // Đồng bộ HUD
    document.getElementById('p1-hp-fill').style.width = `${(p1.hp / p1.def.maxHp) * 100}%`;
    document.getElementById('p1-hp-lag').style.width = `${(p1.lagHp / p1.def.maxHp) * 100}%`;
    document.getElementById('p2-hp-fill').style.width = `${(p2.hp / p2.def.maxHp) * 100}%`;
    document.getElementById('p2-hp-lag').style.width = `${(p2.lagHp / p2.def.maxHp) * 100}%`;
    document.getElementById('p1-energy-fill').style.width = `${p1.energy}%`;
    document.getElementById('p2-energy-fill').style.width = `${p2.energy}%`;
    document.getElementById('round-timer').textContent = mode === 'training' ? '∞' : String(roundTimer).padStart(2, '0');
    if (mode === 'training') updateWinPips();

    p1.cds.forEach((cd, i) => {
      const mask = document.getElementById('skill-cd-' + i);
      if (!mask) return;
      if (cd > 0.05) {
        mask.style.display = 'flex';
        mask.textContent = Math.ceil(cd);
      } else {
        mask.style.display = 'none';
      }
    });

    // Vẽ khung hình + Camera zoom nhẹ & rung màn
    ctx.save();
    const midX = (p1.x + p2.x) * 0.5;
    const dist = Math.abs(p1.x - p2.x);
    const zoom = koSlowTimer > 0 ? 1.14 : (dist < 320 ? 1.06 : 1.0);
    ctx.translate(W / 2, FLOOR_Y - 120);
    ctx.scale(zoom, zoom);
    ctx.translate(-Math.max(W * 0.38, Math.min(W * 0.62, midX)), -(FLOOR_Y - 120));

    if (shakeMag > 0) {
      ctx.translate((Math.random() * 2 - 1) * shakeMag, (Math.random() * 2 - 1) * shakeMag);
      shakeMag *= Math.pow(0.015, rawDt);
      if (shakeMag < 0.4) shakeMag = 0;
    }

    drawArena(elapsed);
    drawFighter(p1, elapsed);
    drawFighter(p2, elapsed);
    drawVFX();
    ctx.restore();

    if (flashScreen > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${flashScreen})`;
      ctx.fillRect(0, 0, W, H);
      flashScreen = Math.max(0, flashScreen - rawDt * 1.4);
    }
    if (obsSlowTimer > 0) {
      ctx.fillStyle = 'rgba(20, 120, 190, 0.16)';
      ctx.fillRect(0, 0, W, H);
    }
  }

  // ====== 10. UI MENUS, ROSTER & FILE PICKER ======
  function buildRosterMenus() {
    const p1Box = document.getElementById('p1-roster');
    const p2Box = document.getElementById('p2-roster');
    p1Box.innerHTML = '';
    p2Box.innerHTML = '';

    window.CHARACTER_ORDER.forEach(id => {
      const def = window.CHARACTERS[id];

      const b1 = document.createElement('button');
      b1.textContent = def.name;
      if (id === p1CharId) b1.classList.add('active');
      b1.onclick = () => {
        p1CharId = id;
        resetRound(true);
        buildRosterMenus();
        document.getElementById('char-dropdown').classList.remove('open');
      };
      p1Box.appendChild(b1);

      const b2 = document.createElement('button');
      b2.textContent = def.name;
      if (id === p2CharId) b2.classList.add('active');
      b2.onclick = () => {
        p2CharId = id;
        resetRound(true);
        buildRosterMenus();
        document.getElementById('char-dropdown').classList.remove('open');
      };
      p2Box.appendChild(b2);
    });
  }

  function buildSpriteLoaderUI() {
    const grid = document.getElementById('sprite-inputs');
    grid.innerHTML = '';
    window.CHARACTER_ORDER.forEach(id => {
      const def = window.CHARACTERS[id];
      const card = document.createElement('div');
      card.className = 'sp-card';
      card.innerHTML = `
        <b>${def.name} <span id="sp-st-${id}" class="sp-wait">(chưa nạp)</span></b>
        <div class="sp-row">Sprite 3×2: <input type="file" accept="image/*" data-id="${id}" data-kind="sheet" /></div>
        <div class="sp-row">Icon 2×2: <input type="file" accept="image/*" data-id="${id}" data-kind="skills" /></div>
      `;
      card.querySelectorAll('input').forEach(inp => {
        inp.addEventListener('change', e => {
          const f = e.target.files[0];
          if (!f) return;
          const url = URL.createObjectURL(f);
          const img = new Image();
          img.onload = () => {
            if (inp.dataset.kind === 'sheet') registerSheet(inp.dataset.id, img);
            else registerSkillsImg(inp.dataset.id, img);
            URL.revokeObjectURL(url);
          };
          img.src = url;
        });
      });
      grid.appendChild(card);
      updateSpriteStatus(id);
    });
  }

  function updateSpriteStatus(id) {
    const el = document.getElementById('sp-st-' + id);
    if (!el) return;
    const st = assetStore[id];
    const hasS = !!(st && st.sheetCanvas);
    const hasK = !!(st && st.skillsImg);
    if (hasS && hasK) { el.textContent = '(đủ 2/2 ✓)'; el.className = 'sp-ok'; }
    else if (hasS || hasK) { el.textContent = '(1/2)'; el.className = 'sp-ok'; }
    else { el.textContent = '(chưa nạp)'; el.className = 'sp-wait'; }
  }

  // Phím bấm & Double-tap Dash
  window.addEventListener('keydown', e => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();

    if (!e.repeat) {
      const now = performance.now();
      if (e.code === 'KeyA' || e.code === 'KeyD') {
        if (now - lastTap[e.code] < 240) triggerDash(p1, e.code === 'KeyD' ? 1 : -1);
        lastTap[e.code] = now;
      }
      if (mode === 'pvp' && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) {
        if (now - lastTap[e.code] < 240) triggerDash(p2, e.code === 'ArrowRight' ? 1 : -1);
        lastTap[e.code] = now;
      }
      if (e.code === 'KeyC') {
        document.getElementById('char-dropdown').classList.toggle('open');
      }
      if (e.code === 'Enter' && roundOver) {
        document.getElementById('btn-rematch').click();
      }
    }
    keys[e.code] = true;
  });

  window.addEventListener('keyup', e => { keys[e.code] = false; });

  // Nút giao diện
  document.getElementById('btn-char-menu').onclick = () => {
    document.getElementById('mode-dropdown').classList.remove('open');
    document.getElementById('char-dropdown').classList.toggle('open');
  };
  document.getElementById('btn-mode-menu').onclick = () => {
    document.getElementById('char-dropdown').classList.remove('open');
    document.getElementById('mode-dropdown').classList.toggle('open');
  };

  document.querySelectorAll('#mode-dropdown button').forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll('#mode-dropdown button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      mode = btn.dataset.mode;
      if (mode.startsWith('cpu-')) aiController.setDifficulty(mode.split('-')[1]);
      document.getElementById('btn-mode-menu').textContent = `${btn.textContent.split('—')[0].trim().toUpperCase()} ▾`;
      document.getElementById('mode-dropdown').classList.remove('open');
      resetRound(true);
    };
  });

  document.getElementById('btn-rematch').onclick = () => {
    const matchDone = p1Wins >= 2 || p2Wins >= 2;
    if (matchDone) {
      resetRound(true);
    } else {
      roundNum++;
      resetRound(false);
    }
  };

  document.getElementById('btn-help').onclick = () => document.getElementById('help-modal').classList.remove('hidden');
  document.getElementById('btn-close-help').onclick = () => document.getElementById('help-modal').classList.add('hidden');

  document.getElementById('btn-load-sprites').onclick = () => {
    buildSpriteLoaderUI();
    document.getElementById('sprite-modal').classList.remove('hidden');
  };
  document.getElementById('btn-close-sprites').onclick = () => document.getElementById('sprite-modal').classList.add('hidden');
  document.getElementById('chk-strip-bg').onchange = e => {
    stripWhiteBg = e.target.checked;
    // Xử lý lại ảnh đã nạp nếu người dùng bật/tắt lọc nền
    Object.entries(assetStore).forEach(([id, st]) => {
      if (st.rawSheet) registerSheet(id, st.rawSheet);
    });
  };

  document.getElementById('btn-mute').onclick = e => {
    const m = window.SoundEngine.toggleMute();
    e.target.textContent = m ? '🔇' : '🔊';
  };
  document.getElementById('btn-pause').onclick = e => {
    paused = !paused;
    e.target.textContent = paused ? '▶' : '⏸';
  };
  document.getElementById('btn-fullscreen').onclick = () => {
    const el = document.getElementById('game-container');
    if (!document.fullscreenElement) el.requestFullscreen?.();
    else document.exitFullscreen?.();
  };

  // Khởi động
  buildRosterMenus();
  buildSpriteLoaderUI();
  autoLoadAllSprites();
  refreshAllHUD();
  requestAnimationFrame(loop);
})();
