(function () {
  'use strict';

  var root = document.getElementById('skills-app');
  if (!root) return;

  var listEl = root.querySelector('[data-skills-list]');
  var statusEl = root.querySelector('[data-skills-status]');
  var countEl = root.querySelector('[data-skills-count]');
  var searchEl = root.querySelector('#skills-search');
  var clearEl = root.querySelector('[data-skills-clear]');
  var categoryChipsEl = root.querySelector('[data-chips="categories"]');
  var panelEl = root.querySelector('[data-skills-panel]');
  var panelBodyEl = root.querySelector('[data-skills-panel-body]');
  // Compact pages hide tag pills and the breadcrumb trail.
  var compact = root.hasAttribute('data-compact');

  // The selected category, or null. Selecting it again clears it.
  var state = { query: '', category: null };
  var model = { groups: [], byId: {}, childrenOf: {}, instances: [], total: 0 };
  var selectedId = null;
  var PINS_KEY = 'skills-pins';
  var pinnedIds = [];
  var PIN_ICON = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><line x1="12" y1="17" x2="12" y2="22"/><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"/></svg>';
  var COPY_ICON = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="8" y="8" width="14" height="14" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>';

  function slug(text) {
    return String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }

  function h(tag, attrs, children) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (key) {
      var value = attrs[key];
      if (value === false || value === null || value === undefined) return;
      if (key === 'text') node.textContent = value;
      else if (key === 'html') node.innerHTML = value; // sanitized at build time by tools/build-skills.js
      else if (value === true) node.setAttribute(key, '');
      else node.setAttribute(key, value);
    });
    (children || []).forEach(function (child) {
      if (child) node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
    });
    return node;
  }

  function plainText(html) {
    var box = document.createElement('div');
    box.innerHTML = html || '';
    return box.textContent || '';
  }

  // Each skill is one record. Its children are the skills that list it as a prerequisite, so a
  // skill with several parents appears under each of them. Every placement is an instance with
  // its own depth, parent and open state, inheriting the shared data from the skill.
  function registerNodes(nodes) {
    nodes.forEach(function (node) {
      node.instances = [];
      node.haystack = (node.name + ' ' + plainText(node.html)).toLowerCase();
      model.byId[node.id] = node;
    });
    nodes.forEach(function (node) {
      node.prerequisites.forEach(function (parentId) {
        model.childrenOf[parentId] = (model.childrenOf[parentId] || []).concat([node]);
      });
    });
  }

  // Cost and free-skill notes for a skill. Shared by the card and the copied text so they never disagree.
  // ids are linked on the card and named in the copied text.
  function reductionNotes(node) {
    var notes = [];
    // A cost 1 skill reduced by 1 costs nothing, so the reducer makes it free rather than cheaper.
    var free = node.cost <= 1;
    if (node.reduced_by.length) {
      notes.push({ lead: free ? 'Free if you have ' : 'Cost reduced by 1 if you have ', ids: node.reduced_by, tail: free ? '.' : '' });
    }
    if (node.reduced_by_category.length) {
      notes.push({ lead: (free ? 'Free for any ' : 'Cost reduced by 1 for any ') + node.reduced_by_category.join(', ') + ' skill.', ids: [], tail: '' });
    }
    if (node.grants_free.length) {
      var pronoun = node.grants_free.length > 1 ? 'them' : 'it';
      notes.push({ lead: 'If you have this skill, you get ', ids: node.grants_free, tail: ' for free (provided you have the prerequisites for ' + pronoun + ').' });
    }
    if (node.synergy_from.length) {
      notes.push({ lead: 'Synergy with ', ids: node.synergy_from, tail: '.' });
    }
    return notes;
  }

  function namesOf(ids) {
    return ids.map(function (id) { return model.byId[id] ? model.byId[id].name : id; });
  }

  function instantiate(entries, depth, parentSkill, rankNode) {
    return entries.map(function (base) {
      var inst = Object.create(base);
      inst.depth = depth;
      inst.parentSkill = parentSkill;
      inst.rankNode = rankNode || null;
      inst.category = parentSkill ? parentSkill.category : base.category;
      inst.children = instantiateChildren(inst, depth + 1);
      base.instances.push(inst);
      model.instances.push(inst);
      return inst;
    });
  }

  function rankOf(base) {
    for (var i = 0; i < base.tags.length; i++) {
      var match = /^Rank (\d+)$/.exec(base.tags[i]);
      if (match) return Number(match[1]);
    }
    return null;
  }

  // Children tagged "Rank N" are grouped under a collapsible rank node, listed after the plain children.
  function instantiateChildren(parent, depth) {
    var plain = [];
    var ranks = {};
    (model.childrenOf[parent.id] || []).forEach(function (base) {
      var rank = rankOf(base);
      if (rank === null) {
        plain.push(base);
      } else {
        ranks[rank] = (ranks[rank] || []).concat([base]);
      }
    });
    var out = instantiate(plain, depth, parent, null);
    Object.keys(ranks).map(Number).sort(function (a, b) { return a - b; }).forEach(function (rank) {
      out.push(rankNode(rank, ranks[rank], depth, parent));
    });
    return out;
  }

  // A rank node is structural only: it has no row, no rules text, no deep link and is always open.
  function rankNode(rank, bases, depth, parent) {
    var node = { isRank: true, expanded: true, name: 'Rank ' + rank, depth: depth, parentSkill: parent, category: parent.category };
    node.children = instantiate(bases, depth + 1, parent, node);
    model.instances.push(node);
    return node;
  }

  function instanceFor(el) {
    return model.instances.filter(function (inst) { return inst.el === el; })[0] || null;
  }

  function badges(node) {
    var out = [];
    if (node.cost !== 1) out.push(h('span', { class: 'badge skill-badge', text: 'Cost ' + node.cost }));
    if (compact) return out;
    node.tags.forEach(function (tag) {
      if (tag === node.category) return; // already implied by the section it sits in
      out.push(h('span', { class: 'badge skill-badge skill-tag', text: tag }));
    });
    return out;
  }

  // Filters decide which rows match; they never open a branch, so the toggle always matches what is shown.
  function syncChildren(node) {
    node.childrenEl.hidden = !node.expanded;
  }

  function setExpanded(node, open) {
    node.expanded = open;
    node.toggle.setAttribute('aria-expanded', String(open));
    node.toggle.setAttribute('aria-label', (open ? 'Collapse ' : 'Expand ') + node.name);
    syncChildren(node);
  }

  var childSeq = 0;

  // Open/close control shared by skills and rank nodes.
  function openToggle(node) {
    childSeq += 1;
    var childId = 'skill-children-' + childSeq;
    node.expanded = false;
    node.toggle = h('button', {
      type: 'button',
      class: 'skill-toggle',
      'aria-expanded': 'false',
      'aria-controls': childId,
      'aria-label': 'Expand ' + node.name
    }, [h('span', { class: 'skill-toggle-icon', 'aria-hidden': 'true' })]);
    node.toggle.addEventListener('click', function () { setExpanded(node, !node.expanded); });
    node.childrenEl = h('div', { id: childId, class: 'skill-children', hidden: true }, node.children.map(renderNode));
    return node.toggle;
  }

  function renderNode(node) {
    return node.isRank ? renderRank(node) : renderSkill(node);
  }

  // Rank nodes have no toggle: they are always open and only show their label.
  function renderRank(node) {
    node.childrenEl = h('div', { class: 'skill-children' }, node.children.map(renderNode));
    node.el = h('div', { class: 'skill skill-rank skill-depth-' + node.depth }, [
      h('div', { class: 'skill-line' }, [
        h('span', { class: 'skill-toggle-spacer', 'aria-hidden': 'true' }),
        h('span', { class: 'skill-rank-label', text: node.name })
      ]),
      node.childrenEl
    ]);
    return node.el;
  }

  function renderSkill(node) {
    var name = h('button', {
      type: 'button',
      class: 'skill-row',
      'aria-pressed': 'false',
      'aria-controls': 'skills-panel'
    }, [h('span', { class: 'skill-name', text: node.name })].concat(badges(node)));
    name.addEventListener('click', function () { select(node.id, true); });
    node.row = name;

    var lead;
    if (node.children.length) {
      lead = openToggle(node);
    } else {
      node.expanded = false;
      lead = h('span', { class: 'skill-toggle-spacer', 'aria-hidden': 'true' });
    }

    node.el = h('div', { id: node.instances[0] === node ? node.id : null, class: 'skill skill-depth-' + node.depth }, [
      h('div', { class: 'skill-line' }, [lead, name]),
      node.childrenEl || null
    ]);
    return node.el;
  }

  function trailParagraph(node) {
    var parts = [h('span', { class: 'skill-panel-category', text: node.category })];
    var ancestors = [];
    for (var p = node.parentSkill; p; p = p.parentSkill) ancestors.unshift(p);
    ancestors.forEach(function (p) {
      parts.push(' → ', h('a', { href: '#' + p.id, text: p.name }));
    });
    return h('p', { class: 'skill-trail' }, parts);
  }

  function renderPanelContent(node) {
    var body = [
      h('div', { class: 'skill-panel-head' }, [
        h('h2', { class: 'skill-panel-title', text: node.name }),
        h('div', { class: 'skill-panel-actions' }, badges(node))
      ])
    ].concat(compact ? [] : node.instances.map(trailParagraph));
    if (node.html) body.push(h('div', { class: 'skill-description', html: node.html }));
    reductionNotes(node).forEach(function (note) {
      body.push(h('p', { class: 'skill-note' }, [note.lead].concat(joinLinks(note.ids), [note.tail])));
    });
    return h('div', { class: 'skill-panel-content' }, body);
  }

  function markSelected() {
    model.instances.forEach(function (inst) {
      if (inst.isRank) return;
      var on = inst.id === selectedId;
      inst.row.classList.toggle('is-selected', on);
      inst.row.setAttribute('aria-pressed', String(on));
    });
  }

  function setHash(hash) {
    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, '', hash || window.location.pathname + window.location.search);
    }
  }

  function savePins() {
    try {
      window.localStorage.setItem(PINS_KEY, JSON.stringify(pinnedIds));
    } catch (err) {
      // Storage may be disabled; pins then last only for this page view.
    }
  }

  function loadPins() {
    try {
      var stored = JSON.parse(window.localStorage.getItem(PINS_KEY) || '[]');
      return Array.isArray(stored) ? stored.filter(function (id) { return model.byId[id]; }) : [];
    } catch (err) {
      return [];
    }
  }

  function isPinned(id) {
    return pinnedIds.indexOf(id) !== -1;
  }

  // One card per panel entry. The active skill sits on top; pinned cards follow, newest pin first.
  function renderCard(node, pinned) {
    var card = renderPanelContent(node);
    card.classList.toggle('is-pinned', pinned);
    card.setAttribute('data-skill-id', node.id);

    var pinButton = h('button', {
      type: 'button',
      class: 'btn btn-sm btn-outline-secondary skills-pin' + (pinned ? ' is-pinned' : ''),
      'aria-pressed': String(pinned),
      title: pinned ? 'Unpin' : 'Pin to the side',
      'aria-label': pinned ? 'Unpin ' + node.name : 'Pin ' + node.name,
      html: PIN_ICON
    });
    var copyButton = h('button', {
      type: 'button',
      class: 'btn btn-sm btn-outline-secondary skills-copy',
      title: 'Copy rules text',
      'aria-label': 'Copy rules text',
      html: COPY_ICON
    });
    var actions = card.querySelector('.skill-panel-actions');
    actions.appendChild(pinButton);
    actions.appendChild(copyButton);

    pinButton.addEventListener('click', function () { togglePin(node.id); });
    copyButton.addEventListener('click', function () { copyCard(copyButton, node, card); });
    if (!pinned) {
      var closeButton = h('button', { type: 'button', class: 'btn btn-sm btn-outline-secondary', text: 'Close', 'aria-label': 'Close ' + node.name });
      actions.appendChild(closeButton);
      closeButton.addEventListener('click', clearSelection);
    }
    return card;
  }

  function renderPanel() {
    var active = selectedId && !isPinned(selectedId) ? model.byId[selectedId] : null;
    var pinned = pinnedIds.slice().reverse().map(function (id) { return model.byId[id]; });

    panelBodyEl.textContent = '';
    if (active) panelBodyEl.appendChild(renderCard(active, false));
    if (pinned.length) {
      var cards = pinned.map(function (node) { return renderCard(node, true); });
      var copyAll = h('button', { type: 'button', class: 'btn btn-sm btn-outline-secondary skills-copy-all', text: 'Copy all pinned' });
      copyAll.addEventListener('click', function () { copyPinned(copyAll, pinned, cards); });
      panelBodyEl.appendChild(h('div', { class: 'skills-pins' }, [h('div', { class: 'skills-pins-bar' }, [copyAll])].concat(cards)));
    }
    if (!active && !pinned.length) {
      panelBodyEl.appendChild(h('p', { class: 'skills-panel-empty', text: 'Select a skill to read its rules.' }));
    }
    // On phones the sheet only shows for the active skill; pins are desktop only.
    root.classList.toggle('has-selection', Boolean(active));
  }

  // Shows the chosen skill in the side panel; the list itself never reflows.
  function select(id, updateHash) {
    var node = model.byId[id];
    if (!node) return;
    selectedId = id;
    markSelected();
    renderPanel();
    if (updateHash) setHash('#' + id);
    if (isPinned(id)) {
      var card = panelBodyEl.querySelector('[data-skill-id="' + id + '"]');
      if (card) card.scrollIntoView({ block: 'nearest' });
    }
  }

  function clearSelection() {
    selectedId = null;
    markSelected();
    renderPanel();
    setHash(null);
  }

  // Pinning moves the active skill into the pinned stack; unpinning removes it.
  function togglePin(id) {
    if (isPinned(id)) {
      pinnedIds.splice(pinnedIds.indexOf(id), 1);
    } else {
      pinnedIds.push(id);
      if (selectedId === id) {
        selectedId = null;
        setHash(null);
      }
    }
    savePins();
    markSelected();
    renderPanel();
  }

  function joinLinks(ids) {
    var out = [];
    ids.forEach(function (id, i) {
      var target = model.byId[id];
      if (i) out.push(', ');
      out.push(h('a', { href: '#' + id, text: target ? target.name : id }));
    });
    return out;
  }

  function renderSubgroup(sub) {
    if (!sub.skills.length) return null;
    var list = h('div', { class: 'skill-category-list' }, sub.skills.map(renderSkill));
    if (sub.name === null) {
      sub.el = list;
      return list;
    }
    var section = h('section', { class: 'skill-subcategory', id: 'subcategory-' + slug(sub.name) }, [
      h('h5', { class: 'skill-subcategory-title', text: sub.name }),
      sub.html ? h('div', { class: 'skill-category-intro', html: sub.html }) : null,
      list
    ]);
    sub.el = section;
    return section;
  }

  function renderGroup(group) {
    var section = h('details', { class: 'skill-category', id: 'category-' + slug(group.category.name), open: true }, [
      h('summary', { class: 'skill-category-summary' }, [
        h('h4', { class: 'skill-category-title', text: group.category.name })
      ]),
      group.category.html ? h('div', { class: 'skill-category-intro', html: group.category.html }) : null
    ].concat(group.subgroups.map(renderSubgroup)));
    group.el = section;
    return section;
  }

  function applyFilters() {
    var query = state.query.trim().toLowerCase();
    var active = Boolean(query || state.category);
    var matchedIds = {};

    function selfMatches(node) {
      if (node.isRank) return false;
      if (query && node.haystack.indexOf(query) === -1) return false;
      return !state.category || node.category === state.category;
    }

    // Returns true if the node or any descendant matches, and sets visibility.
    function evaluate(node) {
      var self = selfMatches(node);
      if (self) matchedIds[node.id] = true;
      var childHit = false;
      node.children.forEach(function (child) {
        if (evaluate(child)) childHit = true;
      });
      var subtreeHit = self || childHit;
      node.el.hidden = active && !subtreeHit;
      return subtreeHit;
    }

    function hideUnless(el, hit) {
      if (el) el.hidden = active && !hit;
    }

    model.groups.forEach(function (group) {
      var groupHit = false;
      group.subgroups.forEach(function (sub) {
        var subHit = sub.skills.map(evaluate).some(Boolean);
        hideUnless(sub.el, subHit);
        if (subHit) groupHit = true;
      });
      hideUnless(group.el, groupHit);
    });

    var matches = Object.keys(matchedIds).length;
    countEl.textContent = matches
      ? 'Showing ' + matches + ' of ' + model.total + ' skills.'
      : 'No skills match these filters. Try clearing one.';
    clearEl.hidden = !active;
    model.instances.forEach(function (inst) {
      if (inst.childrenEl) syncChildren(inst);
    });
  }

  function syncChips() {
    root.querySelectorAll('.skills-chip').forEach(function (chip) {
      var key = chip.getAttribute('data-filter');
      var on = state[key] === chip.textContent;
      chip.classList.toggle('active', on);
      chip.setAttribute('aria-pressed', String(on));
    });
  }

  // Selecting a value replaces the previous one in its group; selecting the active one clears it.
  function selectFilter(key, label) {
    state[key] = state[key] === label ? null : label;
    syncChips();
    applyFilters();
  }

  function buildChips(container, labels, key) {
    labels.forEach(function (label) {
      var button = h('button', {
        type: 'button',
        class: 'btn btn-sm btn-outline-secondary skills-chip',
        'aria-pressed': 'false',
        'data-filter': key,
        text: label
      });
      button.addEventListener('click', function () { selectFilter(key, label); });
      container.appendChild(button);
    });
  }

  function clearFilters() {
    state.query = '';
    state.category = null;
    searchEl.value = '';
    syncChips();
    applyFilters();
  }

  function setAllExpanded(open) {
    model.instances.forEach(function (inst) {
      if (inst.childrenEl && !inst.isRank) setExpanded(inst, open);
    });
  }

  // Plain text for pasting into a VTT: name, metadata lines, then the rules text.
  function panelText(node, card) {
    var lines = [node.name];
    if (node.tags.length) lines.push('Tags: ' + node.tags.join(', '));
    if (node.prerequisites.length) lines.push('Prerequisites: ' + namesOf(node.prerequisites).join(', '));
    reductionNotes(node).forEach(function (note) {
      lines.push(note.lead + namesOf(note.ids).join(', ') + note.tail);
    });
    var description = card.querySelector('.skill-description');
    if (description) lines.push('', (description.innerText || description.textContent || '').trim());
    return lines.join('\n');
  }

  function copyText(text, done) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { copyViaTextarea(text, done); });
      return;
    }
    copyViaTextarea(text, done);
  }

  function copyViaTextarea(text, done) {
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    try {
      if (document.execCommand('copy')) done();
    } catch (err) {
      // Nothing else to try; the button keeps its label.
    }
    document.body.removeChild(area);
  }

  function flashCopied(button, idleTitle) {
    button.classList.add('is-copied');
    button.title = 'Copied';
    window.setTimeout(function () {
      button.classList.remove('is-copied');
      button.title = idleTitle;
    }, 1500);
  }

  function copyCard(button, node, card) {
    copyText(panelText(node, card), function () { flashCopied(button, 'Copy rules text'); });
  }

  function copyPinned(button, nodes, cards) {
    var text = nodes.map(function (node, i) { return panelText(node, cards[i]); }).join('\n\n');
    copyText(text, function () { flashCopied(button, 'Copy all pinned'); });
  }

  // Resolves a hash to an element: exact ID first, then category intro headings.
  function findTarget(hash) {
    var key;
    try {
      key = decodeURIComponent(hash.replace(/^#/, ''));
    } catch (e) {
      return null;
    }
    if (!key) return null;

    var direct = document.getElementById(key);
    if (direct && root.contains(direct)) return direct;

    var headings = root.querySelectorAll('.skill-category-intro h1, .skill-category-intro h2, .skill-category-intro h3, .skill-category-intro h4, .skill-category-intro h5, .skill-category-intro h6');
    for (var i = 0; i < headings.length; i++) {
      if (slug(headings[i].textContent) === slug(key)) return headings[i];
    }
    return null;
  }

  function revealHash() {
    var target = findTarget(window.location.hash);
    if (!target) return;

    if (target.closest('[hidden]')) clearFilters();

    for (var el = target; el && el !== root; el = el.parentElement) {
      if (el.tagName === 'DETAILS') el.open = true;
    }

    var node = target.classList.contains('skill') ? instanceFor(target) : null;
    if (node) {
      for (var parent = node; parent.parentSkill; parent = parent.parentSkill) {
        setExpanded(parent.parentSkill, true);
      }
      select(node.id, false);
      node.row.scrollIntoView({ block: 'center' });
      node.row.focus({ preventScroll: true });
      return;
    }
    target.scrollIntoView({ block: 'start' });
  }

  function init(data) {
    var categories = data.categories || [];
    var subCategories = data.subCategories || [];
    registerNodes(data.skills);
    model.total = data.skills.length;
    model.groups = categories.map(function (category) {
      var roots = data.skills.filter(function (skill) {
        return !skill.prerequisites.length && skill.category === category.name;
      });
      var plain = { name: null, html: '', skills: instantiate(roots.filter(function (s) { return !s.subcategory; }), 0, null) };
      var sections = subCategories.filter(function (sub) {
        return sub.category === category.name;
      }).map(function (sub) {
        var inSub = roots.filter(function (s) { return s.subcategory === sub.name; });
        return { name: sub.name, html: sub.html, skills: instantiate(inSub, 0, null) };
      });
      return { category: category, subgroups: [plain].concat(sections) };
    });

    listEl.textContent = '';
    model.groups.forEach(function (group) {
      var hasSkills = group.subgroups.some(function (sub) { return sub.skills.length; });
      if (hasSkills) listEl.appendChild(renderGroup(group));
    });

    buildChips(categoryChipsEl, categories.map(function (c) { return c.name; }), 'category');

    searchEl.addEventListener('input', function () {
      state.query = searchEl.value;
      applyFilters();
    });
    clearEl.addEventListener('click', clearFilters);
    root.querySelector('[data-skills-expand]').addEventListener('click', function () { setAllExpanded(true); });
    root.querySelector('[data-skills-collapse]').addEventListener('click', function () { setAllExpanded(false); });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && selectedId) clearSelection();
    });

    statusEl.hidden = true;
    pinnedIds = loadPins();
    renderPanel();
    applyFilters();
    revealHash();
    window.addEventListener('hashchange', revealHash);
  }

  fetch(root.getAttribute('data-src'), { cache: 'no-cache' })
    .then(function (response) {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response.json();
    })
    .then(init)
    .catch(function () {
      statusEl.textContent = 'The skill list could not be loaded. Reload the page to try again.';
    });
})();
