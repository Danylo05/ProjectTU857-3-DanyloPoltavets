
const loadingEl = document.getElementById('loading');
const errorEl = document.getElementById('error');
const detailEl = document.getElementById('recipeDetail');
let currentUser = null;

// Read ?id=X from the URL
const params = new URLSearchParams(window.location.search);
const id = params.get('id');

async function init() {
  // 1. Check who is logged in
  try {
    const res = await fetch('/api/auth/me', { credentials: 'include' });
    const data = await res.json();
    currentUser = data.user;
  } catch (err) {
    console.error('Auth check failed', err);
  }

  // 2. Load the recipe
  if (!id) {
    showError('No recipe specified.');
  } else {
    loadRecipe(id);
  }
}

init();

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

  const imgEl = document.getElementById('recipeImage');
  if (recipe.image_url) {
    imgEl.src = recipe.image_url;
    imgEl.style.display = 'block'; // Makes the hidden image visible
  }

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

    // ---  Check ownership for Edit/Delete buttons ---
  if (currentUser && recipe.user_id === currentUser.id) {
    const ownerActions = document.getElementById('ownerActions');
    const deleteBtn = document.getElementById('deleteBtn');
    
    ownerActions.classList.remove('d-none');
    document.getElementById('editBtn').href = `/edit-recipe.html?id=${recipe.id}`;

    deleteBtn.addEventListener('click', async () => {
      if (!confirm('Are you sure you want to delete this recipe? This cannot be undone.')) return;
      
      deleteBtn.disabled = true;
      const res = await fetch(`/api/recipes/${recipe.id}`, { 
        method: 'DELETE', 
        credentials: 'include' 
      });
      
      if (res.ok) {
        window.location.href = '/';
      } else {
        alert('Failed to delete recipe');
        deleteBtn.disabled = false;
      }
    });
  }

  detailEl.classList.remove('d-none');

  setupFavourites(recipe.id); // Setup favourite button if user is logged in

  // Instructions
  const instEl = document.getElementById('recipeInstructions');
  if (recipe.instructions) {
    instEl.textContent = recipe.instructions;
    instEl.style.whiteSpace = 'pre-wrap'; // Respects \n line breaks
  } else {
    instEl.innerHTML = '<span class="text-secondary">No instructions provided.</span>';
  }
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

// Setup favourite button if user is logged in
async function setupFavourites(recipeId) {
  const container = document.getElementById('favouriteContainer');
  const btn = document.getElementById('favouriteBtn');

  // Check if user is logged in
  const authRes = await fetch('/api/auth/me', { credentials: 'include' });
  const authData = await authRes.json();
  
  if (!authData.user) return; // Not logged in, don't show button

  // Show button
  container.classList.remove('d-none');

  // Check if already favourited
  const favRes = await fetch('/api/favourites', { credentials: 'include' });
  const favourites = await favRes.json();
  let isFavourited = favourites.some(f => f.id === recipeId);

  updateBtnState(isFavourited);

  btn.addEventListener('click', async () => {
    if (btn.disabled) return;
    btn.disabled = true;

    if (isFavourited) {
      // Remove it
      await fetch(`/api/favourites/${recipeId}`, { method: 'DELETE', credentials: 'include' });
      updateBtnState(false);
    } else {
      // Add it
      await fetch(`/api/favourites/${recipeId}`, { method: 'POST', credentials: 'include' });
      updateBtnState(true);
    }
    btn.disabled = false;
  });

  function updateBtnState(saved) {
    // Need to reassign isFavourited in outer scope
    isFavourited = saved;
    if (saved) {
      btn.className = 'btn btn-danger';
      btn.innerHTML = '❤️ Saved (Click to remove)';
    } else {
      btn.className = 'btn btn-outline-danger';
      btn.innerHTML = '❤️ Save to Favourites';
    }
  }
}