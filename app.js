(function () {
  'use strict';

  const TABS = [
    { id: 'basic', label: 'Podstawy' },
    { id: 'abilities', label: 'Atrybuty' },
    { id: 'combat', label: 'Walka' },
    { id: 'skills', label: 'Umiejętności' },
    { id: 'equipment', label: 'Wyposażenie' },
    { id: 'spells', label: 'Magia' },
    { id: 'roleplay', label: 'Roleplay' },
  ];

  function defaultChar() {
    return {
      name: '', race: 'Human', char_class: 'Fighter', subclass: '', level: 1,
      experience_points: 0, background: 'Soldier', alignment: 'True Neutral',
      strength: 10, dexterity: 10, constitution: 10, intelligence: 10, wisdom: 10, charisma: 10,
      max_hp: 10, current_hp: 10, temp_hp: 0, armor_class: 10, initiative_bonus: 0,
      speed: 30, hit_dice: '1d10', hit_dice_remaining: 1,
      death_save_successes: 0, death_save_failures: 0, proficiency_bonus: 2,
      armor_proficiencies: '', weapon_proficiencies: '', tool_proficiencies: '',
      languages: 'Common', copper: 0, silver: 0, electrum: 0, gold: 10, platinum: 0,
      spellcasting_ability: '', spell_save_dc: 0, spell_attack_bonus: 0,
      age: '', height: '', weight: '', eyes: '', skin: '', hair: '', appearance_notes: '',
      personality_traits: '', ideals: '', bonds: '', flaws: '', backstory: '', notes: '',
      inspiration: 0, avatar_url: '', portrait_url: '',
      skillProfs: [], skillExps: [], equipment: [], features: [], weapons: [],
      conditions: [], spellsKnown: [], preparedSpells: [], cantrips: [], rollTemplates: [],
    };
  }

  const state = { char: defaultChar(), activeTab: 'basic', abilityMethod: 'manual', autoHp: true };

  function mod(score) { return Math.floor((score - 10) / 2); }
  function fmtMod(m) { return (m >= 0 ? '+' : '') + m; }
  function profBonus(level) { return Math.ceil(level / 4) + 1; }

  function esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  }

  function parseJsonField(val) {
    if (Array.isArray(val)) return val;
    if (typeof val !== 'string' || !val.trim()) return [];
    try { return JSON.parse(val); } catch { return []; }
  }

  function skillEnToId(en) {
    const s = DND.SKILL_BY_EN[en];
    return s ? s.id : en.toLowerCase().replace(/ /g, '_');
  }

  function skillIdToEn(id) {
    const s = DND.SKILL_BY_ID[id];
    return s ? s.en : id;
  }

  function getClassData() {
    return DND.CLASSES[state.char.char_class] || DND.CLASSES.Fighter;
  }

  function opts(list, selected) {
    return list.map(v => '<option value="' + esc(v) + '"' + (v === selected ? ' selected' : '') + '>' + esc(v) + '</option>').join('');
  }

  function updateDerived() {
    const c = state.char;
    const cls = getClassData();
    const lvl = Math.max(1, Math.min(20, c.level || 1));
    c.level = lvl;
    c.proficiency_bonus = profBonus(lvl);
    c.hit_dice = lvl + 'd' + cls.hitDie;
    c.hit_dice_remaining = lvl;

    const race = DND.RACES[c.race];
    if (race) c.speed = race.speed;

    const conMod = mod(c.constitution);
    if (state.autoHp) {
      c.max_hp = cls.hitDie + conMod;
      c.current_hp = c.max_hp;
    }

    c.initiative_bonus = mod(c.dexterity);

    if (cls.spellAbility) {
      c.spellcasting_ability = cls.spellAbility;
      const abMod = mod(c[cls.spellAbility]);
      c.spell_save_dc = 8 + c.proficiency_bonus + abMod;
      c.spell_attack_bonus = c.proficiency_bonus + abMod;
    } else {
      c.spellcasting_ability = '';
      c.spell_save_dc = 0;
      c.spell_attack_bonus = 0;
    }
  }

  function applyClassDefaults() {
    const cls = getClassData();
    if (!cls.subclasses.includes(state.char.subclass)) {
      state.char.subclass = cls.subclasses[0] || '';
    }
    state.autoHp = true;
    updateDerived();
  }

  function applyBackgroundSkills() {
    const bg = DND.BACKGROUNDS[state.char.background];
    if (!bg) return;
    bg.skills.forEach(function (en) {
      const id = skillEnToId(en);
      if (!state.char.skillProfs.includes(id)) state.char.skillProfs.push(id);
    });
    state.char.gold = bg.gold;
  }

  function applyRaceLanguages() {
    const race = DND.RACES[state.char.race];
    if (race) state.char.languages = race.languages.join(', ');
  }

  function renderBasic() {
    const c = state.char;
    const cls = getClassData();
    return [
      '<div class="card"><h2>Informacje podstawowe</h2>',
      '<div class="grid grid-2">',
      '<div><label>Imię postaci</label><input id="f-name" value="' + esc(c.name) + '" placeholder="np. Kubari"></div>',
      '<div><label>Poziom (1–20)</label><input id="f-level" type="number" min="1" max="20" value="' + c.level + '"></div>',
      '<div><label>Rasa</label><select id="f-race">' + opts(Object.keys(DND.RACES), c.race) + '</select></div>',
      '<div><label>Klasa</label><select id="f-class">' + opts(Object.keys(DND.CLASSES), c.char_class) + '</select></div>',
      '<div><label>Podklasa</label><select id="f-subclass">' + opts(cls.subclasses, c.subclass) + '</select></div>',
      '<div><label>Tło (Background)</label><select id="f-background">' + opts(Object.keys(DND.BACKGROUNDS), c.background) + '</select></div>',
      '<div><label>Charakter (Alignment)</label><select id="f-alignment">' + opts(DND.ALIGNMENTS, c.alignment) + '</select></div>',
      '<div><label>PD (XP)</label><input id="f-xp" type="number" min="0" value="' + c.experience_points + '"></div>',
      '</div>',
      '<div class="info-box" style="margin-top:1rem">Klasa: <strong>' + esc(c.char_class) + '</strong> · Kość trafień: d' + cls.hitDie + ' · Rzuty obronne: ' + cls.saves.map(function (s) { return s.toUpperCase(); }).join(', ') + ' · Wybierz ' + cls.skills.count + ' umiejętności klasowych.</div>',
      '</div>',
    ].join('');
  }

  function renderAbilities() {
    const c = state.char;
    const labels = { strength: 'SIŁ', dexterity: 'ZRĘ', constitution: 'KON', intelligence: 'INT', wisdom: 'MDR', charisma: 'CHA' };
    const blocks = DND.ABILITIES.map(function (a) {
      return '<div class="ability-block"><label>' + labels[a] + '</label><input id="f-' + a + '" type="number" min="1" max="30" value="' + c[a] + '"><div class="ability-mod">' + fmtMod(mod(c[a])) + '</div></div>';
    }).join('');
    return [
      '<div class="card"><h2>Atrybuty</h2>',
      '<div class="method-btns">',
      '<button type="button" class="btn btn-secondary' + (state.abilityMethod === 'manual' ? ' active' : '') + '" data-method="manual">Ręcznie</button>',
      '<button type="button" class="btn btn-secondary' + (state.abilityMethod === 'standard' ? ' active' : '') + '" data-method="standard">Standard Array</button>',
      '<button type="button" class="btn btn-secondary' + (state.abilityMethod === 'roll' ? ' active' : '') + '" data-method="roll">Losuj 4d6</button>',
      '</div>',
      '<div class="grid grid-6">' + blocks + '</div></div>',
    ].join('');
  }

  function renderCombat() {
    const c = state.char;
    updateDerived();
    return [
      '<div class="card"><h2>Statystyki bojowe</h2><div class="grid grid-3">',
      '<div class="stat-display"><div class="value">+' + c.proficiency_bonus + '</div><div class="label">Premia biegłości</div></div>',
      '<div class="stat-display"><div class="value"><input id="f-ac" type="number" value="' + c.armor_class + '" style="width:4rem;text-align:center;font-size:1.8rem"></div><div class="label">AC</div></div>',
      '<div class="stat-display"><div class="value">' + fmtMod(c.initiative_bonus) + '</div><div class="label">Inicjatywa</div></div>',
      '<div><label>Max HP</label><input id="f-max-hp" type="number" min="1" value="' + c.max_hp + '"></div>',
      '<div><label>Aktualne HP</label><input id="f-current-hp" type="number" min="0" value="' + c.current_hp + '"></div>',
      '<div><label>Tymczasowe HP</label><input id="f-temp-hp" type="number" min="0" value="' + c.temp_hp + '"></div>',
      '<div><label>Szybkość (ft)</label><input id="f-speed" type="number" min="0" value="' + c.speed + '"></div>',
      '<div><label>Kości trafień</label><input id="f-hit-dice" value="' + esc(c.hit_dice) + '" readonly></div>',
      '<div><label>Pozostałe kości</label><input id="f-hit-dice-rem" type="number" min="0" value="' + c.hit_dice_remaining + '"></div>',
      '<div><label>Death Saves — sukcesy</label><input id="f-ds-s" type="number" min="0" max="3" value="' + c.death_save_successes + '"></div>',
      '<div><label>Death Saves — porażki</label><input id="f-ds-f" type="number" min="0" max="3" value="' + c.death_save_failures + '"></div>',
      '<div><label>Inspiracja</label><input id="f-inspiration" type="number" min="0" max="1" value="' + c.inspiration + '"></div>',
      '</div></div>',
      '<div class="card"><h2>Profesje</h2><div class="grid grid-2">',
      '<div><label>Biegłość w zbroi</label><textarea id="f-armor-prof">' + esc(c.armor_proficiencies) + '</textarea></div>',
      '<div><label>Biegłość w broni</label><textarea id="f-weapon-prof">' + esc(c.weapon_proficiencies) + '</textarea></div>',
      '<div><label>Biegłość w narzędziach</label><textarea id="f-tool-prof">' + esc(c.tool_proficiencies) + '</textarea></div>',
      '<div><label>Języki</label><input id="f-languages" value="' + esc(c.languages) + '"></div>',
      '</div></div>',
    ].join('');
  }

  function renderSkills() {
    const c = state.char;
    const cls = getClassData();
    const saveProfs = cls.saves;
    const rows = DND.SKILLS.map(function (s) {
      const m = mod(c[s.ability]);
      const prof = c.skillProfs.includes(s.id);
      const exp = c.skillExps.includes(s.id);
      const total = m + (prof ? c.proficiency_bonus * (exp ? 2 : 1) : 0);
      return '<div class="skill-row"><input type="checkbox" data-skill="' + s.id + '" data-type="prof"' + (prof ? ' checked' : '') + '><input type="checkbox" data-skill="' + s.id + '" data-type="exp"' + (exp ? ' checked' : '') + ' title="Expertise"><label>' + s.name + ' <span style="color:var(--text-muted);font-size:0.75rem">(' + s.en + ')</span></label><span class="skill-mod">' + fmtMod(total) + '</span></div>';
    }).join('');
    const saveRows = DND.ABILITIES.map(function (a) {
      const clsSave = saveProfs.includes(a);
      const m = mod(c[a]) + (clsSave ? c.proficiency_bonus : 0);
      return '<span class="tag' + (clsSave ? ' proficient' : '') + '">' + a.toUpperCase() + ': ' + fmtMod(m) + '</span>';
    }).join('');
    return [
      '<div class="card"><h2>Rzuty obronne</h2><div class="tag-list">' + saveRows + '</div></div>',
      '<div class="card"><h2>Umiejętności</h2><p style="font-size:0.85rem;color:var(--text-muted);margin-bottom:0.75rem">Pierwszy checkbox = biegłość, drugi = expertise</p>' + rows + '</div>',
    ].join('');
  }

  function renderEquipment() {
    const c = state.char;
    const weapons = c.weapons.map(function (w) { return typeof w === 'string' ? w : JSON.stringify(w); }).join('\n');
    return [
      '<div class="card"><h2>Monety</h2><div class="money-row">',
      '<div class="field"><label>PP</label><input id="f-platinum" type="number" min="0" value="' + c.platinum + '"></div>',
      '<div class="field"><label>ZŁ</label><input id="f-gold" type="number" min="0" value="' + c.gold + '"></div>',
      '<div class="field"><label>ES</label><input id="f-electrum" type="number" min="0" value="' + c.electrum + '"></div>',
      '<div class="field"><label>SR</label><input id="f-silver" type="number" min="0" value="' + c.silver + '"></div>',
      '<div class="field"><label>MD</label><input id="f-copper" type="number" min="0" value="' + c.copper + '"></div>',
      '</div></div>',
      '<div class="card"><h2>Wyposażenie</h2><textarea id="f-equipment" rows="6">' + esc(c.equipment.join('\n')) + '</textarea></div>',
      '<div class="card"><h2>Broń (JSON na linię)</h2><textarea id="f-weapons" rows="4">' + esc(weapons) + '</textarea></div>',
      '<div class="card"><h2>Cechy / Features</h2><textarea id="f-features" rows="4">' + esc(c.features.join('\n')) + '</textarea></div>',
    ].join('');
  }

  function renderSpells() {
    const c = state.char;
    const cls = getClassData();
    const mode = DND.SPELLCASTERS[c.char_class];
    if (!mode || !cls.spellAbility) {
      return '<div class="card"><h2>Magia</h2><p class="info-box">Klasa <strong>' + esc(c.char_class) + '</strong> nie rzuca standardowych zaklęć.</p></div>';
    }
    const slots = (DND.SPELL_SLOTS[mode][c.level] || []);
    const cantripList = (DND.CANTRIPS[c.char_class] || []).map(function (spell) {
      return '<label class="spell-item"><input type="checkbox" data-cantrip="' + esc(spell) + '"' + (c.cantrips.includes(spell) ? ' checked' : '') + '> ' + esc(spell) + '</label>';
    }).join('');
    const slotText = slots.length ? slots.map(function (n, i) { return 'p' + (i + 1) + '×' + n; }).join(', ') : 'brak';
    return [
      '<div class="card"><h2>Statystyki magiczne</h2><div class="grid grid-3">',
      '<div class="stat-display"><div class="value">' + (c.spell_save_dc || '—') + '</div><div class="label">ST (DC)</div></div>',
      '<div class="stat-display"><div class="value">' + fmtMod(c.spell_attack_bonus) + '</div><div class="label">Atak zaklęciem</div></div>',
      '<div class="stat-display"><div class="value">' + esc(c.spellcasting_ability.toUpperCase()) + '</div><div class="label">Atrybut</div></div>',
      '</div><p style="margin-top:1rem;font-size:0.85rem;color:var(--text-muted)">Sloty (poz. ' + c.level + '): ' + slotText + '</p></div>',
      '<div class="card"><h2>Cantripy</h2><div class="spell-grid">' + (cantripList || '<p>Brak listy.</p>') + '</div></div>',
      '<div class="card"><h2>Znane zaklęcia</h2><textarea id="f-spells-known" rows="5">' + esc(c.spellsKnown.join('\n')) + '</textarea></div>',
      '<div class="card"><h2>Przygotowane zaklęcia</h2><textarea id="f-prepared-spells" rows="5">' + esc(c.preparedSpells.join('\n')) + '</textarea></div>',
    ].join('');
  }

  function renderRoleplay() {
    const c = state.char;
    return [
      '<div class="card"><h2>Wygląd</h2><div class="grid grid-3">',
      '<div><label>Wiek</label><input id="f-age" value="' + esc(c.age) + '"></div>',
      '<div><label>Wzrost</label><input id="f-height" value="' + esc(c.height) + '"></div>',
      '<div><label>Waga</label><input id="f-weight" value="' + esc(c.weight) + '"></div>',
      '<div><label>Oczy</label><input id="f-eyes" value="' + esc(c.eyes) + '"></div>',
      '<div><label>Skóra</label><input id="f-skin" value="' + esc(c.skin) + '"></div>',
      '<div><label>Włosy</label><input id="f-hair" value="' + esc(c.hair) + '"></div>',
      '<div><label>URL awatara</label><input id="f-avatar" value="' + esc(c.avatar_url) + '"></div>',
      '<div><label>URL portretu</label><input id="f-portrait" value="' + esc(c.portrait_url) + '"></div>',
      '</div><div style="margin-top:1rem"><label>Notatki o wyglądzie</label><textarea id="f-appearance">' + esc(c.appearance_notes) + '</textarea></div></div>',
      '<div class="card"><h2>Osobowość</h2><div class="grid grid-2">',
      '<div><label>Cechy osobowości</label><textarea id="f-traits">' + esc(c.personality_traits) + '</textarea></div>',
      '<div><label>Ideals</label><textarea id="f-ideals">' + esc(c.ideals) + '</textarea></div>',
      '<div><label>Bonds</label><textarea id="f-bonds">' + esc(c.bonds) + '</textarea></div>',
      '<div><label>Flaws</label><textarea id="f-flaws">' + esc(c.flaws) + '</textarea></div>',
      '</div><div style="margin-top:1rem"><label>Historia</label><textarea id="f-backstory" rows="5">' + esc(c.backstory) + '</textarea></div>',
      '<div style="margin-top:1rem"><label>Notatki</label><textarea id="f-notes" rows="3">' + esc(c.notes) + '</textarea></div></div>',
      '<div class="card"><h2>Conditions</h2><textarea id="f-conditions" rows="3">' + esc(c.conditions.join('\n')) + '</textarea></div>',
    ].join('');
  }

  const panelRenderers = {
    basic: renderBasic, abilities: renderAbilities, combat: renderCombat,
    skills: renderSkills, equipment: renderEquipment, spells: renderSpells, roleplay: renderRoleplay,
  };

  function g(id) { return document.getElementById(id); }
  function gv(id) { const el = g(id); return el ? el.value : ''; }
  function gn(id) { const el = g(id); return el ? parseInt(el.value, 10) || 0 : 0; }

  function syncFromForm() {
    const c = state.char;
    if (g('f-name')) c.name = gv('f-name');
    if (g('f-level')) c.level = Math.max(1, Math.min(20, gn('f-level') || 1));
    if (g('f-race')) c.race = gv('f-race');
    if (g('f-class')) c.char_class = gv('f-class');
    if (g('f-subclass')) c.subclass = gv('f-subclass');
    if (g('f-background')) c.background = gv('f-background');
    if (g('f-alignment')) c.alignment = gv('f-alignment');
    if (g('f-xp')) c.experience_points = gn('f-xp');
    DND.ABILITIES.forEach(function (a) {
      if (g('f-' + a)) c[a] = Math.max(1, Math.min(30, gn('f-' + a) || 10));
    });
    if (g('f-ac')) c.armor_class = gn('f-ac') || 10;
    if (g('f-max-hp')) { c.max_hp = gn('f-max-hp'); state.autoHp = false; }
    if (g('f-current-hp')) c.current_hp = gn('f-current-hp');
    if (g('f-temp-hp')) c.temp_hp = gn('f-temp-hp');
    if (g('f-speed')) c.speed = gn('f-speed');
    if (g('f-hit-dice-rem')) c.hit_dice_remaining = gn('f-hit-dice-rem');
    if (g('f-ds-s')) c.death_save_successes = gn('f-ds-s');
    if (g('f-ds-f')) c.death_save_failures = gn('f-ds-f');
    if (g('f-inspiration')) c.inspiration = gn('f-inspiration');
    if (g('f-armor-prof')) c.armor_proficiencies = gv('f-armor-prof');
    if (g('f-weapon-prof')) c.weapon_proficiencies = gv('f-weapon-prof');
    if (g('f-tool-prof')) c.tool_proficiencies = gv('f-tool-prof');
    if (g('f-languages')) c.languages = gv('f-languages');
    c.skillProfs = Array.from(document.querySelectorAll('input[data-type="prof"]:checked')).map(function (el) { return el.dataset.skill; });
    c.skillExps = Array.from(document.querySelectorAll('input[data-type="exp"]:checked')).map(function (el) { return el.dataset.skill; });
    if (g('f-platinum')) c.platinum = gn('f-platinum');
    if (g('f-gold')) c.gold = gn('f-gold');
    if (g('f-electrum')) c.electrum = gn('f-electrum');
    if (g('f-silver')) c.silver = gn('f-silver');
    if (g('f-copper')) c.copper = gn('f-copper');
    if (g('f-equipment')) c.equipment = gv('f-equipment').split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
    if (g('f-weapons')) {
      c.weapons = gv('f-weapons').split('\n').map(function (s) { return s.trim(); }).filter(Boolean).map(function (line) {
        try { return JSON.parse(line); } catch { return line; }
      });
    }
    if (g('f-features')) c.features = gv('f-features').split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
    c.cantrips = Array.from(document.querySelectorAll('input[data-cantrip]:checked')).map(function (el) { return el.dataset.cantrip; });
    if (g('f-spells-known')) c.spellsKnown = gv('f-spells-known').split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
    if (g('f-prepared-spells')) c.preparedSpells = gv('f-prepared-spells').split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
    ['age','height','weight','eyes','skin','hair','appearance','traits','ideals','bonds','flaws','backstory','notes'].forEach(function (f) {
      const el = g('f-' + f);
      if (!el) return;
      const key = f === 'appearance' ? 'appearance_notes' : f === 'traits' ? 'personality_traits' : f;
      c[key] = el.value;
    });
    if (g('f-avatar')) c.avatar_url = gv('f-avatar');
    if (g('f-portrait')) c.portrait_url = gv('f-portrait');
    if (g('f-conditions')) c.conditions = gv('f-conditions').split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
    updateDerived();
  }

  function buildExport() {
    syncFromForm();
    const c = state.char;
    const cls = getClassData();
    const mode = DND.SPELLCASTERS[c.char_class];
    const slots = mode ? (DND.SPELL_SLOTS[mode][c.level] || []) : [];
    const slotObj = {};
    slots.forEach(function (count, i) { slotObj[String(i + 1)] = count; });
    const skillProfsEn = c.skillProfs.map(skillIdToEn);
    const skillExpsEn = c.skillExps.map(skillIdToEn);
    const allSpells = c.cantrips.concat(c.spellsKnown);
    return {
      format: 'dedeki-character',
      version: 1,
      exportedAt: new Date().toISOString(),
      sourceName: c.name || 'Postać',
      character: {
        name: c.name, race: c.race, char_class: c.char_class, subclass: c.subclass,
        level: c.level, experience_points: c.experience_points, background: c.background, alignment: c.alignment,
        strength: c.strength, dexterity: c.dexterity, constitution: c.constitution,
        intelligence: c.intelligence, wisdom: c.wisdom, charisma: c.charisma,
        max_hp: c.max_hp, current_hp: c.current_hp, temp_hp: c.temp_hp,
        armor_class: c.armor_class, initiative_bonus: c.initiative_bonus, speed: c.speed,
        hit_dice: c.hit_dice, hit_dice_remaining: c.hit_dice_remaining,
        death_save_successes: c.death_save_successes, death_save_failures: c.death_save_failures,
        proficiency_bonus: c.proficiency_bonus,
        skill_proficiencies: JSON.stringify(skillProfsEn),
        skill_expertises: JSON.stringify(skillExpsEn),
        saving_throw_proficiencies: JSON.stringify(cls.saves),
        armor_proficiencies: c.armor_proficiencies, weapon_proficiencies: c.weapon_proficiencies,
        tool_proficiencies: c.tool_proficiencies, languages: c.languages,
        equipment: JSON.stringify(c.equipment),
        copper: c.copper, silver: c.silver, electrum: c.electrum, gold: c.gold, platinum: c.platinum,
        features: JSON.stringify(c.features),
        spellcasting_ability: c.spellcasting_ability, spell_save_dc: c.spell_save_dc, spell_attack_bonus: c.spell_attack_bonus,
        spell_slots: JSON.stringify(slotObj), spells_known: JSON.stringify(allSpells), prepared_spells: JSON.stringify(c.preparedSpells),
        age: c.age, height: c.height, weight: c.weight, eyes: c.eyes, skin: c.skin, hair: c.hair,
        appearance_notes: c.appearance_notes, personality_traits: c.personality_traits,
        ideals: c.ideals, bonds: c.bonds, flaws: c.flaws, backstory: c.backstory, notes: c.notes,
        conditions: JSON.stringify(c.conditions), inspiration: c.inspiration,
        avatar_url: c.avatar_url, roll_templates: JSON.stringify(c.rollTemplates),
        weapons: JSON.stringify(c.weapons), portrait_url: c.portrait_url,
      },
    };
  }

  function exportJSON() {
    const data = buildExport();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = (data.sourceName || 'postac').replace(/[^\w\-]/g, '_') + '.dedeki.json';
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function importJSON(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (ev) {
      try {
        const data = JSON.parse(ev.target.result);
        const ch = data.character || data;
        const fresh = defaultChar();
        Object.assign(fresh, {
          name: ch.name ?? '', race: ch.race ?? 'Human', char_class: ch.char_class ?? 'Fighter',
          subclass: ch.subclass ?? '', level: ch.level ?? 1, experience_points: ch.experience_points ?? 0,
          background: ch.background ?? 'Soldier', alignment: ch.alignment ?? 'True Neutral',
          strength: ch.strength ?? 10, dexterity: ch.dexterity ?? 10, constitution: ch.constitution ?? 10,
          intelligence: ch.intelligence ?? 10, wisdom: ch.wisdom ?? 10, charisma: ch.charisma ?? 10,
          max_hp: ch.max_hp ?? 10, current_hp: ch.current_hp ?? ch.max_hp ?? 10, temp_hp: ch.temp_hp ?? 0,
          armor_class: ch.armor_class ?? 10, initiative_bonus: ch.initiative_bonus ?? 0,
          speed: ch.speed ?? 30, hit_dice: ch.hit_dice ?? '1d10', hit_dice_remaining: ch.hit_dice_remaining ?? 1,
          death_save_successes: ch.death_save_successes ?? 0, death_save_failures: ch.death_save_failures ?? 0,
          proficiency_bonus: ch.proficiency_bonus ?? 2,
          armor_proficiencies: ch.armor_proficiencies ?? '', weapon_proficiencies: ch.weapon_proficiencies ?? '',
          tool_proficiencies: ch.tool_proficiencies ?? '', languages: ch.languages ?? 'Common',
          copper: ch.copper ?? 0, silver: ch.silver ?? 0, electrum: ch.electrum ?? 0,
          gold: ch.gold ?? 0, platinum: ch.platinum ?? 0,
          spellcasting_ability: ch.spellcasting_ability ?? '', spell_save_dc: ch.spell_save_dc ?? 0, spell_attack_bonus: ch.spell_attack_bonus ?? 0,
          age: ch.age ?? '', height: ch.height ?? '', weight: ch.weight ?? '',
          eyes: ch.eyes ?? '', skin: ch.skin ?? '', hair: ch.hair ?? '', appearance_notes: ch.appearance_notes ?? '',
          personality_traits: ch.personality_traits ?? '', ideals: ch.ideals ?? '', bonds: ch.bonds ?? '',
          flaws: ch.flaws ?? '', backstory: ch.backstory ?? '', notes: ch.notes ?? '',
          inspiration: ch.inspiration ?? 0, avatar_url: ch.avatar_url ?? '', portrait_url: ch.portrait_url ?? '',
          rollTemplates: parseJsonField(ch.roll_templates),
        });
        fresh.skillProfs = parseJsonField(ch.skill_proficiencies).map(skillEnToId);
        fresh.skillExps = parseJsonField(ch.skill_expertises).map(skillEnToId);
        fresh.equipment = parseJsonField(ch.equipment);
        fresh.features = parseJsonField(ch.features);
        fresh.weapons = parseJsonField(ch.weapons);
        fresh.conditions = parseJsonField(ch.conditions);
        const known = parseJsonField(ch.spells_known);
        const cantrips = DND.CANTRIPS[fresh.char_class] || [];
        fresh.cantrips = known.filter(function (s) { return cantrips.includes(s); });
        fresh.spellsKnown = known.filter(function (s) { return !cantrips.includes(s); });
        fresh.preparedSpells = parseJsonField(ch.prepared_spells);
        state.char = fresh;
        state.autoHp = false;
        render();
      } catch (err) {
        alert('Błąd importu JSON: ' + err.message);
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  }

  function rollAbilities() {
    DND.ABILITIES.forEach(function (a) {
      const rolls = Array.from({ length: 4 }, function () { return Math.floor(Math.random() * 6) + 1; }).sort(function (x, y) { return x - y; });
      state.char[a] = rolls[1] + rolls[2] + rolls[3];
    });
  }

  function applyStandardArray() {
    [15, 14, 13, 12, 10, 8].forEach(function (v, i) { state.char[DND.ABILITIES[i]] = v; });
  }

  function render() {
    updateDerived();
    document.getElementById('tabNav').innerHTML = TABS.map(function (t) {
      return '<button type="button" class="' + (t.id === state.activeTab ? 'active' : '') + '" data-tab="' + t.id + '">' + t.label + '</button>';
    }).join('');
    document.getElementById('tabPanels').innerHTML = TABS.map(function (t) {
      return '<div class="tab-panel' + (t.id === state.activeTab ? ' active' : '') + '" id="panel-' + t.id + '">' + panelRenderers[t.id]() + '</div>';
    }).join('');
    bindEvents();
  }

  function bindEvents() {
    document.querySelectorAll('#tabNav button').forEach(function (btn) {
      btn.onclick = function () { syncFromForm(); state.activeTab = btn.dataset.tab; render(); };
    });
    document.querySelectorAll('[data-method]').forEach(function (btn) {
      btn.onclick = function () {
        state.abilityMethod = btn.dataset.method;
        if (btn.dataset.method === 'standard') applyStandardArray();
        if (btn.dataset.method === 'roll') rollAbilities();
        render();
      };
    });
    const raceEl = g('f-race');
    if (raceEl) raceEl.onchange = function () { syncFromForm(); applyRaceLanguages(); render(); };
    const classEl = g('f-class');
    if (classEl) classEl.onchange = function () { syncFromForm(); applyClassDefaults(); render(); };
    const bgEl = g('f-background');
    if (bgEl) bgEl.onchange = function () { syncFromForm(); applyBackgroundSkills(); render(); };
    document.querySelectorAll('input[data-type="exp"]').forEach(function (el) {
      el.onchange = function () {
        if (el.checked) {
          const prof = document.querySelector('input[data-skill="' + el.dataset.skill + '"][data-type="prof"]');
          if (prof) prof.checked = true;
        }
        syncFromForm(); render();
      };
    });
    document.querySelectorAll('input[data-type="prof"]').forEach(function (el) {
      el.onchange = function () {
        if (!el.checked) {
          const exp = document.querySelector('input[data-skill="' + el.dataset.skill + '"][data-type="exp"]');
          if (exp) exp.checked = false;
        }
        syncFromForm(); render();
      };
    });
  }

  document.getElementById('btnExport').addEventListener('click', exportJSON);
  document.getElementById('importFile').addEventListener('change', importJSON);

  render();
})();
