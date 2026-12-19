/* Herbalism roller. Rules and tables from docs/RulesCharacter/herbalism.md */
var HerbalismRoller = (function () {
  var DOSE_SIDES = 4;
  var ROLL_SIDES = 100;
  var GOBLIN_MONTHS = [8, 9, 10, 11];
  var MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  var NOTE_DOUBLE = 'Find 2x the rolled amount';
  var NOTE_GOBLIN = 'Find 2x rolled amount from Aug-Nov, otherwise reroll';
  var NOTE_ONE_DOSE = 'Only one dose found';

  // Entry: [low, high, name, rule, note]. Rules: 'common', 'double', 'oneDose', 'goblin'.
  function e(lo, hi, name, rule, note) {
    return { lo: lo, hi: hi, name: name, rule: rule || null, note: note || '' };
  }

  var COMMON_TABLE = [
    e(1, 10, "Desna's Gift", 'double', NOTE_DOUBLE),
    e(11, 15, 'Draaf', 'double', NOTE_DOUBLE),
    e(16, 24, 'Exspiravit'),
    e(25, 33, 'Ginseng'),
    e(34, 43, 'Halfling thistle'),
    e(44, 49, 'Hightop bloom'),
    e(50, 55, 'Iraster'),
    e(56, 64, 'Lavender'),
    e(65, 69, 'Mandrake root'),
    e(70, 74, 'Mellowroot'),
    e(75, 83, 'Milkweed seeds'),
    e(84, 85, 'Purple pipeweed'),
    e(86, 89, 'Sycamore petals'),
    e(91, 92, 'Waxworm'),
    e(93, 96, 'White baneberry'),
    e(97, 100, 'Wild Sageroot')
  ];

  var TERRAINS = [
    { id: 'arctic', name: 'Arctic', dc: 20, table: [
      e(1, 15, 'Ceran'), e(16, 30, 'Colewort'), e(31, 45, 'Guardseye'),
      e(46, 55, 'Halcyon crocus'), e(56, 65, 'Jojopo'), e(66, 70, 'Laumspur'),
      e(67, 67, 'Oilosse', 'oneDose', NOTE_ONE_DOSE),
      e(68, 100, 'Common Ingredient', 'common')
    ] },
    { id: 'coastal', name: 'Coastal', dc: 15, table: [
      e(1, 6, 'Colewort'), e(7, 12, 'Dahkra'),
      e(13, 18, 'Goblin rogue', 'goblin', NOTE_GOBLIN),
      e(19, 24, 'Goldbark bulb'), e(25, 30, 'Gylvir'), e(31, 36, 'Harrada tree'),
      e(37, 42, 'Hyancinth nectar'), e(43, 48, 'Laumspur'),
      e(49, 54, 'Sakrash tree', 'double', NOTE_DOUBLE),
      e(55, 60, 'Terrap bush'), e(61, 66, 'Yewclaw'), COMMON_ROW_AT(67, 100)
    ] },
    { id: 'desert', name: 'Desert', dc: 20, table: [
      e(1, 22, 'Aloe vera'), e(23, 44, 'Entriste'), e(45, 66, 'Pesh'),
      e(67, 88, 'Sun pepper'), COMMON_ROW_AT(89, 100)
    ] },
    { id: 'forest', name: 'Forest', dc: 15, table: [
      e(1, 5, 'Bramble hold'), e(6, 10, "Bride's Veil"), e(11, 15, 'Dahkra'),
      e(16, 20, 'Faerie wings'), e(21, 25, 'Flayleaf'),
      e(26, 30, 'Goblin rogue', 'goblin', NOTE_GOBLIN),
      e(31, 35, 'Goldbark bulb'), e(36, 40, 'Harrada tree'),
      e(41, 45, 'Pollencloud Berries'),
      e(46, 50, 'Sakrash', 'double', NOTE_DOUBLE),
      e(51, 55, 'Sparkleberry'), e(56, 60, 'Specterflower'), e(61, 65, 'Terrap'),
      e(66, 70, 'Torchstalk'), e(71, 75, 'Willowshade'), e(76, 80, 'Yewclaw'),
      COMMON_ROW_AT(81, 100)
    ] },
    { id: 'grasslands', name: 'Grasslands', dc: 15, table: [
      e(1, 7, 'Aloe vera'), e(8, 14, 'Devilweed', 'double', NOTE_DOUBLE),
      e(15, 21, 'Entriste'), e(22, 28, 'Featherfew'),
      e(29, 35, 'Goblin rogue', 'goblin', NOTE_GOBLIN),
      e(36, 42, 'Goldbark bulb'), e(43, 49, 'Kaitlin\u2019s Weed'),
      e(50, 56, 'Laumspur'), e(58, 60, 'Pesh'), e(61, 67, 'Pollencloud Berries'),
      e(68, 74, 'Sparkleberry'), e(75, 81, 'Sun pepper'), e(82, 88, 'Terrap'),
      COMMON_ROW_AT(89, 100)
    ] },
    { id: 'jungle', name: 'Jungle', dc: 15, table: [
      e(1, 5, 'Bramble hold'), e(6, 10, 'Faranir tree'), e(11, 15, 'Flayleaf'),
      e(16, 20, 'Goldbark bulb'), e(21, 25, 'Harrada tree'), e(26, 30, 'Jinab'),
      e(31, 35, 'Mallow'), e(36, 40, 'Masthin'), e(41, 45, 'Pollencloud Berries'),
      e(46, 50, 'Ripplebark'), e(51, 55, 'Sparkleberry'),
      e(56, 60, 'Sakrash', 'double', NOTE_DOUBLE),
      e(61, 65, 'Specterflower'), e(66, 70, 'Torchstalk'), e(71, 75, 'Sun pepper'),
      e(76, 80, 'Yewclaw'), COMMON_ROW_AT(81, 100)
    ] },
    { id: 'mountain', name: 'Mountain', dc: 15, table: [
      e(1, 15, 'Ceran'), e(16, 25, 'Darkberry'), e(26, 40, 'Guardseye'),
      e(41, 55, 'Halcyon crocus'), e(56, 65, 'Laumspur'), e(66, 75, 'Troll Poppy'),
      e(76, 85, 'Willowshade'), COMMON_ROW_AT(81, 100)
    ] },
    { id: 'swamp', name: 'Swamp', dc: 15, table: [
      e(1, 6, 'Blightshroom'), e(7, 12, 'Dahkra'), e(13, 18, 'Flayleaf'),
      e(19, 24, 'Goblin rogue', 'goblin', NOTE_GOBLIN),
      e(25, 30, 'Goldbark bulb'), e(31, 36, 'Harrada tree'),
      e(37, 42, 'Hyancinth Nectar'), e(43, 48, 'Musk Muddle'),
      e(49, 54, 'Nightshade Berries'), e(55, 60, 'Pollencloud Berries'),
      e(61, 66, 'Sakrash', 'double', NOTE_DOUBLE), e(67, 72, 'Terrap'),
      e(73, 78, 'Willowshade'), e(79, 84, 'Yewclaw'), COMMON_ROW_AT(85, 100)
    ] },
    { id: 'underdark', name: 'Underdark', dc: 15, table: [
      e(1, 23, 'Aloe vera'), e(24, 46, 'Blue Toadshade'), e(47, 79, 'Darkberry'),
      e(80, 92, 'Torchstalk'), COMMON_ROW_AT(93, 100)
    ] }
  ];

  // Terrain tables reference the Common Ingredient row by its range, so build it per range.
  function COMMON_ROW_AT(lo, hi) {
    return e(lo, hi, 'Common Ingredient', 'common');
  }

  // Narrowest matching range wins, so overlapping source ranges (e.g. Arctic 67 Oilosse) resolve sensibly.
  function findEntry(table, roll) {
    var best = null;
    table.forEach(function (entry) {
      if (roll >= entry.lo && roll <= entry.hi &&
          (!best || entry.hi - entry.lo < best.hi - best.lo)) {
        best = entry;
      }
    });
    return best;
  }

  function rollDie(sides, rng) {
    return Math.floor(rng() * sides) + 1;
  }

  function isGoblinSeason(month) {
    return GOBLIN_MONTHS.indexOf(month) !== -1;
  }

  // Rolls d100 on a table, rerolling Goblin rogue outside its season.
  function rollTable(table, label, rng, month, steps) {
    for (;;) {
      var roll = rollDie(ROLL_SIDES, rng);
      var entry = findEntry(table, roll);
      if (!entry) {
        steps.push(label + ': d100 ' + roll + ' matches no entry in the table (gap in source table).');
        return { roll: roll, entry: null };
      }
      if (entry.rule === 'goblin' && !isGoblinSeason(month)) {
        steps.push(label + ': d100 ' + roll + ' is Goblin rogue, out of season (not Aug-Nov), rerolling.');
        continue;
      }
      steps.push(label + ': d100 ' + roll + ' \u2192 ' + entry.name + '.');
      return { roll: roll, entry: entry };
    }
  }

  function forage(terrain, options) {
    var rng = options.rng || Math.random;
    var month = options.month === undefined ? 1 : options.month;
    if (!Number.isInteger(month) || month < 1 || month > 12) {
      throw new RangeError('Month must be an integer from 1 to 12.');
    }
    var steps = [];
    var base = { terrain: terrain.name, month: month, dc: terrain.dc, steps: steps };

    var baseDoses = rollDie(DOSE_SIDES, rng);
    steps.push('1d4 doses: ' + baseDoses + '.');

    var terrainPick = rollTable(terrain.table, terrain.name, rng, month, steps);
    if (!terrainPick.entry) {
      return Object.assign(base, { result: null, error: steps[steps.length - 1] });
    }

    var found = terrainPick.entry;
    var ingredient = found;
    var commonPick = null;
    if (found.rule === 'common') {
      steps.push('Common Ingredient: rolling again on the Common Ingredients table.');
      commonPick = rollTable(COMMON_TABLE, 'Common Ingredients', rng, month, steps);
      if (!commonPick.entry) {
        return Object.assign(base, { result: null, error: steps[steps.length - 1] });
      }
      ingredient = commonPick.entry;
    }

    var doses = baseDoses;
    if (ingredient.rule === 'oneDose') {
      doses = 1;
      steps.push(ingredient.name + ': only one dose found, so doses = 1.');
    } else if (ingredient.rule === 'double' || ingredient.rule === 'goblin') {
      doses = baseDoses * 2;
      steps.push(ingredient.name + ': 2x rolled amount, so doses = ' + baseDoses + ' \u00d7 2 = ' + doses + '.');
    } else {
      steps.push('Doses: ' + doses + '.');
    }

    return Object.assign(base, {
      result: {
        ingredient: ingredient.name,
        note: ingredient.note,
        doses: doses,
        baseDoses: baseDoses,
        terrainRoll: terrainPick.roll,
        terrainEntry: found.name,
        viaCommon: commonPick ? commonPick.roll : null
      }
    });
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function renderResult(outcome, index) {
    var card = el('article', 'herb-card herb-result');
    card.appendChild(el('p', 'herb-result-meta', 'Roll ' + index + ' \u2022 ' + outcome.terrain + ' \u2022 ' + MONTHS[outcome.month - 1] + ' \u2022 DC ' + outcome.dc));

    var r = outcome.result;
    if (!r) {
      card.appendChild(el('h3', null, 'No ingredient found'));
      if (outcome.error) card.appendChild(el('p', 'herb-rule', outcome.error));
    } else {
      card.appendChild(el('h3', null, r.ingredient));
      card.appendChild(el('p', 'herb-doses', 'Doses: ' + r.doses));
      var detail = 'd100 ' + r.terrainRoll + ' on ' + outcome.terrain + ' \u2192 ' + r.terrainEntry;
      if (r.viaCommon !== null) detail += ' \u2192 Common Ingredients d100 ' + r.viaCommon;
      card.appendChild(el('p', 'herb-roll', detail));
      if (r.note) card.appendChild(el('p', 'herb-rule', r.note));
    }

    var details = el('details', 'herb-breakdown');
    details.open = true;
    details.appendChild(el('summary', null, 'Roll breakdown'));
    var list = el('ol', 'herb-steps');
    outcome.steps.forEach(function (step) { list.appendChild(el('li', null, step)); });
    details.appendChild(list);
    card.appendChild(details);
    return card;
  }

  function init() {
    var terrainOptions = document.getElementById('herb-terrain');
    var monthInput = document.getElementById('herb-month');
    var monthName = document.getElementById('herb-month-name');
    var seasonEl = document.getElementById('herb-season');
    var dcEl = document.getElementById('herb-dc');
    var button = document.getElementById('herb-roll');
    var form = document.getElementById('herb-form');
    var results = document.getElementById('herb-results');
    var rollCount = 0;

    TERRAINS.forEach(function (t, index) {
      var label = el('label');
      var input = el('input');
      input.type = 'radio';
      input.name = 'terrain';
      input.value = t.id;
      input.checked = index === 0;
      label.appendChild(input);
      label.appendChild(document.createTextNode(t.name));
      terrainOptions.appendChild(label);
    });

    function selectedTerrain() {
      var selected = form.querySelector('input[name="terrain"]:checked').value;
      return TERRAINS.filter(function (t) { return t.id === selected; })[0];
    }

    function updateDc() {
      var t = selectedTerrain();
      dcEl.textContent = 'Foraging DC ' + t.dc + (t.dc === 20 ? ' (arctic and desert)' : '');
    }

    function updateMonth() {
      var month = Number(monthInput.value);
      var name = MONTHS[month - 1];
      var inSeason = isGoblinSeason(month);
      monthName.textContent = name;
      monthInput.setAttribute('aria-valuetext', name);
      seasonEl.textContent = 'Goblin rogue is ' + (inSeason ? 'in season' : 'out of season') + '.';
      seasonEl.className = 'herb-season ' + (inSeason ? 'herb-season-in' : 'herb-season-out');
    }

    terrainOptions.addEventListener('change', updateDc);
    monthInput.addEventListener('input', updateMonth);
    updateDc();
    updateMonth();

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      rollCount += 1;
      var outcome = forage(selectedTerrain(), { month: Number(monthInput.value) });
      results.insertBefore(renderResult(outcome, rollCount), results.firstChild);
      button.textContent = 'Roll again';
    });
  }

  if (typeof document !== 'undefined' && document.getElementById('herb-form')) {
    init();
  }

  return { TERRAINS: TERRAINS, forage: forage, findEntry: findEntry };
})();
