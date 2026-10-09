// Wire up the search input (debounced)
const searchInput = document.getElementById('searchInput');
let debounceTimer;

if (searchInput) {
  searchInput.addEventListener('input', (e) => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      loadRecipes(e.target.value.trim());
    }, 250);   // wait 250ms after the user stops typing
  });
}

const recipesContainer = document.getElementById('recipes');
const loadingEl = document.getElementById('loading');
const errorEl = document.getElementById('error');

// Fetch recipes from the API and render them as cards
async function loadRecipes(query = '') {
  loadingEl.classList.remove('d-none');
  errorEl.classList.add('d-none');

  try {
    const url = query
      ? `/api/recipes?q=${encodeURIComponent(query)}`
      : '/api/recipes';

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
      <div class="card h-100 shadow-sm">
        <div class="card-body">
          <h2 class="h5 card-title mb-1">${escapeHtml(recipe.title)}</h2>
          <p class="text-secondary mb-2">
            ${escapeHtml(recipe.cuisine || 'Unknown cuisine')}
          </p>
          <span class="badge bg-primary">${recipe.prep_time} min</span>
        </div>
      </div>
    </div>
  `).join('');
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

loadRecipes();