// Grab DOM elements
const recipesContainer = document.getElementById('recipes');
const loadingEl = document.getElementById('loading');
const errorEl = document.getElementById('error');
const searchInput = document.getElementById('searchInput');
const cuisineFilter = document.getElementById('cuisineFilter');
const timeFilter = document.getElementById('timeFilter');
const sortFilter = document.getElementById('sortFilter');
const sort = document.getElementById('sort');

// Debounce helper — delays calling a function until the user pauses
function debounce(fn, delay = 250) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

// Fetch recipes with all current filters applied
async function loadRecipes() {
  const query = searchInput?.value.trim() || '';
  const cuisine = cuisineFilter?.value || '';
  const maxTime = timeFilter?.value || '';
  
  // 1. Get the value from the sort dropdown
  const sort = sortFilter?.value || 'newest'; 

  // 2. Create the parameters object
  const params = new URLSearchParams();
  if (query)   params.set('q', query);
  if (cuisine) params.set('cuisine', cuisine);
  if (maxTime) params.set('maxTime', maxTime);
  
  // 3. Add the sort parameter
  if (sort)    params.set('sort', sort); 

  // 4. Build the URL
  const url = params.toString() ? `/api/recipes?${params}` : '/api/recipes';
  
  //console.log("FETCHING:", url); // Testing: log the URL being fetched

  loadingEl.classList.remove('d-none');
  errorEl.classList.add('d-none');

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

// Render recipes as responsive Bootstrap cards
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

async function loadCuisines() {
  try {
    const res = await fetch('/api/cuisines');
    const cuisines = await res.json();
    const cuisineFilter = document.getElementById('cuisineFilter');
    
    // Add each cuisine to the dropdown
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

// Basic XSS protection — never trust data from the DB
function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

// Wire up filters (search is debounced, dropdowns fire immediately)
const debouncedLoad = debounce(loadRecipes);
searchInput?.addEventListener('input', debouncedLoad);
cuisineFilter?.addEventListener('change', loadRecipes);
timeFilter?.addEventListener('change', loadRecipes);

// Initial load
loadCuisines();
loadRecipes();
sortFilter?.addEventListener('change', loadRecipes);