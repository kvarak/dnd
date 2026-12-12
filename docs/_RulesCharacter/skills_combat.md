---
title: "Skills - combat"
layout: skills
skills_app: true
extra_css: skills.css
---

# Combat skills
Traits and skills that increase the efficacy and efficiency in combat. Whenever a skill refers to a save, the DC is calculated as 8 + your proficiency bonus + the attribute you use for the weapon.

##### When do I get combat skills?
You will get skill points to spend on combat skills mostly from you character choice.
- Each class receives a set number of skills at 1st level.
- When leveling up, classes get skill points to spend at different class levels. Some classes and archetypes may have class features that grant skills or skill points.
- In addition, during character creation, you might gain access to one or more skills.

##### Spending skill points
Unless otherwise noted, each skill costs 1 skill point. To buy a skill you must know the skill right above it in the “skill tree”. You can save skill points, and are allowed to spend them at a later time, after finishing a long rest.

##### Terms
- **Expertise**. You have advantage on checks using this skill.
- **Melee**. Melee weapons are used to attack targets within 5 ft.

## Combat skill list
<div id="skills-app" class="skills-app" data-compact data-src="{{ site.baseurl }}/assets/data/skills-combat.json">
<div class="skills-filter-group" role="search">
<label for="skills-search" class="skills-filter-label">Search skills and descriptions</label>
<input id="skills-search" type="search" class="form-control" placeholder="For example: Axe or Dhampir" autocomplete="off">
</div>
<div class="skills-filter-group">
<span id="skills-category-label" class="skills-filter-label">Category</span>
<div class="skills-chips" role="group" aria-labelledby="skills-category-label" data-chips="categories"></div>
</div>
<div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
<p class="mb-0" aria-live="polite" data-skills-count></p>
<div class="skills-toolbar">
<button type="button" class="btn btn-sm btn-outline-secondary" data-skills-expand>Open all</button>
<button type="button" class="btn btn-sm btn-outline-secondary" data-skills-collapse>Close all</button>
<button type="button" class="btn btn-sm btn-outline-secondary" data-skills-clear hidden>Clear filters</button>
</div>
</div>
<p class="skills-status" role="status" data-skills-status>Loading skills…</p>
<noscript><p>The skill list needs JavaScript to be enabled.</p></noscript>
<div class="skills-layout">
<div data-skills-list></div>
<aside id="skills-panel" class="skills-panel" aria-label="Selected skill" data-skills-panel>
<div data-skills-panel-body></div>
</aside>
</div>
</div>
