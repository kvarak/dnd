---
title: "Skills"
layout: skills
skills_app: true
extra_css: skills.css
---

# Skills

A skill represents a specific knowledge and an individual’s level of proficiency in a skill demonstrates a focus on that aspect.

##### When do I get skills?
You will get skill points to select skills during character creation, as well as when you level up.
- During character creation, while generating your background, you will get skills appropriate for the events in your life. If you get less than 3 skills (4 for humans), you can select additional skills so that you have 3. Additionally you always gain the appropriate Culture skill (unless living as a hermit or similar). Skills found in Background Skills are only available at this time.
- Each class receives a number of skill points for which to buy skills from a list of class skills.
- Each time you level up, you gain 1 skill point, which you can use to buy any skill.
- In addition, classes may have class features that grant skills or skill points.

##### Spending skill points
Unless otherwise noted, each skill costs 1 skill point. To buy a skill you must know the skill right above it in the “skill tree”. You can save skill points, and are allowed to spend them at a later time, after finishing a long rest. Additionally you can spend skill points the following ways.
- **Ability Score Increase**. You can spend 2 skill points to increase an ability score by 1. You can only choose this option a number of times equal to half your character level.
- **Improved Proficiency**. If you have Expertise with a skill, you can spend 2 skill points to gain +1 to all checks with that skill. You can improve it even further, increasing the cost by 1 point each time you buy this.

##### Terms
- **Background**. These skills are only available during character creation and are tied to your character's background.
- **Expertise**. You have advantage on checks using this proficiency.
- **Expertise (Ability X, Ability Y)**. You have advantage, but one of the dice uses ability modifier X and the other ability modifier Y.
- **Group**. This is a group of skills. When learning this, select one of the skills in the description instead. You can learn this multiple times, each time selecting a different subskill.
- **Synergy (X)**. If you have proficiency with skill X, gain advantage when using that skill.
- **Trait**. A trait is a binary skill; either you can do it or not. A roll is not required in most cases.
- **Untrained**. Unless a trait or a specialized activity, this skill can normally be attempted without having proficiency.


## Skill list
<div id="skills-app" class="skills-app" data-src="{{ site.baseurl }}/assets/data/skills.json">
<div class="skills-filter-group" role="search">
<label for="skills-search" class="skills-filter-label">Search skills and descriptions</label>
<input id="skills-search" type="search" class="form-control" placeholder="For example: Acrobatics or climb" autocomplete="off">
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
