(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const W = 800, H = 450;
  const GROUND_Y = 382;
  const GRAVITY = 0.68;

  // =========================================================================
  // 1. ÂM THANH CHIẾN ĐẤU RETRO (Web Audio API - không cần tải file mp3)
  // =========================================================================
  let audioCtx = null;
  let sfxEnabled = true;
  function ensureAudio() {
    if (!sfxEnabled) return null;
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }
  function beep(freq, dur, type = 'square', vol = 0.08, slideTo = null) {
    const ac = ensureAudio();
    if (!ac) return;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    g.gain.setValueAtTime(vol, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(g); g.connect(ac.destination);
    osc.start(); osc.stop(ac.currentTime + dur);
  }
  const SFX = {
    hit: () => { beep(170, 0.09, 'sawtooth', 0.11, 55); beep(90, 0.08, 'square', 0.07, 40); },
    block: () => beep(420, 0.07, 'triangle', 0.09, 260),
    jump: () => beep(240, 0.11, 'sine', 0.07, 480),
    dash: () => beep(320, 0.09, 'sawtooth', 0.06, 120),
    skill: () => { beep(300, 0.14, 'sawtooth', 0.09, 620); },
    ultCutin: () => {
      beep(140, 0.45, 'sawtooth', 0.13, 55);
      setTimeout(() => beep(520, 0.25, 'square', 0.1, 880), 90);
      setTimeout(() => beep(880, 0.3, 'triangle', 0.1, 1320), 210);
    },
    ultBoom: () => {
      beep(95, 0.42, 'sawtooth', 0.16, 28);
      beep(210, 0.28, 'square', 0.1, 45);
    }
  };

  document.getElementById('btn-sfx').onclick = (e) => {
    sfxEnabled = !sfxEnabled;
    e.target.textContent = sfxEnabled ? '🔊 SFX' : '🔇 Tắt';
  };

  // =========================================================================
  // 2. ĐIỀU KHIỂN PHÍM & CẢM ỨNG
  // =========================================================================
  const keys = {};
  const justPressed = {};
  function setKey(code, down) {
    if (down && !keys[code]) justPressed[code] = true;
    keys[code] = down;
  }
  window.addEventListener('keydown', e => {
    if (['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault();
    setKey(e.code, true);
  });
  window.addEventListener('keyup', e => setKey(e.code, false));

  document.querySelectorAll('.tbtn').forEach(btn => {
    const code = btn.dataset.key;
    const onDown = e => { e.preventDefault(); btn.classList.add('active'); setKey(code, true); };
    const onUp = e => { e.preventDefault(); btn.classList.remove('active'); setKey(code, false); };
    btn.addEventListener('touchstart', onDown, { passive: false });
    btn.addEventListener('touchend', onUp, { passive: false });
    btn.addEventListener('touchcancel', onUp, { passive: false });
    btn.addEventListener('mousedown', onDown);
    btn.addEventListener('mouseup', onUp);
    btn.addEventListener('mouseleave', onUp);
  });
  document.getElementById('btn-toggle-touch').onclick = () => {
    const ui = document.getElementById('touch-ui');
    ui.style.display = ui.style.display === 'none' ? 'block' : 'none';
  };

  // =========================================================================
  // 3. TRẠNG THÁI TRẬN ĐẤU, ĐẠN BAY, HẠT & HOẠT ẢNH CHIÊU CUỐI
  // =========================================================================
  let p1Id = window.STRAW_HAT_ORDER[0] || 'luffy';
  let p2Id = window.STRAW_HAT_ORDER[1] || p1Id;
  let aiCombatMode = false; // false = Dummy tự hồi máu, true = CPU tự chiến đấu
  let hitstop = 0;
  let shake = 0;
  let screenFlash = 0;
  let matchTimer = 99;
  let timerTick = 0;
  let winnerText = '';
  let winnerTimer = 0;

  // Hoạt ảnh Chiêu cuối toàn màn hình
  let ultScene = null;

  const projectiles = [];
  const particles = [];
  const floatingTexts = [];
  const clouds = [
    { x: 90, y: 76, s: 1.0, v: 0.16 },
    { x: 350, y: 58, s: 1.3, v: 0.11 },
    { x: 620, y: 84, s: 0.9, v: 0.2 }
  ];

  // Sprite tùy chỉnh theo từng nhân vật
  const customSpriteMap = {};

  function spawnParticles(x, y, color, count, speed = 5) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 1.4 + Math.random() * speed;
      particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 1.2,
        life: 14 + Math.random() * 14,
        maxLife: 28,
        size: 3 + Math.random() * 4,
        color
      });
    }
  }
  function addFloatText(x, y, text, color = '#ffd166', size = 18) {
    floatingTexts.push({ x, y, text, color, size, life: 44, vy: -1.1 });
  }

  function createFighter(charId, x, facing, isPlayer) {
    const def = window.STRAW_HATS[charId] || window.STRAW_HATS[window.STRAW_HAT_ORDER[0]];
    const maxHp = def.maxHp || 100;
    return {
      charId: def.id,
      def,
      name: def.name,
      x, y: GROUND_Y,
      vx: 0, vy: 0,
      w: 44, h: 74,
      facing,
      isPlayer,
      hp: maxHp, displayHp: maxHp, maxHp,
      mp: 70, maxMp: 100, // Vào trận có sẵn 70 MP để bạn test Hoạt ảnh Chiêu cuối ngay!
      state: 'idle',
      stateTick: 0,
      animTick: 0,
      onGround: true,
      comboQueue: false,
      hitDone: false,
      projFired: false,
      comboCount: 0,
      comboResetTimer: 0,
      hurtTimer: 0,
      dashCooldown: 0,
      regenDelay: 0,
      aiThink: 12,
      aiAction: 'idle'
    };
  }

  let p1 = null;
  let p2 = null;

  function syncTouchLabels() {
    if (!p1) return;
    const lbl = p1.def.skillLabels || { k: 'SKILL 1', u: 'SKILL 2', i: 'ULT' };
    document.getElementById('lbl-k').textContent = lbl.k;
    document.getElementById('lbl-u').textContent = lbl.u;
    document.getElementById('lbl-i').textContent = lbl.i;
  }

  function resetMatch() {
    p1 = createFighter(p1Id, 210, 1, true);
    p2 = createFighter(p2Id, 590, -1, false);
    matchTimer = 99;
    winnerText = '';
    winnerTimer = 0;
    ultScene = null;
    projectiles.length = 0;
    particles.length = 0;
    floatingTexts.length = 0;
    syncTouchLabels();
  }

  document.getElementById('btn-reset').onclick = resetMatch;
  document.getElementById('btn-toggle-ai').onclick = (e) => {
    aiCombatMode = !aiCombatMode;
    e.target.textContent = aiCombatMode ? '🤖 CPU: Tự Đánh' : '🤖 CPU: Tập Đánh';
    e.target.classList.toggle('on', aiCombatMode);
  };

  // Áp dụng sát thương (có xét Đỡ đòn)
  function applyHit(attacker, defender, dmg, kbX, kbY, hs, sh, color = '#ffea00', ignoreGuard = false) {
    const guarding = !ignoreGuard && defender.state === 'guard' && defender.facing !== attacker.facing;
    const finalDmg = guarding ? Math.max(1, Math.round(dmg * 0.28)) : dmg;

    hitstop = Math.max(hitstop, guarding ? Math.floor(hs * 0.5) : hs);
    shake = Math.max(shake, guarding ? Math.floor(sh * 0.4) : sh);

    if (aiCombatMode || defender.isPlayer) {
      defender.hp = Math.max(0, defender.hp - finalDmg);
    } else {
      defender.hp = Math.max(1, defender.hp - finalDmg);
      defender.regenDelay = 120;
    }

    if (guarding) {
      SFX.block();
      defender.vx = attacker.facing * (kbX * 0.45);
      spawnParticles((attacker.x + defender.x) / 2, defender.y - 42, '#60a5fa', 8, 4);
      addFloatText(defender.x, defender.y - 82, `ĐỠ -${finalDmg}`, '#60a5fa', 14);
    } else {
      SFX.hit();
      defender.state = 'hurt';
      defender.hurtTimer = Math.min(26, 14 + Math.floor(dmg / 3));
      defender.vx = attacker.facing * kbX;
      defender.vy = kbY;
      if (kbY < -1) defender.onGround = false;

      attacker.comboCount++;
      attacker.comboResetTimer = 95;
      const ix = (attacker.x + defender.x) / 2 + attacker.facing * 8;
      const iy = defender.y - 42 + (Math.random() * 14 - 7);
      spawnParticles(ix, iy, color, 10, 6);
      spawnParticles(ix, iy, '#ff4d4d', 6, 4);
      addFloatText(defender.x, defender.y - 82, `-${finalDmg}`, '#ff4d4d', 18);
      if (attacker.comboCount >= 2) {
        addFloatText(defender.x + 30, defender.y - 104, `${attacker.comboCount} HIT!`, '#ffd166', 15);
      }
    }

    if (defender.hp <= 0 && !winnerText) {
      winnerText = `${attacker.name} CHIẾN THẮNG!`;
      winnerTimer = 180;
      hitstop = 18;
      shake = 14;
      SFX.ultBoom();
    }
  }

  function startMove(f, opp, moveName) {
    const m = f.def.moves[moveName];
    if (!m) return false;
    if (f.mp < (m.mpCost || 0)) {
      if (f.isPlayer) addFloatText(f.x, f.y - 90, 'CHƯA ĐỦ NĂNG LƯỢNG!', '#ff6b6b', 12);
      return false;
    }
    f.mp -= (m.mpCost || 0);
    f.state = moveName;
    f.stateTick = 0;
    f.hitDone = false;
    f.projFired = false;
    f.comboQueue = false;

    // Nếu là Chiêu cuối có Hoạt ảnh Cut-in!
    if (moveName === 'ult') {
      f.facing = opp.x >= f.x ? 1 : -1;
      SFX.ultCutin();
      ultScene = {
        caster: f,
        target: opp,
        def: f.def,
        move: m,
        phase: 'cutin',
        tick: 0,
        cutinDur: 56,
        actionDur: m.ultDuration || 88
      };
      return true;
    }

    if (m.mpCost > 0) {
      SFX.skill();
      addFloatText(f.x, f.y - 96, m.label || moveName.toUpperCase(), f.def.secondaryColor || '#ffd166', 13);
      spawnParticles(f.x, f.y - 40, f.def.themeColor || '#ffd166', 10, 4);
    }
    return true;
  }

  // =========================================================================
  // 4. CẬP NHẬT NHÂN VẬT & AI CPU
  // =========================================================================
  function getInputFor(f, opp) {
    if (f.isPlayer) {
      return {
        left: keys['KeyA'] || keys['ArrowLeft'],
        right: keys['KeyD'] || keys['ArrowRight'],
        jump: justPressed['KeyW'] || justPressed['Space'] || justPressed['ArrowUp'],
        guard: keys['KeyS'] || keys['ArrowDown'],
        dash: justPressed['KeyL'],
        atk: justPressed['KeyJ'],
        s1: justPressed['KeyK'],
        s2: justPressed['KeyU'],
        ult: justPressed['KeyI']
      };
    }
    const inp = { left: false, right: false, jump: false, guard: false, dash: false, atk: false, s1: false, s2: false, ult: false };
    if (!aiCombatMode) return inp;

    // Trí tuệ nhân tạo CPU biết di chuyển, đỡ, đánh combo & tung hoạt ảnh chiêu cuối
    const dx = opp.x - f.x;
    const dist = Math.abs(dx);
    f.aiThink--;
    if (f.aiThink <= 0) {
      f.aiThink = 10 + Math.floor(Math.random() * 14);
      const r = Math.random();
      if (dist > 150) {
        if (f.mp >= 70 && r < 0.22) f.aiAction = 'ult';
        else if (f.mp >= 25 && r < 0.45) f.aiAction = 's1';
        else if (r < 0.7) f.aiAction = 'approach';
        else f.aiAction = 'dash';
      } else if (dist > 70) {
        if (f.mp >= 70 && r < 0.24) f.aiAction = 'ult';
        else if (f.mp >= 40 && r < 0.46) f.aiAction = 's2';
        else if (r < 0.72) f.aiAction = 'approach';
        else f.aiAction = 'guard';
      } else {
        if (opp.def.moves[opp.state] && r < 0.35) f.aiAction = 'guard';
        else if (f.mp >= 70 && r < 0.2) f.aiAction = 'ult';
        else if (r < 0.72) f.aiAction = 'atk';
        else f.aiAction = 'jump';
      }
    }
    if (f.aiAction === 'approach') { if (dx > 0) inp.right = true; else inp.left = true; }
    else if (f.aiAction === 'guard') { f.facing = dx >= 0 ? 1 : -1; inp.guard = true; }
    else if (f.aiAction === 'dash') { f.facing = dx >= 0 ? 1 : -1; inp.dash = true; f.aiAction = 'approach'; }
    else if (f.aiAction === 'jump') { inp.jump = true; f.aiAction = 'approach'; }
    else if (f.aiAction === 'atk') { f.facing = dx >= 0 ? 1 : -1; inp.atk = true; }
    else if (f.aiAction === 's1') { f.facing = dx >= 0 ? 1 : -1; inp.s1 = true; f.aiAction = 'idle'; }
    else if (f.aiAction === 's2') { f.facing = dx >= 0 ? 1 : -1; inp.s2 = true; f.aiAction = 'idle'; }
    else if (f.aiAction === 'ult') { f.facing = dx >= 0 ? 1 : -1; inp.ult = true; f.aiAction = 'idle'; }
    return inp;
  }

  function updateFighter(f, opp) {
    f.animTick++;
    if (f.dashCooldown > 0) f.dashCooldown--;
    if (f.comboResetTimer > 0) {
      f.comboResetTimer--;
      if (f.comboResetTimer === 0) f.comboCount = 0;
    }
    f.mp = Math.min(f.maxMp, f.mp + 0.08);

    // Dummy tập đánh tự hồi máu khi không bị đánh
    if (!f.isPlayer && !aiCombatMode) {
      if (f.regenDelay > 0) f.regenDelay--;
      else if (f.hp < f.maxHp) f.hp = Math.min(f.maxHp, f.hp + 0.9);
    }

    const inp = getInputFor(f, opp);
    const move = f.def.moves[f.state];

    if (f.state === 'hurt') {
      f.hurtTimer--;
      if (f.hurtTimer <= 0) f.state = f.onGround ? 'idle' : 'fall';
    } else if (f.state === 'dash') {
      f.stateTick++;
      f.vx = f.facing * 12.2;
      if (f.stateTick % 3 === 0) spawnParticles(f.x - f.facing * 16, f.y - 12, '#e5e7eb', 3, 2);
      if (f.stateTick >= 11) { f.state = f.onGround ? 'idle' : 'fall'; f.vx *= 0.3; }
    } else if (move && f.state !== 'ult') {
      f.stateTick++;
      if (move.lunge && f.stateTick >= move.active[0] && f.stateTick <= move.active[1]) {
        f.vx = f.facing * move.lunge;
      } else {
        f.vx *= 0.78;
      }
      if (inp.atk && move.next && f.stateTick >= 6) f.comboQueue = true;

      // Bắn đạn / chiêu tầm xa
      if (move.projectile && !f.projFired && f.stateTick >= (move.fireFrame || move.active[0])) {
        f.projFired = true;
        const pr = move.projectile;
        projectiles.push({
          owner: f,
          x: f.x + f.facing * 26,
          y: f.y - (pr.yOffset || 42),
          vx: f.facing * (pr.speed || 9),
          vy: pr.vy || 0,
          w: pr.w || 28,
          h: pr.h || 22,
          dmg: move.dmg,
          kbX: move.kbX || 8,
          kbY: move.kbY || -3,
          hitstop: move.hitstop || 6,
          shake: move.shake || 5,
          life: pr.life || 60,
          maxLife: pr.life || 60,
          color: pr.color || f.def.themeColor,
          glow: pr.glow || '#fff',
          piercing: !!pr.piercing,
          hitDone: false,
          draw: pr.draw
        });
      }

      // Đánh cận chiến (Hitbox)
      if (!move.projectile) {
        const active = f.stateTick >= move.active[0] && f.stateTick <= move.active[1];
        const canHit = move.multiHit
          ? (active && (f.stateTick - move.active[0]) % move.multiHit === 0)
          : (active && !f.hitDone);

        if (canHit) {
          const hitX0 = f.facing === 1 ? f.x - 10 : f.x - move.reach;
          const hitX1 = f.facing === 1 ? f.x + move.reach : f.x + 10;
          const oL = opp.x - opp.w / 2, oR = opp.x + opp.w / 2;
          const yOverlap = Math.abs((f.y - 36) - (opp.y - 36)) < 64;
          if (hitX1 >= oL && hitX0 <= oR && yOverlap) {
            if (!move.multiHit) f.hitDone = true;
            f.mp = Math.min(f.maxMp, f.mp + (move.mpGain || 0));
            applyHit(f, opp, move.dmg, move.kbX || 6, move.kbY || -3, move.hitstop || 5, move.shake || 4, f.def.secondaryColor || '#ffea00');
          }
        }
      }

      if (f.stateTick >= move.dur) {
        if (f.comboQueue && move.next) startMove(f, opp, move.next);
        else f.state = f.onGround ? 'idle' : 'fall';
      }
    } else if (!winnerText) {
      // Di chuyển tự do
      if (!f.isPlayer && !aiCombatMode) {
        f.facing = opp.x < f.x ? -1 : 1;
        f.vx *= 0.8;
        if (f.onGround) f.state = 'idle';
      } else if (inp.guard && f.onGround) {
        f.state = 'guard';
        f.vx *= 0.7;
      } else {
        const spd = f.def.speed || 5.2;
        if (inp.left && !inp.right) { f.vx = -spd; f.facing = -1; if (f.onGround) f.state = 'run'; }
        else if (inp.right && !inp.left) { f.vx = spd; f.facing = 1; if (f.onGround) f.state = 'run'; }
        else { f.vx *= 0.72; if (f.onGround) f.state = 'idle'; }

        if (inp.jump && f.onGround) {
          f.vy = -(f.def.jumpForce || 13.6);
          f.onGround = false;
          f.state = 'jump';
          SFX.jump();
          spawnParticles(f.x, f.y, '#d1d5db', 6, 3);
        }
        if (inp.dash && f.dashCooldown === 0) {
          f.state = 'dash'; f.stateTick = 0; f.dashCooldown = 28;
          SFX.dash();
        }
        if (inp.ult) startMove(f, opp, 'ult');
        else if (inp.s2) startMove(f, opp, 'skill2');
        else if (inp.s1) startMove(f, opp, 'skill1');
        else if (inp.atk) startMove(f, opp, 'attack1');
      }
    }

    // Vật lý
    f.vy += GRAVITY;
    f.x += f.vx;
    f.y += f.vy;
    if (f.state === 'hurt') f.vx *= f.onGround ? 0.82 : 0.95;
    if (f.y >= GROUND_Y) {
      f.y = GROUND_Y; f.vy = 0; f.onGround = true;
      if (f.state === 'jump' || f.state === 'fall') f.state = 'idle';
    } else if (!move && f.state !== 'dash' && f.state !== 'hurt') {
      f.state = f.vy < 0 ? 'jump' : 'fall';
    }
    f.x = Math.max(46, Math.min(W - 46, f.x));
    f.displayHp += (f.hp - f.displayHp) * 0.12;
  }

  function updateProjectiles() {
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life--;
      const opp = p.owner === p1 ? p2 : p1;
      const hitX = Math.abs(p.x - opp.x) < (p.w / 2 + opp.w / 2);
      const hitY = Math.abs(p.y - (opp.y - 38)) < (p.h / 2 + 38);

      if (hitX && hitY && !p.hitDone) {
        applyHit(p.owner, opp, p.dmg, p.kbX, p.kbY, p.hitstop, p.shake, p.color);
        if (!p.piercing) { projectiles.splice(i, 1); continue; }
        else p.hitDone = true;
      }
      if (p.life <= 0 || p.x < -80 || p.x > W + 80) projectiles.splice(i, 1);
    }
  }

  // =========================================================================
  // 5. HỆ THỐNG HOẠT ẢNH CHIÊU CUỐI ANIME (CUT-IN + CINEMATIC ACTION)
  // =========================================================================
  function updateUltScene() {
    const u = ultScene;
    u.tick++;
    if (u.phase === 'cutin') {
      if (u.tick >= u.cutinDur) {
        u.phase = 'action';
        u.tick = 0;
        screenFlash = 14;
        SFX.ultBoom();
      }
    } else {
      const m = u.move;
      const hitFrames = m.hitFrames || [Math.floor(u.actionDur * 0.55)];
      if (hitFrames.includes(u.tick)) {
        const isLast = u.tick === hitFrames[hitFrames.length - 1];
        const perHitDmg = Math.round(m.dmg / hitFrames.length);
        applyHit(
          u.caster, u.target, perHitDmg,
          isLast ? (m.kbX || 16) : 2.5,
          isLast ? (m.kbY || -9) : -2,
          isLast ? 10 : 3,
          isLast ? 14 : 6,
          u.def.secondaryColor || '#ffd166',
          true // Chiêu cuối xuyên giáp đỡ!
        );
        if (isLast) screenFlash = 10;
      }
      if (u.tick >= u.actionDur) {
        u.caster.state = u.caster.onGround ? 'idle' : 'fall';
        ultScene = null;
      }
    }
  }

  function drawUltCutinOverlay() {
    const u = ultScene;
    const p = u.tick / u.cutinDur;
    const meta = u.def.ultMeta || { title: 'ULTIMATE!!', subtitle: 'TUYỆT KỸ', bg1: '#7f1d1d', bg2: '#f59e0b' };

    // Tối nền sân đấu
    ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
    ctx.fillRect(0, 0, W, H);

    // Thanh điện ảnh đen trên/dưới (Letterbox)
    const barH = Math.min(54, u.tick * 4);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, barH);
    ctx.fillRect(0, H - barH, W, barH);

    // Dải băng Cut-in chéo trượt ngang màn hình
    const slide = p < 0.22 ? (1 - p / 0.22) : (p > 0.85 ? (p - 0.85) / 0.15 : 0);
    const dir = u.caster.facing;
    const offsetX = dir * -slide * 520;

    ctx.save();
    ctx.translate(offsetX, 0);

    // Nền băng Cut-in gradient rực rỡ
    const grad = ctx.createLinearGradient(0, 130, W, 310);
    grad.addColorStop(0, meta.bg1);
    grad.addColorStop(0.55, u.def.themeColor);
    grad.addColorStop(1, meta.bg2);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 145); ctx.lineTo(W, 120); ctx.lineTo(W, 305); ctx.lineTo(0, 330);
    ctx.closePath();
    ctx.fill();

    // Đường tốc độ Anime (Speedlines)
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    for (let i = 0; i < 16; i++) {
      const sy = 135 + i * 11;
      const sx = ((u.tick * 42 + i * 117) % (W + 300)) - 200;
      ctx.fillRect(sx, sy, 140 + (i % 4) * 50, i % 3 === 0 ? 4 : 2);
    }

    // Viền sáng chói trên & dưới dải băng
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 145); ctx.lineTo(W, 120);
    ctx.moveTo(0, 330); ctx.lineTo(W, 305);
    ctx.stroke();

    // Khung chân dung phóng đại nhân vật
    const px = dir === 1 ? 75 : W - 235;
    const py = 148;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(px - 6, py - 6, 162, 162);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 4;
    ctx.strokeRect(px - 6, py - 6, 162, 162);

    ctx.save();
    ctx.beginPath(); ctx.rect(px, py, 150, 150); ctx.clip();
    ctx.translate(px, py);
    ctx.scale(150 / 64, 150 / 64);
    u.def.drawPortrait(ctx);
    ctx.restore();

    // Tia sáng lóe mắt Anime
    if (u.tick > 12 && u.tick < 46) {
      const gx = px + 95, gy = py + 62;
      const gr = 12 + Math.sin(u.tick * 0.6) * 8;
      ctx.fillStyle = '#fff';
      ctx.fillRect(gx - gr * 2.4, gy - 2, gr * 4.8, 4);
      ctx.fillRect(gx - 2, gy - gr * 1.6, 4, gr * 3.2);
    }

    // Tên chiêu cuối & phụ đề cực ngầu
    const tx = dir === 1 ? 265 : 55;
    ctx.fillStyle = '#fef08a';
    ctx.font = '900 16px sans-serif';
    ctx.strokeStyle = '#000'; ctx.lineWidth = 4;
    ctx.strokeText(`★ ${meta.subtitle} ★`, tx, 195);
    ctx.fillText(`★ ${meta.subtitle} ★`, tx, 195);

    ctx.font = 'italic 900 32px sans-serif';
    ctx.strokeStyle = '#000'; ctx.lineWidth = 7;
    ctx.strokeText(meta.title, tx, 244);
    ctx.fillStyle = '#fff';
    ctx.fillText(meta.title, tx, 244);

    ctx.font = 'bold 15px sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#000'; ctx.lineWidth = 4;
    ctx.strokeText(u.def.name, tx, 282);
    ctx.fillText(u.def.name, tx, 282);

    ctx.restore();
  }

  // =========================================================================
  // 6. VẼ SÂN ĐẤU, NHÂN VẬT & GIAO DIỆN HUD
  // =========================================================================
 function drawStage() {
  const sw = (typeof W !== 'undefined' && W) ? W : (ctx.canvas ? ctx.canvas.width : 960);
  const sh = (typeof H !== 'undefined' && H) ? H : (ctx.canvas ? ctx.canvas.height : 480);
  const gY = (typeof GROUND_Y !== 'undefined' && GROUND_Y) ? GROUND_Y : 382;
  const floorTop = Math.max(334, Math.min(sh - 86, gY - 36)); // Khớp ~346 khi GROUND_Y=382
  const railY = floorTop - 28;                                // Khớp ~318 như code cũ
  const horizonY = railY - 46;                                // Khớp ~272 như code cũ
  const now = Date.now();
  const t = now * 0.001;

  // Danh sách 8 sân đấu One Piece
  const STAGES = window.__OP_STAGES || (window.__OP_STAGES = [
    { id: 'sunny',      name: 'Boong Tàu Sunny',       color: '#38bdf8', icon: '⛵' },
    { id: 'wano',       name: 'Wano · Đêm Hoa Đào',    color: '#fb7185', icon: '🌸' },
    { id: 'onigashima', name: 'Đỉnh Onigashima',       color: '#ef4444', icon: '💀' },
    { id: 'marineford', name: 'Tổng Bộ Marineford',    color: '#94a3b8', icon: '⚓' },
    { id: 'wholecake',  name: 'Đảo Bánh Ngọt',         color: '#f472b6', icon: '🍰' },
    { id: 'dressrosa',  name: 'Đấu Trường Corrida',    color: '#f59e0b', icon: '🏟️' },
    { id: 'punkhazard', name: 'Punk Hazard Băng-Lửa',  color: '#22d3ee', icon: '❄️' },
    { id: 'egghead',    name: 'Đảo Tương Lai Egghead', color: '#06b6d4', icon: '🛸' }
  ]);

  if (typeof window.__opStageIdx !== 'number') {
    let saved = 0;
    try { saved = parseInt(localStorage.getItem('op_stage_idx') || '0', 10) || 0; } catch (e) {}
    window.__opStageIdx = Math.max(0, Math.min(STAGES.length - 1, saved));
  }
  const stg = STAGES[window.__opStageIdx] || STAGES[0];

  // Hàm đổi sân & tự tạo thanh nút nhỏ gọn ở đáy giữa màn hình (chỉ chạy 1 lần)
  if (!window.__opStageUiInit && typeof document !== 'undefined' && document.body) {
    window.__opStageUiInit = true;
    const syncLabel = () => {
      const btn = document.getElementById('op-stage-name');
      const cur = STAGES[window.__opStageIdx] || STAGES[0];
      if (btn) btn.textContent = `${cur.icon} ${window.__opStageIdx + 1}/${STAGES.length} ${cur.name}`;
      document.querySelectorAll('.op-stg-opt').forEach(el => {
        const active = parseInt(el.dataset.idx, 10) === window.__opStageIdx;
        el.style.borderColor = active ? '#facc15' : 'rgba(255,255,255,0.2)';
        el.style.background = active ? 'rgba(250,204,21,0.22)' : 'rgba(15,23,42,0.85)';
      });
    };
    window.__opSetStage = (idx) => {
      window.__opStageIdx = ((idx % STAGES.length) + STAGES.length) % STAGES.length;
      try { localStorage.setItem('op_stage_idx', String(window.__opStageIdx)); } catch (e) {}
      syncLabel();
    };

    const wrap = document.createElement('div');
    wrap.id = 'op-stage-bar';
    wrap.style.cssText = 'position:fixed;bottom:8px;left:50%;transform:translateX(-50%);z-index:50;display:flex;align-items:center;gap:4px;background:rgba(9,13,24,0.80);border:1px solid rgba(250,204,21,0.75);border-radius:999px;padding:3px 6px;font:700 11px/1.1 system-ui,Arial,sans-serif;color:#fef08a;user-select:none;box-shadow:0 4px 14px rgba(0,0,0,0.45);max-width:56vw;backdrop-filter:blur(4px);';

    const mkBtn = (txt, title, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = txt;
      b.title = title;
      b.style.cssText = 'background:rgba(30,41,59,0.9);color:#f8fafc;border:1px solid rgba(255,255,255,0.25);border-radius:999px;padding:3px 7px;cursor:pointer;font:700 11px system-ui,Arial,sans-serif;white-space:nowrap;';
      b.onclick = (e) => { e.stopPropagation(); fn(); b.blur(); };
      return b;
    };

    const prevB = mkBtn('◀', 'Sân trước ([)', () => window.__opSetStage(window.__opStageIdx - 1));
    const nameB = mkBtn('', 'Mở danh sách 8 sân (B)', () => {
      popup.style.display = popup.style.display === 'grid' ? 'none' : 'grid';
    });
    nameB.id = 'op-stage-name';
    nameB.style.cssText += 'color:#fef08a;border-color:rgba(250,204,21,0.45);max-width:190px;overflow:hidden;text-overflow:ellipsis;';
    const nextB = mkBtn('▶', 'Sân sau (])', () => window.__opSetStage(window.__opStageIdx + 1));

    const popup = document.createElement('div');
    popup.id = 'op-stage-popup';
    popup.style.cssText = 'display:none;position:absolute;bottom:34px;left:50%;transform:translateX(-50%);grid-template-columns:repeat(2,minmax(145px,1fr));gap:5px;padding:8px;background:rgba(9,13,24,0.94);border:1px solid #facc15;border-radius:12px;box-shadow:0 8px 28px rgba(0,0,0,0.65);z-index:51;';
    STAGES.forEach((s, i) => {
      const opt = document.createElement('button');
      opt.type = 'button';
      opt.className = 'op-stg-opt';
      opt.dataset.idx = String(i);
      opt.textContent = `${s.icon} ${s.name}`;
      opt.style.cssText = `text-align:left;padding:6px 8px;border-radius:8px;border:1px solid rgba(255,255,255,0.2);color:#f8fafc;cursor:pointer;font:700 11px system-ui,Arial,sans-serif;border-left:4px solid ${s.color};white-space:nowrap;`;
      opt.onclick = (e) => { e.stopPropagation(); window.__opSetStage(i); popup.style.display = 'none'; opt.blur(); };
      popup.appendChild(opt);
    });

    wrap.appendChild(popup);
    wrap.appendChild(prevB);
    wrap.appendChild(nameB);
    wrap.appendChild(nextB);
    document.body.appendChild(wrap);
    syncLabel();

    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (e.key === '[') window.__opSetStage(window.__opStageIdx - 1);
      else if (e.key === ']') window.__opSetStage(window.__opStageIdx + 1);
      else if (e.key === 'b' || e.key === 'B') {
        popup.style.display = popup.style.display === 'grid' ? 'none' : 'grid';
      } else if (e.key === 'Escape') {
        popup.style.display = 'none';
      }
    });
  }

  // Tính góc máy parallax mượt theo vị trí 2 võ sĩ (giúp hậu cảnh rộng hơn gấp đôi!)
  const fx1 = (typeof p1 !== 'undefined' && p1 && typeof p1.x === 'number') ? p1.x
            : (typeof player !== 'undefined' && player && typeof player.x === 'number') ? player.x
            : (typeof fighters !== 'undefined' && fighters && fighters[0] && typeof fighters[0].x === 'number') ? fighters[0].x
            : null;
  const fx2 = (typeof p2 !== 'undefined' && p2 && typeof p2.x === 'number') ? p2.x
            : (typeof enemy !== 'undefined' && enemy && typeof enemy.x === 'number') ? enemy.x
            : (typeof fighters !== 'undefined' && fighters && fighters[1] && typeof fighters[1].x === 'number') ? fighters[1].x
            : null;
  let targetPan = Math.sin(t * 0.16) * 0.22;
  if (fx1 !== null && fx2 !== null) {
    targetPan = Math.max(-0.5, Math.min(0.5, ((fx1 + fx2) * 0.5 / sw) - 0.5));
  }
  if (typeof window.__opStagePan !== 'number') window.__opStagePan = 0;
  window.__opStagePan += (targetPan - window.__opStagePan) * 0.08;
  const worldExtra = Math.max(460, sw * 0.55);
  const pShift = (mult) => -window.__opStagePan * worldExtra * mult;

  const h = (n) => {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return s - Math.floor(s);
  };

  // Helper vẽ mây anime nhiều tầng bo mềm
  const drawSoftCloud = (x, y, s, topCol, botCol, alpha) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = botCol;
    ctx.beginPath();
    ctx.ellipse(x, y + 4 * s, 38 * s, 11 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = topCol;
    ctx.beginPath();
    ctx.arc(x - 20 * s, y + 1 * s, 13 * s, 0, Math.PI * 2);
    ctx.arc(x - 4 * s, y - 9 * s, 18 * s, 0, Math.PI * 2);
    ctx.arc(x + 15 * s, y - 4 * s, 14 * s, 0, Math.PI * 2);
    ctx.arc(x + 28 * s, y + 2 * s, 10 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Helper vẽ sọc ván sàn / nền đá phối cảnh 3D hướng tâm
  const drawPerspectiveFloor = (topCol, botCol, lineCol, plankCount, accentLineCol) => {
    const fg = ctx.createLinearGradient(0, floorTop, 0, sh);
    fg.addColorStop(0, topCol);
    fg.addColorStop(1, botCol);
    ctx.fillStyle = fg;
    ctx.fillRect(-48, floorTop, sw + 96, sh - floorTop + 48);

    // Khe rãnh ngang tạo chiều sâu
    ctx.strokeStyle = lineCol;
    ctx.lineWidth = 1.6;
    const rows = [0.20, 0.42, 0.67, 0.90];
    rows.forEach(r => {
      const yy = floorTop + (sh - floorTop) * r;
      ctx.beginPath(); ctx.moveTo(-48, yy); ctx.lineTo(sw + 48, yy); ctx.stroke();
    });

    // Khe dọc phối cảnh xiên ra 2 bên + dịch chuyển theo góc máy
    const shift = pShift(0.85);
    const step = Math.max(84, sw / plankCount);
    const cx = sw * 0.5;
    for (let x = -step * 2; x <= sw + step * 2; x += step) {
      const topX = x + ((shift % step) + step) % step;
      const botX = cx + (topX - cx) * 1.38;
      ctx.beginPath();
      ctx.moveTo(topX, floorTop);
      ctx.lineTo(botX, sh + 24);
      ctx.stroke();
    }

    if (accentLineCol) {
      ctx.fillStyle = accentLineCol;
      ctx.fillRect(-48, floorTop, sw + 96, 4);
    }
  };

  // Helper vẽ dải nước / biển phản chiếu ánh sáng nhiều tầng sóng
  const drawOcean = (cTop, cBot, waveCol, glowX, glowCol, bottomY) => {
    const og = ctx.createLinearGradient(0, horizonY, 0, bottomY);
    og.addColorStop(0, cTop);
    og.addColorStop(1, cBot);
    ctx.fillStyle = og;
    ctx.fillRect(-48, horizonY, sw + 96, bottomY - horizonY);

    // Vệt ánh sáng mặt trời/mặt trăng lấp lánh trên mặt nước
    if (glowCol) {
      for (let i = 0; i < 11; i++) {
        const y = horizonY + 5 + i * ((bottomY - horizonY - 8) / 11);
        const w = (18 + i * 11) * (0.85 + Math.sin(t * 2.4 + i) * 0.16);
        const ox = Math.sin(t * 1.7 + i * 1.4) * 6;
        ctx.fillStyle = glowCol;
        ctx.globalAlpha = 0.24 + (1 - i / 11) * 0.3;
        ctx.fillRect(glowX - w * 0.5 + ox, y, w, 2.5 + i * 0.18);
      }
      ctx.globalAlpha = 1;
    }

    // Sóng chạy mượt 2 lớp
    ctx.fillStyle = waveCol;
    const shift = pShift(0.55);
    const w1 = ((t * 28 + shift) % 52 + 52) % 52;
    for (let x = -60; x < sw + 80; x += 52) {
      ctx.fillRect(x + w1, horizonY + 14, 24, 3);
      ctx.fillRect(x + w1 - 24, horizonY + 34, 20, 2.5);
    }
    const w2 = ((-t * 20 + shift * 1.2) % 64 + 64) % 64;
    ctx.globalAlpha = 0.65;
    for (let x = -70; x < sw + 80; x += 64) {
      ctx.fillRect(x + w2, horizonY + 24, 28, 3);
      ctx.fillRect(x + w2 + 18, horizonY + 46, 22, 2.5);
    }
    ctx.globalAlpha = 1;
  };

  // Helper vẽ mây từ mảng clouds cũ nếu có
  const renderCloudsLayer = (topCol, botCol, alpha) => {
    const sShift = pShift(0.2);
    if (typeof clouds !== 'undefined' && Array.isArray(clouds)) {
      clouds.forEach(c => {
        c.x += c.v;
        if (c.x > sw + 130) c.x = -130;
        drawSoftCloud(c.x + sShift, Math.max(42, Math.min(horizonY - 62, c.y)), c.s || 1, topCol, botCol, alpha);
      });
    } else {
      for (let i = 0; i < 6; i++) {
        const cx = ((i * 230 + t * (9 + i * 2) + sShift) % (sw + 260) + (sw + 260)) % (sw + 260) - 130;
        drawSoftCloud(cx, 54 + (i % 3) * 34, 0.8 + (i % 3) * 0.25, topCol, botCol, alpha);
      }
    }
  };

  ctx.save();
  // Luôn phủ kín khung ±48px để rung màn hình không bao giờ hở viền đen!
  ctx.fillStyle = '#09090b';
  ctx.fillRect(-48, -48, sw + 96, sh + 96);

  // =========================================================================
  // 1. BOONG TÀU THOUSAND SUNNY (Nắng Vàng Biển Xanh Grand Line)
  // =========================================================================
  if (stg.id === 'sunny') {
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY + 12);
    sky.addColorStop(0, '#0284c7');
    sky.addColorStop(0.55, '#38bdf8');
    sky.addColorStop(1, '#fef3c7');
    ctx.fillStyle = sky;
    ctx.fillRect(-48, -48, sw + 96, horizonY + 60);

    // Mặt trời rực rỡ + quầng nắng
    const sx = sw * 0.74 + pShift(0.08), sy = 96;
    const sunG = ctx.createRadialGradient(sx, sy, 12, sx, sy, 165);
    sunG.addColorStop(0, '#fffbeb');
    sunG.addColorStop(0.26, 'rgba(253,224,71,0.92)');
    sunG.addColorStop(0.6, 'rgba(251,191,36,0.2)');
    sunG.addColorStop(1, 'rgba(251,191,36,0)');
    ctx.fillStyle = sunG;
    ctx.beginPath(); ctx.arc(sx, sy, 165, 0, Math.PI * 2); ctx.fill();

    // Mây trắng xốp
    renderCloudsLayer('#ffffff', '#bae6fd', 0.92);

    // Dãy núi/đảo xa Grand Line trải dài parallax
    const mShift = pShift(0.22);
    ctx.fillStyle = '#0e7490';
    ctx.beginPath(); ctx.moveTo(-180, horizonY + 4);
    for (let x = -180; x <= sw + 220; x += 95) {
      const peak = 26 + h(x * 0.03) * 44;
      ctx.lineTo(x + 48 + mShift, horizonY - peak);
      ctx.lineTo(x + 95 + mShift, horizonY + 4);
    }
    ctx.closePath(); ctx.fill();

    // Đảo gần hơn với thác nước mảnh & hàng cây xanh
    const iShift = pShift(0.38);
    [
      { x: 140, w: 190, ht: 76, col: '#15803d', wf: true },
      { x: 560, w: 230, ht: 88, col: '#166534', wf: false },
      { x: 960, w: 185, ht: 66, col: '#14532d', wf: true }
    ].forEach(isl => {
      const ix = isl.x + iShift;
      ctx.fillStyle = isl.col;
      ctx.beginPath();
      ctx.moveTo(ix - isl.w * 0.5, horizonY + 4);
      ctx.quadraticCurveTo(ix - isl.w * 0.1, horizonY - isl.ht, ix + isl.w * 0.1, horizonY - isl.ht * 0.85);
      ctx.quadraticCurveTo(ix + isl.w * 0.38, horizonY - isl.ht * 0.45, ix + isl.w * 0.5, horizonY + 4);
      ctx.closePath(); ctx.fill();
      if (isl.wf) {
        ctx.fillStyle = 'rgba(224,242,254,0.75)';
        ctx.fillRect(ix - 4, horizonY - isl.ht * 0.62, 7, isl.ht * 0.66);
      }
    });

    // Hải âu bay chầm chậm trên trời
    ctx.strokeStyle = 'rgba(255,255,255,0.88)';
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 4; i++) {
      const gx = ((i * 260 + t * 26 + pShift(0.25)) % (sw + 120) + (sw + 120)) % (sw + 120) - 60;
      const gy = 86 + i * 24 + Math.sin(t * 3 + i) * 5;
      const flap = Math.sin(t * 6 + i * 2) * 4;
      ctx.beginPath();
      ctx.moveTo(gx - 8, gy + flap); ctx.quadraticCurveTo(gx - 3, gy - 4, gx, gy);
      ctx.quadraticCurveTo(gx + 3, gy - 4, gx + 8, gy + flap);
      ctx.stroke();
    }

    // Biển xanh ngọc kéo kín tới sau sàn (vá triệt để vệt hở!)
    drawOcean('#0369a1', '#075985', 'rgba(125,211,252,0.7)', sx, '#fef08a', floorTop + 12);

    // Lan can gỗ sồi Thousand Sunny + cột trụ viền vàng đồng
    const rShift = pShift(0.85);
    ctx.fillStyle = '#5c3317'; ctx.fillRect(-48, railY, sw + 96, 12);
    ctx.fillStyle = '#92400e'; ctx.fillRect(-48, railY, sw + 96, 4);
    ctx.fillStyle = '#3f200d';
    const rStep = 80;
    for (let x = -rStep; x < sw + rStep * 2; x += rStep) {
      const rx = x + ((rShift % rStep) + rStep) % rStep;
      ctx.fillRect(rx, railY - 12, 13, floorTop - railY + 14);
      ctx.fillStyle = '#facc15'; ctx.fillRect(rx - 1, railY - 15, 15, 4);
      ctx.fillStyle = '#3f200d';
    }
    // Thanh dây thừng dưới lan can
    ctx.strokeStyle = '#d6b384'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-48, railY + 20); ctx.lineTo(sw + 48, railY + 20); ctx.stroke();

    // Sàn gỗ boong tàu Sunny phối cảnh ấm mắt
    drawPerspectiveFloor('#b4743d', '#6d3e18', 'rgba(46,24,8,0.52)', 9, '#d97706');
  }

  // =========================================================================
  // 2. WANO QUỐC — ĐÊM LỄ HỘI HOA ANH ĐÀO & ĐÈN TRỜI
  // =========================================================================
  else if (stg.id === 'wano') {
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY + 14);
    sky.addColorStop(0, '#0f172a');
    sky.addColorStop(0.5, '#3b0764');
    sky.addColorStop(0.85, '#9d174d');
    sky.addColorStop(1, '#fb923c');
    ctx.fillStyle = sky;
    ctx.fillRect(-48, -48, sw + 96, horizonY + 62);

    // Sao đêm lấp lánh
    for (let i = 0; i < 28; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.25 + 0.65 * Math.abs(Math.sin(t * 2 + i))})`;
      ctx.fillRect(h(i) * sw, h(i + 9) * (horizonY * 0.55), 2, 2);
    }

    // Mặt trăng khổng lồ vàng dịu
    const mx = sw * 0.66 + pShift(0.06), my = 104;
    const mg = ctx.createRadialGradient(mx, my, 20, mx, my, 145);
    mg.addColorStop(0, '#fef9c3'); mg.addColorStop(0.45, 'rgba(254,240,138,0.65)'); mg.addColorStop(1, 'rgba(251,146,60,0)');
    ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, my, 145, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fefce8'; ctx.beginPath(); ctx.arc(mx, my, 52, 0, Math.PI * 2); ctx.fill();

    renderCloudsLayer('rgba(244,114,182,0.55)', 'rgba(88,28,135,0.55)', 0.72);

    // Núi Phú Sĩ phủ tuyết Wano
    const fjX = sw * 0.34 + pShift(0.2);
    ctx.fillStyle = '#1e1b4b';
    ctx.beginPath();
    ctx.moveTo(fjX - 240, horizonY + 6); ctx.lineTo(fjX - 42, horizonY - 122);
    ctx.lineTo(fjX + 42, horizonY - 122); ctx.lineTo(fjX + 240, horizonY + 6);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(fjX - 42, horizonY - 122); ctx.lineTo(fjX + 42, horizonY - 122);
    ctx.lineTo(fjX + 76, horizonY - 82); ctx.lineTo(fjX + 22, horizonY - 94);
    ctx.lineTo(fjX, horizonY - 78); ctx.lineTo(fjX - 24, horizonY - 96); ctx.lineTo(fjX - 78, horizonY - 80);
    ctx.closePath(); ctx.fill();

    // Tháp Pagoda Wano cổ kính rực đèn lồng
    const pShiftW = pShift(0.38);
    [sw * 0.14, sw * 0.84].forEach(bx => {
      const px = bx + pShiftW;
      for (let lv = 0; lv < 3; lv++) {
        const yy = horizonY - lv * 32 - 30;
        const ww = 76 - lv * 14;
        ctx.fillStyle = '#09090b'; ctx.fillRect(px - ww * 0.36, yy, ww * 0.72, 32);
        ctx.fillStyle = '#991b1b';
        ctx.beginPath();
        ctx.moveTo(px - ww * 0.68, yy + 6); ctx.lineTo(px, yy - 12); ctx.lineTo(px + ww * 0.68, yy + 6);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#facc15'; ctx.fillRect(px - 8, yy + 10, 16, 8);
      }
    });

    // Đèn trời lơ lửng bay chậm lên cao
    for (let i = 0; i < 12; i++) {
      const lx = ((h(i * 3) * (sw + 160) + t * 8 + pShift(0.32)) % (sw + 160)) - 80;
      const ly = horizonY - ((t * (10 + h(i) * 14) + h(i + 4) * horizonY) % (horizonY + 30));
      ctx.fillStyle = 'rgba(251,146,60,0.28)';
      ctx.beginPath(); ctx.arc(lx, ly, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.fillRect(lx - 3, ly - 4, 6, 8);
    }

    drawOcean('#4c1d95', '#1e1b4b', 'rgba(244,114,182,0.52)', mx, '#fde047', floorTop + 12);

    // Lan can cầu son đỏ Torii + chóp đồng vàng
    const rShift = pShift(0.85);
    ctx.fillStyle = '#b91c1c'; ctx.fillRect(-48, railY, sw + 96, 12);
    ctx.fillStyle = '#ef4444'; ctx.fillRect(-48, railY, sw + 96, 3.5);
    const step = 92;
    for (let x = -step; x < sw + step * 2; x += step) {
      const rx = x + ((rShift % step) + step) % step;
      ctx.fillStyle = '#7f1d1d'; ctx.fillRect(rx, railY - 14, 15, floorTop - railY + 16);
      ctx.fillStyle = '#facc15'; ctx.fillRect(rx - 2, railY - 17, 19, 5);
    }

    drawPerspectiveFloor('#44282b', '#1c1917', 'rgba(244,114,182,0.28)', 8, '#dc2626');

    // Cánh hoa anh đào bay ngang màn hình
    for (let i = 0; i < 18; i++) {
      const px = ((h(i * 5) * (sw + 100) - t * (34 + h(i) * 28)) % (sw + 100) + (sw + 100)) % (sw + 100) - 50;
      const py = ((h(i * 7) * sh + t * (16 + h(i + 1) * 14)) % sh);
      ctx.save();
      ctx.translate(px, py); ctx.rotate(t * 2 + i);
      ctx.fillStyle = i % 2 ? 'rgba(251,113,133,0.85)' : 'rgba(254,205,211,0.88)';
      ctx.beginPath(); ctx.ellipse(0, 0, 5.5, 2.8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  // =========================================================================
  // 3. ONIGASHIMA — ĐỈNH ĐẦU LÂU BÃO SẤM & HẮC NGUYỆT
  // =========================================================================
  else if (stg.id === 'onigashima') {
    const flash = (Math.sin(t * 3.1) > 0.985) ? 0.28 : 0;
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY + 16);
    sky.addColorStop(0, '#09090b');
    sky.addColorStop(0.5, '#450a0a');
    sky.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = sky;
    ctx.fillRect(-48, -48, sw + 96, horizonY + 64);

    // Mặt trăng máu khổng lồ phía sau sừng quỷ
    const mx = sw * 0.5 + pShift(0.06), my = 112;
    const mg = ctx.createRadialGradient(mx, my, 18, mx, my, 155);
    mg.addColorStop(0, '#fecaca'); mg.addColorStop(0.45, 'rgba(220,38,38,0.65)'); mg.addColorStop(1, 'rgba(127,29,29,0)');
    ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, my, 155, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fee2e2'; ctx.beginPath(); ctx.arc(mx, my, 54, 0, Math.PI * 2); ctx.fill();

    // Sét lóe hậu cảnh
    if (flash > 0) {
      ctx.fillStyle = `rgba(254,226,226,${flash})`;
      ctx.fillRect(-48, -48, sw + 96, sh + 96);
    }

    renderCloudsLayer('#450a0a', '#18181b', 0.85);

    // Đầu lâu Onigashima + 2 sừng khổng lồ!
    const ox = sw * 0.5 + pShift(0.28);
    ctx.fillStyle = '#18181b';
    // Sừng trái / phải
    ctx.beginPath(); ctx.moveTo(ox - 120, horizonY - 22); ctx.quadraticCurveTo(ox - 245, horizonY - 110, ox - 270, horizonY - 165); ctx.quadraticCurveTo(ox - 170, horizonY - 98, ox - 92, horizonY - 56); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(ox + 120, horizonY - 22); ctx.quadraticCurveTo(ox + 245, horizonY - 110, ox + 270, horizonY - 165); ctx.quadraticCurveTo(ox + 170, horizonY - 98, ox + 92, horizonY - 56); ctx.closePath(); ctx.fill();
    // Vòm sọ
    ctx.beginPath(); ctx.arc(ox, horizonY + 8, 125, Math.PI, Math.PI * 2); ctx.fill();
    // Mắt đầu lâu phát sáng lửa đỏ-vàng
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath(); ctx.arc(ox - 46, horizonY - 38, 16, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(ox + 46, horizonY - 38, 16, 0, Math.PI * 2); ctx.fill();

    // Biển mây / dung nham cuồn cuộn phía dưới
    drawOcean('#7f1d1d', '#18181b', 'rgba(249,115,22,0.48)', mx, '#ef4444', floorTop + 12);

    // Lan can đá vỡ & trụ lửa rực cháy
    const rShift = pShift(0.85);
    ctx.fillStyle = '#27272a'; ctx.fillRect(-48, railY + 4, sw + 96, 10);
    const step = 130;
    for (let x = -step; x < sw + step * 2; x += step) {
      const rx = x + ((rShift % step) + step) % step;
      ctx.fillStyle = '#18181b'; ctx.fillRect(rx, railY - 16, 22, floorTop - railY + 18);
      // Ngọn lửa tím-cam trên đầu cột
      const fl = 10 + Math.sin(t * 14 + x) * 4;
      ctx.fillStyle = '#ea580c';
      ctx.beginPath(); ctx.moveTo(rx + 2, railY - 16); ctx.lineTo(rx + 11, railY - 16 - fl - 8); ctx.lineTo(rx + 20, railY - 16); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.moveTo(rx + 6, railY - 16); ctx.lineTo(rx + 11, railY - 16 - fl); ctx.lineTo(rx + 16, railY - 16); ctx.closePath(); ctx.fill();
    }

    drawPerspectiveFloor('#2c2529', '#121014', 'rgba(220,38,38,0.28)', 8, '#7f1d1d');

    // Tro tàn / tàn lửa bay lên
    for (let i = 0; i < 20; i++) {
      const ex = (h(i * 4) * sw + Math.sin(t * 2 + i) * 28 + sw) % sw;
      const ey = floorTop - ((t * (28 + h(i) * 30) + i * 32) % (floorTop + 20));
      ctx.fillStyle = i % 3 ? 'rgba(249,115,22,0.85)' : 'rgba(250,204,21,0.85)';
      ctx.fillRect(ex, ey, 3, 3);
    }
  }

  // =========================================================================
  // 4. TỔNG BỘ HẢI QUÂN MARINEFORD
  // =========================================================================
  else if (stg.id === 'marineford') {
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY + 12);
    sky.addColorStop(0, '#334155');
    sky.addColorStop(0.55, '#64748b');
    sky.addColorStop(1, '#fed7aa');
    ctx.fillStyle = sky;
    ctx.fillRect(-48, -48, sw + 96, horizonY + 60);

    renderCloudsLayer('#e2e8f0', '#475569', 0.85);

    // Tòa nhà Tổng Bộ Marineford nguy nga + chữ MARINE
    const hqX = sw * 0.5 + pShift(0.24);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(hqX - 180, horizonY - 82, 360, 88);
    ctx.fillRect(hqX - 110, horizonY - 116, 220, 42);
    ctx.fillRect(hqX - 46, horizonY - 152, 92, 42);
    ctx.fillStyle = '#1e3a8a';
    ctx.beginPath(); ctx.moveTo(hqX - 196, horizonY - 80); ctx.lineTo(hqX, horizonY - 96); ctx.lineTo(hqX + 196, horizonY - 80); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#0f172a';
    for (let x = hqX - 150; x <= hqX + 140; x += 36) ctx.fillRect(x, horizonY - 62, 16, 32);
    ctx.fillStyle = '#f8fafc'; ctx.font = '900 13px Arial Black, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('MARINE', hqX, horizonY - 126);

    // Chiến hạm Hải Quân ngoài vịnh
    const sShift = pShift(0.45);
    [sw * 0.16, sw * 0.82].forEach(bx => {
      const sx = bx + sShift;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(sx - 56, horizonY - 6, 112, 14);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(sx - 18, horizonY - 26, 36, 20);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(sx - 2, horizonY - 56, 4, 34);
    });

    drawOcean('#1e3a8a', '#0f172a', 'rgba(148,163,184,0.65)', hqX, 'rgba(253,186,116,0.65)', floorTop + 12);

    // Cọc xích thép bến cảng Marineford
    const rShift = pShift(0.85);
    ctx.fillStyle = '#64748b'; ctx.fillRect(-48, railY + 8, sw + 96, 8);
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3;
    const step = 110;
    for (let x = -step; x < sw + step * 2; x += step) {
      const rx = x + ((rShift % step) + step) % step;
      ctx.fillStyle = '#334155'; ctx.fillRect(rx, railY - 10, 18, floorTop - railY + 12);
      ctx.fillStyle = '#94a3b8'; ctx.fillRect(rx - 2, railY - 14, 22, 5);
      ctx.beginPath(); ctx.moveTo(rx + 18, railY - 2); ctx.quadraticCurveTo(rx + step * 0.5, railY + 14, rx + step, railY - 2); ctx.stroke();
    }

    drawPerspectiveFloor('#94a3b8', '#475569', 'rgba(15,23,42,0.45)', 9, '#cbd5e1');
  }

  // =========================================================================
  // 5. ĐẢO BÁNH NGỌT WHOLE CAKE ISLAND
  // =========================================================================
  else if (stg.id === 'wholecake') {
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY + 12);
    sky.addColorStop(0, '#831843');
    sky.addColorStop(0.5, '#f472b6');
    sky.addColorStop(1, '#fef3c7');
    ctx.fillStyle = sky;
    ctx.fillRect(-48, -48, sw + 96, horizonY + 60);

    renderCloudsLayer('#fff1f2', '#fbcfe8', 0.9);

    // Lâu đài bánh kem khổng lồ
    const cx = sw * 0.5 + pShift(0.25);
    const drawTier = (w, ht, y, col, icCol) => {
      ctx.fillStyle = col; ctx.fillRect(cx - w * 0.5, y, w, ht);
      ctx.fillStyle = icCol; ctx.fillRect(cx - w * 0.5 - 4, y, w + 8, 9);
    };
    drawTier(240, 56, horizonY - 52, '#fef3c7', '#ec4899');
    drawTier(166, 48, horizonY - 98, '#fde68a', '#f43f5e');
    drawTier(98, 42, horizonY - 138, '#fff7ed', '#a855f7');
    // Chóp kẹo
    ctx.fillStyle = '#db2777';
    ctx.beginPath(); ctx.moveTo(cx - 26, horizonY - 138); ctx.lineTo(cx, horizonY - 178); ctx.lineTo(cx + 26, horizonY - 138); ctx.closePath(); ctx.fill();

    // Đồi kẹo mút 2 bên
    const lShift = pShift(0.42);
    [130, 260, 720, 860].forEach((bx, i) => {
      const lx = bx + lShift;
      ctx.fillStyle = i % 2 ? '#f9a8d4' : '#c084fc';
      ctx.beginPath(); ctx.arc(lx, horizonY + 10, 68, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(lx - 3, horizonY - 92, 6, 48);
      ctx.fillStyle = i % 2 ? '#ef4444' : '#22d3ee';
      ctx.beginPath(); ctx.arc(lx, horizonY - 98, 16, 0, Math.PI * 2); ctx.fill();
    });

    drawOcean('#be185d', '#831843', 'rgba(251,207,232,0.68)', cx, '#fef08a', floorTop + 12);

    // Lan can socola-vàng quý tộc
    const rShift = pShift(0.85);
    ctx.fillStyle = '#581c87'; ctx.fillRect(-48, railY, sw + 96, 12);
    ctx.fillStyle = '#facc15'; ctx.fillRect(-48, railY, sw + 96, 3);
    const step = 76;
    for (let x = -step; x < sw + step * 2; x += step) {
      const rx = x + ((rShift % step) + step) % step;
      ctx.fillStyle = '#4c1d95'; ctx.fillRect(rx, railY - 10, 12, floorTop - railY + 12);
      ctx.fillStyle = '#f472b6'; ctx.beginPath(); ctx.arc(rx + 6, railY - 13, 6, 0, Math.PI * 2); ctx.fill();
    }

    drawPerspectiveFloor('#fde68a', '#be123c', 'rgba(255,255,255,0.42)', 10, '#f472b6');

    for (let i = 0; i < 14; i++) {
      const px = (h(i * 6) * sw + t * 14) % sw;
      const py = (h(i * 2) * sh - t * 18 + sh) % sh;
      ctx.fillStyle = i % 2 ? 'rgba(254,240,138,0.85)' : 'rgba(255,255,255,0.8)';
      ctx.fillRect(px, py, 3, 3);
    }
  }

  // =========================================================================
  // 6. ĐẤU TRƯỜNG CORRIDA — DRESSROSA
  // =========================================================================
  else if (stg.id === 'dressrosa') {
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY + 12);
    sky.addColorStop(0, '#0369a1');
    sky.addColorStop(0.65, '#38bdf8');
    sky.addColorStop(1, '#fef3c7');
    ctx.fillStyle = sky;
    ctx.fillRect(-48, -48, sw + 96, horizonY + 60);

    renderCloudsLayer('#ffffff', '#e0f2fe', 0.85);

    // Khán đài vòng cung Đấu trường La Mã nhiều tầng vòm
    const aShift = pShift(0.28);
    ctx.fillStyle = '#c2410c';
    ctx.fillRect(-120, horizonY - 94, sw + 240, 98);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-120, horizonY - 62, sw + 240, 68);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(-120, horizonY - 26, sw + 240, 32);

    // Cổng vòm đấu trường & cờ hiệu đỏ vàng phấp phới
    for (let x = -140; x < sw + 220; x += 68) {
      const ax = x + ((aShift % 68) + 68) % 68;
      ctx.fillStyle = '#451a03';
      ctx.beginPath(); ctx.arc(ax, horizonY - 34, 18, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillRect(ax - 18, horizonY - 34, 36, 36);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(ax - 4, horizonY - 122, 8, 28);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ax - 4, horizonY - 122 + Math.sin(t * 5 + x) * 3, 18, 10);
    }

    // Đám đông khán giả nhỏ nhấp nhô cổ vũ!
    for (let i = 0; i < 42; i++) {
      const cx = (i * (sw + 160) / 42) - 80 + aShift * 0.6;
      const bounce = Math.abs(Math.sin(t * 6 + i * 1.7)) * 4;
      ctx.fillStyle = i % 3 === 0 ? '#dc2626' : (i % 3 === 1 ? '#fde047' : '#38bdf8');
      ctx.fillRect(cx, horizonY - 68 - bounce, 7, 10);
    }

    // Đai nước / hào đấu trường xanh đậm phía trước tường đá
    drawOcean('#1d4ed8', '#1e3a8a', 'rgba(186,230,253,0.55)', sw * 0.5, null, floorTop + 12);

    // Tường đá sa thạch thấp viền đỏ-vàng
    const rShift = pShift(0.85);
    ctx.fillStyle = '#78350f'; ctx.fillRect(-48, railY, sw + 96, 13);
    ctx.fillStyle = '#facc15'; ctx.fillRect(-48, railY, sw + 96, 3);
    for (let x = -100; x < sw + 180; x += 96) {
      const rx = x + ((rShift % 96) + 96) % 96;
      ctx.fillStyle = '#92400e'; ctx.fillRect(rx, railY - 10, 16, floorTop - railY + 12);
      ctx.fillStyle = '#dc2626'; ctx.fillRect(rx + 2, railY - 12, 12, 4);
    }

    drawPerspectiveFloor('#eab308', '#92400e', 'rgba(69,26,3,0.42)', 10, '#dc2626');
  }

  // =========================================================================
  // 7. PUNK HAZARD — GIAO TRANH LỬA & BĂNG (CHIA ĐÔI MÀN HÌNH!)
  // =========================================================================
  else if (stg.id === 'punkhazard') {
    const mid = sw * 0.5 + pShift(0.18);
    // Trái: Bầu trời núi lửa
    const lSky = ctx.createLinearGradient(0, 0, 0, horizonY + 12);
    lSky.addColorStop(0, '#450a0a'); lSky.addColorStop(0.55, '#dc2626'); lSky.addColorStop(1, '#fb923c');
    ctx.fillStyle = lSky; ctx.fillRect(-48, -48, mid + 56, horizonY + 60);
    // Phải: Bầu trời băng cực & cực quang
    const rSky = ctx.createLinearGradient(0, 0, 0, horizonY + 12);
    rSky.addColorStop(0, '#082f49'); rSky.addColorStop(0.55, '#0284c7'); rSky.addColorStop(1, '#bae6fd');
    ctx.fillStyle = rSky; ctx.fillRect(mid - 8, -48, sw - mid + 64, horizonY + 60);

    // Dải cực quang xanh ngọc bên băng
    ctx.strokeStyle = 'rgba(45,212,191,0.38)'; ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(mid + 12, 95);
    ctx.quadraticCurveTo(mid + (sw - mid) * 0.5, 42 + Math.sin(t) * 16, sw + 40, 108);
    ctx.stroke();

    // Núi lửa trái & núi băng phải
    ctx.fillStyle = '#450a0a';
    ctx.beginPath(); ctx.moveTo(-40, horizonY + 4); ctx.lineTo(mid * 0.38, horizonY - 122); ctx.lineTo(mid * 0.85, horizonY + 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f97316';
    ctx.beginPath(); ctx.moveTo(mid * 0.32, horizonY - 102); ctx.lineTo(mid * 0.38, horizonY - 122); ctx.lineTo(mid * 0.44, horizonY - 102); ctx.closePath(); ctx.fill();

    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath(); ctx.moveTo(mid + 20, horizonY + 4); ctx.lineTo(mid + (sw - mid) * 0.55, horizonY - 126); ctx.lineTo(sw + 40, horizonY + 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath(); ctx.moveTo(mid + (sw - mid) * 0.55, horizonY - 126); ctx.lineTo(sw + 40, horizonY + 4); ctx.lineTo(mid + (sw - mid) * 0.65, horizonY + 4); ctx.closePath(); ctx.fill();

    // Biển nửa dung nham nửa băng
    const lg = ctx.createLinearGradient(0, horizonY, 0, floorTop + 12);
    lg.addColorStop(0, '#ea580c'); lg.addColorStop(1, '#7c2d12');
    ctx.fillStyle = lg; ctx.fillRect(-48, horizonY, mid + 52, floorTop + 12 - horizonY);
    const rg = ctx.createLinearGradient(0, horizonY, 0, floorTop + 12);
    rg.addColorStop(0, '#0284c7'); rg.addColorStop(1, '#082f49');
    ctx.fillStyle = rg; ctx.fillRect(mid - 4, horizonY, sw - mid + 56, floorTop + 12 - horizonY);

    // Lan can thép chia 2 màu lửa - băng
    ctx.fillStyle = '#7c2d12'; ctx.fillRect(-48, railY, mid + 52, 12);
    ctx.fillStyle = '#0ea5e9'; ctx.fillRect(mid, railY, sw - mid + 56, 12);
    const rShift = pShift(0.85);
    for (let x = -90; x < sw + 160; x += 86) {
      const rx = x + ((rShift % 86) + 86) % 86;
      ctx.fillStyle = rx < mid ? '#451a03' : '#e0f2fe';
      ctx.fillRect(rx, railY - 10, 12, floorTop - railY + 12);
    }

    // Sàn chia đôi đá núi lửa đen-cam / băng xanh pha lê
    drawPerspectiveFloor('#3f2722', '#1c1917', 'rgba(249,115,22,0.45)', 9, '#f97316');
    ctx.save();
    ctx.beginPath(); ctx.rect(mid, floorTop, sw - mid + 60, sh - floorTop + 48); ctx.clip();
    drawPerspectiveFloor('#e0f2fe', '#0284c7', 'rgba(255,255,255,0.65)', 9, '#38bdf8');
    ctx.restore();

    // Khe nứt ánh sáng tại giao điểm
    ctx.fillStyle = '#ffffff'; ctx.fillRect(mid - 2, floorTop, 4, sh - floorTop + 40);

    // Hạt lửa bên trái, tuyết rơi bên phải
    for (let i = 0; i < 16; i++) {
      const lx = h(i * 3) * (mid - 16);
      const ly = floorTop - ((t * 32 + i * 28) % floorTop);
      ctx.fillStyle = '#facc15'; ctx.fillRect(lx, ly, 3, 3);
      const rx = mid + 10 + h(i * 5) * (sw - mid);
      const ry = (t * 24 + i * 36) % sh;
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(rx, ry, 3.5, 3.5);
    }
  }

  // =========================================================================
  // 8. ĐẢO TƯƠNG LAI EGGHEAD — CYBERPUNK VEGAPUNK
  // =========================================================================
  else {
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY + 16);
    sky.addColorStop(0, '#020617');
    sky.addColorStop(0.55, '#0f172a');
    sky.addColorStop(1, '#0891b2');
    ctx.fillStyle = sky;
    ctx.fillRect(-48, -48, sw + 96, horizonY + 64);

    // Lưới sao trời tương lai
    for (let i = 0; i < 32; i++) {
      ctx.fillStyle = `rgba(103,232,249,${0.2 + 0.7 * Math.abs(Math.sin(t * 2.2 + i))})`;
      ctx.fillRect(h(i * 2) * sw, h(i * 7) * (horizonY * 0.65), 2, 2);
    }

    // Mái vòm Labosphere Egghead + vòng năng lượng xoay
    const ex = sw * 0.5 + pShift(0.24);
    ctx.fillStyle = '#0f172a'; ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(ex, horizonY + 4, 138, Math.PI, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#f472b6'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(ex, horizonY - 62, 178, 22, -0.06, 0, Math.PI * 2); ctx.stroke();
    // Chóp tháp phát sáng 2 bên
    [sw * 0.16, sw * 0.84].forEach(bx => {
      const tx = bx + pShift(0.38);
      ctx.fillStyle = '#1e293b'; ctx.fillRect(tx - 16, horizonY - 96, 32, 102);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(tx - 10, horizonY - 82, 20, 6);
      ctx.fillRect(tx - 10, horizonY - 62, 20, 6);
    });

    // Vệt tàu điện ánh sáng lướt ngang chân trời
    const railTr = ((t * 260) % (sw + 240)) - 120;
    ctx.fillStyle = 'rgba(244,114,182,0.85)'; ctx.fillRect(railTr, horizonY - 12, 86, 4);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(railTr + 60, horizonY - 12, 26, 4);

    drawOcean('#0c4a6e', '#020617', 'rgba(34,211,238,0.65)', ex, '#67e8f9', floorTop + 12);

    // Hàng rào năng lượng neon cyan-hồng
    const rShift = pShift(0.85);
    ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-48, railY + 4); ctx.lineTo(sw + 48, railY + 4); ctx.stroke();
    ctx.strokeStyle = '#f472b6'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-48, railY + 14); ctx.lineTo(sw + 48, railY + 14); ctx.stroke();
    for (let x = -100; x < sw + 180; x += 108) {
      const rx = x + ((rShift % 108) + 108) % 108;
      ctx.fillStyle = '#0f172a'; ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.6;
      ctx.fillRect(rx, railY - 10, 12, floorTop - railY + 12);
      ctx.strokeRect(rx, railY - 10, 12, floorTop - railY + 12);
    }

    drawPerspectiveFloor('#1e293b', '#09090b', 'rgba(34,211,238,0.42)', 10, '#22d3ee');
  }

  // Viền sương nhẹ phân tách rõ nền trời với nhân vật + độ sâu điện ảnh ở 4 góc
  const rim = ctx.createLinearGradient(0, floorTop - 6, 0, floorTop + 18);
  rim.addColorStop(0, 'rgba(0,0,0,0.45)');
  rim.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rim;
  ctx.fillRect(-48, floorTop, sw + 96, 20);

  ctx.restore();
}
  function drawFighter(f) {
    // Bóng dưới chân
    ctx.fillStyle = 'rgba(0,0,0,0.36)';
    ctx.beginPath();
    ctx.ellipse(Math.round(f.x), GROUND_Y + 3, 22, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Kiểm tra xem P1 có nạp Sprite Sheet tự cắt không
    const custom = f.isPlayer ? customSpriteMap[f.charId] : null;
    if (custom) {
      let key = 'idle';
      if (f.state === 'run' || f.state === 'dash') key = 'run';
      else if (f.state === 'jump' || f.state === 'fall') key = 'jump';
      else if (['attack1','attack2','attack3'].includes(f.state)) key = 'attack';
      else if (['skill1','skill2','ult'].includes(f.state)) key = 'skill';
      let list = custom.anims[key];
      if (!list || !list.length) list = custom.anims.idle;
      if (list && list.length) {
        const img = list[Math.floor(f.animTick / ((key === 'attack' || key === 'skill') ? 4 : 7)) % list.length];
        ctx.save();
        ctx.translate(Math.round(f.x), Math.round(f.y));
        ctx.scale(f.facing, 1);
        const dw = Math.round(img.width * custom.scale);
        const dh = Math.round(img.height * custom.scale);
        ctx.drawImage(img, -Math.round(dw / 2), -dh, dw, dh);
        ctx.restore();
        return;
      }
    }

    // Vẽ Pixel Art mặc định theo nhân vật
    ctx.save();
    ctx.translate(Math.round(f.x), Math.round(f.y));
    ctx.scale(f.facing, 1);
    if (f.state === 'hurt' && f.hurtTimer % 4 < 2) ctx.globalAlpha = 0.72;
    f.def.drawSprite(ctx, f);
    if (f.state === 'guard') {
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(14, -40, 28, -1.15, 1.15); ctx.stroke();
    }
    ctx.restore();
  }

  function drawPortraitBox(def, x, y, size, borderColor) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x, y, size, size);
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, size, size); ctx.clip();
    ctx.translate(x, y);
    ctx.scale(size / 64, size / 64);
    def.drawPortrait(ctx);
    ctx.restore();
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, size, size);
  }

  function drawHUD() {
    if (!p1 || !p2) return;
    // P1
    drawPortraitBox(p1.def, 14, 12, 54, '#ffd166');
    ctx.fillStyle = '#111827'; ctx.fillRect(74, 18, 275, 22);
    ctx.fillStyle = '#dc2626'; ctx.fillRect(76, 20, Math.round(271 * (p1.displayHp / p1.maxHp)), 18);
    const g1 = ctx.createLinearGradient(76, 20, 76, 38);
    g1.addColorStop(0, '#fde047'); g1.addColorStop(1, '#22c55e');
    ctx.fillStyle = g1; ctx.fillRect(76, 20, Math.round(271 * (p1.hp / p1.maxHp)), 18);
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2; ctx.strokeRect(74, 18, 275, 22);

    ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif';
    ctx.fillText(p1.name, 76, 54);

    // Thanh Haki / MP P1
    ctx.fillStyle = 'rgba(15,23,42,0.88)'; ctx.fillRect(14, 72, 220, 14);
    const ultReady = p1.mp >= 70;
    ctx.fillStyle = ultReady ? (Date.now() % 400 < 200 ? '#f59e0b' : '#fde047') : '#38bdf8';
    ctx.fillRect(16, 74, Math.round(216 * (p1.mp / p1.maxMp)), 10);
    ctx.strokeStyle = ultReady ? '#fef08a' : '#94a3b8'; ctx.lineWidth = 1.5;
    ctx.strokeRect(14, 72, 220, 14);
    ctx.fillStyle = ultReady ? '#000' : '#fff'; ctx.font = 'bold 10px sans-serif';
    ctx.fillText(ultReady ? `★ CHIÊU CUỐI SẴN SÀNG (${Math.floor(p1.mp)}%)` : `HAKI / MP: ${Math.floor(p1.mp)}%`, 20, 83);

    // Đồng hồ giữa
    ctx.fillStyle = '#0f172a'; ctx.fillRect(370, 12, 60, 40);
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.strokeRect(370, 12, 60, 40);
    ctx.fillStyle = '#ffd166'; ctx.font = '900 24px monospace'; ctx.textAlign = 'center';
    ctx.fillText(String(matchTimer).padStart(2, '0'), 400, 40);
    ctx.textAlign = 'left';

    // P2
    ctx.fillStyle = '#111827'; ctx.fillRect(451, 18, 275, 22);
    const w2d = Math.round(271 * (p2.displayHp / p2.maxHp));
    const w2h = Math.round(271 * (p2.hp / p2.maxHp));
    ctx.fillStyle = '#dc2626'; ctx.fillRect(453 + (271 - w2d), 20, w2d, 18);
    ctx.fillStyle = g1; ctx.fillRect(453 + (271 - w2h), 20, w2h, 18);
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2; ctx.strokeRect(451, 18, 275, 22);

    ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'right';
    ctx.fillText(p2.name + (aiCombatMode ? ' [CPU]' : ' [DUMMY]'), 724, 54);
    ctx.textAlign = 'left';
    drawPortraitBox(p2.def, 732, 12, 54, '#4ade80');

    // Thanh MP P2
    ctx.fillStyle = 'rgba(15,23,42,0.88)'; ctx.fillRect(566, 72, 220, 12);
    const p2mpW = Math.round(216 * (p2.mp / p2.maxMp));
    ctx.fillStyle = p2.mp >= 70 ? '#f59e0b' : '#38bdf8';
    ctx.fillRect(568 + (216 - p2mpW), 74, p2mpW, 8);
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.2; ctx.strokeRect(566, 72, 220, 12);

    // Thông báo chiến thắng
    if (winnerText) {
      ctx.fillStyle = 'rgba(0,0,0,0.62)';
      ctx.fillRect(0, 175, W, 92);
      ctx.font = '900 34px sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#000'; ctx.lineWidth = 6;
      ctx.strokeText(winnerText, W / 2, 228);
      ctx.fillStyle = '#ffd166';
      ctx.fillText(winnerText, W / 2, 228);
      ctx.font = 'bold 14px sans-serif';
      ctx.fillStyle = '#fff';
      ctx.fillText('Tự động bắt đầu hiệp mới...', W / 2, 254);
      ctx.textAlign = 'left';
    }
  }

  // =========================================================================
  // 7. VÒNG LẶP CHÍNH 60 FPS
  // =========================================================================
  function loop() {
    if (ultScene) {
      updateUltScene();
    } else if (hitstop > 0) {
      hitstop--;
    } else {
      updateFighter(p1, p2);
      updateFighter(p2, p1);
      updateProjectiles();
      if (winnerText) {
        winnerTimer--;
        if (winnerTimer <= 0) resetMatch();
      } else {
        timerTick++;
        if (timerTick >= 60) { timerTick = 0; if (matchTimer > 0) matchTimer--; }
      }
    }
    for (const k in justPressed) justPressed[k] = false;

    ctx.save();
    if (shake > 0) {
      ctx.translate((Math.random() - 0.5) * shake * 2, (Math.random() - 0.5) * shake * 2);
      shake *= 0.84;
      if (shake < 0.4) shake = 0;
    }

    drawStage();

    // Tối nền sân đấu khi hoạt ảnh chiêu cuối đang tung đòn
    if (ultScene && ultScene.phase === 'action') {
      ctx.fillStyle = 'rgba(4, 9, 22, 0.58)';
      ctx.fillRect(0, 0, W, H);
    }

    drawFighter(p2);
    drawFighter(p1);

    // Đạn bay
    projectiles.forEach(p => {
      ctx.save();
      ctx.translate(Math.round(p.x), Math.round(p.y));
      ctx.scale(p.vx >= 0 ? 1 : -1, 1);
      if (p.draw) p.draw(ctx, p);
      else {
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      }
      ctx.restore();
    });

    // Vẽ hoạt ảnh chiêu cuối riêng của từng nhân vật
    if (ultScene && ultScene.phase === 'action' && ultScene.def.drawUltScene) {
      const progress = Math.min(1, ultScene.tick / ultScene.actionDur);
      ultScene.def.drawUltScene(ctx, ultScene.caster, ultScene.target, progress, ultScene.tick, W, H);
      // Thanh điện ảnh đen trên/dưới
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, 36);
      ctx.fillRect(0, H - 32, W, 32);
    }

    // Hạt hiệu ứng
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx; pt.y += pt.vy; pt.vy += 0.14; pt.life--;
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
      if (pt.life <= 0) particles.splice(i, 1);
    }
    ctx.globalAlpha = 1;

    // Chữ sát thương
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y += ft.vy; ft.life--;
      ctx.globalAlpha = Math.min(1, ft.life / 16);
      ctx.font = `900 ${ft.size}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#000'; ctx.lineWidth = 4;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';

    // Cut-in toàn màn hình
    if (ultScene && ultScene.phase === 'cutin') {
      drawUltCutinOverlay();
    }

    // Chớp sáng trắng khi nổ chiêu cuối
    if (screenFlash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${screenFlash / 16})`;
      ctx.fillRect(0, 0, W, H);
      screenFlash--;
    }

    ctx.restore();
    if (!ultScene || ultScene.phase !== 'cutin') drawHUD();
    requestAnimationFrame(loop);
  }

  // =========================================================================
  // 8. MODAL CHỌN NHÂN VẬT (10 THÀNH VIÊN BĂNG MŨ RƠM)
  // =========================================================================
  const rosterModal = document.getElementById('roster-modal');
  const rosterGrid = document.getElementById('roster-grid');
  const tabP1 = document.getElementById('tab-pick-p1');
  const tabP2 = document.getElementById('tab-pick-p2');
  let pickingSide = 1;

  function renderRoster() {
    rosterGrid.innerHTML = '';
    tabP1.className = 'tab-btn' + (pickingSide === 1 ? ' active-p1' : '');
    tabP2.className = 'tab-btn' + (pickingSide === 2 ? ' active-p2' : '');

    let unlocked = 0;
    window.ALL_CREW_SLOTS.forEach(slot => {
      const def = window.STRAW_HATS[slot.id];
      const card = document.createElement('div');
      card.className = 'char-card';
      if (!def) {
        card.classList.add('locked');
        card.innerHTML = `<div style="height:56px;display:flex;align-items:center;justify-content:center;font-size:22px;">🔒</div>
          <div class="char-name">${slot.name}</div>
          <div class="char-role">Thêm crew_part2.js</div>`;
      } else {
        unlocked++;
        if (slot.id === p1Id) card.classList.add('picked-p1');
        if (slot.id === p2Id) card.classList.add('picked-p2');
        const cv = document.createElement('canvas');
        cv.width = 64; cv.height = 64;
        const c2 = cv.getContext('2d');
        c2.imageSmoothingEnabled = false;
        def.drawPortrait(c2);
        card.appendChild(cv);

        const tag = (slot.id === p1Id ? ' [P1]' : '') + (slot.id === p2Id ? ' [P2]' : '');
        const info = document.createElement('div');
        info.innerHTML = `<div class="char-name">${def.shortName}${tag}</div>
          <div class="char-role">${def.role}</div>
          <div class="char-ult">★ ${def.ultMeta.shortTitle || def.skillLabels.i}</div>`;
        card.appendChild(info);

        card.onclick = () => {
          if (pickingSide === 1) p1Id = slot.id;
          else p2Id = slot.id;
          renderRoster();
        };
      }
      rosterGrid.appendChild(card);
    });
    document.getElementById('roster-status').textContent = `Đã nạp ${unlocked}/10 thành viên băng Mũ Rơm.`;
  }

  tabP1.onclick = () => { pickingSide = 1; renderRoster(); };
  tabP2.onclick = () => { pickingSide = 2; renderRoster(); };
  document.getElementById('btn-open-roster').onclick = () => { renderRoster(); rosterModal.style.display = 'block'; };
  document.getElementById('btn-start-match').onclick = () => { rosterModal.style.display = 'none'; resetMatch(); };

  // =========================================================================
  // 9. CÔNG CỤ CẮT SPRITE SHEET TỰ ĐỘNG (ÁP DỤNG CHO BẤT KỲ TƯỚNG NÀO)
  // =========================================================================
  const slicerModal = document.getElementById('slicer-modal');
  const preview = document.getElementById('frames-preview');
  let loadedImg = null;
  let slicedFrames = [];

  document.getElementById('btn-open-slicer').onclick = () => { slicerModal.style.display = 'block'; };
  document.getElementById('btn-close-slicer').onclick = () => { slicerModal.style.display = 'none'; };
  document.getElementById('btn-use-default').onclick = () => {
    delete customSpriteMap[p1.charId];
    slicerModal.style.display = 'none';
  };
  document.getElementById('sprite-file').addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const img = new Image();
      img.onload = () => { loadedImg = img; runAutoSlice(); };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
  document.getElementById('btn-reslice').onclick = runAutoSlice;

  function runAutoSlice() {
    if (!loadedImg) return;
    const tol = parseInt(document.getElementById('bg-tol').value, 10) || 38;
    const minSize = parseInt(document.getElementById('min-size').value, 10) || 10;
    const c = document.createElement('canvas');
    c.width = loadedImg.width; c.height = loadedImg.height;
    const g = c.getContext('2d');
    g.drawImage(loadedImg, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    const W0 = c.width, H0 = c.height;

    let minX = 0, minY = 0, maxX = W0 - 1, maxY = H0 - 1;
    let bgR = d[0], bgG = d[1], bgB = d[2];
    if ((d[0] + d[1] + d[2]) / 3 < 100) {
      let x0 = W0, y0 = H0, x1 = 0, y1 = 0, found = 0;
      for (let y = 0; y < H0; y++) for (let x = 0; x < W0; x++) {
        const i = (y * W0 + x) * 4;
        if (d[i] > 225 && d[i+1] > 225 && d[i+2] > 225) {
          if (x < x0) x0 = x; if (x > x1) x1 = x;
          if (y < y0) y0 = y; if (y > y1) y1 = y;
          found++;
        }
      }
      if (found > 500) { minX = x0 + 2; minY = y0 + 2; maxX = x1 - 2; maxY = y1 - 2; bgR = 250; bgG = 250; bgB = 250; }
    }
    const cw = Math.max(1, maxX - minX + 1), ch = Math.max(1, maxY - minY + 1);
    const fg = new Uint8Array(cw * ch);
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const i = ((y + minY) * W0 + (x + minX)) * 4;
      if (Math.max(Math.abs(d[i]-bgR), Math.abs(d[i+1]-bgG), Math.abs(d[i+2]-bgB)) > tol && d[i+3] > 20) fg[y * cw + x] = 1;
    }
    const visited = new Uint8Array(cw * ch), boxes = [], stack = [];
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const idx = y * cw + x;
      if (!fg[idx] || visited[idx]) continue;
      let bx0 = x, bx1 = x, by0 = y, by1 = y, count = 0;
      stack.push(x, y); visited[idx] = 1;
      while (stack.length) {
        const cy = stack.pop(), cx = stack.pop(); count++;
        if (cx < bx0) bx0 = cx; if (cx > bx1) bx1 = cx;
        if (cy < by0) by0 = cy; if (cy > by1) by1 = cy;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
          const nx = cx + dx, ny = cy + dy;
          if (nx >= 0 && nx < cw && ny >= 0 && ny < ch) {
            const ni = ny * cw + nx;
            if (fg[ni] && !visited[ni]) { visited[ni] = 1; stack.push(nx, ny); }
          }
        }
      }
      const bw = bx1 - bx0 + 1, bh = by1 - by0 + 1;
      if (bw >= minSize && bh >= minSize && count >= minSize * 2) boxes.push({ x: bx0, y: by0, w: bw, h: bh });
    }
    boxes.sort((a, b) => (Math.abs(a.y - b.y) < 18 ? a.x - b.x : a.y - b.y));
    slicedFrames = [];
    preview.innerHTML = '';
    boxes.forEach((b, idx) => {
      const fc = document.createElement('canvas'); fc.width = b.w; fc.height = b.h;
      const fgCtx = fc.getContext('2d');
      const out = fgCtx.createImageData(b.w, b.h);
      for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
        const si = ((b.y + y + minY) * W0 + (b.x + x + minX)) * 4;
        const di = (y * b.w + x) * 4;
        if (Math.max(Math.abs(d[si]-bgR), Math.abs(d[si+1]-bgG), Math.abs(d[si+2]-bgB)) > tol) {
          out.data[di] = d[si]; out.data[di+1] = d[si+1]; out.data[di+2] = d[si+2]; out.data[di+3] = 255;
        }
      }
      fgCtx.putImageData(out, 0, 0);
      const im = new Image(); im.src = fc.toDataURL('image/png');
      slicedFrames.push(im);
      const div = document.createElement('div'); div.className = 'frame-item';
      div.innerHTML = `<div>#${idx}</div>`; div.prepend(im.cloneNode());
      preview.appendChild(div);
    });
  }

  function parseList(str) {
    const res = [];
    str.split(',').forEach(part => {
      part = part.trim();
      if (part.includes('-')) {
        const [a, b] = part.split('-').map(Number);
        for (let i = a; i <= b; i++) if (slicedFrames[i]) res.push(slicedFrames[i]);
      } else {
        const n = Number(part);
        if (!isNaN(n) && slicedFrames[n]) res.push(slicedFrames[n]);
      }
    });
    return res;
  }

  document.getElementById('btn-apply-sprites').onclick = () => {
    if (!slicedFrames.length) return;
    customSpriteMap[p1.charId] = {
      scale: parseFloat(document.getElementById('sprite-scale').value) || 2.8,
      anims: {
        idle: parseList(document.getElementById('map-idle').value),
        run: parseList(document.getElementById('map-run').value),
        jump: parseList(document.getElementById('map-jump').value),
        attack: parseList(document.getElementById('map-attack').value),
        skill: parseList(document.getElementById('map-skill').value)
      }
    };
    slicerModal.style.display = 'none';
  };

  // Khởi động trận đấu
  resetMatch();
  requestAnimationFrame(loop);
})();
