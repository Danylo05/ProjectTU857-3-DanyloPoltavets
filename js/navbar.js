// js/navbar.js
async function updateNavbar() {
  const navContainer = document.getElementById('navAuthLinks');
  if (!navContainer) return;

  try {
    const res = await fetch('/api/auth/me', { credentials: 'include' });
    const data = await res.json();


  if (data.user) {
      // User is logged in
          if (data.user) {
      // User is logged in
      navContainer.innerHTML = `
        <li class="nav-item d-flex align-items-center mb-2 mb-lg-0">
          <a class="nav-link nav-btn nav-btn-fav" href="/my-recipes.html">❤️ My Favourites</a>
        </li>
        <li class="nav-item d-flex align-items-center mb-2 mb-lg-0">
          <a class="nav-link nav-btn nav-btn-add" href="/add-recipe.html">+ Add Recipe</a>
        </li>
        <li class="nav-item d-flex align-items-center ms-lg-3 mb-2 mb-lg-0">
          <span class="user-badge">Hi, ${escapeHtml(data.user.username)}</span>
        </li>
        <li class="nav-item d-flex align-items-center ms-lg-2">
          <button id="logoutBtn" class="btn btn-outline-secondary btn-sm btn-logout">Log out</button>
        </li>
      `;

      // Add logout listener
      document.getElementById('logoutBtn').addEventListener('click', async () => {
        await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
        window.location.href = '/';
      });
    } else {
      // User is logged out
      navContainer.innerHTML = `
        <li class="nav-item d-flex align-items-center mb-2 mb-lg-0">
          <a class="nav-link nav-btn nav-btn-fav" href="/login.html">Log in</a>
        </li>
        <li class="nav-item d-flex align-items-center">
          <a class="nav-link nav-btn nav-btn-add" href="/register.html">Register</a>
        </li>
      `;
    }

      // Add logout listener
      document.getElementById('logoutBtn').addEventListener('click', async () => {
        await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
        window.location.href = '/';
      });

    } else {
      // User is logged out
      navContainer.innerHTML = `
        <li class="nav-item"><a class="nav-link" href="/login.html">Log in</a></li>
        <li class="nav-item"><a class="nav-link" href="/register.html">Register</a></li>
      `;
    }
  } catch (err) {
    console.error('Navbar failed to load user state:', err);
  }
}

// Helper to prevent XSS in the username
function escapeHtml(str) {
  if (str == null) return '';
  return String(str).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

// Run on page load
updateNavbar();