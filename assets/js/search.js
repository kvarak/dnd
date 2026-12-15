// Simple search functionality for dnd.rigo.nu
// Following core principle: Reduce complexity (vanilla JS, no dependencies)

(function() {
  'use strict';

let searchData = [];
let spellsLoaded = false;
let equipmentLoaded = false;

// Cache configuration (1 hour expiration)
const CACHE_DURATION = 60 * 60 * 1000; // 1 hour in milliseconds

// Determine base path (works for both /dnd/ dev and root custom domain)
const basePath = window.location.pathname.includes('/dnd/') ? '/dnd' : '';

// Get cached data if fresh
function getCachedData(key) {
  try {
    const cached = localStorage.getItem(key);
    if (!cached) return null;

    const { data, timestamp } = JSON.parse(cached);
    const age = Date.now() - timestamp;

    if (age < CACHE_DURATION) {
      return data;
    }

    // Expired - remove it
    localStorage.removeItem(key);
    return null;
  } catch (e) {
    return null;
  }
}

// Cache data with timestamp
function setCachedData(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify({
      data: data,
      timestamp: Date.now()
    }));
  } catch (e) {
    console.info('Cache storage unavailable');
  }
}

// Update search input placeholder with loading status
function updateSearchStatus() {
  const searchInput = document.getElementById('site-search-input');
  if (!searchInput) return;

  if (!spellsLoaded || !equipmentLoaded) {
    const loadingItems = [];
    if (!spellsLoaded) loadingItems.push('spells');
    if (!equipmentLoaded) loadingItems.push('equipment');
    searchInput.placeholder = `🎲 Loading ${loadingItems.join(' & ')}...`;
  } else {
    searchInput.placeholder = '🔍 Search spells, equipment, skills...';
    searchInput.classList.add('search-ready');
  }
}

// Load search data (collections and data files)
updateSearchStatus(); // Initial status
fetch(`${basePath}/search.json`)
  .then(response => response.json())
  .then(data => {
    searchData = data;
    loadSpells(); // Also load spell data dynamically
    loadEquipment(); // Also load equipment data dynamically
  })
  .catch(error => console.error('Search data load failed:', error));

// Load and parse spell CSV data
function loadSpells() {
  // Check cache first
  const cachedSpells = getCachedData('dnd_spells_v2');
  if (cachedSpells) {
    searchData.push(...cachedSpells);
    spellsLoaded = true;
    console.log('Loaded ' + cachedSpells.length + ' spells from cache');
    updateSearchStatus();
    return;
  }

  // Fetch from Google Sheets
  const spellSheetUrl = 'https://docs.google.com/spreadsheets/d/1Lsmu72Ssq48d7Df2zqYDFUoHsdsOb7K1L_u1FshKJWc/pub?output=csv';

  fetch(spellSheetUrl)
    .then(response => response.text())
    .then(csv => {
      const lines = csv.split('\n');
      const headers = lines[0].split(',');

      // Find column indices
      const nameIdx = headers.findIndex(h => h.trim().startsWith('Name'));
      const descIdx = headers.findIndex(h => h.includes('Description'));
      const levelIdx = headers.findIndex(h => h.trim().startsWith('Level'));
      const schoolIdx = headers.findIndex(h => h.trim().startsWith('School'));

      const spellData = [];
      // Parse each spell (skip header row)
      for (let i = 1; i < lines.length; i++) {
        if (!lines[i].trim()) continue;

        const cols = parseCSVLine(lines[i]);
        if (cols.length > nameIdx && cols[nameIdx]) {
          const spellName = cols[nameIdx].trim();
          const description = cols[descIdx] ? cols[descIdx].substring(0, 500) : '';
          const level = cols[levelIdx] || '0';
          const school = cols[schoolIdx] || '';

          spellData.push({
            title: spellName,
            url: basePath + '/Specific/spells.html#' + spellName.replace(/\s/g, ''),
            collection: 'spells',
            content: `${school} spell. ${description}`
          });
        }
      }

      searchData.push(...spellData);
      setCachedData('dnd_spells_v2', spellData); // Cache for future
      spellsLoaded = true;
      console.log('Loaded ' + spellData.length + ' spells for search (cached)');
      updateSearchStatus();
    })
    .catch(error => {
      // Fail gracefully - search still works for other content
      // Note: CORS may block spell loading in development, but works in production
      console.info('Spell search unavailable (CORS). Other content searchable.');
      spellsLoaded = true; // Mark as complete even if failed
      updateSearchStatus();
    });
}

// Load and parse equipment data
function loadEquipment() {
  // Check cache first (ignore empty results from earlier failed fetches)
  const cachedEquipment = getCachedData('dnd_equipment_v2');
  if (Array.isArray(cachedEquipment) && cachedEquipment.length > 0) {
    searchData.push(...cachedEquipment);
    equipmentLoaded = true;
    console.log('Loaded ' + cachedEquipment.length + ' equipment items from cache');
    updateSearchStatus();
    return;
  }

  // Fetch from Google Sheets (gviz endpoint)
  const equipmentSheetUrl = 'https://docs.google.com/spreadsheets/d/1xUNZ5xcqvfepphKklfj4HQ3CbSyk342a3eIMTnSAKUY/gviz/tq?tqx=out:json&headers=1';

  fetch(equipmentSheetUrl)
    .then(response => response.text())
    .then(text => {
      const json = JSON.parse(text.substring(text.indexOf('{'), text.lastIndexOf('}') + 1));
      const labels = json.table.cols.map(col => col.label);
      if (!labels.includes('Item')) {
        console.error('Equipment sheet has no "Item" column header. Equipment search will be empty. The header row (Item, Category, Price, Weight, Description) must be the first row of the sheet.');
      }
      const getCell = (row, label) => {
        const i = labels.indexOf(label);
        const cell = i !== -1 ? row.c[i] : null;
        return (cell && cell.v != null) ? String(cell.f || cell.v) : '';
      };

      const equipmentData = [];

      json.table.rows.forEach(row => {
        const itemName = getCell(row, 'Item').trim();
        if (!itemName) return;

        const description = getCell(row, 'Description');
        const category = getCell(row, 'Category');
        const price = getCell(row, 'Price');
        const weight = getCell(row, 'Weight');

        // Generate anchor ID matching equipment.html
        const itemAnchor = itemName.replace(/[^a-zA-Z0-9\s-]/g, '')
                                   .trim()
                                   .toLowerCase()
                                   .replace(/\s+/g, '-');

        // Combine metadata for better searchability
        const searchContent = `${description} Category: ${category}, Price: ${price}${weight && weight !== '-' ? ', Weight: ' + weight : ''}`;

        equipmentData.push({
          title: itemName,
          url: basePath + '/RulesEquipment/equipment.html#' + itemAnchor,
          collection: 'equipment',
          content: searchContent.substring(0, 500)
        });
      });

      searchData.push(...equipmentData);
      if (equipmentData.length > 0) {
        setCachedData('dnd_equipment_v2', equipmentData); // Cache for future
      }
      console.log('Loaded ' + equipmentData.length + ' equipment items for search (cached)');
      equipmentLoaded = true;
      updateSearchStatus();
    })
    .catch(error => {
      console.info('Equipment search unavailable. Other content searchable.');
      equipmentLoaded = true; // Mark as complete even if failed
      updateSearchStatus();
    });
}

// Simple CSV parser that handles quoted fields
function parseCSVLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += char;
    }
  }


// Load and parse familiars
function loadFamiliars() {
  fetch(basePath + '/RulesMagic/familiars.html')
    .then(response => response.text())
    .then(html => {
      const parser = new DOMParser();
      const doc = parser.parseFromString(html, 'text/html');
      const familiarAnchors = doc.querySelectorAll('a.internal-link[name^="internal-"]');

      familiarAnchors.forEach(anchor => {
        const familiarName = anchor.textContent.trim();
        const anchorName = anchor.getAttribute('name');

        // Skip non-familiar anchors (like "Spells", "personality", "list")
        if (['internal-Spells', 'internal-personality', 'internal-list', 'internal-AnimateFamiliar', 'internal-CallFamiliar', 'internal-FindFamiliar', 'internal-ImbueObject', 'internal-ShapeElement'].includes(anchorName)) {
          return;
        }

        // Get description from parent table if available
        const table = anchor.closest('table.monster');
        const description = table ? table.textContent.substring(0, 300).trim() : 'Familiar creature';

        searchData.push({
          title: familiarName,
          url: basePath + '/RulesMagic/familiars.html#' + anchorName,
          collection: 'familiars',
          content: description
        });
      });

      console.log('Loaded ' + searchData.filter(item => item.collection === 'familiars').length + ' familiars for search');
    })
    .catch(error => console.info('Familiars not loaded for search'));
} result.push(current);

  return result.map(field => field.replace(/^"|"$/g, '').trim());
}

// Simple search function with multi-word support
function performSearch(query) {
  if (!query || query.length < 2) return [];

  // Split query into individual words (2+ chars each)
  const searchTerms = query.toLowerCase()
    .split(/\s+/)
    .filter(term => term.length >= 2);

  if (searchTerms.length === 0) return [];

  const results = [];
  const seenUrls = new Set();

  searchData.forEach(item => {
    // Titles built from nested headings look like "Parent \u2192 Child \u2192 Hit" -
    // only the hit's own text should count as a title match. Matching against
    // the ancestor breadcrumb alone would return unrelated entries just
    // because a distant parent heading happens to contain the search term.
    const titleParts = item.title.split(' \u2192 ');
    const hitTitle = titleParts[titleParts.length - 1];
    const titleLower = hitTitle.toLowerCase();
    const contentLower = item.content.toLowerCase();

    let score = 0;
    const matchedWords = [];

    // Check each search term
    searchTerms.forEach(term => {
      const titleMatch = titleLower.includes(term);
      const contentMatch = contentLower.includes(term);

      if (titleMatch || contentMatch) {
        // Title matches are worth more
        score += titleMatch ? 10 : 1;

        // Extract the actual matched word
        const matchedWord = extractMatchedWord(
          titleMatch ? hitTitle : item.content,
          term
        );
        if (matchedWord && !matchedWords.includes(matchedWord)) {
          matchedWords.push(matchedWord);
        }
      }
    });

    // Only include items that matched at least one term
    if (score > 0 && !seenUrls.has(item.url)) {
      seenUrls.add(item.url);
      results.push({
        ...item,
        score: score,
        matchedWords: matchedWords,
        matchCount: matchedWords.length
      });
    }
  });

  // Sort by score (desc), then by match count (desc)
  return results
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.matchCount - a.matchCount;
    })
    .slice(0, 25);
}

// Extract the word containing the search term
function extractMatchedWord(text, searchTerm) {
  const lowerText = text.toLowerCase();
  const lowerTerm = searchTerm.toLowerCase();
  const index = lowerText.indexOf(lowerTerm);

  if (index === -1) return '';

  // Find word boundaries around the match
  let start = index;
  let end = index + lowerTerm.length;

  // Expand to word boundaries (letters, numbers, apostrophes)
  while (start > 0 && /[\w']/.test(lowerText[start - 1])) start--;
  while (end < lowerText.length && /[\w']/.test(lowerText[end])) end++;

  return text.substring(start, end);
}

// Display search results (compact format)
function displayResults(results) {
  const resultsContainer = document.getElementById('search-results');

  if (!results || results.length === 0) {
    resultsContainer.innerHTML = '<div class="search-no-results">No results found</div>';
    return;
  }

  const html = results.map(result => {
    // Show matched words if they differ from the title
    let matchInfo = '';
    if (result.matchedWords && result.matchedWords.length > 0) {
      const titleLower = result.title.toLowerCase().trim();
      const relevantMatches = result.matchedWords.filter(word =>
        word.toLowerCase() !== titleLower
      );

      if (relevantMatches.length > 0) {
        matchInfo = ` <span class="search-result-match">(${relevantMatches.join(', ')})</span>`;
      }
    }

    // Titles built from nested headings look like "Parent \u2192 Child \u2192 Hit" -
    // show the actual hit as the normal-weight text, with its ancestry as a
    // smaller breadcrumb after it, instead of one long undifferentiated string.
    const parts = result.title.split(' \u2192 ');
    const hit = parts[parts.length - 1];
    const breadcrumb = parts.length > 1
      ? ` <span class="search-result-breadcrumb">${parts.slice(0, -1).join(' \u2192 ')}</span>`
      : '';

    return `
    <a href="${result.url}" class="search-result-item">
    <span class="search-result-title">${hit}</span><br/>
    <span class="search-result-collection">[${result.collection}]</span>
    <span class="search-result-title">${breadcrumb}</span> <!-- ${matchInfo} -->
    </a>
  `;
  }).join('');

  resultsContainer.innerHTML = html;
}

// Initialize search on page load
document.addEventListener('DOMContentLoaded', function() {
  const searchInput = document.getElementById('site-search-input');
  const searchResults = document.getElementById('search-results');
  const searchContainer = document.getElementById('search-container');

  if (!searchInput) return;

  // Search on input with debounce
  let searchTimeout;
  searchInput.addEventListener('input', function(e) {
    clearTimeout(searchTimeout);
    const query = e.target.value.trim();

    if (query.length < 2) {
      searchResults.style.display = 'none';
      return;
    }

    searchTimeout = setTimeout(() => {
      const results = performSearch(query);
      displayResults(results);
      searchResults.style.display = 'block';
    }, 300);
  });

  // Close search results when clicking outside
  document.addEventListener('click', function(e) {
    if (!searchContainer.contains(e.target)) {
      searchResults.style.display = 'none';
    }
  });

  // Show results again when focusing on input
  searchInput.addEventListener('focus', function() {
    if (searchInput.value.length >= 2) {
      searchResults.style.display = 'block';
    }
  });

  // Mobile search toggle
  const mobileSearchToggle = document.getElementById('mobile-search-toggle');
  if (mobileSearchToggle) {
    mobileSearchToggle.addEventListener('click', function() {
      searchContainer.classList.toggle('show');
      if (searchContainer.classList.contains('show')) {
        searchInput.focus();
      }
    });

    // Close search when clicking outside on mobile
    document.addEventListener('click', function(e) {
      if (window.innerWidth <= 991 &&
          !searchContainer.contains(e.target) &&
          !mobileSearchToggle.contains(e.target)) {
        searchContainer.classList.remove('show');
      }
    });
  }
});

})(); // End IIFE
