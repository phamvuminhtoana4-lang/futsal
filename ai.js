window.FighterAI = (() => {
  const PROFILES = {
    easy:   { reaction: 0.45, guardChance: 0.22, aggro: 0.42, skillChance: 0.30, comboFollow: 0.30 },
    normal: { reaction: 0.22, guardChance: 0.52, aggro: 0.68, skillChance: 0.55, comboFollow: 0.62 },
    hard:   { reaction: 0.10, guardChance: 0.78, aggro: 0.86, skillChance: 0.78, comboFollow: 0.88 }
  };

  function create(difficulty = 'normal') {
    let thinkTimer = 0.2;
    let currentIntent = 'approach';
    let guardHold = 0;

    return {
      setDifficulty(d) { difficulty = PROFILES[d] ? d : 'normal'; },

      update(cpu, target, projectiles, dt, actions) {
        const cfg = PROFILES[difficulty] || PROFILES.normal;
        const input = { move: 0, jump: false, guard: false };
        if (cpu.hitstun > 0 || cpu.activeSkill || cpu.hp <= 0 || target.hp <= 0) return input;

        const dx = target.x - cpu.x;
        const dist = Math.abs(dx);
        const dir = dx >= 0 ? 1 : -1;

        // 1. Phản xạ đỡ đạn hoặc đòn đối thủ sắp chạm
        const threatProj = projectiles.some(p =>
          p.owner !== cpu && Math.sign(p.vx) === -dir && Math.abs(p.x - cpu.x) < 210
        );
        const targetAttackingClose = (target.state === 'attack' || target.state === 'special') && dist < 245;

        if ((threatProj || targetAttackingClose) && guardHold <= 0) {
          if (Math.random() < cfg.guardChance) {
            guardHold = 0.26 + Math.random() * 0.22;
          } else if (threatProj && cpu.onGround && Math.random() < 0.45) {
            input.jump = true;
          }
        }

        if (guardHold > 0) {
          guardHold -= dt;
          input.guard = true;
          return input;
        }

        // 2. Quyết định chiến thuật theo nhịp phản xạ
        thinkTimer -= dt;
        if (thinkTimer <= 0) {
          thinkTimer = cfg.reaction * (0.7 + Math.random() * 0.7);
          const r = Math.random();

          // Nối combo khi địch đang bị khựng (hitstun)
          if (target.hitstun > 0.05 && dist < 250 && r < cfg.comboFollow) {
            if (cpu.cds[3] <= 0 && Math.random() < 0.45) { actions.skill(cpu, target, 3); return input; }
            if (cpu.cds[2] <= 0 && Math.random() < 0.65) { actions.skill(cpu, target, 2); return input; }
            if (cpu.cds[1] <= 0) { actions.skill(cpu, target, 1); return input; }
            actions.basic(cpu, target);
            return input;
          }

          // Cự ly cận chiến
          if (dist < 155) {
            if (r < 0.48) {
              actions.basic(cpu, target);
            } else if (r < 0.48 + cfg.skillChance * 0.5) {
              const ready = [1, 2, 0, 3].filter(i => cpu.cds[i] <= 0);
              if (ready.length) {
                const pick = (ready.includes(3) && cpu.hp < cpu.def.maxHp * 0.65) ? 3 : ready[Math.floor(Math.random() * ready.length)];
                actions.skill(cpu, target, pick);
              } else {
                actions.basic(cpu, target);
              }
            } else {
              currentIntent = 'retreat';
            }
            return input;
          }

          // Cự ly trung bình (dùng chiêu lướt / chưởng tầm xa)
          if (dist < 430 && r < cfg.skillChance) {
            const ranged = [0, 2, 3].filter(i => cpu.cds[i] <= 0);
            if (ranged.length) {
              actions.skill(cpu, target, ranged[Math.floor(Math.random() * ranged.length)]);
              return input;
            }
          }

          // Chọn di chuyển
          if (dist > 145) {
            currentIntent = r < cfg.aggro ? 'approach' : 'idle';
            if (dist > 280 && r < cfg.aggro * 0.45) actions.dash(cpu, dir);
          } else {
            currentIntent = 'idle';
          }
        }

        if (currentIntent === 'approach' && dist > 125) input.move = dir;
        else if (currentIntent === 'retreat' && dist < 260) input.move = -dir;
        if (target.y < cpu.y - 110 && dist < 170 && Math.random() < 0.04) input.jump = true;

        return input;
      }
    };
  }

  return { create };
})();
