// js/recipe.js

const loadingEl = document.getElementById('loading');
const errorEl = document.getElementById('error');
const detailEl = document.getElementById('recipeDetail');

// Read ?id=X from the URL
const params = new URLSearchParams(window.location.search);
const id = params.get('id');

if (!id) {
  showError('No recipe specified.');
} else {
  loadRecipe(id);
}

async function loadRecipe(recipeId) {
  try {
    const res = await fetch(`/api/recipes/${encodeURIComponent(recipeId)}`);
    if (!res.ok) {
      if (res.status === 404) throw new Error('Recipe not found.');
      throw new Error(`Server responded ${res.status}`);
    }
    const recipe = await res.json();

    loadingEl.classList.add('d-none');
    renderRecipe(recipe);
  } catch (err) {
    console.error(err);
    showError(err.message || 'Could not load recipe.');
  }
}

function renderRecipe(recipe) {
  document.title = `${recipe.title} · Recipe App`;

  document.getElementById('recipeTitle').textContent = recipe.title;
  document.getElementById('recipeCuisine').textContent = recipe.cuisine || 'Unknown cuisine';
  document.getElementById('recipeTime').textContent = `${recipe.prep_time} min`;

  const descEl = document.getElementById('recipeDescription');
  if (recipe.description) {
    descEl.textContent = recipe.description;
  } else {
    descEl.classList.add('d-none');
  }

  // Ingredients
  const ingList = document.getElementById('ingredientList');
  if (recipe.ingredients?.length) {
    ingList.innerHTML = recipe.ingredients.map(ing => `
      <li class="list-group-item d-flex justify-content-between align-items-start">
        <span>${escapeHtml(ing.name)}</span>
        <span class="text-secondary">${escapeHtml(ing.quantity || '')}</span>
      </li>
    `).join('');
  } else {
    ingList.innerHTML = '<li class="list-group-item text-secondary">No ingredients listed.</li>';
  }

  // Reviews
  const revList = document.getElementById('reviewsList');
  if (recipe.reviews?.length) {
    revList.innerHTML = recipe.reviews.map(rev => `
      <div class="card mb-3">
        <div class="card-body">
          <div class="d-flex justify-content-between mb-1">
            <strong>${escapeHtml(rev.author_name)}</strong>
            <span class="text-warning">${'★'.repeat(rev.rating)}${'☆'.repeat(5 - rev.rating)}</span>
          </div>
          <p class="mb-0 text-secondary">${escapeHtml(rev.comment || '')}</p>
        </div>
      </div>
    `).join('');
  } else {
    revList.innerHTML = '<p class="text-secondary">No reviews yet.</p>';
  }

  detailEl.classList.remove('d-none');
}

function showError(message) {
  loadingEl.classList.add('d-none');
  errorEl.textContent = message;
  errorEl.classList.remove('d-none');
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