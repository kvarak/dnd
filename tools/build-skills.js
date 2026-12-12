#!/usr/bin/env node

/**
 * Generates _data/skills.json from _data/skills.toml and _data/skills-combat.json from _data/skills-combat.toml.
 * The two datasets are independent of each other.
 *
 * - Every skill is one flat entry. Its ID is a slug of its name (Acrobatics -> acrobatics).
 * - Skills are emitted in alphabetical order, so the listing does not depend on the TOML order.
 * - prerequisites (names) become IDs. Any one prerequisite satisfies the skill (OR).
 * - A skill without prerequisites takes its category from the TOML; the others inherit it from their first prerequisite.
 * - A category may name a [[subCategory]] instead, which places the skill under that heading inside its parent category.
 * - A reduced_by entry naming a category becomes reduced_by_category (the discount applies to every skill in it).
 * - grants_free lists, on each reducer, the cost-1 skills that its reduction makes free.
 * - synergy on a skill lists the skills it gives synergy to; each of those gets synergy_from naming it.
 * - Fails on duplicate names or IDs, unknown prerequisites, reduced_by or synergy targets, unknown categories, and prerequisite cycles.
 *
 * The output is generated: edit skills.toml instead. Run via `make skills-data`.
 */

const fs = require('fs');
const path = require('path');
const { parse } = require('smol-toml');
const sanitizeHtml = require('sanitize-html');

const ROOT = path.join(__dirname, '..');
// Each source is built on its own into its own output. The two lists never reference each other.
const DATASETS = [
  { source: path.join(ROOT, '_data', 'skills.toml'), output: path.join(ROOT, '_data', 'skills.json') },
  { source: path.join(ROOT, '_data', 'skills-combat.toml'), output: path.join(ROOT, '_data', 'skills-combat.json') },
];

// Descriptions are authored Markdown. Render to HTML here, once, and sanitize,
// so the browser only inserts trusted markup and never parses Markdown itself.
const SAFE_HTML = {
  allowedTags: ['p', 'br', 'strong', 'em', 'b', 'i', 'ul', 'ol', 'li', 'a', 'h4', 'h5', 'h6', 'blockquote', 'code'],
  allowedAttributes: { a: ['href', 'title'] },
  allowedSchemes: ['http', 'https', 'mailto'],
};

// marked is ESM-only, so it is loaded with a dynamic import in main().
let marked;

function renderMarkdown(source) {
  const text = String(source || '').trim();
  if (!text) return '';
  return sanitizeHtml(marked.parse(text, { async: false }), SAFE_HTML);
}


function slugify(name) {
  return name
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Returns a description of the first prerequisite cycle, or null.
function findCycle(entries) {
  const state = new Map();
  const visit = (name, path) => {
    if (state.get(name) === 'done') return null;
    if (state.get(name) === 'active') return [...path, name].join(' -> ');
    state.set(name, 'active');
    for (const prerequisite of entries.get(name).prerequisites) {
      const found = visit(prerequisite, [...path, name]);
      if (found) return found;
    }
    state.set(name, 'done');
    return null;
  };
  for (const name of entries.keys()) {
    const found = visit(name, []);
    if (found) return found;
  }
  return null;
}

// Parsed TOML has no positions, but [[skill]] tables keep their file order, so the Nth header is the Nth skill.
function skillHeaderLines(source) {
  return source.split('\n').flatMap((text, i) => (/^\s*\[\[skill\]\]/.test(text) ? [i + 1] : []));
}

function build(data, errors, headerLines) {
  const at = (node) => {
    const line = headerLines[(data.skill || []).indexOf(node)];
    return line ? ` (line ${line})` : '';
  };
  const categories = (data.category || []).map((c) => ({
    name: c.name,
    description: c.description || '',
    html: renderMarkdown(c.description),
  }));
  const categoryNames = new Set(categories.map((c) => c.name));

  const subCategories = (data.subCategory || []).map((s) => ({
    name: String(s.name || '').trim(),
    category: s.category,
    description: s.description || '',
    html: renderMarkdown(s.description),
  }));
  const subCategoryParents = new Map();
  for (const sub of subCategories) {
    if (!categoryNames.has(sub.category)) errors.push(`Unknown category "${sub.category}" on subCategory "${sub.name}"`);
    if (categoryNames.has(sub.name) || subCategoryParents.has(sub.name)) errors.push(`Duplicate subCategory "${sub.name}"`);
    subCategoryParents.set(sub.name, sub.category);
  }

  const nodes = new Map();
  for (const node of data.skill || []) {
    const name = String(node.name || '').trim();
    if (!name) {
      errors.push(`Skill without a name${at(node)}`);
      continue;
    }
    if (nodes.has(name)) errors.push(`Duplicate skill "${name}"${at(node)}`);
    nodes.set(name, node);
  }

  const ids = new Map();
  const takenIds = new Set();
  for (const name of nodes.keys()) {
    const id = slugify(name);
    if (takenIds.has(id)) errors.push(`Duplicate id "${id}" generated for "${name}"${at(nodes.get(name))}`);
    takenIds.add(id);
    ids.set(name, id);
  }

  const isKnown = (ref, owner, field) => {
    if (nodes.has(ref)) return true;
    errors.push(`Unknown ${field} "${ref}" on "${owner}"${at(nodes.get(owner))}`);
    return false;
  };

  const entries = new Map();
  for (const [name, node] of nodes) {
    const prerequisites = (node.prerequisites || [])
      .map((ref) => String(ref).trim())
      .filter((ref) => isKnown(ref, name, 'prerequisite'));
    if (prerequisites.length && node.category !== undefined) {
      errors.push(`"${name}" has prerequisites, so it takes its category from them; remove its category${at(node)}`);
    }
    const isSubCategory = subCategoryParents.has(node.category);
    if (!prerequisites.length && !categoryNames.has(node.category) && !isSubCategory) {
      errors.push(`Unknown category "${node.category}" on "${name}"${at(node)}`);
    }
    const root = !prerequisites.length;
    const category = !root ? null : isSubCategory ? subCategoryParents.get(node.category) : node.category;
    const subcategory = root && isSubCategory ? node.category : null;

    const reducedBy = [];
    const reducedByCategory = [];
    for (const ref of node.reduced_by || []) {
      if (!nodes.has(ref) && categoryNames.has(ref)) reducedByCategory.push(ref);
      else if (isKnown(ref, name, 'reduced_by target')) reducedBy.push(ref);
    }
    const synergy = (node.synergy || []).filter((ref) => isKnown(ref, name, 'synergy target'));

    entries.set(name, {
      name,
      category,
      subcategory,
      cost: node.cost ?? 1,
      tags: node.tags || [],
      prerequisites,
      reducedBy,
      reducedByCategory,
      synergy,
      description: node.description || '',
    });
  }

  const cycle = findCycle(entries);
  if (cycle) {
    errors.push(`Prerequisite cycle: ${cycle}`);
    return { categories, subCategories, skills: [] };
  }

  // Skills with prerequisites inherit their category and subcategory from the first prerequisite chain.
  const inherit = (name) => {
    const entry = entries.get(name);
    if (entry.category || !entry.prerequisites.length) return entry;
    const parent = inherit(entry.prerequisites[0]);
    entry.category = parent.category;
    entry.subcategory = parent.subcategory;
    return entry;
  };
  for (const name of entries.keys()) inherit(name);

  // Inverts "source lists targets" into "target lists sources", so each skill knows who points at it.
  const pointedAtBy = (links) => {
    const out = new Map([...entries.keys()].map((name) => [name, []]));
    for (const [source, targets] of links) {
      for (const target of targets) out.get(target).push(source);
    }
    return out;
  };
  // A reduction takes a cost of 1 to 0, so the reduced skill is free for anyone holding the reducer.
  const grantsFree = pointedAtBy([...entries.values()].filter((e) => e.cost <= 1).map((e) => [e.name, e.reducedBy]));
  const synergyFrom = pointedAtBy([...entries.values()].map((e) => [e.name, e.synergy]));

  const byName = (a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });

  const skills = [...entries.values()].sort(byName).map((e) => ({
    id: ids.get(e.name),
    name: e.name,
    category: e.category,
    subcategory: e.subcategory,
    cost: e.cost,
    tags: e.tags,
    prerequisites: e.prerequisites.map((ref) => ids.get(ref)),
    reduced_by: e.reducedBy.map((ref) => ids.get(ref)),
    reduced_by_category: e.reducedByCategory,
    grants_free: grantsFree.get(e.name).map((ref) => ids.get(ref)),
    synergy_from: synergyFrom.get(e.name).map((ref) => ids.get(ref)),
    description: e.description,
    html: renderMarkdown(e.description),
  }));
  return { categories, subCategories, skills };
}

function buildDataset({ source: sourcePath, output: outputPath }) {
  const source = fs.readFileSync(sourcePath, 'utf8');
  const errors = [];
  const output = build(parse(source), errors, skillHeaderLines(source));
  if (errors.length) {
    for (const e of errors) console.error(`error: ${e}`);
    return false;
  }

  fs.writeFileSync(outputPath, JSON.stringify(output, null, 2) + '\n', 'utf8');
  console.log(`Wrote ${output.skills.length} skills to _data/${path.basename(outputPath)}`);
  return true;
}

async function main() {
  ({ marked } = await import('marked'));
  const results = DATASETS.map(buildDataset);
  if (results.includes(false)) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
