// Sprite sheet 3x2: [0: Idle, 1: Run, 2: Jump, 3: Basic Attack, 4: Guard, 5: Special]
// Skill icons 2x2:  [0: J, 1: K, 2: L, 3: U]

window.CHARACTERS = {
  luffy: {
    id: 'luffy',
    name: 'LUFFY',
    fullName: 'Monkey D. Luffy',
    sheet: 'sprites/luffy_sheet.png',
    skillsImg: 'sprites/luffy_skills.png',
    primary: '#e53935',
    secondary: '#ffd54f',
    aura: '#ff5252',
    maxHp: 1000,
    speed: 410,
    jumpVel: -780,
    maxJumps: 1,
    scale: 1.0,
    boxW: 86,
    boxH: 168,
    basic: { dmg: 38, range: 150, kb: 220, sfx: 'hit', color: '#ffd54f' },
    skills: [
      { key: 'j', name: 'GOMU PISTOL', cd: 4, dmg: 90, range: 330, kb: 430, startup: 0.08, active: 0.16, rec: 0.20, fx: 'rubber_punch', sfx: 'hit', color: '#ffaa33' },
      { key: 'k', name: 'JET GATLING', cd: 7, dmg: 22, hits: 7, range: 215, kb: 220, startup: 0.09, active: 0.44, rec: 0.22, fx: 'gatling', sfx: 'hit', color: '#ff7aa8' },
      { key: 'l', name: 'RED HAWK', cd: 11, dmg: 155, range: 270, kb: 680, startup: 0.20, active: 0.20, rec: 0.26, fx: 'red_hawk', sfx: 'fire', color: '#ff4518', dash: 620, guardBreak: true },
      { key: 'u', name: 'KING KONG GUN', cd: 18, dmg: 275, range: 370, kb: 880, startup: 0.42, active: 0.30, rec: 0.36, fx: 'king_kong', sfx: 'ult', color: '#ffcf33', ult: true, guardBreak: true }
    ]
  },

  zoro: {
    id: 'zoro',
    name: 'ZORO',
    fullName: 'Roronoa Zoro',
    sheet: 'sprites/zoro_sheet.png',
    skillsImg: 'sprites/zoro_skills.png',
    primary: '#2ecc71',
    secondary: '#d32f2f',
    aura: '#38ffcb',
    maxHp: 1050,
    speed: 380,
    jumpVel: -750,
    maxJumps: 1,
    scale: 1.02,
    boxW: 90,
    boxH: 172,
    basic: { dmg: 42, range: 172, kb: 235, sfx: 'slash', color: '#6effd1' },
    skills: [
      { key: 'j', name: '108 POUND PHOENIX', cd: 5, dmg: 95, range: 460, kb: 400, startup: 0.12, active: 0.16, rec: 0.22, fx: 'crescent', sfx: 'slash', color: '#38ffcb', proj: { speed: 860, r: 46, style: 'crescent' } },
      { key: 'k', name: 'TATSUMAKI', cd: 8, dmg: 35, hits: 4, range: 220, kb: 460, startup: 0.13, active: 0.38, rec: 0.24, fx: 'tornado', sfx: 'slash', color: '#55fff0', launch: -420 },
      { key: 'l', name: 'SHISHI SONSON', cd: 11, dmg: 160, range: 350, kb: 620, startup: 0.22, active: 0.15, rec: 0.26, fx: 'iaido_dash', sfx: 'slash', color: '#fff3a1', dash: 920, guardBreak: true },
      { key: 'u', name: 'ASHURA ICHIBUGIN', cd: 19, dmg: 285, range: 400, kb: 860, startup: 0.44, active: 0.34, rec: 0.36, fx: 'ashura', sfx: 'ult', color: '#b84dff', ult: true, guardBreak: true }
    ]
  },

  sanji: {
    id: 'sanji',
    name: 'SANJI',
    fullName: 'Vinsmoke Sanji',
    sheet: 'sprites/sanji_sheet.png',
    skillsImg: 'sprites/sanji_skills.png',
    primary: '#ffb300',
    secondary: '#1c2430',
    aura: '#ff7043',
    maxHp: 980,
    speed: 455,
    jumpVel: -800,
    maxJumps: 2, // Sky Walk nhảy 2 nhịp trên không
    scale: 1.0,
    boxW: 84,
    boxH: 170,
    basic: { dmg: 36, range: 155, kb: 215, sfx: 'hit', color: '#ffab40' },
    skills: [
      { key: 'j', name: 'MOUTON SHOT', cd: 4.5, dmg: 92, range: 220, kb: 520, startup: 0.09, active: 0.16, rec: 0.20, fx: 'fire_arc', sfx: 'fire', color: '#ff9100', dash: 320 },
      { key: 'k', name: 'CONCASSÉ', cd: 7.5, dmg: 125, range: 210, kb: 480, startup: 0.16, active: 0.22, rec: 0.24, fx: 'slam_fire', sfx: 'heavy', color: '#ff6d00', dash: 440, launch: -340 },
      { key: 'l', name: 'GRILL SHOT', cd: 10.5, dmg: 28, hits: 6, range: 235, kb: 560, startup: 0.12, active: 0.36, rec: 0.24, fx: 'grill_cross', sfx: 'fire', color: '#ff5252', dash: 500 },
      { key: 'u', name: 'HELL MEMORIES', cd: 20, dmg: 270, range: 390, kb: 860, startup: 0.42, active: 0.34, rec: 0.34, fx: 'hell_fire', sfx: 'ult', color: '#ff3d00', ult: true, guardBreak: true }
    ]
  },

  nami: {
    id: 'nami',
    name: 'NAMI',
    fullName: 'Nami',
    sheet: 'sprites/nami_sheet.png',
    skillsImg: 'sprites/nami_skills.png',
    primary: '#ff8f00',
    secondary: '#29b6f6',
    aura: '#40c4ff',
    maxHp: 900,
    speed: 415,
    jumpVel: -760,
    maxJumps: 1,
    scale: 0.96,
    boxW: 78,
    boxH: 162,
    basic: { dmg: 32, range: 165, kb: 200, sfx: 'slash', color: '#80d8ff' },
    skills: [
      { key: 'j', name: 'GUST SWORD', cd: 4, dmg: 80, range: 500, kb: 480, startup: 0.10, active: 0.16, rec: 0.20, fx: 'wind_blast', sfx: 'dash', color: '#64ffda', proj: { speed: 940, r: 36, style: 'wind' } },
      { key: 'k', name: 'MIRAGE TEMPO', cd: 7, dmg: 65, range: 190, kb: 320, startup: 0.06, active: 0.18, rec: 0.18, fx: 'mirage', sfx: 'haki', color: '#80d8ff', backstep: -260 },
      { key: 'l', name: 'WEATHER EGG', cd: 10, dmg: 45, hits: 3, range: 480, kb: 320, startup: 0.18, active: 0.34, rec: 0.24, fx: 'cloud_strike', sfx: 'thunder', color: '#ffd740', targetEnemy: true },
      { key: 'u', name: 'THUNDERBOLT TEMPO', cd: 19, dmg: 265, range: 640, kb: 760, startup: 0.42, active: 0.34, rec: 0.34, fx: 'thunder_ult', sfx: 'thunder', color: '#ffee58', ult: true, targetEnemy: true, guardBreak: true }
    ]
  },

  usopp: {
    id: 'usopp',
    name: 'USOPP',
    fullName: 'Usopp',
    sheet: 'sprites/usopp_sheet.png',
    skillsImg: 'sprites/usopp_skills.png',
    primary: '#8bc34a',
    secondary: '#ffb74d',
    aura: '#76ff03',
    maxHp: 920,
    speed: 395,
    jumpVel: -750,
    maxJumps: 1,
    scale: 0.98,
    boxW: 82,
    boxH: 166,
    basic: { dmg: 34, range: 155, kb: 210, sfx: 'hit', color: '#aed581' },
    skills: [
      { key: 'j', name: 'PLATANUS SHURIKEN', cd: 4, dmg: 82, range: 520, kb: 340, startup: 0.10, active: 0.14, rec: 0.20, fx: 'shuriken', sfx: 'slash', color: '#76ff03', proj: { speed: 920, r: 34, style: 'shuriken' } },
      { key: 'k', name: 'POP GREEN: SARGASSO', cd: 7.5, dmg: 95, range: 320, kb: 520, startup: 0.12, active: 0.22, rec: 0.22, fx: 'vines', sfx: 'hit', color: '#00e676', launch: -430 },
      { key: 'l', name: 'MIDORI BOSHI: DEVIL', cd: 11, dmg: 145, range: 460, kb: 600, startup: 0.20, active: 0.24, rec: 0.26, fx: 'plant_chomp', sfx: 'heavy', color: '#69f0ae', targetEnemy: true, guardBreak: true },
      { key: 'u', name: 'IMPACT WOLF', cd: 20, dmg: 265, range: 620, kb: 840, startup: 0.40, active: 0.32, rec: 0.34, fx: 'impact_wolf', sfx: 'ult', color: '#00e676', ult: true, proj: { speed: 980, r: 70, style: 'wolf' }, guardBreak: true }
    ]
  },

  chopper: {
    id: 'chopper',
    name: 'CHOPPER',
    fullName: 'Tony Tony Chopper',
    sheet: 'sprites/chopper_sheet.png',
    skillsImg: 'sprites/chopper_skills.png',
    primary: '#ff80ab',
    secondary: '#4fc3f7',
    aura: '#ffab91',
    maxHp: 960,
    speed: 430,
    jumpVel: -790,
    maxJumps: 1,
    scale: 0.80, // Hitbox thấp, khó bị đánh trúng hơn
    boxW: 72,
    boxH: 132,
    basic: { dmg: 35, range: 142, kb: 210, sfx: 'hit', color: '#ffcc80' },
    skills: [
      { key: 'j', name: 'KUNG FU RUSH', cd: 4.5, dmg: 30, hits: 3, range: 195, kb: 320, startup: 0.08, active: 0.28, rec: 0.18, fx: 'gatling', sfx: 'hit', color: '#ffb74d', dash: 380 },
      { key: 'k', name: 'HEAVY GONG', cd: 7.5, dmg: 130, range: 210, kb: 640, startup: 0.16, active: 0.18, rec: 0.24, fx: 'heavy_smash', sfx: 'heavy', color: '#ff8a65', dash: 340, guardBreak: true },
      { key: 'l', name: 'HORN POINT ROSEO', cd: 10.5, dmg: 140, range: 340, kb: 520, startup: 0.18, active: 0.22, rec: 0.26, fx: 'horn_rise', sfx: 'heavy', color: '#ffab40', dash: 780, launch: -460 },
      { key: 'u', name: 'MONSTER POINT', cd: 21, dmg: 290, range: 430, kb: 920, startup: 0.45, active: 0.34, rec: 0.38, fx: 'monster_palm', sfx: 'ult', color: '#ff5252', ult: true, guardBreak: true }
    ]
  },

  robin: {
    id: 'robin',
    name: 'ROBIN',
    fullName: 'Nico Robin',
    sheet: 'sprites/robin_sheet.png',
    skillsImg: 'sprites/robin_skills.png',
    primary: '#ab47bc',
    secondary: '#f48fb1',
    aura: '#f06292',
    maxHp: 940,
    speed: 385,
    jumpVel: -740,
    maxJumps: 1,
    scale: 1.02,
    boxW: 80,
    boxH: 174,
    basic: { dmg: 34, range: 190, kb: 210, sfx: 'hit', color: '#f48fb1' },
    skills: [
      { key: 'j', name: 'CIEN FLEUR', cd: 5, dmg: 88, range: 470, kb: 500, startup: 0.12, active: 0.22, rec: 0.22, fx: 'petals_grab', sfx: 'hit', color: '#f48fb1', targetEnemy: true },
      { key: 'k', name: 'CLONE FLEUR', cd: 8, dmg: 95, range: 230, kb: 450, startup: 0.08, active: 0.20, rec: 0.20, fx: 'petals_burst', sfx: 'haki', color: '#ce93d8', backstep: -230 },
      { key: 'l', name: 'GIGANTESCO SPANK', cd: 11, dmg: 155, range: 520, kb: 640, startup: 0.22, active: 0.24, rec: 0.26, fx: 'giant_hand', sfx: 'heavy', color: '#ec407a', targetEnemy: true, guardBreak: true },
      { key: 'u', name: 'MIL FLEUR STOMP', cd: 20, dmg: 270, range: 640, kb: 840, startup: 0.44, active: 0.32, rec: 0.36, fx: 'giant_stomp', sfx: 'ult', color: '#ff80ab', ult: true, targetEnemy: true, guardBreak: true }
    ]
  },

  franky: {
    id: 'franky',
    name: 'FRANKY',
    fullName: 'Franky',
    sheet: 'sprites/franky_sheet.png',
    skillsImg: 'sprites/franky_skills.png',
    primary: '#29b6f6',
    secondary: '#ef5350',
    aura: '#4fc3f7',
    maxHp: 1150, // Máu trâu nhất băng
    speed: 340,
    jumpVel: -700,
    maxJumps: 1,
    scale: 1.18,
    boxW: 112,
    boxH: 196,
    basic: { dmg: 46, range: 175, kb: 270, sfx: 'heavy', color: '#ff7043' },
    skills: [
      { key: 'j', name: 'STRONG RIGHT', cd: 4.5, dmg: 98, range: 360, kb: 520, startup: 0.12, active: 0.18, rec: 0.22, fx: 'chain_fist', sfx: 'heavy', color: '#ff5252' },
      { key: 'k', name: 'FRESH FIRE', cd: 7.5, dmg: 26, hits: 6, range: 290, kb: 260, startup: 0.12, active: 0.42, rec: 0.24, fx: 'flamethrower', sfx: 'fire', color: '#ff9100' },
      { key: 'l', name: 'COUP DE VENT', cd: 11, dmg: 165, range: 430, kb: 840, startup: 0.24, active: 0.20, rec: 0.28, fx: 'air_cannon', sfx: 'heavy', color: '#40c4ff', guardBreak: true },
      { key: 'u', name: 'RADICAL BEAM', cd: 21, dmg: 295, range: 900, kb: 900, startup: 0.46, active: 0.36, rec: 0.38, fx: 'radical_beam', sfx: 'ult', color: '#ffee58', ult: true, guardBreak: true }
    ]
  },

  brook: {
    id: 'brook',
    name: 'BROOK',
    fullName: 'Soul King Brook',
    sheet: 'sprites/brook_sheet.png',
    skillsImg: 'sprites/brook_skills.png',
    primary: '#b388ff',
    secondary: '#80deea',
    aura: '#64ffda',
    maxHp: 930,
    speed: 465, // Chạy nhanh nhất băng
    jumpVel: -820,
    maxJumps: 1,
    scale: 1.06,
    boxW: 80,
    boxH: 184,
    basic: { dmg: 35, range: 185, kb: 205, sfx: 'slash', color: '#84ffff' },
    skills: [
      { key: 'j', name: 'AUBADE COUP DROIT', cd: 4.5, dmg: 88, range: 460, kb: 400, startup: 0.09, active: 0.15, rec: 0.18, fx: 'ice_pierce', sfx: 'slash', color: '#84ffff', proj: { speed: 1020, r: 34, style: 'ice' } },
      { key: 'k', name: 'FUBUKI GIRI', cd: 8, dmg: 115, range: 265, kb: 380, startup: 0.12, active: 0.18, rec: 0.22, fx: 'ice_slash', sfx: 'slash', color: '#18ffff', dash: 560, slowTarget: 2.5 },
      { key: 'l', name: 'YAHAZU GIRI', cd: 11, dmg: 155, range: 380, kb: 600, startup: 0.18, active: 0.16, rec: 0.26, fx: 'soul_dash', sfx: 'slash', color: '#b388ff', dash: 980, guardBreak: true },
      { key: 'u', name: 'SOUL KING CONCERT', cd: 20, dmg: 270, range: 480, kb: 820, startup: 0.44, active: 0.36, rec: 0.34, fx: 'soul_ult', sfx: 'ult', color: '#69f0ae', ult: true, guardBreak: true }
    ]
  }
};

window.CHARACTER_ORDER = ['luffy', 'zoro', 'sanji', 'nami', 'usopp', 'chopper', 'robin', 'franky', 'brook'];
