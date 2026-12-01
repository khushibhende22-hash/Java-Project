const DEFAULT_PRODUCT_IMG =
    'https://images.unsplash.com/photo-1617032213177-ea71196fbde6?auto=format&fit=crop&w=800&q=80';

window.AURA_DEFAULT_PRODUCT_IMG = DEFAULT_PRODUCT_IMG;
window.__auraCatalogLoadedFlag = false;

let categories = [];
const products = [];
window.__auraFeaturedIds = null;
window.__auraFilteredProducts = products;

let cart = JSON.parse(localStorage.getItem('auraCart') || '[]');

function reloadAuraCart() {
    cart = JSON.parse(localStorage.getItem('auraCart') || '[]');
}

function saveCart() { localStorage.setItem('auraCart', JSON.stringify(cart)); }
function getUser() { return JSON.parse(localStorage.getItem('auraUser') || 'null'); }
function setUser(user) { localStorage.setItem('auraUser', JSON.stringify(user)); }
function clearUser() { localStorage.removeItem('auraUser'); }

function escapeHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function normalizeProduct(p, index) {
    const id = Number(p.id);
    function normalizeImg(src) {
        let s = String(src || '').trim();
        if (!s) return DEFAULT_PRODUCT_IMG;
        if (/^(https?:\/\/|data:|blob:)/i.test(s)) return s;
        s = s.replace(/^\/+/, '');
        s = s.replace(/^frontend\/src\//i, '');
        if (!s.match(/^\.\.?\//)) {
            s = '../' + s;
        }
        try {
            s = encodeURI(s);
        } catch (e) { /* ignore */ }
        return s;
    }
    return {
        id: Number.isFinite(id) && id > 0 ? id : index + 1,
        name: String(p.name || 'Piece').trim() || 'Piece',
        price: Math.max(0, Number(p.price) || 0),
        category: String(p.category || 'Rings').trim() || 'Rings',
        details: String(p.details || p.description || '').trim(),
        img: normalizeImg(p.img || p.image || p.imagePath || '')
    };
}

function rebuildCategoryList() {
    const set = new Set();
    products.forEach((p) => {
        if (p.category) set.add(p.category);
    });
    categories = Array.from(set).sort((a, b) => a.localeCompare(b));
}

function applyCatalogPayload(data) {
    const list = Array.isArray(data)
        ? data
        : data && Array.isArray(data.products)
          ? data.products
          : null;
    if (!list || !list.length) return false;
    products.length = 0;
    list.forEach((item, i) => products.push(normalizeProduct(item, i)));
    rebuildCategoryList();
    window.__auraFilteredProducts = products;
    if (data && Array.isArray(data.featuredIds) && data.featuredIds.length) {
        window.__auraFeaturedIds = data.featuredIds.map((n) => Number(n)).filter((n) => Number.isFinite(n));
    } else {
        window.__auraFeaturedIds = null;
    }
    return true;
}

const FALLBACK_CATALOG = {
    featuredIds: [1, 2, 3, 4],
    products: [
        { id: 1, name: 'Heritage Gold Ring', price: 28000, category: 'Rings', details: 'Classic gold ring with heritage-inspired engraving.', img: DEFAULT_PRODUCT_IMG },
        { id: 2, name: 'Pearl Strand', price: 52000, category: 'Necklaces', details: 'Lustrous pearls arranged in a timeless strand.', img: DEFAULT_PRODUCT_IMG },
        { id: 3, name: 'Drop Earrings', price: 22000, category: 'Earrings', details: 'Elegant drop earrings with sculpted metal detail.', img: DEFAULT_PRODUCT_IMG },
        { id: 4, name: 'Cuff Bracelet', price: 36000, category: 'Bracelets', details: 'Sleek cuff bracelet with hand-polished finish.', img: DEFAULT_PRODUCT_IMG }
    ]
};

const CATALOG_JSON_URL = '../assets/data/products.json';

async function loadProductCatalog() {
    const backendProducts = await fetchBackendProductCatalog();
    if (backendProducts !== null) {
        applyCatalogPayload(backendProducts);
        window.__auraCatalogLoadedFlag = true;
        window.__auraBackendProductsLoaded = true;
        window.dispatchEvent(new CustomEvent('auraCatalogLoaded'));
        return;
    }

    window.__auraBackendProductsLoaded = false;
    try {
        const res = await fetch(CATALOG_JSON_URL, { cache: 'no-store' });
        if (res.ok) {
            const data = await res.json();
            if (applyCatalogPayload(data)) {
                window.__auraCatalogLoadedFlag = true;
                window.dispatchEvent(new CustomEvent('auraCatalogLoaded'));
                return;
            }
        }
    } catch (e) { /* ignore */ }
    applyCatalogPayload(FALLBACK_CATALOG);
    window.__auraCatalogLoadedFlag = true;
    window.dispatchEvent(new CustomEvent('auraCatalogLoaded'));
}

function renderShopFilterPills() {
    const bar = document.getElementById('shopFilterBar');
    if (!bar) return;
    const frag = document.createDocumentFragment();
    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = 'filter-pill active';
    allBtn.setAttribute('data-cat', 'All');
    allBtn.textContent = 'All Items';
    allBtn.addEventListener('click', () => filterByCategory('All'));
    frag.appendChild(allBtn);
    categories.forEach((c) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'filter-pill';
        b.setAttribute('data-cat', c);
        b.textContent = c;
        b.addEventListener('click', () => filterByCategory(c));
        frag.appendChild(b);
    });
    bar.innerHTML = '';
    bar.appendChild(frag);
}

function renderHomeFeatured() {
    const root = document.getElementById('homeFeaturedGrid');
    if (!root || !products.length) return;
    const picks = [];
    if (window.__auraFeaturedIds && window.__auraFeaturedIds.length) {
        window.__auraFeaturedIds.forEach((id) => {
            const p = products.find((x) => x.id === id);
            if (p) picks.push(p);
        });
    }
    if (picks.length < 4) {
        products.forEach((p) => {
            if (picks.length >= 4) return;
            if (!picks.includes(p)) picks.push(p);
        });
    }
    const chosen = picks.slice(0, 4);
    const safeFallback = DEFAULT_PRODUCT_IMG.replace(/'/g, "\\'");
    root.innerHTML = chosen
        .map(
            (p) => `
        <div class="product-card">
            <div class="bg-gray-100 aspect-[4/5] mb-4 overflow-hidden relative group">
                <img src="${escapeHtml(p.img)}" alt="${escapeHtml(p.name)}" class="w-full h-full object-cover group-hover:scale-110 transition duration-700" loading="lazy" onerror="this.onerror=null;this.src='${safeFallback}';">
                <a href="shop.html?cat=${encodeURIComponent(p.category)}" class="absolute bottom-0 left-0 w-full bg-black text-white py-4 translate-y-full group-hover:translate-y-0 transition-transform duration-300 uppercase text-xs tracking-widest text-center">View in shop</a>
            </div>
            <p class="text-xs text-gray-400 uppercase tracking-widest mb-1">${escapeHtml(p.category)}</p>
            <h4 class="font-semibold italic">${escapeHtml(p.name)}</h4>
            <p class="text-[#d4af37] font-bold mt-2">₹${p.price.toLocaleString()}</p>
        </div>`
        )
        .join('');
}

function clearAuraCatalogOverride() {
    localStorage.removeItem('auraCatalog');
}

/** Default category list for admin forms (extend in JSON as needed). */
window.AURA_DEFAULT_CATEGORIES = [
    'Anklets',
    'Rings',
    'Necklaces',
    'Earrings',
    'Bracelets',
    'Bridal Sets',
    'Nose Pins',
    'Mangalsutra',
    "Men's Chains",
    "Men's Rings",
    "Bangales"
];

function persistCatalogFromManager() {
    const featuredIds =
        window.__auraFeaturedIds && window.__auraFeaturedIds.length
            ? window.__auraFeaturedIds
            : products.slice(0, Math.min(4, products.length)).map((p) => p.id);
    const payload = {
        featuredIds,
        products: products.map((p) => ({
            id: p.id,
            name: p.name,
            price: p.price,
            category: p.category,
            details: p.details,
            img: p.img
        }))
    };
    applyCatalogPayload(payload);
    window.__auraCatalogLoadedFlag = true;
    window.dispatchEvent(new CustomEvent('auraCatalogLoaded'));
}

async function fetchBackendProductCatalog() {
    try {
        const response = await fetch(PRODUCT_API_URL, { cache: 'no-store' });
        if (!response.ok) {
            console.warn('Backend product request failed:', response.status);
            return null;
        }
        const data = await response.json();
        if (!Array.isArray(data)) return null;
        return data;
    } catch (error) {
        console.warn('Backend product fetch failed:', error);
        return null;
    }
}

async function saveProductToBackend(product) {
    try {
        const payload = {
            id: product.id,
            previousId: product.previousId,
            name: product.name,
            price: product.price,
            category: product.category,
            details: product.details || '',
            imagePath: product.img || DEFAULT_PRODUCT_IMG
        };

        const response = await fetch(PRODUCT_API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const responseText = await response.text();
        let result;
        try {
            result = responseText ? JSON.parse(responseText) : null;
        } catch (error) {
            result = null;
        }
        if (!response.ok) {
            return {
                success: false,
                message: result && result.message ? result.message : responseText || 'HTTP ' + response.status
            };
        }
        return result;
    } catch (error) {
        console.warn('Backend product save failed:', error);
        return { success: false, message: error.message || 'Network request failed' };
    }
}

async function deleteProductFromBackend(id) {
    try {
        const response = await fetch(PRODUCT_API_URL + '/' + id, {
            method: 'DELETE'
        });
        return response.ok;
    } catch (error) {
        console.warn('Backend product delete failed:', error);
        return false;
    }
}

function saveAuraCatalogFromTextarea(rawText) {
    const data = JSON.parse(rawText);
    if (!applyCatalogPayload(data) && !(Array.isArray(data) && applyCatalogPayload({ products: data }))) {
        throw new Error('Invalid catalog: use { "products": [...] } or a plain array.');
    }
    localStorage.setItem('auraCatalog', rawText.trim());
    window.dispatchEvent(new CustomEvent('auraCatalogLoaded'));
}

const AUTH_MODAL_ID = 'auraAuthRequiredModal';

const AUTH_MODAL_TEXT = {
    bag: {
        title: 'Sign in to use your bag',
        body: 'Please sign in or create an account to add jewellery to your shopping bag.'
    },
    wishlist: {
        title: 'Sign in to save favourites',
        body: 'Sign in or register to save pieces to your wishlist.'
    },
    checkout: {
        title: 'Sign in to checkout',
        body: 'Sign in or create an account to complete your order with the items in your bag.'
    }
};

function safeNextPageParam() {
    try {
        const page = (window.location.pathname.split('/').pop() || 'shop.html').split('?')[0];
        if (/^[a-z0-9_.-]+\.html$/i.test(page)) return page;
    } catch (e) { /* ignore */ }
    return 'shop.html';
}

function authUrlWithNext(mode) {
    const next = safeNextPageParam();
    const q = new URLSearchParams();
    q.set('next', next);
    if (mode === 'register') q.set('register', '1');
    return 'auth.html?' + q.toString();
}

let _authModalEscHandler = null;

function closeAuthRequiredModal() {
    const el = document.getElementById(AUTH_MODAL_ID);
    if (el) el.remove();
    if (_authModalEscHandler) {
        document.removeEventListener('keydown', _authModalEscHandler);
        _authModalEscHandler = null;
    }
}

function showAuthRequiredModal(kind) {
    const copy = AUTH_MODAL_TEXT[kind] || AUTH_MODAL_TEXT.bag;
    closeAuthRequiredModal();

    const wrap = document.createElement('div');
    wrap.id = AUTH_MODAL_ID;
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-labelledby', 'auraAuthModalTitle');
    wrap.style.cssText = 'position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;padding:1.25rem;background:rgba(0,0,0,0.55);backdrop-filter:blur(4px);';

    const inner = document.createElement('div');
    inner.style.cssText = 'background:#fff;max-width:420px;width:100%;border-radius:16px;padding:1.75rem 1.5rem;box-shadow:0 24px 60px rgba(0,0,0,0.22);';
    inner.innerHTML =
        '<h2 id="auraAuthModalTitle" style="margin:0 0 0.5rem;font-family:Cinzel,Georgia,serif;font-size:1.2rem;color:#1a1a1a;letter-spacing:0.04em;">' +
        escapeHtml(copy.title) +
        '</h2>' +
        '<p style="margin:0 0 1.35rem;color:#666;font-size:0.9rem;line-height:1.55;">' +
        escapeHtml(copy.body) +
        '</p>' +
        '<div style="display:flex;flex-wrap:wrap;gap:0.65rem;">' +
        '<a href="' +
        authUrlWithNext() +
        '" style="flex:1;min-width:140px;text-align:center;padding:0.85rem 1rem;background:#1a1a1a;color:#d4af37;text-decoration:none;border-radius:999px;font-size:0.72rem;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;font-family:Cinzel,serif;">Sign in</a>' +
        '<a href="' +
        authUrlWithNext('register') +
        '" style="flex:1;min-width:140px;text-align:center;padding:0.85rem 1rem;border:1px solid #1a1a1a;color:#1a1a1a;text-decoration:none;border-radius:999px;font-size:0.72rem;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;">Create account</a>' +
        '</div>' +
        '<button type="button" id="auraAuthModalDismiss" style="margin-top:1.1rem;width:100%;padding:0.5rem;background:none;border:none;color:#888;font-size:0.8rem;cursor:pointer;">Continue browsing</button>';

    wrap.appendChild(inner);
    wrap.addEventListener('click', function (e) {
        if (e.target === wrap) closeAuthRequiredModal();
    });
    inner.addEventListener('click', function (e) {
        e.stopPropagation();
    });
    document.body.appendChild(wrap);

    const dismiss = inner.querySelector('#auraAuthModalDismiss');
    if (dismiss) dismiss.addEventListener('click', closeAuthRequiredModal);

    _authModalEscHandler = function (e) {
        if (e.key === 'Escape') closeAuthRequiredModal();
    };
    document.addEventListener('keydown', _authModalEscHandler);
}

function getWishlistIds() {
    return JSON.parse(localStorage.getItem('auraWishlist') || '[]');
}

function saveWishlistIds(ids) {
    localStorage.setItem('auraWishlist', JSON.stringify(ids));
}

function getOrders() {
    return JSON.parse(localStorage.getItem('auraOrders') || '[]');
}

function saveOrders(orders) {
    localStorage.setItem('auraOrders', JSON.stringify(orders));
}

function getFeedback() {
    return JSON.parse(localStorage.getItem('auraFeedback') || '[]');
}

function saveFeedback(entries) {
    localStorage.setItem('auraFeedback', JSON.stringify(entries));
}

async function fetchBackendFeedback() {
    try {
        const response = await fetch(FEEDBACK_API_URL, { method: 'GET' });
        if (!response.ok) throw new Error('Failed to fetch feedback: ' + response.status);
        return await response.json();
    } catch (error) {
        console.warn('Feedback backend fetch failed:', error);
        return null;
    }
}

async function fetchBackendOrders() {
    try {
        const response = await fetch(ORDER_API_URL, { method: 'GET' });
        if (!response.ok) throw new Error('Failed to fetch orders: ' + response.status);
        return await response.json();
    } catch (error) {
        console.warn('Orders backend fetch failed:', error);
        return null;
    }
}

async function deleteBackendFeedback(id) {
    try {
        const response = await fetch(FEEDBACK_API_URL + '/' + id, { method: 'DELETE' });
        return response.ok;
    } catch (error) {
        console.warn('Feedback backend delete failed:', error);
        return false;
    }
}

async function deleteBackendOrder(id) {
    try {
        const response = await fetch(ORDER_API_URL + '/' + id, { method: 'DELETE' });
        return response.ok;
    } catch (error) {
        console.warn('Order backend delete failed:', error);
        return false;
    }
}

const AURA_ADMIN_SESSION = 'auraAdminSession';
const BACKEND_ORIGIN = window.AURA_BACKEND_ORIGIN || (
    (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost')
        ? 'http://localhost:8080'
        : window.location.origin
);
const BACKEND_CONTEXT = window.AURA_BACKEND_CONTEXT || '/JewelleryShopWeb';
const ADMIN_LOGIN_URL = BACKEND_ORIGIN + BACKEND_CONTEXT + '/AdminLoginServlet';
const FEEDBACK_API_URL = BACKEND_ORIGIN + BACKEND_CONTEXT + '/api/feedback';
const ORDER_API_URL = BACKEND_ORIGIN + BACKEND_CONTEXT + '/api/orders';
const PRODUCT_API_URL = BACKEND_ORIGIN + BACKEND_CONTEXT + '/api/products';

async function adminLogin(passphrase) {
    const demoPassphrase = 'aura-admin';
    try {
        const response = await fetch(ADMIN_LOGIN_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: new URLSearchParams({
                email: 'admin@gmail.com',
                password: passphrase
            })
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error('Admin login HTTP error:', response.status, response.statusText, errorText);
            if (passphrase === demoPassphrase) {
                return { success: true, message: 'Demo login successful', fallback: true };
            }
            return { success: false, message: errorText || 'Server error' };
        }

        const result = await response.json();
        if (result && result.success) {
            return { success: true, message: String(result.message || 'Login successful') };
        }

        if (passphrase === demoPassphrase) {
            return { success: true, message: 'Demo login successful', fallback: true };
        }

        return {
            success: false,
            message: result && result.message ? String(result.message) : 'Incorrect passphrase.'
        };
    } catch (error) {
        console.error('Admin login error:', error);
        if (passphrase === demoPassphrase) {
            return { success: true, message: 'Demo login successful', fallback: true };
        }
        return { success: false, message: 'Unable to connect to backend.' };
    }
}

function adminLogout() {
    sessionStorage.removeItem(AURA_ADMIN_SESSION);
}

function isAdminSession() {
    return sessionStorage.getItem(AURA_ADMIN_SESSION) === '1';
}

function syncCartBadges() {
    const n = cart.length;
    document.querySelectorAll('[data-cart-count]').forEach((el) => { el.textContent = n; });
    const legacy = document.getElementById('cartCount');
    if (legacy) legacy.textContent = n;
}

function syncWishlistBadges() {
    const n = getWishlistIds().length;
    document.querySelectorAll('[data-wishlist-count]').forEach((el) => { el.textContent = n; });
}

function syncBadges() {
    syncCartBadges();
    syncWishlistBadges();
}

function getCartBreakdown() {
    const grouped = {};
    cart.forEach((item) => {
        if (!grouped[item.id]) grouped[item.id] = { product: item, qty: 0 };
        grouped[item.id].qty += 1;
    });
    const lines = Object.values(grouped);
    const total = lines.reduce((sum, { product, qty }) => sum + product.price * qty, 0);
    return { lines, total };
}

function submitAuraOrder(details) {
    if (!getUser()) {
        showAuthRequiredModal('checkout');
        return;
    }
    const orders = getOrders();
    const { lines, total } = getCartBreakdown();
    const order = {
        id: 'ORD-' + Date.now(),
        createdAt: new Date().toISOString(),
        customer: details.customer || {},
        shipping: details.shipping || {},
        payment: details.payment || 'card',
        items: lines.map(({ product, qty }) => ({
            id: product.id,
            name: product.name,
            price: product.price,
            qty,
            img: product.img
        })),
        total
    };
    orders.unshift(order);
    saveOrders(orders);
    cart = [];
    saveCart();
    syncBadges();
    updateCartUI();
    sendOrderToBackend(order).catch(function (error) {
        console.error('Order backend failed:', error);
        // keep local fallback and ignore backend failure for demo mode
    });
}

function appendFeedbackEntry(entry) {
    const all = getFeedback();
    const feedback = {
        id: 'FB-' + Date.now(),
        createdAt: new Date().toISOString(),
        ...entry
    };
    all.unshift(feedback);
    saveFeedback(all);
    sendFeedbackToBackend(entry).catch(function (error) {
        console.error('Feedback backend failed:', error);
        // keep local fallback and ignore backend failure for demo mode
    });
}

async function sendFeedbackToBackend(entry) {
    const payload = new URLSearchParams({
        name: entry.name || '',
        email: entry.email || '',
        rating: String(entry.rating || 0),
        message: entry.message || ''
    });

    const response = await fetch(FEEDBACK_API_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: payload
    });

    if (!response.ok) {
        const text = await response.text();
        throw new Error('Feedback API error: ' + response.status + ' ' + text);
    }
}

async function sendOrderToBackend(order) {
    const user = getUser();
    const payload = new URLSearchParams({
        userId: String((user && user.id) || 0),
        customerName: order.customer.name || order.customer.email || '',
        customerEmail: order.customer.email || '',
        total: String(order.total),
        payment: order.payment || 'card',
        shipping: JSON.stringify(order.shipping || {}),
        items: JSON.stringify((order.items || []).map(function (item) {
            return {
                productId: item.id || item.productId || 0,
                productName: item.name || item.productName || '',
                price: item.price || 0,
                quantity: item.qty || item.quantity || 0
            };
        }))
    });

    const response = await fetch(ORDER_API_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: payload
    });

    if (!response.ok) {
        const text = await response.text();
        throw new Error('Order API error: ' + response.status + ' ' + text);
    }
}

function syncUserUi() {
    const slot = document.getElementById('auraAccountSlot');
    const user = getUser();
    if (slot) {
        if (user) {
            slot.innerHTML = `<span style="color:#555;font-weight:600;">${escapeHtml(user.name || user.email)}</span> <button type="button" class="aura-icon-btn" style="margin-left:6px;padding:0.35rem 0.75rem;" onclick="logoutUser()">Log out</button>`;
        } else {
            slot.innerHTML = `<a href="auth.html" class="aura-icon-btn" style="text-decoration:none;">Sign in</a>`;
        }
        return;
    }
    const navLinks = document.querySelector('.nav-links');
    if (!navLinks) return;
    let status = navLinks.querySelector('#userStatus');
    if (!status) {
        status = document.createElement('span');
        status.id = 'userStatus';
        status.style.marginLeft = '1rem';
        status.style.fontWeight = 'bold';
        status.style.verticalAlign = 'middle';
        navLinks.appendChild(status);
    }
    if (user) {
        status.innerHTML = `Hello, ${escapeHtml(user.name || user.email)} <button type="button" onclick="logoutUser()" class="btn-secondary" style="margin-left:.5rem;padding:.3rem .8rem;">Log out</button>`;
    } else {
        status.innerHTML = `<a href="auth.html" style="display:inline-block;text-decoration:none;color:#333;font-weight:600;">Login</a>`;
    }
}

function redirectToHome() {
    window.location.href = 'home.html';
}

function redirectAfterAuth() {
    const raw = new URLSearchParams(window.location.search).get('next');
    if (raw && /^[a-z0-9_.-]+\.html$/i.test(raw)) {
        window.location.href = raw.split('?')[0];
        return;
    }
    redirectToHome();
}

function switchAuthTab(tab) {
    const loginPanel = document.getElementById('loginPanel');
    const registerPanel = document.getElementById('registerPanel');
    const logBtn = document.getElementById('btnLoginTab');
    const regBtn = document.getElementById('btnRegisterTab');
    if (!loginPanel || !registerPanel) return;

    if (tab === 'register') {
        loginPanel.classList.add('hidden');
        registerPanel.classList.remove('hidden');
        regBtn.classList.add('bg-yellow-500', 'text-white');
        logBtn.classList.remove('bg-yellow-500', 'text-white');
    } else {
        registerPanel.classList.add('hidden');
        loginPanel.classList.remove('hidden');
        logBtn.classList.add('bg-yellow-500', 'text-white');
        regBtn.classList.remove('bg-yellow-500', 'text-white');
    }
    const msg = document.getElementById('authMessage');
    if (msg) msg.innerText = '';
}

function loginUser(event) {
    event.preventDefault();

    const btn = event.target.querySelector('button');
    btn.innerText = 'Signing in...';
    btn.disabled = true;

    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    const registered = JSON.parse(localStorage.getItem('auraUsers') || '[]');
    const msg = document.getElementById('authMessage');

    const user = registered.find((u) =>
        u.email.toLowerCase() === email.toLowerCase() && u.password === password
    );

    const isAdminLogin = email.toLowerCase() === 'admin@gmail.com' && password === 'aura-admin';
    if (!user && !isAdminLogin) {
        msg.innerText = 'Invalid email or password';
        btn.innerText = 'Sign In';
        btn.disabled = false;
        return false;
    }

    if (isAdminLogin) {
        sessionStorage.setItem(AURA_ADMIN_SESSION, '1');
        setUser({ name: 'Admin', email: 'admin@gmail.com' });
        saveCart();
        msg.style.color = 'green';
        msg.innerText = 'Admin login successful. Redirecting to admin panel...';
        setTimeout(function () { window.location.href = 'admin.html'; }, 800);
        return false;
    }

    setUser({ name: user.name, email: user.email });
    saveCart();

    msg.style.color = 'green';
    msg.innerText = 'Login successful. Redirecting...';

    setTimeout(redirectAfterAuth, 800);
    return false;
}

function registerUser(event) {
    event.preventDefault();

    const btn = event.target.querySelector('button');
    btn.innerText = 'Creating...';
    btn.disabled = true;

    const name = document.getElementById('regName').value.trim();
    const email = document.getElementById('regEmail').value.trim();
    const password = document.getElementById('regPassword').value;
    const msg = document.getElementById('authMessage');
    const registered = JSON.parse(localStorage.getItem('auraUsers') || '[]');

    if (!name || !email || !password) {
        msg.innerText = 'Please complete all fields';
        btn.innerText = 'Create Account';
        btn.disabled = false;
        return false;
    }

    if (registered.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
        msg.innerText = 'Email already registered';
        btn.innerText = 'Create Account';
        btn.disabled = false;
        return false;
    }

    registered.push({ name, email, password });
    localStorage.setItem('auraUsers', JSON.stringify(registered));

    setUser({ name, email });

    msg.style.color = 'green';
    msg.innerText = 'Account created successfully.';

    setTimeout(redirectAfterAuth, 800);
    return false;
}

function logoutUser() {
    clearUser();
    syncUserUi();
    window.location.href = 'home.html';
}

function setActiveNav() {
    const page = (window.location.pathname.split('/').pop() || 'home.html').toLowerCase();
    document.querySelectorAll('.aura-topnav-links a').forEach((link) => {
        const href = (link.getAttribute('href') || '').split('/').pop().toLowerCase();
        link.classList.toggle('is-active', href === page);
    });
    document.querySelectorAll('.nav-links a').forEach((link) => {
        const href = (link.getAttribute('href') || '').split('/').pop().toLowerCase();
        if (href === page) {
            link.style.color = '#D4AF37';
            link.style.fontWeight = '900';
        } else {
            link.style.color = '';
            link.style.fontWeight = '';
        }
    });
}

function updateCartUI() {
    const cartCount = document.getElementById('cartCount');
    const container = document.getElementById('cartContent');
    const totalEl = document.getElementById('cartTotal');

    if (!container || !totalEl) {
        syncBadges();
        return;
    }
    if (cart.length === 0) {
        if (cartCount) cartCount.innerText = '0';
        container.innerHTML = '<p style="color: #999; text-align: center; margin-top: 50px;">Your bag is empty.</p>';
        totalEl.innerText = '₹0';
        syncBadges();
        return;
    }

    const grouped = {};
    cart.forEach((item) => {
        if (!grouped[item.id]) grouped[item.id] = { product: item, qty: 0 };
        grouped[item.id].qty += 1;
    });

    let totalQty = 0;
    let total = 0;
    container.innerHTML = Object.values(grouped).map(({ product, qty }) => {
        totalQty += qty;
        total += product.price * qty;
        return `
            <div style="display: flex; gap: 15px; margin-bottom: 20px; align-items: center; border-bottom: 1px solid #eee; padding-bottom: 10px;">
                <img src="${escapeHtml(product.img)}" alt="" style="width: 60px; height: 60px; object-fit: cover; border-radius: 4px;" loading="lazy">
                <div style="flex-grow: 1;">
                    <h4 style="font-family: Cinzel, serif; font-size: 0.9rem;">${escapeHtml(product.name)}</h4>
                    <p style="font-size: 0.8rem; color: #D4AF37;">₹${product.price.toLocaleString()} × ${qty}</p>
                </div>
                <button type="button" onclick="removeOneFromCart(${product.id})" style="background: none; border: none; cursor: pointer; color: #ccc; font-size: 1.2rem;">&times;</button>
            </div>`;
    }).join('');

    if (cartCount) cartCount.innerText = totalQty;
    totalEl.innerText = '₹' + total.toLocaleString();
    syncBadges();
}

function openCartPanel() {
    const cartEl = document.getElementById('cartSidebar');
    const overlay = document.getElementById('overlay');
    if (cartEl) cartEl.classList.add('open');
    if (overlay) overlay.classList.add('show');
}

function closeCartPanel() {
    const cartEl = document.getElementById('cartSidebar');
    const overlay = document.getElementById('overlay');
    if (cartEl) cartEl.classList.remove('open');
    if (overlay) overlay.classList.remove('show');
}

function toggleCart() {
    const cartEl = document.getElementById('cartSidebar');
    if (!cartEl) return;
    const willOpen = !cartEl.classList.contains('open');
    if (willOpen) openCartPanel();
    else closeCartPanel();
}

function goToCheckout() {
    reloadAuraCart();
    if (!cart.length) {
        alert('Your bag is empty. Add a piece from the shop first.');
        return;
    }
    if (!getUser()) {
        showAuthRequiredModal('checkout');
        return;
    }
    window.location.href = 'checkout.html';
}

function toggleWishlist(productId) {
    const ids = getWishlistIds();
    const idx = ids.indexOf(productId);
    if (idx === -1) {
        if (!getUser()) {
            showAuthRequiredModal('wishlist');
            return;
        }
        ids.push(productId);
    } else {
        ids.splice(idx, 1);
    }
    saveWishlistIds(ids);
    syncWishlistBadges();
    const data = window.__auraFilteredProducts || products;
    if (document.getElementById('productGrid')) renderProducts(data);
    if (document.getElementById('wishlistGrid')) renderWishlistPage();
}

function addToBag(id) {
    if (!getUser()) {
        showAuthRequiredModal('bag');
        return false;
    }
    const prod = products.find((p) => p.id === id);
    if (!prod) return false;

    cart.push(prod);
    saveCart();
    updateCartUI();
    openCartPanel();
    return true;
}

function removeFromCart(index) {
    cart.splice(index, 1);
    saveCart();
    updateCartUI();
}

function removeOneFromCart(id) {
    const idx = cart.findIndex((item) => item.id === id);
    if (idx !== -1) {
        cart.splice(idx, 1);
        saveCart();
        updateCartUI();
    }
}

function renderProducts(data) {
    const grid = document.getElementById('productGrid');
    if (!grid) return;
    window.__auraFilteredProducts = data;
    const wish = getWishlistIds();
    const imgFb = DEFAULT_PRODUCT_IMG.replace(/'/g, "\\'");
    grid.innerHTML = data.map((p) => {
        const inWish = wish.includes(p.id);
        return `
        <div class="product-card">
            <div class="product-image-wrapper">
                <button type="button" class="aura-wishlist-heart" aria-pressed="${inWish}" aria-label="Wishlist" onclick="event.stopPropagation();toggleWishlist(${p.id})">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="${inWish ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
                </button>
                <img src="${escapeHtml(p.img)}" alt="${escapeHtml(p.name)}" class="product-image" loading="lazy" onerror="this.onerror=null;this.src='${imgFb}';">
                <button type="button" class="quick-add" onclick="addToBag(${p.id})">Add to bag</button>
            </div>
            <div class="product-info">
                <span class="category-label">${escapeHtml(p.category)}</span>
                <h3 class="product-name">${escapeHtml(p.name)}</h3>
                ${p.details ? `<p class="product-description">${escapeHtml(p.details)}</p>` : ''}
                <p class="product-price"><span>₹</span>${p.price.toLocaleString()}</p>
            </div>
        </div>`;
    }).join('');
}

function renderWishlistPage() {
    const grid = document.getElementById('wishlistGrid');
    if (!grid) return;
    const ids = getWishlistIds();
    const items = ids.map((id) => products.find((p) => p.id === id)).filter(Boolean);
    if (!items.length) {
        grid.innerHTML = '<p class="aura-lead" style="grid-column:1/-1;text-align:center;padding:3rem 1rem;">Your wishlist is empty. Save pieces you love from the shop.</p>';
        return;
    }
    const imgFb = DEFAULT_PRODUCT_IMG.replace(/'/g, "\\'");
    grid.innerHTML = items.map((p) => `
        <div class="product-card">
            <div class="product-image-wrapper">
                <button type="button" class="aura-wishlist-heart" aria-pressed="true" aria-label="Remove from wishlist" onclick="toggleWishlist(${p.id})">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
                </button>
                <img src="${escapeHtml(p.img)}" alt="${escapeHtml(p.name)}" class="product-image" loading="lazy" onerror="this.onerror=null;this.src='${imgFb}';">
                <button type="button" class="quick-add" onclick="addToBag(${p.id})">Add to bag</button>
            </div>
            <div class="product-info">
                <span class="category-label">${escapeHtml(p.category)}</span>
                <h3 class="product-name">${escapeHtml(p.name)}</h3>
                ${p.details ? `<p class="product-description">${escapeHtml(p.details)}</p>` : ''}
                <p class="product-price"><span>₹</span>${p.price.toLocaleString()}</p>
            </div>
        </div>`).join('');
}

function filterByCategory(cat) {
    const filtered = cat === 'All' ? products : products.filter((p) => p.category === cat);
    const title = document.getElementById('shopTitle') || document.getElementById('collectionTitle');
    const count = document.getElementById('shopCount');
    if (title) title.innerText = cat === 'All' ? 'All Jewellery' : `${cat} Collection`;
    if (count) count.innerText = `${filtered.length} exquisite designs found`;

    document.querySelectorAll('.filter-pill').forEach((btn) => {
        btn.classList.remove('active');
        if (btn.innerText.toLowerCase() === cat.toLowerCase() || (cat === 'All' && btn.innerText === 'All Items')) {
            btn.classList.add('active');
        }
    });

    renderProducts(filtered);
}

function applyShopQuery() {
    const q = new URLSearchParams(window.location.search).get('cat');
    if (q && categories.includes(q)) {
        filterByCategory(q);
    } else {
        filterByCategory('All');
    }
}

async function initAuraStorefront() {
    await loadProductCatalog();
    reloadAuraCart();
    syncUserUi();
    setActiveNav();
    updateCartUI();
    syncBadges();
    renderShopFilterPills();
    if (document.getElementById('productGrid')) {
        applyShopQuery();
    }
    renderHomeFeatured();
    if (document.getElementById('wishlistGrid')) {
        renderWishlistPage();
    }
    if (window.location.pathname.endsWith('auth.html')) {
        switchAuthTab('login');
        if (new URLSearchParams(window.location.search).get('register') === '1') {
            switchAuthTab('register');
        }
    }
}

window.addEventListener('DOMContentLoaded', () => {
    initAuraStorefront();
});
