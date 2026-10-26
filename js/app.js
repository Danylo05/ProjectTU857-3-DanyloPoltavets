// Grab DOM elements
const recipesContainer = document.getElementById('recipes');
const loadingEl = document.getElementById('loading');
const errorEl = document.getElementById('error');
const searchInput = document.getElementById('searchInput');
const cuisineFilter = document.getElementById('cuisineFilter');
const timeFilter = document.getElementById('timeFilter');
const sortFilter = document.getElementById('sortFilter');

// Debounce helper
function debounce(fn, delay = 250) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

// Fetch recipes with all current filters applied
async function loadRecipes() {
  // 1. Get values safely (using optional chaining ?. just in case)
  const query = searchInput ? searchInput.value.trim() : '';
  const cuisine = cuisineFilter ? cuisineFilter.value : '';
  const maxTime = timeFilter ? timeFilter.value : '';
  const sort = sortFilter ? sortFilter.value : 'newest';

  // 2. Build URL
  const params = new URLSearchParams();
  if (query)   params.set('q', query);
  if (cuisine) params.set('cuisine', cuisine);
  if (maxTime) params.set('maxTime', maxTime);
  if (sort)    params.set('sort', sort);

  const url = params.toString() ? `/api/recipes?${params}` : '/api/recipes';

  // 3. Debugging
  console.log("FETCHING URL:", url);

  // 4. Show loading state
  loadingEl.classList.remove('d-none');
  errorEl.classList.add('d-none');

  // 5. Fetch and render
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Server responded ${res.status}`);
    const recipes = await res.json();

    loadingEl.classList.add('d-none');
    renderRecipes(recipes, query);
  } catch (err) {
    console.error(err);
    loadingEl.classList.add('d-none');
    errorEl.textContent = 'Could not load recipes. Please try again.';
    errorEl.classList.remove('d-none');
  }
}

// Render recipes
function renderRecipes(recipes, query = '') {
  if (!recipes.length) {
    recipesContainer.innerHTML = `
      <p class="text-secondary">
        No recipes found${query ? ` for "<strong>${escapeHtml(query)}</strong>"` : ''}.
      </p>`;
    return;
  }

  recipesContainer.innerHTML = recipes.map(recipe => `
    <div class="col-12 col-md-6 col-lg-4">
      <a href="/recipe.html?id=${recipe.id}" class="text-decoration-none text-reset">
        <div class="card h-100 shadow-sm">
          <img src="${recipe.image_url || 'https://via.placeholder.com/500x300?text=No+Image'}" 
               class="card-img-top" 
               alt="${escapeHtml(recipe.title)}"
               style="height: 200px; object-fit: cover;">
          <div class="card-body">
            <h2 class="h5 card-title mb-1">${escapeHtml(recipe.title)}</h2>
            <p class="text-secondary mb-2">
              ${escapeHtml(recipe.cuisine || 'Unknown cuisine')}
            </p>
            <span class="badge bg-primary">${recipe.prep_time} min</span>
          </div>
        </div>
      </a>
    </div>
  `).join('');
}

// Basic XSS protection
function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

// Load unique cuisines into the dropdown
async function loadCuisines() {
  try {
    const res = await fetch('/api/recipes/cuisines');
    const cuisines = await res.json();
    const cuisineFilter = document.getElementById('cuisineFilter');
    
    // Clear existing options (except the first "All cuisines")
    cuisineFilter.innerHTML = '<option value="">All cuisines</option>';
    
    cuisines.forEach(c => {
      const option = document.createElement('option');
      option.value = c;
      option.textContent = c;
      cuisineFilter.appendChild(option);
    });
  } catch (err) {
    console.error('Failed to load cuisines', err);
  }
}

// Wire up filters
const debouncedLoad = debounce(loadRecipes);
if (searchInput) searchInput.addEventListener('input', debouncedLoad);
if (timeFilter) timeFilter.addEventListener('change', loadRecipes);
if (sortFilter) sortFilter.addEventListener('change', loadRecipes);
if (cuisineFilter) cuisineFilter.addEventListener('change', loadRecipes);

// Initial load
loadCuisines();
loadRecipes();