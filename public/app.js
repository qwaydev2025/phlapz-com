const currentPath = window.location.pathname.replace(/\/+$/, '').toLowerCase();
const isRestaurantPage = currentPath === '/sandwiches' || currentPath === '/menu';
const isRetailPage = currentPath === '/private-shop' || currentPath === '/shop'
  || currentPath.startsWith('/private-shop/');
const isServicesPage = currentPath === '/services';
if (isRestaurantPage) {
  document.body.classList.add('restaurant-page');
  document.title = 'PHLAPZ Sandwich Shop | Built Different. Made Fresh.';
  const canonicalLink = document.querySelector('link[rel="canonical"]');
  if (canonicalLink) canonicalLink.href = `${window.location.origin}/Sandwiches`;
  const descriptionMeta = document.querySelector('meta[name="description"]');
  if (descriptionMeta) {
    descriptionMeta.content = 'Visit PHLAPZ Sandwich Shop in Toronto. Discover our menu, pickup and delivery availability, and catering inquiries.';
  }
} else if (isRetailPage) {
  document.body.classList.add('retail-page');
  document.title = 'PHLAPZ Private Shop | Discover What’s Next';
  const canonicalLink = document.querySelector('link[rel="canonical"]');
  if (canonicalLink) canonicalLink.href = `${window.location.origin}/private-shop`;
  const descriptionMeta = document.querySelector('meta[name="description"]');
  if (descriptionMeta) descriptionMeta.content = 'Browse the PHLAPZ Private Shop collection. Product and shipping availability are confirmed before checkout.';
} else if (isServicesPage) {
  document.body.classList.add('services-page');
  document.title = 'PHLAPZ Services | Property Care & Snow Removal Enquiries';
  const canonicalLink = document.querySelector('link[rel="canonical"]');
  if (canonicalLink) canonicalLink.href = `${window.location.origin}/services`;
  const descriptionMeta = document.querySelector('meta[name="description"]');
  if (descriptionMeta) descriptionMeta.content = 'Request a PHLAPZ Services property management or snow removal quote for a residential or commercial property.';
} else {
  document.body.classList.add('parent-page');
}

const state = {
  user: null,
  ceoAvailable: false,
  products: [],
  storefrontStatus: { orderingEnabled: false },
  retailStatus: { orderingEnabled: false, shippingConfigured: false, shippingFee: null, paymentConfigured: false, taxConfigured: false },
  passwordResetToken: null,
  users: [],
  orders: [],
  serviceRequests: [],
  cateringRequests: [],
  customerOrders: [],
  cart: [],
  paymentOptions: { stripe: false, orderingEnabled: false, retailOrderingEnabled: false, manualMethods: [] },
  checkoutRequestId: sessionStorage.getItem('phlapz.checkoutRequestId') || '',
  mode: 'login',
  filter: 'All',
  adminProductSearch: '',
  adminProductCategory: 'All',
  memberSearch: '',
  orderSearch: '',
  orderStatus: 'All',
  orderDivision: 'all',
  editingProductId: null
};
const foodCategories = new Set([
  'Signature Sandwiches',
  'Loaded Sandwiches',
  'Jamaican Patties',
  'Combos',
  'Drinks',
  'Desserts'
]);
const sandwichCategories = new Set(['Signature Sandwiches', 'Loaded Sandwiches']);

const authSection = document.querySelector('#authSection');
const homeSection = document.querySelector('#homeSection');
const storeSection = document.querySelector('#storeSection');
const privateShopSection = document.querySelector('#privateShopSection');
const servicesSection = document.querySelector('#servicesSection');
const checkoutSection = document.querySelector('#checkoutSection');
const adminSection = document.querySelector('#adminSection');
const divisionAdminSection = document.querySelector('#divisionAdminSection');
const divisionAdminContent = document.querySelector('#divisionAdminContent');
const authForm = document.querySelector('#authForm');
const authSubmit = document.querySelector('#authSubmit');
const authMessage = document.querySelector('#authMessage');
const nameField = document.querySelector('#nameField');
const logoutButton = document.querySelector('#logoutButton');
const mobileNavToggle = document.querySelector('#mobileNavToggle');
const mainNav = document.querySelector('#mainNav');
const appNotice = document.querySelector('#appNotice');
const memberName = document.querySelector('#memberName');
const productGrid = document.querySelector('#productGrid');
const featuredProductGrid = document.querySelector('#featuredProductGrid');
const cartItems = document.querySelector('#cartItems');
const cartCount = document.querySelector('#cartCount');
const subtotalValue = document.querySelector('#subtotalValue');
const categoryFilter = document.querySelector('#categoryFilter');
const productForm = document.querySelector('#productForm');
const adminProductList = document.querySelector('#adminProductList');
const adminUsersList = document.querySelector('#adminUsersList');
const adminOrdersList = document.querySelector('#adminOrdersList');
const adminLink = document.querySelector('#adminLink');
const divisionAdminLink = document.querySelector('#divisionAdminLink');
const cartButton = document.querySelector('#cartButton');
const myOrdersButton = document.querySelector('#myOrdersButton');
const customerOrdersSection = document.querySelector('#customerOrdersSection');
const customerOrdersList = document.querySelector('#customerOrdersList');
const adminGreetingName = document.querySelector('#adminGreetingName');
const divisionAdminBack = document.querySelector('#divisionAdminBack');
const refreshAdminData = document.querySelector('#refreshAdminData');
const adminTabs = document.querySelectorAll('.admin-tab');
const adminPanels = document.querySelectorAll('.admin-panel');
const statUsers = document.querySelector('#statUsers');
const statProducts = document.querySelector('#statProducts');
const statOrders = document.querySelector('#statOrders');
const statRevenue = document.querySelector('#statRevenue');
const statLowStock = document.querySelector('#statLowStock');
const recentMembersList = document.querySelector('#recentMembersList');
const recentOrdersList = document.querySelector('#recentOrdersList');
const adminProductSearch = document.querySelector('#adminProductSearch');
const adminProductCategoryFilter = document.querySelector('#adminProductCategoryFilter');
const memberSearch = document.querySelector('#memberSearch');
const orderSearch = document.querySelector('#orderSearch');
const orderStatusFilter = document.querySelector('#orderStatusFilter');
const productSaveButton = document.querySelector('#productSaveButton');
const cancelProductEditButton = document.querySelector('#cancelProductEdit');
const exportOrdersButton = document.querySelector('#exportOrdersButton');
const storeHealthWidget = document.querySelector('#storeHealthWidget');
const passwordResetRequestForm = document.querySelector('#passwordResetRequestForm');
const passwordResetCompleteForm = document.querySelector('#passwordResetCompleteForm');
const passwordResetMessage = document.querySelector('#passwordResetMessage');
const serviceInquiryForm = document.querySelector('#serviceInquiryForm');
const serviceInquiryResult = document.querySelector('#serviceInquiryResult');
const serviceInquiriesList = document.querySelector('#adminServiceInquiriesList');
const cateringInquiryForm = document.querySelector('#cateringRequestForm');
const cateringInquiryResult = document.querySelector('#cateringResult');
const cateringInquiriesList = document.querySelector('#adminCateringInquiriesList');
const retailProductGrid = document.querySelector('#retailProductGrid');
const retailCategoryFilter = document.querySelector('#retailCategoryFilter');
const retailSearch = document.querySelector('#retailSearch');
const retailSort = document.querySelector('#retailSort');
const retailProductDetail = document.querySelector('#retailProductDetail');
const retailDetailContent = document.querySelector('#retailDetailContent');
const cartStorageKey = isRetailPage ? 'phlapz.retail.cart' : 'phlapz.restaurant.cart';
const stripeCheckoutUrlKey = isRetailPage ? 'phlapz.retail.stripeCheckoutUrl' : 'phlapz.restaurant.stripeCheckoutUrl';

if (isRestaurantPage || isRetailPage) {
  const checkoutReturn = new URLSearchParams(window.location.search).get('checkout');
  const returnMessage = document.querySelector('#stripeCheckoutReturnMessage');
  const resumeLink = document.querySelector('#stripeCheckoutResume');
  if (checkoutReturn === 'cancelled') {
    returnMessage.textContent = 'Checkout was not completed. Return to Stripe to retry, or contact the store for help.';
    const savedUrl = sessionStorage.getItem(stripeCheckoutUrlKey);
    if (savedUrl) {
      try {
        const url = new URL(savedUrl);
        if (url.protocol === 'https:' && url.hostname === 'checkout.stripe.com') {
          resumeLink.href = url.href;
          resumeLink.classList.remove('hidden');
        }
      } catch (error) {
        console.warn('[Checkout] Saved checkout URL is invalid:', error.message);
      }
    }
    document.querySelector('#stripeCheckoutReturn').classList.remove('hidden');
  } else if (checkoutReturn === 'success') {
    sessionStorage.removeItem(stripeCheckoutUrlKey);
    returnMessage.textContent = 'You returned from Stripe. Payment and order confirmation are being verified; check your email for updates.';
    document.querySelector('#stripeCheckoutReturn').classList.remove('hidden');
  }
}

let noticeTimer;
let cartPersistenceWarningShown = false;

try {
  const savedCart = JSON.parse(localStorage.getItem(cartStorageKey)
    || (!isRetailPage && isRestaurantPage ? localStorage.getItem('phlapz.cart') : null) || '[]');
  if (Array.isArray(savedCart)) {
    state.cart = savedCart.filter((item) => item && typeof item.id === 'string'
      && typeof item.name === 'string' && Number.isFinite(Number(item.price))
      && (isRetailPage ? !foodCategories.has(item.category) : foodCategories.has(item.category))
      && Number.isInteger(item.quantity) && item.quantity > 0 && item.quantity <= 100);
  }
} catch (error) {
  console.warn('[Cart] Saved cart could not be restored:', error.message);
}

function persistCart() {
  try {
    localStorage.setItem(cartStorageKey, JSON.stringify(state.cart));
  } catch (error) {
    console.warn('[Cart] Cart persistence failed:', error.message);
    if (!cartPersistenceWarningShown) {
      cartPersistenceWarningShown = true;
      showNotice('Your browser could not save the cart between visits.', true);
    }
  }
}

function showNotice(message, isError = false) {
  window.clearTimeout(noticeTimer);
  appNotice.textContent = message;
  appNotice.classList.toggle('error', isError);
  appNotice.classList.remove('hidden');
  noticeTimer = window.setTimeout(() => appNotice.classList.add('hidden'), 5000);
}

function formatCurrency(value) {
  return new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' }).format(Number(value || 0));
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

function setMode(mode) {
  state.mode = mode;
  document.querySelectorAll('.tab-button').forEach((button) => {
    button.classList.toggle('active', button.dataset.mode === mode);
  });
  const showName = mode === 'signup';
  nameField.parentElement.classList.toggle('hidden', !showName);
  authSubmit.textContent = mode === 'signup' ? 'Create account' : 'Sign in';
  document.querySelector('#passwordField').minLength = showName ? 12 : 0;
}

function updateCartTotal() {
  persistCart();
  const total = state.cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const itemCount = state.cart.reduce((sum, item) => sum + item.quantity, 0);
  cartCount.textContent = itemCount;
  subtotalValue.textContent = formatCurrency(total);
  const finalTotal = document.querySelector('#subtotalValueFinal');
  if (finalTotal) {
    finalTotal.textContent = 'Calculated by region';
  }
  const taxValue = document.querySelector('#taxValue');
  if (taxValue) taxValue.textContent = 'Calculated by region';
  const shippingValue = document.querySelector('#shippingValue');
  const isDelivery = isRetailPage || document.querySelector('#checkoutFulfillmentMethod')?.value === 'delivery';
  const deliveryFee = isRetailPage
    ? Number(state.retailStatus?.shippingFee || 0)
    : Number(state.storefrontStatus?.deliveryFeePerItem || 0);
  const sandwichCount = state.cart.filter((item) => sandwichCategories.has(item.category))
    .reduce((sum, item) => sum + item.quantity, 0);
  const deliveryUnits = state.storefrontStatus?.deliveryFeeMode === 'per-order'
    ? Number(itemCount > 0) : sandwichCount;
  if (shippingValue) shippingValue.textContent = formatCurrency(isDelivery
    ? (isRetailPage ? sandwichCount : deliveryUnits) * deliveryFee : 0);
  document.querySelector('#orderResult')?.classList.add('hidden');
}

function resetCheckoutRequestId() {
  state.checkoutRequestId = '';
  sessionStorage.removeItem('phlapz.checkoutRequestId');
}

function renderCart() {
  if (!state.cart.length) {
    cartItems.innerHTML = '<p class="product-description">Your cart is empty.</p>';
    updateCartTotal();
    return;
  }

  function renderCustomerOrders() {
    if (!state.customerOrders.length) {
      customerOrdersList.innerHTML = '<p class="product-description">No orders are linked to this account yet.</p>';
      return;
    }
    customerOrdersList.innerHTML = state.customerOrders.map((order) => `
      <article class="customer-order-card">
        <div>
          <p class="eyebrow small">${order.division === 'restaurant' ? 'PHLAPZ SANDWICH SHOP' : 'PHLAPZ PRIVATE SHOP'}</p>
          <h3>Order ${escapeHtml(order.id)}</h3>
          <p>${escapeHtml(order.createdAt || '')}</p>
          <p>${(order.items || []).map((item) => `${escapeHtml(item.name)} × ${Number(item.quantity)}`).join(', ')}</p>
        </div>
        <div class="customer-order-status">
          <strong>${escapeHtml(order.orderStatus || 'PENDING_CONFIRMATION')}</strong>
          <span>Payment: ${escapeHtml(order.paymentStatus || 'PENDING')}</span>
          <span>Fulfillment: ${escapeHtml(order.fulfillmentStatus || 'NOT_STARTED')}</span>
          <strong>${formatCurrency(order.amount)}</strong>
        </div>
      </article>
    `).join('');
  }

  async function fetchMyOrders() {
    if (!state.user) {
      showAuth();
      return;
    }
    const response = await fetch('/api/my-orders');
    const result = await response.json();
    if (!response.ok) {
      showNotice(result.error || 'Unable to load your orders.', true);
      return;
    }
    state.customerOrders = result;
    renderCustomerOrders();
  }

  function showCustomerOrders() {
    authSection.classList.add('hidden');
    homeSection.classList.add('hidden');
    storeSection.classList.add('hidden');
    privateShopSection.classList.add('hidden');
    servicesSection.classList.add('hidden');
    checkoutSection.classList.add('hidden');
    adminSection.classList.add('hidden');
    divisionAdminSection.classList.add('hidden');
    divisionAdminLink.classList.toggle('hidden', !Object.keys(getVisibleDivisionRoles()).length);
    customerOrdersSection.classList.remove('hidden');
    myOrdersButton.classList.remove('hidden');
    logoutButton.classList.remove('hidden');
  }

  cartItems.innerHTML = state.cart.map((item) => `
    <div class="cart-item">
      <div>
        <strong>${escapeHtml(item.name)}</strong>
        <div class="product-description">Qty: ${item.quantity}</div>
        ${(item.selectedCustomizations || []).length
          ? `<div class="product-description">Selected: ${escapeHtml(item.selectedCustomizations.map((option) => option.group ? `${option.group}: ${option.name}` : option.name).join(', '))}</div>` : ''}
      </div>
      <div class="cart-item-actions">
        <div class="quantity-controls">
          <button class="mini-button" data-action="decrease" data-cart-key="${escapeHtml(item.cartKey || item.id)}" aria-label="Decrease quantity">−</button>
          <span>${item.quantity}</span>
          <button class="mini-button" data-action="increase" data-cart-key="${escapeHtml(item.cartKey || item.id)}" aria-label="Increase quantity">+</button>
        </div>
        <button class="text-button" data-action="remove" data-cart-key="${escapeHtml(item.cartKey || item.id)}">Remove</button>
        <strong>${formatCurrency(item.price * item.quantity)}</strong>
      </div>
    </div>
  `).join('');

  cartItems.querySelectorAll('[data-action]').forEach((button) => {
    button.addEventListener('click', () => {
      const action = button.dataset.action;
      const cartKey = button.dataset.cartKey;
      const item = state.cart.find((cartItem) => (cartItem.cartKey || cartItem.id) === cartKey);
      if (!item) return;

      if (action === 'increase') {
        const product = state.products.find((productItem) => productItem.id === item.id);
        const availableStock = Number(product?.stock || 0);
        const totalQuantity = state.cart.filter((cartItem) => cartItem.id === item.id)
          .reduce((sum, cartItem) => sum + cartItem.quantity, 0);
        if (totalQuantity >= availableStock) {
          showNotice(`${item.name} only has ${availableStock} left in stock.`, true);
          return;
        }
        item.quantity += 1;
      }

      if (action === 'decrease') {
        item.quantity -= 1;
        if (item.quantity <= 0) {
          state.cart = state.cart.filter((cartItem) => (cartItem.cartKey || cartItem.id) !== cartKey);
        }
      }

      if (action === 'remove') {
        state.cart = state.cart.filter((cartItem) => (cartItem.cartKey || cartItem.id) !== cartKey);
      }

      resetCheckoutRequestId();
      renderCart();
    });
  });

  updateCartTotal();
}

function renderProducts() {
  const search = (document.querySelector('#catalogSearch').value
    || document.querySelector('#headerSearch').value).trim().toLowerCase();
  const publishedProducts = state.products.filter((product) =>
    product.published !== false && foodCategories.has(product.category));
  const selectedCategory = categoryFilter.value;
  const availableCategories = [...new Set(publishedProducts.map((product) => product.category))].sort();
  categoryFilter.innerHTML = '<option value="All">All categories</option>' + availableCategories
    .map((category) => `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`).join('');
  categoryFilter.value = availableCategories.includes(selectedCategory) ? selectedCategory : 'All';
  const filteredBySearch = publishedProducts.filter((product) =>
    !search || `${product.name} ${product.description || ''} ${product.category}`.toLowerCase().includes(search));
  const featuredProducts = filteredBySearch.filter((product) => product.featured);
  featuredProductGrid.innerHTML = featuredProducts.length
    ? renderProductCards(featuredProducts)
    : '';
  const filtered = filteredBySearch.filter((product) => {
    if (state.filter === 'All') return true;
    return product.category === state.filter;
  }).sort((first, second) => Number(second.featured) - Number(first.featured));

  if (!filtered.length) {
    productGrid.innerHTML = publishedProducts.length
      ? `<div class="menu-empty-state"><span class="menu-empty-icon" aria-hidden="true">⌕</span><div><h4>No sandwiches found</h4><p>Try another search or choose a different category.</p></div></div>`
      : `<div class="menu-empty-state"><span class="menu-empty-icon" aria-hidden="true">✦</span><div><h4>The menu is being prepared.</h4><p>Check back soon for sandwiches, sides, and drinks.</p></div></div>`;
    return;
  }

  productGrid.innerHTML = renderProductCards(filtered.filter((product) => !product.featured));

  document.querySelectorAll('#productGrid .product-card, #featuredProductGrid .product-card').forEach((card) => {
    const product = state.products.find((item) => item.id === card.querySelector('[data-product-id]')?.dataset.productId);
    if (!product || !Array.isArray(product.customizations)) return;
    card.querySelectorAll('[data-customization-product]').forEach((input) => {
      input.addEventListener('change', () => updateCustomizationPreview(card, product));
    });
    updateCustomizationPreview(card, product);
  });

  document.querySelectorAll('#productGrid .add-to-cart, #featuredProductGrid .add-to-cart').forEach((button) => {
    button.addEventListener('click', () => {
      const product = state.products.find((item) => item.id === button.dataset.productId);
      if (!product) return;

      const selectedOptions = Array.from(button.closest('.product-card').querySelectorAll('[data-customization-product]'))
        .filter((input) => input.checked)
        .map((input) => product.customizations.find((option) => option.id === input.dataset.customizationId))
        .filter(Boolean);
      const optionIds = selectedOptions.map((option) => option.id).sort();
      const cartKey = `${product.id}::${optionIds.join(',')}`;
      const existing = state.cart.find((item) => (item.cartKey || item.id) === cartKey);
      const currentQty = state.cart.filter((item) => item.id === product.id)
        .reduce((sum, item) => sum + item.quantity, 0);
      const availableStock = Number(product.stock || 0);

      if (currentQty + 1 > availableStock) {
        showNotice(`${product.name} only has ${availableStock} left in stock.`, true);
        return;
      }

      if (existing) {
        existing.quantity += 1;
      } else {
        const customizationTotal = selectedOptions.reduce((sum, option) => sum + Number(option.price), 0);
        state.cart.push({
          ...product,
          price: Number(product.price) + customizationTotal,
          quantity: 1,
          cartKey,
          selectedCustomizations: selectedOptions
        });
      }
      resetCheckoutRequestId();
      renderCart();
      if (isRestaurantPage) {
        button.closest('.product-card').querySelector('.cart-feedback').classList.remove('hidden');
        showNotice(`${product.name} added to your cart.`);
      }
    });
  });

  document.querySelectorAll('#productGrid .view-cart-link, #featuredProductGrid .view-cart-link').forEach((link) => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      cartButton.click();
    });
  });
}

function renderProductCards(products) {
  return products.map((product) => {
    const image = typeof product.image === 'string' && (
      /^https:\/\//i.test(product.image) || /^\/uploads\/[a-z0-9._-]+$/i.test(product.image)
    ) ? product.image : '';
    const imageMarkup = image
      ? `<img class="product-thumb" src="${escapeHtml(image)}" alt="${escapeHtml(product.name)}" loading="lazy" />`
      : `<div class="product-image"><span>PHLAPZ</span></div>`;
    const parsedStock = product.stock === null || product.stock === undefined || product.stock === ''
      ? null
      : Number(product.stock);
    const stock = Number.isFinite(parsedStock) ? parsedStock : null;
    const stockLabel = stock === null
      ? ''
      : stock <= 5
        ? `<span class="stock-pill low">${stock === 0 ? 'Out of stock' : `Only ${stock} left`}</span>`
        : `<span class="stock-pill">${stock} in stock</span>`;
    const featuredLabel = product.featured
      ? '<span class="featured-badge">Featured</span>'
      : '';
    const canOrder = foodCategories.has(product.category) && state.storefrontStatus.orderingEnabled;
    const hasPrice = product.price !== null && product.price !== undefined && Number.isFinite(Number(product.price));
    const buttonLabel = !canOrder
      ? 'Ordering unavailable'
      : stock === null
        ? 'Availability not set'
      : stock <= 0
        ? 'Sold out'
        : 'Add to cart';

    return `
      <article class="product-card${product.featured ? ' product-card-featured' : ''}">
        ${imageMarkup}
        <div class="product-content">
          <div class="product-meta">
            <span>${escapeHtml(product.category)}</span>
            <span class="product-price">${hasPrice ? `${isRestaurantPage ? 'CAD ' : ''}${formatCurrency(product.price)}` : 'Price to be confirmed'}</span>
          </div>
          ${featuredLabel}
          <h4>${escapeHtml(product.name)}</h4>
          <div class="product-description">${escapeHtml(product.description || '')}</div>
          ${Array.isArray(product.ingredients) && product.ingredients.length
            ? `<p class="food-details"><strong>Ingredients:</strong> ${escapeHtml(product.ingredients.join(', '))}</p>` : ''}
          ${Array.isArray(product.allergens) && product.allergens.length
            ? `<p class="food-details"><strong>Allergens:</strong> ${escapeHtml(product.allergens.join(', '))}</p>` : ''}
          ${Number(product.preparationMinutes) > 0
            ? `<p class="food-details">About ${Number(product.preparationMinutes)} min preparation</p>` : ''}
          ${Array.isArray(product.customizations) && product.customizations.length
            ? [...new Set(product.customizations.map((option) => option.group || 'Extras'))].map((group) => `
              <fieldset class="food-customizations"><legend>${escapeHtml(group)}</legend>${product.customizations
                .filter((option) => (option.group || 'Extras') === group).map((option) => `
                  <label><input type="${['bread', 'meat', 'cheese'].includes(group.toLowerCase()) ? 'radio' : 'checkbox'}"
                    ${['bread', 'meat', 'cheese'].includes(group.toLowerCase()) ? `name="custom-${escapeHtml(product.id)}-${escapeHtml(group)}"` : ''}
                    data-customization-product="${escapeHtml(product.id)}" data-customization-id="${escapeHtml(option.id)}" />
                      ${escapeHtml(option.name)}${Number(option.price) > 0 ? ` (+${formatCurrency(option.price)})` : ''}</label>`).join('')}</fieldset>`).join('') : ''}
          ${Array.isArray(product.customizations) && product.customizations.length
            ? `<p class="customization-preview" data-customization-preview aria-live="polite"></p>` : ''}
          ${stockLabel ? `<div class="stock-row">${stockLabel}</div>` : ''}
          <button data-product-id="${escapeHtml(product.id)}" class="add-to-cart"${stock === null || stock <= 0 || !canOrder ? ' disabled' : ''}>${buttonLabel}</button>
          ${isRestaurantPage ? '<p class="cart-feedback hidden" role="status">Added to cart. <a class="view-cart-link" href="#checkout">View cart / checkout</a></p>' : ''}
        </div>
      </article>
    `;
  }).join('');
}

function updateCustomizationPreview(card, product) {
  const preview = card.querySelector('[data-customization-preview]');
  if (!preview) return;
  const selected = Array.from(card.querySelectorAll('[data-customization-product]'))
    .filter((input) => input.checked)
    .map((input) => product.customizations.find((option) => option.id === input.dataset.customizationId))
    .filter(Boolean);
  const selections = selected.length
    ? selected.map((option) => `${option.group || 'Extras'}: ${option.name}`).join(', ')
    : 'No options selected';
  const basePrice = product.price === null || product.price === undefined || product.price === ''
    ? null : Number(product.price);
  const total = basePrice === null || !Number.isFinite(basePrice)
    ? 'Price to be confirmed'
    : formatCurrency(basePrice + selected.reduce((sum, option) => sum + Number(option.price), 0));
  preview.textContent = `Your selection: ${selections} · Item total: ${total}`;
}

function renderRetailProducts() {
  const search = (retailSearch.value || document.querySelector('#headerSearch').value).trim().toLowerCase();
  const publishedProducts = state.products.filter((product) =>
    product.published !== false && !foodCategories.has(product.category));
  const selectedCategory = retailCategoryFilter.value;
  const categories = [...new Set(publishedProducts.map((product) => product.category))].sort();
  retailCategoryFilter.innerHTML = '<option value="All">All categories</option>' + categories
    .map((category) => `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`).join('');
  retailCategoryFilter.value = categories.includes(selectedCategory) ? selectedCategory : 'All';
  const productId = new URLSearchParams(window.location.search).get('product');
  const product = productId && publishedProducts.find((entry) => entry.id === productId);
  retailProductDetail.classList.toggle('hidden', !productId);
  retailProductGrid.classList.toggle('hidden', Boolean(productId));

  if (productId) {
    if (!product) {
      retailDetailContent.innerHTML = '<div class="retail-detail-empty"><h2>Product unavailable</h2><p>This product is not currently published.</p></div>';
      document.title = 'Product unavailable | PHLAPZ Private Shop';
      return;
    }
    const image = typeof product.image === 'string' && (
      /^https:\/\//i.test(product.image) || /^\/uploads\/[a-z0-9._-]+$/i.test(product.image)
    ) ? product.image : '';
    const stock = product.stock === null || product.stock === undefined ? null : Number(product.stock);
    const canOrder = state.retailStatus.orderingEnabled && Number.isFinite(Number(product.price))
      && stock !== null && stock > 0;
    retailDetailContent.innerHTML = `
      <div class="retail-detail-layout">
        ${image ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(product.name)}" />` : '<div class="retail-detail-placeholder">PHLAPZ</div>'}
        <div class="retail-detail-copy">
          <p class="eyebrow">${escapeHtml(product.category)}</p>
          <h1>${escapeHtml(product.name)}</h1>
          <p class="retail-detail-price">${formatCurrency(product.price)}</p>
          <p>${escapeHtml(product.description || 'Product details will be updated by the shop.')}</p>
          <p class="retail-detail-availability">${stock === null ? 'Availability to be confirmed' : stock > 0 ? `${stock} available` : 'Currently out of stock'}</p>
          <button type="button" class="primary-button add-retail-detail"${canOrder ? '' : ' disabled'}>
            ${canOrder ? 'Add to cart' : 'Checkout unavailable'}
          </button>
          <p class="retail-detail-shipping">${state.retailStatus.shippingConfigured
            ? `Configured shipping: ${formatCurrency(state.retailStatus.shippingFee)} per order.`
            : 'Shipping details and fees are not configured yet.'}</p>
        </div>
      </div>`;
    document.title = `${product.name} | PHLAPZ Private Shop`;
    retailDetailContent.querySelector('.add-retail-detail')?.addEventListener('click', () => {
      addRetailProductToCart(product);
    });
    return;
  }

  document.title = 'PHLAPZ Private Shop | Discover What’s Next';
  const filtered = publishedProducts.filter((entry) => {
    const matchesSearch = !search
      || `${entry.name} ${entry.description || ''} ${entry.category}`.toLowerCase().includes(search);
    const matchesCategory = retailCategoryFilter.value === 'All'
      || entry.category === retailCategoryFilter.value;
    return matchesSearch && matchesCategory;
  }).sort((first, second) => {
    if (retailSort.value === 'default') return 0;
    const firstPrice = first.price !== null && first.price !== ''
      && Number.isFinite(Number(first.price)) ? Number(first.price) : Number.POSITIVE_INFINITY;
    const secondPrice = second.price !== null && second.price !== ''
      && Number.isFinite(Number(second.price)) ? Number(second.price) : Number.POSITIVE_INFINITY;
    if (!Number.isFinite(firstPrice)) return Number.isFinite(secondPrice) ? 1 : 0;
    if (!Number.isFinite(secondPrice)) return -1;
    return retailSort.value === 'price-ascending'
      ? firstPrice - secondPrice : secondPrice - firstPrice;
  });
  if (!filtered.length) {
    retailProductGrid.innerHTML = `<div class="menu-empty-state"><h3>${publishedProducts.length ? 'No products found' : 'The collection is being prepared'}</h3><p>${publishedProducts.length ? 'Try another search or category.' : 'Published products will appear here when the shop confirms their details.'}</p></div>`;
    return;
  }
  retailProductGrid.innerHTML = filtered.map((entry) => {
    const image = typeof entry.image === 'string' && (
      /^https:\/\//i.test(entry.image) || /^\/uploads\/[a-z0-9._-]+$/i.test(entry.image)
    ) ? entry.image : '';
    const stock = entry.stock === null || entry.stock === undefined ? null : Number(entry.stock);
    const canOrder = state.retailStatus.orderingEnabled && Number.isFinite(Number(entry.price))
      && stock !== null && stock > 0;
    return `
      <article class="product-card retail-product-card">
        ${image ? `<img class="product-thumb" src="${escapeHtml(image)}" alt="${escapeHtml(entry.name)}" loading="lazy" />` : '<div class="product-image"><span>PHLAPZ</span></div>'}
        <div class="product-content">
          <div class="product-meta"><span>${escapeHtml(entry.category)}</span><strong class="product-price">${formatCurrency(entry.price)}</strong></div>
          <h3><a href="/private-shop?product=${encodeURIComponent(entry.id)}">${escapeHtml(entry.name)}</a></h3>
          <p class="product-description">${escapeHtml(entry.description || '')}</p>
          <span class="retail-stock-label">${stock === null ? 'Availability to be confirmed' : stock > 0 ? `${stock} available` : 'Out of stock'}</span>
          <a class="retail-detail-link" href="/private-shop?product=${encodeURIComponent(entry.id)}">View product details ↗</a>
          <button type="button" class="add-to-cart" data-retail-product-id="${escapeHtml(entry.id)}"${canOrder ? '' : ' disabled'}>
            ${canOrder ? 'Add to cart' : 'Checkout unavailable'}
          </button>
        </div>
      </article>`;
  }).join('');
  retailProductGrid.querySelectorAll('[data-retail-product-id]').forEach((button) => {
    button.addEventListener('click', () => {
      const selectedProduct = state.products.find((entry) => entry.id === button.dataset.retailProductId);
      if (selectedProduct) addRetailProductToCart(selectedProduct);
    });
  });
}

function addRetailProductToCart(product) {
  if (!state.retailStatus.orderingEnabled) {
    showNotice('Private Shop checkout is not available until shipping and payment are configured.', true);
    return;
  }
  const availableStock = Number(product.stock || 0);
  const currentQuantity = state.cart.filter((item) => item.id === product.id)
    .reduce((sum, item) => sum + item.quantity, 0);
  if (currentQuantity >= availableStock) {
    showNotice(`${product.name} only has ${availableStock} available.`, true);
    return;
  }
  const existing = state.cart.find((item) => item.id === product.id);
  if (existing) {
    existing.quantity += 1;
  } else {
    state.cart.push({ ...product, price: Number(product.price), quantity: 1 });
  }
  resetCheckoutRequestId();
  renderCart();
}

function syncProductPublishFields() {
  const published = document.querySelector('#productPublished').checked;
  document.querySelector('#productPrice').required = published;
  document.querySelector('#productStock').required = published;
}

function resetProductForm() {
  state.editingProductId = null;
  productForm.reset();
  document.querySelector('#productPublished').checked = true;
  syncProductPublishFields();
  productSaveButton.textContent = 'Save product';
  cancelProductEditButton.classList.add('hidden');
}

function populateProductForm(product) {
  state.editingProductId = product.id;
  document.querySelector('#productName').value = product.name || '';
  document.querySelector('#productCategory').value = product.category || 'Signature Sandwiches';
  document.querySelector('#productPrice').value = product.price ?? '';
  document.querySelector('#productStock').value = product.stock ?? '';
  document.querySelector('#productPublished').checked = product.published !== false;
  syncProductPublishFields();
  document.querySelector('#productImage').value = product.image || '';
  document.querySelector('#productDescription').value = product.description || '';
  document.querySelector('#productIngredients').value = Array.isArray(product.ingredients) ? product.ingredients.join('\n') : '';
  document.querySelector('#productAllergens').value = Array.isArray(product.allergens) ? product.allergens.join('\n') : '';
  document.querySelector('#productPreparationMinutes').value = product.preparationMinutes || '';
  document.querySelector('#productCustomizations').value = Array.isArray(product.customizations)
    ? product.customizations.map((option) => `${option.group || 'Extras'} | ${option.name} | ${Number(option.price).toFixed(2)}`).join('\n') : '';
  productSaveButton.textContent = 'Update product';
  cancelProductEditButton.classList.remove('hidden');
}

function renderAdminProducts() {
  if (!state.user || state.user.role !== 'admin') {
    adminProductList.innerHTML = '';
    return;
  }

  const filteredProducts = state.products.filter((product) => isRetailPage
    ? !foodCategories.has(product.category) : foodCategories.has(product.category)).filter((product) => {
    const searchText = state.adminProductSearch.toLowerCase();
    const matchesSearch = !searchText || String(product.name).toLowerCase().includes(searchText) || product.description?.toLowerCase().includes(searchText) || String(product.category).toLowerCase().includes(searchText);
    const matchesCategory = state.adminProductCategory === 'All' || product.category === state.adminProductCategory;
    return matchesSearch && matchesCategory;
  });

  if (!filteredProducts.length) {
    adminProductList.innerHTML = '<p class="product-description">No products match your filters.</p>';
    return;
  }

  adminProductList.innerHTML = filteredProducts.map((product) => `
    <div class="admin-product-row">
      <div>
        <strong>${escapeHtml(product.name)}</strong>
        <div class="product-description">${product.published === false ? 'Unpublished draft · details required' : formatCurrency(product.price)} · ${escapeHtml(product.category)}</div>
      </div>
      <div class="row-actions">
        <button data-edit-id="${escapeHtml(product.id)}">Edit</button>
        <button class="danger-button" data-delete-id="${escapeHtml(product.id)}">Delete</button>
      </div>
    </div>
  `).join('');

  document.querySelectorAll('[data-edit-id]').forEach((button) => {
    button.addEventListener('click', () => {
      const product = state.products.find((item) => item.id === button.dataset.editId);
      if (product) {
        populateProductForm(product);
        window.scrollTo({ top: document.querySelector('#productForm').offsetTop - 20, behavior: 'smooth' });
      }
    });
  });

  document.querySelectorAll('[data-delete-id]').forEach((button) => {
    button.addEventListener('click', async () => {
      const id = button.dataset.deleteId;
      const response = await fetch(`/api/admin/products/${id}`, { method: 'DELETE' });
      if (response.ok) {
        if (state.editingProductId === id) {
          resetProductForm();
        }
        await fetchProducts();
      }
    });
  });
}

function renderAdminUsers() {
  if (!state.user || state.user.role !== 'admin') {
    adminUsersList.innerHTML = '';
    return;
  }

  const filteredUsers = state.users.filter((member) => {
    const searchText = state.memberSearch.toLowerCase();
    return !searchText || String(member.name || '').toLowerCase().includes(searchText)
      || String(member.email || '').toLowerCase().includes(searchText)
      || String(member.role || '').toLowerCase().includes(searchText);
  });

  if (!filteredUsers.length) {
    adminUsersList.innerHTML = '<p class="product-description">No members match your search.</p>';
    return;
  }

  adminUsersList.innerHTML = filteredUsers.map((member) => `
    <div class="admin-product-row">
      <div>
        <strong>${escapeHtml(member.name)}</strong>
        <div class="product-description">${escapeHtml(member.email)}</div>
      </div>
      <div class="row-actions">
        <select class="member-role-select" data-member-id="${escapeHtml(member.id)}">
          <option value="member" ${member.role === 'member' ? 'selected' : ''}>Member</option>
          <option value="admin" ${member.role === 'admin' ? 'selected' : ''}>Admin</option>
        </select>
        <div class="division-role-controls">
          ${[
    ['retail', 'Private Shop'],
    ['services', 'Services'],
    ['restaurant', 'Sandwich Shop']
  ].map(([division, label]) => `
            <label>${label}
              <select class="member-division-select" data-member-id="${escapeHtml(member.id)}" data-division="${division}">
                <option value="" ${!member.divisionRoles?.[division] ? 'selected' : ''}>No access</option>
                <option value="admin" ${member.divisionRoles?.[division] === 'admin' ? 'selected' : ''}>Division admin</option>
                <option value="staff" ${member.divisionRoles?.[division] === 'staff' ? 'selected' : ''}>Staff</option>
              </select>
            </label>
          `).join('')}
        </div>
        <button class="danger-button" data-delete-member-id="${escapeHtml(member.id)}">Remove</button>
      </div>
    </div>
  `).join('');

  document.querySelectorAll('.member-role-select').forEach((select) => {
    select.addEventListener('change', async (event) => {
      const id = event.target.dataset.memberId;
      const role = event.target.value;
      const response = await fetch(`/api/admin/users/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role })
      });
      if (response.ok) {
        await fetchUsers();
        await fetchAdminSummary();
      } else {
        const result = await response.json();
        showNotice(result.error || 'Unable to update member access.', true);
        await fetchUsers();
      }
    });
  });

  document.querySelectorAll('.member-division-select').forEach((select) => {
    select.addEventListener('change', async (event) => {
      const { memberId, division } = event.target.dataset;
      const member = state.users.find((entry) => entry.id === memberId);
      if (!member || !['retail', 'services', 'restaurant'].includes(division)) return;
      const divisionRoles = { ...(member.divisionRoles || {}) };
      if (event.target.value) divisionRoles[division] = event.target.value;
      else delete divisionRoles[division];
      const response = await fetch(`/api/admin/users/${memberId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ divisionRoles })
      });
      if (response.ok) {
        await fetchUsers();
      } else {
        const result = await response.json();
        showNotice(result.error || 'Unable to update division access.', true);
        await fetchUsers();
      }
    });
  });

  document.querySelectorAll('[data-delete-member-id]').forEach((button) => {
    button.addEventListener('click', async () => {
      const id = button.dataset.deleteMemberId;
      if (confirm('Are you sure you want to remove this member? This cannot be undone.')) {
        const response = await fetch(`/api/admin/users/${id}`, { method: 'DELETE' });
        if (response.ok) {
          await fetchUsers();
          await fetchAdminSummary();
        } else {
          const result = await response.json();
          showNotice(result.error || 'Unable to remove the member.', true);
        }
      }
    });
  });
}

function getVisibleDivisionRoles() {
  if (state.user?.role === 'admin') {
    return { retail: 'admin', services: 'admin', restaurant: 'admin' };
  }
  return Object.fromEntries(Object.entries(state.user?.divisionRoles || {})
    .filter(([division, role]) => ['retail', 'services', 'restaurant'].includes(division)
      && ['admin', 'staff'].includes(role)));
}

async function loadDivisionDashboard() {
  const visibleRoles = getVisibleDivisionRoles();
  if (!state.user || !Object.keys(visibleRoles).length) {
    showAuth();
    return;
  }

  authSection.classList.add('hidden');
  homeSection.classList.add('hidden');
  storeSection.classList.add('hidden');
  privateShopSection.classList.add('hidden');
  servicesSection.classList.add('hidden');
  checkoutSection.classList.add('hidden');
  customerOrdersSection.classList.add('hidden');
  adminSection.classList.add('hidden');
  divisionAdminSection.classList.remove('hidden');
  divisionAdminLink.classList.add('hidden');
  divisionAdminContent.innerHTML = '<p class="product-description">Loading division data…</p>';

  const divisions = [
    { key: 'retail', route: 'private-shop', label: 'PHLAPZ Private Shop' },
    { key: 'services', route: 'services', label: 'PHLAPZ Services' },
    { key: 'restaurant', route: 'sandwich-shop', label: 'PHLAPZ Sandwich Shop' }
  ].filter((division) => visibleRoles[division.key]);

  try {
    const panels = await Promise.all(divisions.map(async (division) => {
      const resources = ['products', 'orders', 'enquiries'];
      const responses = await Promise.all(resources.map((resource) =>
        fetch(`/api/division-admin/${division.route}/${resource}`)));
      const results = await Promise.all(responses.map(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || `Unable to load ${division.label}.`);
        return data;
      }));
      return {
        ...division,
        role: visibleRoles[division.key],
        products: results[0],
        orders: results[1],
        enquiries: results[2]
      };
    }));

    divisionAdminContent.innerHTML = panels.map((panel) => `
      <section class="division-admin-panel">
        <p class="eyebrow small">${panel.role === 'admin' ? 'DIVISION ADMIN' : 'DIVISION STAFF'}</p>
        <h3>${panel.label}</h3>
        <h4>Products and menu</h4>
        ${panel.products.length ? `<ul class="division-admin-list">${panel.products.map((product) => `
          <li>
            <strong>${escapeHtml(product.name)}</strong>
            <span>${escapeHtml(product.category)} · ${product.published === false ? 'Unpublished' : 'Published'} · ${product.price == null ? 'Price not set' : `CAD $${Number(product.price).toFixed(2)}`} · ${product.stock == null ? 'Stock not set' : `${Number(product.stock)} in stock`}</span>
            ${panel.role === 'admin' ? `<form class="division-product-form" data-update-product="${escapeHtml(product.id)}" data-division="${panel.route}">
              <label>Price (CAD)<input type="number" min="0" max="1000000" step="0.01" data-product-price value="${product.price == null ? '' : escapeHtml(product.price)}"></label>
              <label>Stock<input type="number" min="0" step="1" data-product-stock value="${product.stock == null ? '' : escapeHtml(product.stock)}"></label>
              <label class="division-published-control"><input type="checkbox" data-product-published ${product.published === false ? '' : 'checked'}> Published</label>
              <button class="secondary-button" type="submit">Save product</button>
            </form>` : ''}
          </li>
        `).join('')}</ul>` : '<p class="product-description">No products in this division.</p>'}
        <h4>Orders</h4>
        ${panel.orders.length ? `<ul class="division-admin-list">${panel.orders.map((order) => {
    const nextStatuses = order.fulfillmentStatus === 'NOT_STARTED' ? ['PROCESSING']
      : order.fulfillmentStatus === 'PROCESSING' ? ['SHIPPED', 'COMPLETED']
        : order.fulfillmentStatus === 'SHIPPED' ? ['COMPLETED'] : [];
    return `
            <li>
              <strong>${escapeHtml(order.customerName || 'Customer')} · ${escapeHtml(order.id)}</strong>
              <span>${escapeHtml(order.customerEmail || '')} · ${escapeHtml(order.fulfillmentStatus || 'NOT_STARTED')}</span>
              ${nextStatuses.length ? `<div class="division-admin-action">
                <select data-order-status data-record-id="${escapeHtml(order.id)}">
                  ${nextStatuses.map((status) => `<option value="${status}">${status}</option>`).join('')}
                </select>
                <button class="secondary-button" type="button" data-update-order="${escapeHtml(order.id)}" data-division="${panel.route}">Update</button>
              </div>` : ''}
            </li>`;
  }).join('')}</ul>` : '<p class="product-description">No orders in this division.</p>'}
        <h4>Enquiries</h4>
        ${panel.enquiries.length ? `<ul class="division-admin-list">${panel.enquiries.map((enquiry) => `
          <li>
            <strong>${escapeHtml(enquiry.name || 'Customer')} · ${escapeHtml(enquiry.id)}</strong>
            <span>${escapeHtml(enquiry.email || '')} · ${escapeHtml(enquiry.city || '')} · ${escapeHtml(enquiry.status || 'NEW')}</span>
            <p>${escapeHtml(enquiry.details || '')}</p>
            ${enquiry.status !== 'CLOSED' ? `<div class="division-admin-action">
              <select data-enquiry-status data-record-id="${escapeHtml(enquiry.id)}">
                ${['IN_REVIEW', 'CONTACTED', 'CLOSED'].map((status) => `<option value="${status}">${status}</option>`).join('')}
              </select>
              <button class="secondary-button" type="button" data-update-enquiry="${escapeHtml(enquiry.id)}" data-division="${panel.route}">Update</button>
            </div>` : ''}
          </li>
        `).join('')}</ul>` : '<p class="product-description">No enquiries in this division.</p>'}
      </section>
    `).join('');
  } catch (error) {
    divisionAdminContent.innerHTML = `<p class="error-message">${escapeHtml(error.message || 'Division data could not be loaded.')}</p>`;
  }
}

divisionAdminContent.addEventListener('click', async (event) => {
  const orderButton = event.target.closest('[data-update-order]');
  const enquiryButton = event.target.closest('[data-update-enquiry]');
  const button = orderButton || enquiryButton;
  if (!button) return;
  const isOrder = Boolean(orderButton);
  const id = isOrder ? button.dataset.updateOrder : button.dataset.updateEnquiry;
  const selector = isOrder ? '[data-order-status]' : '[data-enquiry-status]';
  const statusControl = [...divisionAdminContent.querySelectorAll(selector)]
    .find((element) => element.dataset.recordId === id);
  const route = isOrder
    ? `/api/division-admin/${button.dataset.division}/orders/${encodeURIComponent(id)}/fulfillment`
    : `/api/division-admin/${button.dataset.division}/enquiries/${encodeURIComponent(id)}`;
  button.disabled = true;
  try {
    const response = await fetch(route, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: statusControl?.value })
    });

    divisionAdminContent.addEventListener('submit', async (event) => {
      const form = event.target.closest('[data-update-product]');
      if (!form) return;
      event.preventDefault();
      const button = form.querySelector('button[type="submit"]');
      button.disabled = true;
      try {
        const response = await fetch(`/api/division-admin/${form.dataset.division}/products/${encodeURIComponent(form.dataset.updateProduct)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            price: form.querySelector('[data-product-price]').value === ''
              ? null : Number(form.querySelector('[data-product-price]').value),
            stock: form.querySelector('[data-product-stock]').value === ''
              ? null : Number(form.querySelector('[data-product-stock]').value),
            published: form.querySelector('[data-product-published]').checked
          })
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Unable to update product.');
        await loadDivisionDashboard();
        showNotice('Division product updated.');
      } catch (error) {
        showNotice(error.message || 'Unable to update product.', true);
        button.disabled = false;
      }
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Unable to update division data.');
    await loadDivisionDashboard();
  } catch (error) {
    showNotice(error.message || 'Unable to update division data.', true);
    button.disabled = false;
  }
});

function renderAdminOrders() {
  if (!state.user || state.user.role !== 'admin') {
    adminOrdersList.innerHTML = '';
    return;
  }

  const filteredOrders = state.orders.filter((order) => {
    const searchText = state.orderSearch.toLowerCase();
    const matchesSearch = !searchText || String(order.customerName || '').toLowerCase().includes(searchText)
      || String(order.customerEmail || '').toLowerCase().includes(searchText)
      || String(order.id || '').toLowerCase().includes(searchText) || String(order.amount).includes(searchText);
    const matchesStatus = state.orderStatus === 'All'
      || (state.orderStatus.startsWith('payment:')
        ? String(order.paymentStatus || '').toUpperCase() === state.orderStatus.slice(8)
        : String(order.orderStatus || order.status || '').toUpperCase() === state.orderStatus
          || String(order.fulfillmentStatus || '').toUpperCase() === state.orderStatus);
    const division = order.division || (order.salesChannel === 'website' ? 'restaurant' : 'retail');
    const matchesDivision = state.orderDivision === 'all' || division === state.orderDivision;
    return matchesSearch && matchesStatus && matchesDivision;
  });

  if (!filteredOrders.length) {
    adminOrdersList.innerHTML = '<p class="product-description">No orders match your filters.</p>';
    return;
  }

  adminOrdersList.innerHTML = filteredOrders.map((order) => {
    const status = String(order.orderStatus || order.status || 'PENDING_CONFIRMATION').toUpperCase();
    const paymentStatus = String(order.paymentStatus || 'PENDING').toUpperCase();
    const fulfillmentStatus = String(order.fulfillmentStatus || 'NOT_STARTED').toUpperCase();
    const items = (order.items || []).map((item) =>
      `<li>${escapeHtml(item.name)} × ${Number(item.quantity)} — ${formatCurrency(item.price)}</li>`).join('');
    const itemSummary = (order.items || []).map((item) =>
      `${escapeHtml(item.name)} × ${Number(item.quantity)}`).join(', ');
    const address = order.address
      ? [order.address.street, order.address.unit, order.address.city, order.address.province, order.address.postalCode, order.address.country].filter(Boolean).join(', ')
      : 'Not provided';
    const history = (order.history || []).map((entry) =>
      `<li><strong>${escapeHtml(entry.action)}</strong> · ${escapeHtml(entry.at)} · ${escapeHtml(entry.actor)}${entry.details ? ` — ${escapeHtml(entry.details)}` : ''}</li>`).join('');
    const notes = (order.internalNotes || []).map((entry) =>
      `<li>${escapeHtml(entry.at)} · ${escapeHtml(entry.actor)}: ${escapeHtml(entry.note)}</li>`).join('');
    const notifications = Object.entries(order.emailNotifications || {}).map(([event, delivery]) => {
      const stateText = Object.entries(delivery).map(([recipient, result]) => `${recipient}: ${result.status}`).join(', ');
      return `<li>${escapeHtml(event)} — ${escapeHtml(stateText)}</li>`;
    }).join('');
    const paymentRef = order.stripeSessionId || order.stripePaymentIntent || '';
    const canReject = !['REJECTED', 'CANCELLED'].includes(status)
      && !['SHIPPED', 'COMPLETED'].includes(fulfillmentStatus);
    const paid = paymentStatus === 'PAID';
    return `
      <article class="admin-order-card">
        <div class="admin-order-heading">
          <div>
            <strong>${escapeHtml(order.customerName || 'Customer')}</strong>
            <div class="product-description">${escapeHtml(order.customerEmail || 'No email')} · ${escapeHtml(order.createdAt || '')}</div>
            <div class="product-description">Order ${escapeHtml(order.id)}</div>
          </div>
          <div class="admin-order-statuses">
            <span class="pill">${escapeHtml(status)}</span>
            <span class="pill">${escapeHtml(paymentStatus)}</span>
            <span class="pill">${escapeHtml(fulfillmentStatus)}</span>
            <strong>${formatCurrency(order.amount)}</strong>
          </div>
        </div>
        <div class="product-description">Channel: ${escapeHtml(order.salesChannel || 'website')} · ${escapeHtml(order.paymentMethodName || order.paymentMethod || 'Unknown payment')} · ${itemSummary}</div>
        <details class="admin-order-details">
          <summary>Order details, history, and notes</summary>
          <p><strong>Phone:</strong> ${escapeHtml(order.phone || 'Not provided')}</p>
          <p><strong>Fulfillment:</strong> ${escapeHtml(order.fulfillmentMethod || 'delivery')}${order.pickupTime ? ` · Requested pickup ${escapeHtml(order.pickupTime)}` : ''}${order.deliveryTime ? ` · Delivery ${escapeHtml(order.deliveryTime)}` : ''}</p>
          <p><strong>Address:</strong> ${escapeHtml(address)}</p>
          ${order.customerNotes ? `<p><strong>Customer notes:</strong> ${escapeHtml(order.customerNotes)}</p>` : ''}
          <ul>${items}</ul>
          <p>Subtotal ${formatCurrency(order.subtotal)} · Shipping ${formatCurrency(order.shipping)} · Tax ${formatCurrency(order.tax)} (${escapeHtml(order.taxJurisdiction || 'unconfigured')}) · Total ${formatCurrency(order.amount)}</p>
          ${order.paymentInstructions ? `<p><strong>Payment instructions:</strong> ${escapeHtml(order.paymentInstructions)}</p>` : ''}
          ${paymentRef ? `<p><strong>Stripe reference:</strong> ${escapeHtml(paymentRef)}</p>` : ''}
          ${order.refundId ? `<p><strong>Refund:</strong> ${escapeHtml(order.refundId)} · ${escapeHtml(order.refundStatus || '')}</p>` : ''}
          ${order.refundError ? `<p class="form-error">${escapeHtml(order.refundError)}</p>` : ''}
          ${notes ? `<h5>Internal notes</h5><ul>${notes}</ul>` : '<p>No internal notes.</p>'}
          ${history ? `<h5>Order history</h5><ul>${history}</ul>` : ''}
          ${notifications ? `<h5>Email delivery</h5><ul>${notifications}</ul>` : ''}
        </details>
        <div class="admin-order-actions">
          ${status === 'PENDING_CONFIRMATION' ? `<button class="primary-button" data-order-action="confirm" data-order-id="${escapeHtml(order.id)}" ${paid ? '' : 'disabled'}>Confirm paid order</button>` : ''}
          ${status === 'PENDING_CONFIRMATION' && !paid ? `<button class="secondary-button" data-order-action="confirm_unpaid" data-order-id="${escapeHtml(order.id)}">Confirm unpaid exception</button>` : ''}
          ${canReject ? `<button class="secondary-button" data-order-action="reject" data-order-id="${escapeHtml(order.id)}">Reject</button><button class="secondary-button" data-order-action="cancel" data-order-id="${escapeHtml(order.id)}">Cancel</button>` : ''}
          ${order.paymentMethod === 'manual' && ['AWAITING_PAYMENT', 'PENDING', 'FAILED'].includes(paymentStatus) && ['PENDING_CONFIRMATION', 'CONFIRMED'].includes(status)
            ? `<button class="secondary-button" data-order-action="mark_payment_received" data-order-id="${escapeHtml(order.id)}">Verify manual payment</button>` : ''}
          ${paid && status === 'CONFIRMED' ? `
            <select data-fulfillment-order-id="${escapeHtml(order.id)}" aria-label="Update fulfillment status">
              <option value="">Update fulfillment</option>
              ${fulfillmentStatus === 'NOT_STARTED' ? '<option value="PROCESSING">Processing</option>' : ''}
              ${fulfillmentStatus === 'PROCESSING' ? '<option value="SHIPPED">Shipped</option><option value="COMPLETED">Completed</option>' : ''}
              ${fulfillmentStatus === 'SHIPPED' ? '<option value="COMPLETED">Completed</option>' : ''}
            </select>` : ''}
          ${['REJECTED', 'CANCELLED'].includes(status) && order.paymentMethod === 'stripe' && paid
            ? `<button class="secondary-button" data-order-action="refund" data-order-id="${escapeHtml(order.id)}">Issue Stripe refund</button>` : ''}
          ${['REJECTED', 'CANCELLED'].includes(status) && order.paymentMethod === 'manual' && paid
            ? `<button class="secondary-button" data-order-action="mark_manual_refunded" data-order-id="${escapeHtml(order.id)}">Confirm manual refund</button>` : ''}
          <button class="secondary-button" data-order-action="resend_email" data-order-id="${escapeHtml(order.id)}">Retry failed emails</button>
        </div>
        <div class="admin-order-note">
          <input type="text" maxlength="2000" placeholder="Add internal note" data-order-note-id="${escapeHtml(order.id)}" />
          <button class="secondary-button" data-order-action="note" data-order-id="${escapeHtml(order.id)}">Add note</button>
        </div>
      </article>`;
  }).join('');

  adminOrdersList.querySelectorAll('[data-order-action]').forEach((button) => {
    button.addEventListener('click', async () => {
      const id = button.dataset.orderId;
      const action = button.dataset.orderAction;
      if (action === 'refund' && !window.confirm('Issue a full refund through Stripe?')) return;
      const payload = { action };
      if (action === 'note') {
        const noteInput = adminOrdersList.querySelector(`[data-order-note-id="${CSS.escape(id)}"]`);
        payload.note = noteInput?.value || '';
      }
      button.disabled = true;
      try {
        if (action === 'refund') {
          const response = await fetch(`/api/admin/orders/${id}/refund`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({})
          });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || 'Refund request failed.');
        } else {
          const response = await fetch(`/api/admin/orders/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || 'Unable to update the order.');
          if (action === 'resend_email') showNotice('Failed customer/owner emails were retried.');
        }
        await fetchOrders();
        await fetchAdminSummary();
      } catch (error) {
        showNotice(error.message || 'Unable to update the order.', true);
        await fetchOrders();
      }
    });
  });
  adminOrdersList.querySelectorAll('[data-fulfillment-order-id]').forEach((select) => {
    select.addEventListener('change', async () => {
      if (!select.value) return;
      const response = await fetch(`/api/admin/orders/${select.dataset.fulfillmentOrderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'fulfillment', fulfillmentStatus: select.value })
      });
      const result = await response.json();
      if (!response.ok) showNotice(result.error || 'Unable to update fulfillment.', true);
      await fetchOrders();
    });
  });
}

function setAdminView(view) {
  adminTabs.forEach((button) => {
    button.classList.toggle('active', button.dataset.adminView === view);
  });

  adminPanels.forEach((panel) => {
    const isActive = panel.id === (
      view === 'overview' ? 'adminOverviewPanel' :
      view === 'products' ? 'adminProductsPanel' :
      view === 'members' ? 'adminMembersPanel' :
      view === 'orders' ? 'adminOrdersPanel' :
      view === 'catering' ? 'adminCateringPanel' :
      view === 'services' ? 'adminServicesPanel' :
      view === 'ceo' ? 'adminCeoPanel' :
      'adminSettingsPanel'
    );
    panel.classList.toggle('hidden', !isActive);
    panel.classList.toggle('active', isActive);
  });

  if (view === 'settings') {
    fetchStoreHealth();
    loadPaymentSettings();
    loadBusinessSettings();
    loadRetailSettings();
  }
  if (view === 'services') {
    fetchServiceInquiries();
  }
  if (view === 'catering') {
    fetchCateringInquiries();
  }
}

async function initializeCeoPanel() {
  const tab = document.querySelector('#ceoAdminTab');
  if (!tab || !state.user || state.user.role !== 'admin') return;

  try {
    const response = await fetch('/api/admin/ceo/access');
    state.ceoAvailable = response.ok;
    tab.classList.toggle('hidden', !state.ceoAvailable);
    if (!state.ceoAvailable && document.querySelector('#adminCeoPanel').classList.contains('active')) {
      setAdminView('overview');
    }
  } catch (error) {
    state.ceoAvailable = false;
    tab.classList.add('hidden');
    console.error('[AI CEO] Unable to check owner access:', error.message);
  }
}

async function sendCeoCommand() {
  const commandField = document.querySelector('#ceoCommand');
  const output = document.querySelector('#ceoResponse');
  const button = document.querySelector('#ceoSend');
  const command = commandField.value.trim();

  if (!command || command.length > 2000) {
    output.textContent = 'Enter a command of 1 to 2000 characters.';
    return;
  }

  button.disabled = true;
  output.textContent = 'Contacting AI CEO...';
  try {
    const response = await fetch('/api/admin/ceo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ command })
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'AI CEO request failed.');
    }
    output.textContent = data.answer;
  } catch (error) {
    output.textContent = error.message || 'AI CEO service is temporarily unavailable.';
  } finally {
    button.disabled = false;
  }
}

async function fetchAdminSummary() {
  if (!state.user || state.user.role !== 'admin') return;

  const response = await fetch('/api/admin/summary');
  if (!response.ok) return;

  const summary = await response.json();
  statUsers.textContent = String(summary.users || 0);
  statProducts.textContent = String(summary.products || 0);
  statOrders.textContent = String(summary.orders || 0);
  statRevenue.textContent = formatCurrency(summary.revenue);
  statLowStock.textContent = String(summary.lowStockCount || 0);

  recentMembersList.innerHTML = (summary.recentMembers || []).map((member) => `
    <div class="compact-row">
      <div>
        <strong>${escapeHtml(member.name)}</strong>
        <span>${escapeHtml(member.email)}</span>
      </div>
      <span class="pill">${escapeHtml(member.role)}</span>
    </div>
  `).join('') || '<p class="product-description">No recent members.</p>';

  recentOrdersList.innerHTML = (summary.recentOrders || []).map((order) => `
    <div class="compact-row">
      <div>
        <strong>${escapeHtml(order.customerName)}</strong>
        <span>${escapeHtml(order.status)}</span>
      </div>
      <strong>${formatCurrency(order.amount)}</strong>
    </div>
  `).join('') || '<p class="product-description">No recent orders.</p>';
}

async function fetchStoreHealth() {
  if (!state.user || state.user.role !== 'admin') return;

  const response = await fetch('/api/admin/health');
  if (!response.ok) return;

  const health = await response.json();
  const statusColor = health.storeHealth === 'running' ? '#3d9d5c' : '#d32f2f';
  
  let widget = `
    <div class="health-indicators">
      <div class="health-indicator" style="border-color: ${statusColor}">
        <span style="color: ${statusColor}">●</span>
        <strong>Store is ${health.storeHealth}</strong>
      </div>
      <div class="metric-row">
        <span>Today's orders:</span>
        <strong>${health.todaysOrders}</strong>
      </div>
      <div class="metric-row">
        <span>Unfulfilled orders:</span>
        <strong style="color: ${health.unfulfilledOrders > 0 ? '#ff7d5b' : '#3d9d5c'}">${health.unfulfilledOrders}</strong>
      </div>
      <div class="metric-row">
        <span>Average order value:</span>
        <strong>${formatCurrency(health.avgOrderValue)}</strong>
      </div>
    </div>
  `;

  if (health.lowStockProducts && health.lowStockProducts.length > 0) {
    widget += `<div class="alert-box"><strong>Low stock alert:</strong> ${health.lowStockProducts.map((p) => `${escapeHtml(p.name)} (${p.stock})`).join(', ')}</div>`;
  }

  storeHealthWidget.innerHTML = widget;
}

async function fetchProducts() {
  const endpoint = state.user ? '/api/products' : isRestaurantPage ? '/api/menu' : '/api/shop';
  const response = await fetch(endpoint);
  if (!response.ok) {
    productGrid.innerHTML = '<p class="product-description">Products could not be loaded. Please try again.</p>';
    featuredProductGrid.innerHTML = '';
    showNotice('The product catalog could not be loaded.', true);
    return;
  }

  state.products = await response.json();
  state.products = state.products.filter((product) => isRestaurantPage
    ? foodCategories.has(product.category) : !foodCategories.has(product.category));
  if (isRetailPage) renderRetailProducts();
  else renderProducts();
  renderAdminProducts();
}

async function loadRetailStatus() {
  const response = await fetch('/api/retail-status');
  if (!response.ok) {
    showNotice('Private Shop availability could not be loaded.', true);
    return;
  }
  state.retailStatus = await response.json();
  document.querySelector('#retailAvailability').textContent = state.retailStatus.orderingEnabled
    ? `Checkout available · ${formatCurrency(state.retailStatus.shippingFee)} shipping per order`
    : 'Checkout is not available until shipping, payment, tax, and order acceptance are configured.';
  if (isRetailPage) {
    const fulfillmentSelect = document.querySelector('#checkoutFulfillmentMethod');
    fulfillmentSelect.innerHTML = '<option value="delivery">Shipping</option>';
    fulfillmentSelect.value = 'delivery';
    document.querySelector('#deliveryTerms').textContent = state.retailStatus.shippingConfigured
      ? `Flat shipping fee: ${formatCurrency(state.retailStatus.shippingFee)} per order.`
      : 'Shipping, taxes, and payment must be configured before checkout is available.';
    document.querySelector('#deliveryFeeLabel').textContent = 'Shipping';
    document.querySelector('#checkoutFieldsHeading').textContent = 'Shipping details';
    updateCheckoutFulfillmentFields();
    renderRetailProducts();
    renderCart();
  }
}

function updateCheckoutFulfillmentFields() {
  const fulfillmentMethod = document.querySelector('#checkoutFulfillmentMethod').value;
  const isDelivery = isRetailPage || fulfillmentMethod === 'delivery';
  const hasAddress = isRetailPage || isDelivery;
  document.querySelector('#deliveryAddressFields').classList.toggle('hidden', !isDelivery);
  document.querySelector('#pickupTimeField').classList.toggle('hidden', isDelivery || isRetailPage);
  document.querySelector('#checkoutStreet').required = hasAddress;
  document.querySelector('#checkoutCity').required = hasAddress;
  document.querySelector('#checkoutPostalCode').required = hasAddress;
  document.querySelector('#checkoutProvince').required = hasAddress;
  document.querySelector('#checkoutCountry').required = hasAddress;
  document.querySelector('#checkoutPhone').required = isDelivery && !isRetailPage;
  document.querySelector('#checkoutPickupTime').required = !isDelivery;
  document.querySelector('#deliveryFeeLabel').textContent = isRetailPage
    ? 'Shipping' : isDelivery ? 'Delivery fee' : 'Pickup';
}

async function loadStorefrontStatus() {
  const response = await fetch('/api/storefront-status');
  if (!response.ok) {
    showNotice('Store availability could not be loaded.', true);
    return;
  }
  state.storefrontStatus = await response.json();
  document.querySelector('#storefrontAvailability').textContent = state.storefrontStatus.temporarilyClosed
    ? 'Online ordering temporarily paused'
    : state.storefrontStatus.orderingEnabled
      ? [state.storefrontStatus.pickupEnabled ? 'Pickup' : '', state.storefrontStatus.deliveryEnabled ? 'delivery' : '']
        .filter(Boolean).join(' and ') + ' ordering is open'
      : 'Online ordering is not available yet';
  document.querySelector('#restaurantOrderDetails').textContent = state.storefrontStatus.orderingEnabled
    ? 'Choose an available pickup or delivery option at checkout.'
    : 'Pickup and delivery details will be shared once ordering is enabled.';
  const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  const hoursText = weekdays.map((day) => {
    const interval = state.storefrontStatus.hours?.[day];
    return interval ? `${day[0].toUpperCase()}${day.slice(1)} ${interval.open}–${interval.close}` : '';
  }).filter(Boolean);
  document.querySelector('#kitchenHours').textContent = hoursText.length
    ? `Toronto hours: ${hoursText.join(' · ')}`
    : 'Opening hours to be confirmed';
  const fulfillmentSelect = document.querySelector('#checkoutFulfillmentMethod');
  const fulfillmentOptions = state.storefrontStatus.orderingEnabled ? [
    ...(state.storefrontStatus.deliveryEnabled ? [{ id: 'delivery', name: 'Delivery (ASAP)' }] : []),
    ...(state.storefrontStatus.pickupEnabled ? [{ id: 'pickup', name: 'Pickup' }] : [])
  ] : [];
  fulfillmentSelect.innerHTML = fulfillmentOptions.map((option) =>
    `<option value="${option.id}">${escapeHtml(option.name)}</option>`).join('');
  fulfillmentSelect.value = fulfillmentOptions.some((option) => option.id === 'delivery')
    ? 'delivery' : fulfillmentOptions[0]?.id || '';
  const deliveryAreas = state.storefrontStatus.orderingEnabled && state.storefrontStatus.deliveryEnabled
    && Array.isArray(state.storefrontStatus.deliveryAreas) ? state.storefrontStatus.deliveryAreas : [];
  document.querySelector('#checkoutCity').placeholder = deliveryAreas.length
    ? `Available in: ${deliveryAreas.join(', ')}`
    : 'City';
  document.querySelector('#deliveryTerms').textContent = state.storefrontStatus.orderingEnabled
    && state.storefrontStatus.deliveryEnabled && deliveryAreas.length
    ? `Delivery available in ${deliveryAreas.join(' and ')}. ${formatCurrency(state.storefrontStatus.deliveryFeePerItem)} delivery ${state.storefrontStatus.deliveryFeeMode === 'per-order' ? 'per order' : 'per sandwich'}. Orders are delivered ASAP during posted kitchen hours.`
    : 'Pickup and delivery options will be posted once online ordering is enabled.';
  updateCheckoutFulfillmentFields();
  const earliestPickup = new Date(Date.now() + Number(state.storefrontStatus.minimumLeadMinutes || 0) * 60_000);
  const timezoneOffset = earliestPickup.getTimezoneOffset() * 60_000;
  document.querySelector('#checkoutPickupTime').min = new Date(earliestPickup.getTime() - timezoneOffset)
    .toISOString().slice(0, 16);
  updateCartTotal();
}

function renderAdminServiceInquiries() {
  if (!state.user || state.user.role !== 'admin') {
    serviceInquiriesList.innerHTML = '';
    return;
  }
  if (!state.serviceRequests.length) {
    serviceInquiriesList.innerHTML = '<p class="product-description">No service enquiries have been received.</p>';
    return;
  }
  serviceInquiriesList.innerHTML = state.serviceRequests.map((request) => `
    <article class="admin-order-card">
      <div class="admin-order-heading">
        <div>
          <strong>${escapeHtml(request.name)}</strong>
          <div class="product-description">${escapeHtml(request.customerType)} · ${escapeHtml(request.serviceType)} · ${escapeHtml(request.createdAt)}</div>
          <div class="product-description">${escapeHtml(request.email)}${request.phone ? ` · ${escapeHtml(request.phone)}` : ''}</div>
          <div class="product-description">${escapeHtml(request.city)}${request.postalCode ? `, ${escapeHtml(request.postalCode)}` : ''}</div>
        </div>
        <label>Enquiry status
          <select data-service-status-id="${escapeHtml(request.id)}">
            ${['NEW', 'IN_REVIEW', 'CONTACTED', 'CLOSED'].map((status) =>
              `<option value="${status}" ${request.status === status ? 'selected' : ''}>${status.replace('_', ' ')}</option>`).join('')}
          </select>
        </label>
      </div>
      <p>${escapeHtml(request.details)}</p>
    </article>
  `).join('');
  serviceInquiriesList.querySelectorAll('[data-service-status-id]').forEach((select) => {
    select.addEventListener('change', async () => {
      const response = await fetch(`/api/admin/services/quote-requests/${encodeURIComponent(select.dataset.serviceStatusId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: select.value })
      });
      const result = await response.json();
      if (!response.ok) {
        showNotice(result.error || 'Unable to update service enquiry.', true);
        await fetchServiceInquiries();
        return;
      }
      showNotice('Service enquiry status updated.');
      await fetchServiceInquiries();
    });
  });
}

function renderAdminCateringInquiries() {
  if (!state.user || state.user.role !== 'admin') {
    cateringInquiriesList.innerHTML = '';
    return;
  }
  if (!state.cateringRequests.length) {
    cateringInquiriesList.innerHTML = '<p class="product-description">No catering enquiries have been received.</p>';
    return;
  }
  cateringInquiriesList.innerHTML = state.cateringRequests.map((request) => `
    <article class="admin-order-card">
      <div class="admin-order-heading">
        <div>
          <strong>${escapeHtml(request.name)}${request.organization ? ` · ${escapeHtml(request.organization)}` : ''}</strong>
          <div class="product-description">${escapeHtml(request.email)}${request.phone ? ` · ${escapeHtml(request.phone)}` : ''}</div>
          <div class="product-description">${Number(request.quantity)} sandwiches · ${escapeHtml(request.city)}${request.requestedDate ? ` · Requested ${escapeHtml(request.requestedDate)}` : ''}</div>
          <div class="product-description">${request.packagePreference ? `Package preference: ${escapeHtml(request.packagePreference)}` : 'No package preference given'}</div>
        </div>
        <label>Enquiry status
          <select data-catering-status-id="${escapeHtml(request.id)}">
            ${['NEW', 'IN_REVIEW', 'CONTACTED', 'CLOSED'].map((status) =>
              `<option value="${status}" ${request.status === status ? 'selected' : ''}>${status.replace('_', ' ')}</option>`).join('')}
          </select>
        </label>
      </div>
      <p>${escapeHtml(request.details)}</p>
    </article>
  `).join('');
  cateringInquiriesList.querySelectorAll('[data-catering-status-id]').forEach((select) => {
    select.addEventListener('change', async () => {
      const response = await fetch(`/api/admin/sandwiches/catering-requests/${encodeURIComponent(select.dataset.cateringStatusId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: select.value })
      });
      const result = await response.json();
      if (!response.ok) {
        showNotice(result.error || 'Unable to update catering enquiry.', true);
        await fetchCateringInquiries();
        return;
      }
      showNotice('Catering enquiry status updated.');
      await fetchCateringInquiries();
    });
  });
}

async function fetchServiceInquiries() {
  if (!state.user || state.user.role !== 'admin') return;
  const response = await fetch('/api/admin/services/quote-requests');
  const result = await response.json();
  if (!response.ok) {
    showNotice(result.error || 'Unable to load service enquiries.', true);
    return;
  }
  state.serviceRequests = result;
  renderAdminServiceInquiries();
}

async function fetchCateringInquiries() {
  if (!state.user || state.user.role !== 'admin') return;
  const response = await fetch('/api/admin/sandwiches/catering-requests');
  const result = await response.json();
  if (!response.ok) {
    showNotice(result.error || 'Unable to load catering enquiries.', true);
    return;
  }
  state.cateringRequests = result;
  renderAdminCateringInquiries();
}

async function fetchUsers() {
  if (!state.user || state.user.role !== 'admin') {
    state.users = [];
    renderAdminUsers();
    return;
  }

  const response = await fetch('/api/admin/users');
  if (!response.ok) {
    state.users = [];
    renderAdminUsers();
    return;
  }

  state.users = await response.json();
  renderAdminUsers();
}

async function fetchOrders() {
  if (!state.user || state.user.role !== 'admin') {
    state.orders = [];
    renderAdminOrders();
    return;
  }

  try {
    const response = await fetch('/api/admin/orders');
    if (!response.ok) {
      console.error('[Orders] Failed to fetch:', response.status);
      state.orders = [];
      renderAdminOrders();
      return;
    }

    state.orders = await response.json();
    console.log('[Orders] Loaded:', state.orders.length, 'orders');
    renderAdminOrders();
  } catch (error) {
    console.error('[Orders] Error:', error.message);
    state.orders = [];
    renderAdminOrders();
  }
}

async function loadPaymentSettings() {
  const response = await fetch('/api/admin/payment-settings');
  if (!response.ok) {
    showNotice('Unable to load payment settings.', true);
    return;
  }
  const settings = await response.json();
  document.querySelector('#manualPaymentMethods').value = (settings.manualMethods || [])
    .map((method) => `${method.name} | ${method.instructions}`).join('\n');
  document.querySelector('#taxRateSettings').value = (settings.taxRates || [])
    .map((entry) => `${entry.jurisdiction} | ${Number(entry.rate)}`).join('\n');
}

async function loadBusinessSettings() {
  const response = await fetch('/api/admin/business-settings');
  if (!response.ok) {
    showNotice('Unable to load pickup settings.', true);
    return;
  }
  const settings = await response.json();
  document.querySelector('#acceptingOrders').checked = settings.acceptingOrders === true;
  document.querySelector('#temporarilyClosed').checked = settings.temporarilyClosed === true;
  document.querySelector('#pickupEnabled').checked = settings.pickupEnabled === true;
  document.querySelector('#deliveryEnabled').checked = settings.deliveryEnabled === true;
  document.querySelector('#deliveryAreas').value = (settings.deliveryAreas || []).join('\n');
  document.querySelector('#deliveryFeePerItem').value = String(settings.deliveryFeePerItem ?? '');
  document.querySelector('#deliveryFeeMode').value = settings.deliveryFeeMode;
  document.querySelector('#minimumLeadMinutes').value = String(settings.minimumLeadMinutes ?? 30);
  document.querySelector('#pickupHours').value = Object.entries(settings.hours || {})
    .map(([day, hours]) => `${day[0].toUpperCase()}${day.slice(1)} | ${hours.open} | ${hours.close}`).join('\n');
}

async function loadRetailSettings() {
  const response = await fetch('/api/admin/retail-settings');
  const settings = await response.json();
  if (!response.ok) {
    showNotice(settings.error || 'Unable to load Private Shop settings.', true);
    return;
  }
  document.querySelector('#acceptingRetailOrders').checked = settings.acceptingOrders === true;
  document.querySelector('#retailShippingFee').value = settings.shippingFee ?? '';
}

async function saveRetailSettings() {
  const response = await fetch('/api/admin/retail-settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      acceptingOrders: document.querySelector('#acceptingRetailOrders').checked,
      shippingFee: document.querySelector('#retailShippingFee').value
    })
  });
  const result = await response.json();
  if (!response.ok) {
    showNotice(result.error || 'Unable to save Private Shop settings.', true);
    return;
  }
  await loadRetailStatus();
  showNotice('Private Shop settings saved.');
}

async function saveBusinessSettings() {
  const hours = {};
  const dayNames = new Set(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']);
  const lines = document.querySelector('#pickupHours').value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  for (const line of lines) {
    const [dayText, open, close] = line.split('|').map((part) => part.trim());
    const day = (dayText || '').toLowerCase();
    if (!dayNames.has(day) || !open || !close || hours[day]) {
      showNotice('Enter unique valid days as Monday | 09:00 | 17:00.', true);
      return;
    }
    hours[day] = { open, close };
  }
  const response = await fetch('/api/admin/business-settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      acceptingOrders: document.querySelector('#acceptingOrders').checked,
      temporarilyClosed: document.querySelector('#temporarilyClosed').checked,
      pickupEnabled: document.querySelector('#pickupEnabled').checked,
      deliveryEnabled: document.querySelector('#deliveryEnabled').checked,
      deliveryAreas: document.querySelector('#deliveryAreas').value.split(/\r?\n/).map((area) => area.trim()).filter(Boolean),
      deliveryFeePerItem: document.querySelector('#deliveryFeePerItem').value.trim() === ''
        ? null : Number(document.querySelector('#deliveryFeePerItem').value),
      deliveryFeeMode: document.querySelector('#deliveryFeeMode').value,
      minimumLeadMinutes: Number(document.querySelector('#minimumLeadMinutes').value),
      hours
    })
  });
  const result = await response.json();
  if (!response.ok) {
    showNotice(result.error || 'Unable to save pickup settings.', true);
    return;
  }
  await loadStorefrontStatus();
  await fetchProducts();
  showNotice('Food ordering settings saved.');
}

async function loadPaymentOptions() {
  const methodSelect = document.querySelector('#paymentMethod');
  const preview = document.querySelector('#paymentInstructionsPreview');
  methodSelect.innerHTML = '<option value="">Loading payment methods...</option>';
  try {
    const response = await fetch('/api/payment-options');
    const options = await response.json();
    if (!response.ok) throw new Error(options.error || 'Unable to load payment methods.');
    state.paymentOptions = options;
    const orderingEnabled = isRetailPage
      ? options.retailOrderingEnabled === true
      : options.orderingEnabled === true;
    const methods = options.stripe ? [{ id: 'stripe', name: 'Pay securely with Stripe' }] : [];
    methodSelect.innerHTML = methods.length
      ? methods.map((method) => `<option value="${escapeHtml(method.id)}">${escapeHtml(method.name)}</option>`).join('')
      : '<option value="">Online card payments unavailable</option>';
    document.querySelector('#checkoutButton').disabled = !options.stripe || !orderingEnabled;
    document.querySelector('#checkoutButton').textContent = orderingEnabled && options.stripe
      ? 'Pay securely with Stripe' : 'Online ordering unavailable';
    preview.textContent = !orderingEnabled
      ? isRetailPage
        ? 'Private Shop checkout is not enabled. Shipping, Stripe, tax rates, and order acceptance must be configured.'
        : 'Online ordering is not open yet. Check the menu and come back soon.'
      : methods.length
      ? 'Pay securely online with Stripe. Your order is confirmed after payment.'
      : 'Secure card payments are not configured yet.';
  } catch (error) {
    methodSelect.innerHTML = '<option value="">Payment methods unavailable</option>';
    document.querySelector('#checkoutButton').disabled = true;
    preview.textContent = error.message || 'Payment methods could not be loaded.';
  }
}

async function savePaymentSettings() {
  const parseLines = (value) => value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const manualMethods = parseLines(document.querySelector('#manualPaymentMethods').value).map((line) => {
    const separator = line.indexOf('|');
    return separator < 0 ? { name: '', instructions: '' } : {
      name: line.slice(0, separator).trim(),
      instructions: line.slice(separator + 1).trim()
    };
  });
  const taxRates = parseLines(document.querySelector('#taxRateSettings').value).map((line) => {
    const separator = line.indexOf('|');
    return separator < 0 ? { jurisdiction: '', rate: NaN } : {
      jurisdiction: line.slice(0, separator).trim().toUpperCase(),
      rate: Number(line.slice(separator + 1).trim())
    };
  });
  const response = await fetch('/api/admin/payment-settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ manualMethods, taxRates })
  });
  const result = await response.json();
  if (!response.ok) {
    showNotice(result.error || 'Unable to save payment settings.', true);
    return;
  }
  await loadRetailStatus();
  showNotice('Payment and tax settings saved.');
}

function showHome() {
  authSection.classList.add('hidden');
  homeSection.classList.remove('hidden');
  storeSection.classList.add('hidden');
  privateShopSection.classList.add('hidden');
  servicesSection.classList.add('hidden');
  checkoutSection.classList.add('hidden');
  customerOrdersSection.classList.add('hidden');
  adminSection.classList.add('hidden');
  divisionAdminSection.classList.add('hidden');
  myOrdersButton.classList.toggle('hidden', !state.user);
  const isAdmin = !!(state.user && state.user.role === 'admin');
  adminLink.classList.toggle('hidden', !isAdmin);
  divisionAdminLink.classList.toggle('hidden', !Object.keys(getVisibleDivisionRoles()).length);
  logoutButton.classList.remove('hidden');
}

function showStore() {
  if (isRetailPage) return showPrivateShop();
  if (isServicesPage) return showServices();
  if (!isRestaurantPage) return showHome();
  authSection.classList.add('hidden');
  homeSection.classList.add('hidden');
  storeSection.classList.remove('hidden');
  privateShopSection.classList.add('hidden');
  servicesSection.classList.add('hidden');
  checkoutSection.classList.add('hidden');
  customerOrdersSection.classList.add('hidden');
  divisionAdminSection.classList.add('hidden');
  myOrdersButton.classList.toggle('hidden', !state.user);
  const isAdmin = !!(state.user && state.user.role === 'admin');
  adminLink.classList.toggle('hidden', !isAdmin);
  divisionAdminLink.classList.toggle('hidden', !Object.keys(getVisibleDivisionRoles()).length);
  if (isAdmin) {
    adminSection.classList.remove('hidden');
  } else {
    adminSection.classList.add('hidden');
  }
  logoutButton.classList.remove('hidden');
  logoutButton.textContent = state.user ? 'Log out' : 'Account';
  memberName.textContent = state.user ? `Welcome, ${state.user.name}` : 'PHLAPZ SANDWICH SHOP';
  renderAdminUsers();
}

function showPrivateShop() {
  authSection.classList.add('hidden');
  homeSection.classList.add('hidden');
  storeSection.classList.add('hidden');
  privateShopSection.classList.remove('hidden');
  servicesSection.classList.add('hidden');
  checkoutSection.classList.add('hidden');
  customerOrdersSection.classList.add('hidden');
  divisionAdminSection.classList.add('hidden');
  myOrdersButton.classList.toggle('hidden', !state.user);
  adminSection.classList.add('hidden');
  adminLink.classList.toggle('hidden', !(state.user && state.user.role === 'admin'));
  divisionAdminLink.classList.toggle('hidden', !Object.keys(getVisibleDivisionRoles()).length);
  logoutButton.classList.remove('hidden');
  logoutButton.textContent = state.user ? 'Log out' : 'Account';
  document.querySelector('#headerSearch').placeholder = 'Search products';
  renderAdminProducts();
}

function showServices() {
  authSection.classList.add('hidden');
  homeSection.classList.add('hidden');
  storeSection.classList.add('hidden');
  privateShopSection.classList.add('hidden');
  servicesSection.classList.remove('hidden');
  checkoutSection.classList.add('hidden');
  customerOrdersSection.classList.add('hidden');
  divisionAdminSection.classList.add('hidden');
  myOrdersButton.classList.toggle('hidden', !state.user);
  adminSection.classList.add('hidden');
  adminLink.classList.toggle('hidden', !(state.user && state.user.role === 'admin'));
  divisionAdminLink.classList.toggle('hidden', !Object.keys(getVisibleDivisionRoles()).length);
  logoutButton.classList.remove('hidden');
  logoutButton.textContent = state.user ? 'Log out' : 'Account';
  document.querySelector('#headerSearch').placeholder = 'Search';
}

function showCheckout() {
  authSection.classList.add('hidden');
  homeSection.classList.add('hidden');
  storeSection.classList.add('hidden');
  privateShopSection.classList.add('hidden');
  servicesSection.classList.add('hidden');
  checkoutSection.classList.remove('hidden');
  customerOrdersSection.classList.add('hidden');
  divisionAdminSection.classList.add('hidden');
  myOrdersButton.classList.toggle('hidden', !state.user);
  adminSection.classList.add('hidden');
  adminLink.classList.toggle('hidden', !(state.user && state.user.role === 'admin'));
  divisionAdminLink.classList.toggle('hidden', !Object.keys(getVisibleDivisionRoles()).length);
  logoutButton.classList.remove('hidden');
  renderCart();
  document.querySelector('#checkoutName').value = state.user?.name || '';
  document.querySelector('#checkoutEmail').value = state.user?.email || '';
  loadPaymentOptions();
}

function showAuth() {
  authSection.classList.remove('hidden');
  homeSection.classList.add('hidden');
  storeSection.classList.add('hidden');
  privateShopSection.classList.add('hidden');
  servicesSection.classList.add('hidden');
  checkoutSection.classList.add('hidden');
  customerOrdersSection.classList.add('hidden');
  myOrdersButton.classList.add('hidden');
  adminSection.classList.add('hidden');
  divisionAdminSection.classList.add('hidden');
  adminLink.classList.add('hidden');
  divisionAdminLink.classList.add('hidden');
  logoutButton.classList.remove('hidden');
  logoutButton.textContent = isRetailPage ? 'Back to Private Shop'
    : isServicesPage ? 'Back to Services'
      : isRestaurantPage ? 'Back to Sandwich Shop' : 'Back to PHLAPZ';
  setMode('login');
  renderCart();
}

async function loadSession() {
  const response = await fetch('/api/me');
  if (response.ok) {
    const payload = await response.json();
    state.user = payload.user;
  }
  if (isServicesPage) {
    showServices();
  } else if (isRetailPage) {
    showPrivateShop();
    if (state.user) adminGreetingName.textContent = state.user.name || 'Admin';
    await loadRetailStatus();
    await fetchProducts();
  } else if (isRestaurantPage) {
    showStore();
    if (state.user) adminGreetingName.textContent = state.user.name || 'Admin';
    await loadStorefrontStatus();
    await fetchProducts();
  } else {
    showHome();
  }
  if (state.user && state.user.role === 'admin') {
    await fetchUsers();
    await fetchOrders();
    await fetchAdminSummary();
    await fetchCateringInquiries();
    await fetchServiceInquiries();
    await initializeCeoPanel();
  }
}

async function ensureAdminAccess() {
  if (!state.user || state.user.role !== 'admin') {
    showAuth();
    return;
  }

  const response = await fetch('/api/admin/check');
  if (!response.ok) {
    state.user = null;
    showAuth();
  }
}

async function submitAuth(event) {
  event.preventDefault();
  authMessage.textContent = '';
  const formData = new FormData(authForm);
  const payload = {
    name: formData.get('name')?.toString().trim(),
    email: formData.get('email')?.toString().trim(),
    password: formData.get('password')?.toString()
  };

  const endpoint = state.mode === 'signup' ? '/api/signup' : '/api/login';
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  const result = await response.json();
  if (!response.ok) {
    authMessage.textContent = result.error || 'Request failed.';
    return;
  }

  state.user = result.user;
  authForm.reset();
  showStore();
  if (isRestaurantPage) await loadStorefrontStatus();
  if (isRetailPage) await loadRetailStatus();
  await fetchProducts();
  await fetchUsers();
  await fetchOrders();
  await fetchCateringInquiries();
  await fetchServiceInquiries();
  await initializeCeoPanel();
}

async function requestPasswordReset(event) {
  event.preventDefault();
  passwordResetMessage.textContent = '';
  const button = passwordResetRequestForm.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const response = await fetch('/api/password-reset/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: document.querySelector('#resetEmail').value.trim() })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Unable to request a password reset.');
    passwordResetMessage.textContent = result.message;
  } catch (error) {
    passwordResetMessage.textContent = error.message || 'Unable to request a password reset.';
  } finally {
    button.disabled = false;
  }
}

async function completePasswordReset(event) {
  event.preventDefault();
  passwordResetMessage.textContent = '';
  const password = document.querySelector('#newPasswordField').value;
  const button = passwordResetCompleteForm.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const response = await fetch('/api/password-reset/complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: state.passwordResetToken, password })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Unable to reset the password.');

    state.passwordResetToken = null;
    passwordResetCompleteForm.reset();
    passwordResetCompleteForm.classList.add('hidden');
    document.querySelector('#authForm').classList.remove('hidden');
    document.querySelector('.auth-tabs').classList.remove('hidden');
    document.querySelector('#forgotPasswordButton').classList.remove('hidden');
    setMode('login');
    passwordResetMessage.textContent = result.message;
  } catch (error) {
    passwordResetMessage.textContent = error.message || 'Unable to reset the password.';
  } finally {
    button.disabled = false;
  }
}

function initializePasswordReset() {
  const fragment = new URLSearchParams(window.location.hash.slice(1));
  const token = fragment.get('reset');
  if (!token) return false;

  history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
  state.passwordResetToken = token;
  showAuth();
  document.querySelector('#authForm').classList.add('hidden');
  document.querySelector('.auth-tabs').classList.add('hidden');
  document.querySelector('#forgotPasswordButton').classList.add('hidden');
  passwordResetCompleteForm.classList.remove('hidden');
  passwordResetMessage.textContent = 'Choose a new password for your account.';
  return true;
}

async function submitProduct(event) {
  event.preventDefault();
  const formData = new FormData(productForm);
  let image = formData.get('image')?.toString().trim() || '';
  const imageFile = formData.get('imageFile');

  if (imageFile instanceof File && imageFile.size > 0) {
    const uploadData = new FormData();
    uploadData.append('image', imageFile);
    const uploadResponse = await fetch('/api/admin/uploads', {
      method: 'POST',
      body: uploadData
    });
    const uploadResult = await uploadResponse.json();
    if (!uploadResponse.ok) {
      showNotice(uploadResult.error || 'Image upload failed.', true);
      return;
    }
    image = uploadResult.imageUrl;
  }

  const customizations = formData.get('customizations').toString().split(/\r?\n/)
    .map((line) => line.trim()).filter(Boolean).map((line) => {
      const parts = line.split('|').map((part) => part.trim());
      if (parts.length === 2) {
        return { group: 'Extras', name: parts[0], price: Number(parts[1]) };
      }
      return parts.length === 3
        ? { group: parts[0], name: parts[1], price: Number(parts[2]) }
        : { group: '', name: '', price: NaN };
    });
  if (customizations.some((option) => !option.group || !option.name
    || !Number.isFinite(option.price) || option.price < 0)) {
    showNotice('Enter options as Group | name | price, for example: Extras | Add cheese | 1.50.', true);
    return;
  }

  const payload = {
    name: formData.get('name').toString().trim(),
    price: formData.get('price') === '' ? null : Number(formData.get('price')),
    stock: formData.get('stock') === '' ? null : Number(formData.get('stock')),
    category: formData.get('category').toString(),
    description: formData.get('description').toString().trim(),
    ingredients: formData.get('ingredients').toString().split(/\r?\n/).map((value) => value.trim()).filter(Boolean),
    allergens: formData.get('allergens').toString().split(/\r?\n/).map((value) => value.trim()).filter(Boolean),
    preparationMinutes: formData.get('preparationMinutes') === '' ? 0 : Number(formData.get('preparationMinutes')),
    customizations,
    image,
    published: document.querySelector('#productPublished').checked
  };

  const endpoint = state.editingProductId ? `/api/admin/products/${state.editingProductId}` : '/api/admin/products';
  const method = state.editingProductId ? 'PUT' : 'POST';

  const response = await fetch(endpoint, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (response.ok) {
    resetProductForm();
    await fetchProducts();
    showNotice('Product saved.');
  } else {
    const result = await response.json();
    showNotice(result.error || 'Unable to save the product.', true);
  }
}

document.querySelectorAll('.tab-button').forEach((button) => {
  button.addEventListener('click', () => setMode(button.dataset.mode));
});
['#catalogSearch', '#headerSearch'].forEach((selector) => {
  document.querySelector(selector).addEventListener('input', (event) => {
    const otherSearch = selector === '#catalogSearch' ? '#headerSearch' : '#catalogSearch';
    document.querySelector(otherSearch).value = event.target.value;
    renderProducts();
  });
});

document.querySelectorAll('[data-cta]').forEach((button) => {
  button.addEventListener('click', () => {
    const mode = button.dataset.mode;
    setMode(mode);
    const authCard = document.querySelector('#authSection .auth-card');
    if (authCard) {
      authCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
});

authForm.addEventListener('submit', submitAuth);
passwordResetRequestForm.addEventListener('submit', requestPasswordReset);
passwordResetCompleteForm.addEventListener('submit', completePasswordReset);
document.querySelector('#forgotPasswordButton').addEventListener('click', () => {
  document.querySelector('#authForm').classList.add('hidden');
  document.querySelector('.auth-tabs').classList.add('hidden');
  document.querySelector('#forgotPasswordButton').classList.add('hidden');
  passwordResetRequestForm.classList.remove('hidden');
  passwordResetMessage.textContent = '';
  document.querySelector('#resetEmail').value = document.querySelector('#emailField').value;
});
document.querySelector('#backToLoginButton').addEventListener('click', () => {
  passwordResetRequestForm.classList.add('hidden');
  document.querySelector('#authForm').classList.remove('hidden');
  document.querySelector('.auth-tabs').classList.remove('hidden');
  document.querySelector('#forgotPasswordButton').classList.remove('hidden');
  passwordResetMessage.textContent = '';
  setMode('login');
});
productForm.addEventListener('submit', submitProduct);
document.querySelector('#productPublished').addEventListener('change', syncProductPublishFields);
cancelProductEditButton.addEventListener('click', resetProductForm);
adminTabs.forEach((button) => {
  button.addEventListener('click', () => setAdminView(button.dataset.adminView));
});
adminProductSearch.addEventListener('input', (event) => {
  state.adminProductSearch = event.target.value;
  renderAdminProducts();
});
adminProductCategoryFilter.addEventListener('change', (event) => {
  state.adminProductCategory = event.target.value;
  renderAdminProducts();
});
memberSearch.addEventListener('input', (event) => {
  state.memberSearch = event.target.value;
  renderAdminUsers();
});
orderSearch.addEventListener('input', (event) => {
  state.orderSearch = event.target.value;
  renderAdminOrders();
});
orderStatusFilter.addEventListener('change', (event) => {
  state.orderStatus = event.target.value;
  renderAdminOrders();
});
document.querySelector('#orderDivisionFilter').addEventListener('change', (event) => {
  state.orderDivision = event.target.value;
  renderAdminOrders();
});
retailSearch.addEventListener('input', renderRetailProducts);
retailCategoryFilter.addEventListener('change', renderRetailProducts);
retailSort.addEventListener('change', renderRetailProducts);
document.querySelector('#headerSearch').addEventListener('input', () => {
  if (isRetailPage) {
    retailSearch.value = document.querySelector('#headerSearch').value;
    renderRetailProducts();
  }
});
document.querySelector('#retailDetailBack').addEventListener('click', () => {
  window.history.replaceState({}, '', '/private-shop');
  renderRetailProducts();
});
serviceInquiryForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  serviceInquiryResult.textContent = '';
  serviceInquiryResult.classList.remove('error');
  const submitButton = document.querySelector('#serviceInquirySubmit');
  submitButton.disabled = true;
  try {
    const formData = new FormData(serviceInquiryForm);
    const response = await fetch('/api/services/quote-requests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(formData.entries()))
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Unable to send your enquiry.');
    serviceInquiryForm.reset();
    serviceInquiryResult.textContent = result.message;
    showNotice('Your service enquiry has been recorded.');
  } catch (error) {
    serviceInquiryResult.textContent = error.message || 'Unable to send your enquiry. Please try again.';
    serviceInquiryResult.classList.add('error');
  } finally {
    submitButton.disabled = false;
  }
});
document.querySelector('#refreshServiceInquiries').addEventListener('click', fetchServiceInquiries);
document.querySelector('#refreshCateringInquiries').addEventListener('click', fetchCateringInquiries);
myOrdersButton.addEventListener('click', async () => {
  showCustomerOrders();
  await fetchMyOrders();
});
document.querySelector('#customerOrdersBack').addEventListener('click', () => showStore());
cateringInquiryForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  cateringInquiryResult.textContent = '';
  cateringInquiryResult.classList.remove('error');
  const submitButton = document.querySelector('#cateringSubmit');
  submitButton.disabled = true;
  try {
    const formData = new FormData(cateringInquiryForm);
    const response = await fetch('/api/sandwiches/catering-requests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(formData.entries()))
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Unable to send catering enquiry.');
    cateringInquiryForm.reset();
    cateringInquiryResult.textContent = result.message;
    showNotice('Your catering enquiry has been recorded.');
  } catch (error) {
    cateringInquiryResult.textContent = error.message || 'Unable to send catering enquiry. Please try again.';
    cateringInquiryResult.classList.add('error');
  } finally {
    submitButton.disabled = false;
  }
});
refreshAdminData.addEventListener('click', async () => {
  if (state.user && state.user.role === 'admin') {
    await fetchUsers();
    await fetchOrders();
    await fetchAdminSummary();
    await fetchCateringInquiries();
    await fetchServiceInquiries();
  }
});
document.querySelector('#savePaymentSettings').addEventListener('click', savePaymentSettings);
document.querySelector('#saveBusinessSettings').addEventListener('click', saveBusinessSettings);
document.querySelector('#saveRetailSettings').addEventListener('click', saveRetailSettings);
[
  '#checkoutName',
  '#checkoutEmail',
  '#checkoutPhone',
  '#checkoutStreet',
  '#checkoutUnit',
  '#checkoutCity',
  '#checkoutPostalCode',
  '#checkoutPickupTime',
  '#checkoutNotes',
  '#paymentMethod'
].forEach((selector) => {
  document.querySelector(selector).addEventListener('input', resetCheckoutRequestId);
  document.querySelector(selector).addEventListener('change', resetCheckoutRequestId);
});
document.querySelector('#checkoutFulfillmentMethod').addEventListener('change', () => {
  updateCheckoutFulfillmentFields();
  updateCartTotal();
  resetCheckoutRequestId();
});

exportOrdersButton.addEventListener('click', () => {
  if (state.user && state.user.role === 'admin') {
    window.location.href = '/api/admin/export/orders';
  }
});
document.querySelector('#ceoSend').addEventListener('click', sendCeoCommand);
logoutButton.addEventListener('click', async () => {
  if (!state.user) {
    if (authSection.classList.contains('hidden')) showAuth();
    else showStore();
    return;
  }
  await fetch('/api/logout', { method: 'POST' });
  state.user = null;
  state.products = [];
  await loadStorefrontStatus();
  showStore();
  await fetchProducts();
});
mobileNavToggle.addEventListener('click', () => {
  const isExpanded = mobileNavToggle.getAttribute('aria-expanded') === 'true';
  mobileNavToggle.setAttribute('aria-expanded', String(!isExpanded));
  mobileNavToggle.setAttribute('aria-label', isExpanded ? 'Open navigation menu' : 'Close navigation menu');
  mainNav.classList.toggle('is-open', !isExpanded);
});

mainNav.addEventListener('click', (event) => {
  if (!event.target.closest('a')) return;
  mobileNavToggle.setAttribute('aria-expanded', 'false');
  mobileNavToggle.setAttribute('aria-label', 'Open navigation menu');
  mainNav.classList.remove('is-open');
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || mobileNavToggle.getAttribute('aria-expanded') !== 'true') return;
  mobileNavToggle.setAttribute('aria-expanded', 'false');
  mobileNavToggle.setAttribute('aria-label', 'Open navigation menu');
  mainNav.classList.remove('is-open');
  mobileNavToggle.focus();
});

window.addEventListener('resize', () => {
  if (window.innerWidth <= 880) return;
  mobileNavToggle.setAttribute('aria-expanded', 'false');
  mobileNavToggle.setAttribute('aria-label', 'Open navigation menu');
  mainNav.classList.remove('is-open');
});

document.querySelector('#checkoutLink')?.addEventListener('click', (event) => {
  event.preventDefault();
  if (!state.cart.length) {
    showNotice('Your cart is empty. Add items before checking out.', true);
    showStore();
    return;
  }
  if (isRetailPage && !state.user) {
    showAuth();
    showNotice('Sign in to your Private Shop account before checkout.');
    return;
  }

  showCheckout();
  const target = document.querySelector('#checkoutSection');
  if (target) {
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
});

document.querySelector('#adminLink')?.addEventListener('click', async (event) => {
  event.preventDefault();

  if (!state.user || state.user.role !== 'admin') {
    showAuth();
    setMode('login');
    return;
  }

  const response = await fetch('/api/admin/check');
  if (!response.ok) {
    state.user = null;
    showAuth();
    return;
  }

  authSection.classList.add('hidden');
  homeSection.classList.add('hidden');
  storeSection.classList.add('hidden');
  privateShopSection.classList.add('hidden');
  servicesSection.classList.add('hidden');
  customerOrdersSection.classList.add('hidden');
  divisionAdminSection.classList.add('hidden');
  adminSection.classList.remove('hidden');
  logoutButton.classList.remove('hidden');
  const target = document.querySelector('#adminSection');
  if (target) {
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  if (state.user) {
    await fetchUsers();
    await fetchOrders();
    await fetchAdminSummary();
    await fetchCateringInquiries();
    await fetchServiceInquiries();
    await initializeCeoPanel();
  }
});

divisionAdminLink?.addEventListener('click', async (event) => {
  event.preventDefault();
  await loadDivisionDashboard();
  divisionAdminSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

divisionAdminBack?.addEventListener('click', () => {
  if (isRetailPage) return showPrivateShop();
  if (isServicesPage) return showServices();
  if (isRestaurantPage) return showStore();
  showHome();
});

document.querySelector('#homeToShopBtn')?.addEventListener('click', () => {
  showStore();
  const target = document.querySelector('#storeSection');
  if (target) {
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
});

categoryFilter.addEventListener('change', (event) => {
  state.filter = event.target.value;
  renderProducts();
});
document.querySelectorAll('[data-shop-category]').forEach((link) => {
  link.addEventListener('click', () => {
    const category = link.dataset.shopCategory;
    state.filter = Array.from(categoryFilter.options).some((option) => option.value === category)
      ? category : 'All';
    categoryFilter.value = state.filter;
    renderProducts();
  });
});
cartButton.addEventListener('click', () => {
  if (!state.cart.length) {
    showStore();
    return;
  }
  if (isRetailPage && !state.user) {
    showAuth();
    showNotice('Sign in to your Private Shop account before checkout.');
    return;
  }

  showCheckout();
  const target = document.querySelector('#checkoutSection');
  if (target) {
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
});
document.querySelector('#checkoutButton').addEventListener('click', async () => {
  if (!state.cart.length) {
    showNotice('Add at least one product before checkout.', true);
    return;
  }

  const paymentMethod = document.querySelector('#paymentMethod').value;
  const fulfillmentMethod = document.querySelector('#checkoutFulfillmentMethod').value;
  const isDelivery = fulfillmentMethod === 'delivery';
  const pickupValue = document.querySelector('#checkoutPickupTime').value;
  const pickupDate = pickupValue ? new Date(pickupValue) : null;
  const contact = {
    name: document.querySelector('#checkoutName').value.trim(),
    email: document.querySelector('#checkoutEmail').value.trim(),
    phone: document.querySelector('#checkoutPhone').value.trim(),
    fulfillmentMethod,
    street: document.querySelector('#checkoutStreet').value.trim(),
    unit: document.querySelector('#checkoutUnit').value.trim(),
    city: document.querySelector('#checkoutCity').value.trim(),
    province: isDelivery ? document.querySelector('#checkoutProvince').value.trim().toUpperCase() : '',
    postalCode: document.querySelector('#checkoutPostalCode').value.trim(),
    country: isDelivery ? document.querySelector('#checkoutCountry').value.trim().toUpperCase() : '',
    pickupTime: pickupDate && Number.isFinite(pickupDate.getTime()) ? pickupDate.toISOString() : '',
    notes: document.querySelector('#checkoutNotes').value.trim()
  };
  if (state.user) {
    contact.name = state.user.name;
    contact.email = state.user.email;
  }
  if (!paymentMethod || !contact.name || !contact.email
    || (isDelivery && (!contact.street || !contact.city || !contact.province || !contact.postalCode || !contact.country
      || (isRestaurantPage && !contact.phone)))
    || (!isDelivery && !contact.pickupTime)) {
    showNotice(isDelivery
      ? 'Enter your name, email, phone, and complete delivery address.'
      : 'Enter your name, email, pickup time, and payment method.', true);
    return;
  }
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(state.checkoutRequestId)) {
    state.checkoutRequestId = window.crypto.randomUUID();
    sessionStorage.setItem('phlapz.checkoutRequestId', state.checkoutRequestId);
  }

  const checkoutButton = document.querySelector('#checkoutButton');
  checkoutButton.disabled = true;
  checkoutButton.textContent = 'Processing...';

  try {
    const response = await fetch('/api/create-checkout-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: state.cart.map((item) => ({
          id: item.id,
          quantity: item.quantity,
          customizationIds: (item.selectedCustomizations || []).map((option) => option.id)
        })),
        paymentMethod,
        idempotencyKey: state.checkoutRequestId,
        contact
      })
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || 'Checkout failed.');
    }

    if (result.url) {
      sessionStorage.setItem(stripeCheckoutUrlKey, result.url);
      window.location.href = result.url;
      return;
    }

    if (!result.manual || !result.order) throw new Error('The server did not return a confirmed order record.');
    const order = result.order;
    state.cart = [];
    resetCheckoutRequestId();
    renderCart();
    document.querySelector('#subtotalValue').textContent = formatCurrency(order.subtotal);
    document.querySelector('#shippingValue').textContent = formatCurrency(order.shipping);
    document.querySelector('#taxValue').textContent = `${formatCurrency(order.tax)} (${escapeHtml(order.taxJurisdiction)})`;
    document.querySelector('#subtotalValueFinal').textContent = formatCurrency(order.amount);
    const orderResult = document.querySelector('#orderResult');
    orderResult.innerHTML = `
      <strong>Order received — ${escapeHtml(order.id)}</strong>
      <p>Order status: ${escapeHtml(order.orderStatus)} · Payment status: ${escapeHtml(order.paymentStatus)}</p>
      <p>${escapeHtml(result.instructions || 'The owner will contact you with payment instructions.')}</p>
      ${result.emailPending ? '<p>Email could not be delivered yet. The owner can retry it from the dashboard.</p>' : ''}
      <p>Your order is not approved until the owner reviews it.</p>`;
    orderResult.classList.remove('hidden');
    showNotice('Your order was saved and is awaiting owner review.');
  } catch (error) {
    showNotice(error.message || 'Unable to complete checkout.', true);
  } finally {
    const checkoutEnabled = isRetailPage
      ? state.retailStatus.orderingEnabled
      : state.storefrontStatus.orderingEnabled;
    checkoutButton.disabled = !checkoutEnabled || state.paymentOptions.stripe === false;
    checkoutButton.textContent = checkoutEnabled && state.paymentOptions.stripe
      ? 'Pay securely with Stripe' : 'Online ordering unavailable';
  }
});
setMode('login');
syncProductPublishFields();
renderCart();
document.querySelector('#currentYear').textContent = String(new Date().getFullYear());
if (!initializePasswordReset()) {
  loadSession();
}
