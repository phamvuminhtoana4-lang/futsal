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
    const sky = ctx.createLinearGradient(0, 0, 0, 290);
    sky.addColorStop(0, '#1e88e5');
    sky.addColorStop(0.6, '#64b5f6');
    sky.addColorStop(1, '#bbdefb');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, 290);

    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    clouds.forEach(c => {
      c.x += c.v;
      if (c.x > W + 90) c.x = -120;
      const s = c.s;
      ctx.fillRect(Math.floor(c.x), Math.floor(c.y), 70*s, 16*s);
      ctx.fillRect(Math.floor(c.x + 12*s), Math.floor(c.y - 10*s), 44*s, 12*s);
      ctx.fillRect(Math.floor(c.x + 22*s), Math.floor(c.y - 16*s), 24*s, 8*s);
    });

    // Đảo xa
    ctx.fillStyle = '#4f9a65';
    ctx.beginPath(); ctx.moveTo(55, 275); ctx.lineTo(148, 224); ctx.lineTo(255, 275); ctx.fill();
    ctx.fillStyle = '#3b7d50';
    ctx.beginPath(); ctx.moveTo(560, 275); ctx.lineTo(668, 218); ctx.lineTo(765, 275); ctx.fill();

    // Biển xanh & sóng
    ctx.fillStyle = '#0277bd';
    ctx.fillRect(0, 272, W, 58);
    ctx.fillStyle = '#29b6f6';
    const wOff = Math.floor(Date.now() / 220) % 40;
    for (let x = -40; x < W + 40; x += 40) {
      ctx.fillRect(x + wOff, 282, 22, 4);
      ctx.fillRect(x - wOff + 14, 298, 18, 3);
    }

    // Lan can & Sàn gỗ tàu Sunny / Cảng biển
    ctx.fillStyle = '#5d4037';
    ctx.fillRect(0, 318, W, 12);
    for (let x = 20; x < W; x += 68) {
      ctx.fillStyle = '#4e342e';
      ctx.fillRect(x, 310, 12, 44);
    }
    ctx.fillStyle = '#a1683a';
    ctx.fillRect(0, 350, W, 100);
    ctx.fillStyle = '#8b572a';
    for (let y = 354; y < H; y += 16) ctx.fillRect(0, y, W, 3);
    ctx.fillStyle = '#6d4c41';
    for (let x = 0; x < W; x += 90) ctx.fillRect(x, 350, 3, 100);
    ctx.fillStyle = '#3e2723';
    ctx.fillRect(0, 348, W, 4);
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
