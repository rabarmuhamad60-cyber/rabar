(function () {
  "use strict";

  var KEYS = {
    ADMIN_PRODUCTS: "rabar_admin_products_v1",
    ADMIN_CATEGORIES: "rabar_admin_categories_v1",
    ADMIN_SITE_CONFIG: "rabar_admin_site_config_v1",
    ADMIN_ORDERS: "rabar_admin_orders_v1",
    ADMIN_PIN: "rabar_admin_pin_v1",
    CART: "rabar_cart_v1",
    WISHLIST: "rabar_wishlist_v1",
    PREFS: "rabar_prefs_v1",
    NEWSLETTER: "rabar_newsletter_v1"
  };

  var DEFAULT_ORDERS = [
    {
      id: "ORD-1042",
      customer: "Kareem Al-Rashid",
      email: "kareem@example.com",
      productId: "rbr-001",
      productName: "Architectural Heavyweight Tee",
      size: "L",
      qty: 2,
      total: 136,
      status: "Delivered",
      date: "2026-12-05"
    },
    {
      id: "ORD-1043",
      customer: "Zayd Haddad",
      email: "zayd.h@example.com",
      productId: "rbr-003",
      productName: "Fine-Gauge Merino Knit Polo",
      size: "M",
      qty: 1,
      total: 115,
      status: "Shipped",
      date: "2026-12-06"
    },
    {
      id: "ORD-1044",
      customer: "Omar Barzani",
      email: "omar.b@example.com",
      productId: "rbr-012",
      productName: "Full-Grain Minimalist Cardholder",
      size: "One Size",
      qty: 1,
      total: 55,
      status: "Processing",
      date: "2026-12-07"
    },
    {
      id: "ORD-1045",
      customer: "Daniel Vance",
      email: "dvance@example.com",
      productId: "rbr-002",
      productName: "Mercerized Supima Essential Tee",
      size: "M",
      qty: 3,
      total: 186,
      status: "Pending",
      date: "2026-12-08"
    }
  ];

  var state = {
    products: [],
    categories: [],
    siteConfig: {},
    orders: [],
    selectedIds: new Set(),
    activeTab: "overview",
    prodSearch: "",
    prodCategory: "all",
    prodStock: "all",
    prodFlag: "all",
    prodSort: "newest",
    orderSearch: "",
    orderStatus: "all"
  };

  /* ========================================================================
     Storage & Helpers
     ======================================================================== */

  function readStorage(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      showToast("Storage limit reached — could not save locally.");
    }
  }

  function resolveAdminAsset(path) {
    if (!path) return "../assets/products/rbr-001-1.jpg";
    if (/^(https?:|data:|\/|\.\.\/)/.test(path)) return path;
    return "../" + path.replace(/^\.\//, "");
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatMoney(n) {
    return "$" + Number(n || 0).toLocaleString("en-US");
  }

  function showToast(message) {
    var container = document.getElementById("toast-container");
    var toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(function () {
      toast.remove();
    }, 3200);
  }

  function loadInitialData() {
    var baseProducts = Array.isArray(window.RABAR_PRODUCTS) ? window.RABAR_PRODUCTS : [];
    var baseCategories = Array.isArray(window.RABAR_CATEGORIES) ? window.RABAR_CATEGORIES : [];
    var baseSiteConfig = window.RABAR_SITE_CONFIG && typeof window.RABAR_SITE_CONFIG === "object"
      ? window.RABAR_SITE_CONFIG
      : {
          heroTitle: "RABAR",
          heroSubtitle: "STYLE. CONFIDENCE. YOU.",
          heroDesc: "Discover modern essentials designed for everyday confidence.",
          heroCta: "SHOP NOW",
          freeShippingThreshold: 150,
          standardShippingFee: 15,
          announcement: ""
        };

    var savedProducts = readStorage(KEYS.ADMIN_PRODUCTS, null);
    var savedCategories = readStorage(KEYS.ADMIN_CATEGORIES, null);
    var savedSiteConfig = readStorage(KEYS.ADMIN_SITE_CONFIG, null);
    var savedOrders = readStorage(KEYS.ADMIN_ORDERS, null);

    state.products = Array.isArray(savedProducts) ? savedProducts : JSON.parse(JSON.stringify(baseProducts));
    state.categories = Array.isArray(savedCategories) ? savedCategories : JSON.parse(JSON.stringify(baseCategories));
    state.siteConfig = Object.assign({}, baseSiteConfig, savedSiteConfig || {});
    state.orders = Array.isArray(savedOrders) ? savedOrders : JSON.parse(JSON.stringify(DEFAULT_ORDERS));
    if (!savedOrders) writeStorage(KEYS.ADMIN_ORDERS, state.orders);
  }

  function saveProducts(reason) {
    writeStorage(KEYS.ADMIN_PRODUCTS, state.products);
    updateSyncStatus();
    maybeAutoPublish(reason || "Update products via RABAR Admin");
  }

  function saveCategories(reason) {
    writeStorage(KEYS.ADMIN_CATEGORIES, state.categories);
    updateSyncStatus();
    maybeAutoPublish(reason || "Update categories via RABAR Admin");
  }

  function saveSiteConfig(reason) {
    writeStorage(KEYS.ADMIN_SITE_CONFIG, state.siteConfig);
    updateSyncStatus();
    maybeAutoPublish(reason || "Update storefront settings via RABAR Admin");
  }

  function saveOrders() {
    writeStorage(KEYS.ADMIN_ORDERS, state.orders);
  }

  function updateSyncStatus() {
    var hasOverrides = Boolean(
      localStorage.getItem(KEYS.ADMIN_PRODUCTS) ||
      localStorage.getItem(KEYS.ADMIN_CATEGORIES) ||
      localStorage.getItem(KEYS.ADMIN_SITE_CONFIG)
    );
    var ghReady = window.RABAR_GITHUB && window.RABAR_GITHUB.isConfigured();
    var titleEl = document.getElementById("sync-status-title");
    var dotEl = document.getElementById("sync-status-dot");
    var el = document.getElementById("sync-status-text");
    var ghBadge = document.getElementById("gh-badge");

    if (titleEl) {
      titleEl.textContent = ghReady ? "GitHub Connected" : "Local Sync Active";
    }
    if (dotEl) {
      dotEl.classList.toggle("is-offline", !ghReady);
    }
    if (el) {
      if (ghReady) {
        var cfg = window.RABAR_GITHUB.getConfig();
        el.textContent = hasOverrides
          ? "Unpublished edits (" + cfg.owner + "/" + cfg.repo + ")"
          : "Synced with " + cfg.owner + "/" + cfg.repo;
      } else {
        el.textContent = hasOverrides ? "Local edits active (connect GitHub)" : "Synced with default products.js";
      }
    }
    if (ghBadge) {
      ghBadge.textContent = ghReady ? "Connected" : "Not Connected";
      ghBadge.className = "status-pill " + (ghReady ? "status-pill--ok" : "status-pill--muted");
    }
  }

  /* ========================================================================
     Navigation & PIN Lock
     ======================================================================== */

  var TAB_META = {
    overview: ["Overview", "Storefront catalog, inventory, and order operations"],
    products: ["Products & Inventory", "Manage SKUs, pricing, stock availability, and variants"],
    categories: ["Categories", "Editorial collections and homepage category cards"],
    orders: ["Orders & Fulfillment", "Track customer orders and update fulfillment status"],
    customers: ["Customers & Leads", "Newsletter subscribers and live browser session data"],
    settings: ["Settings & Export", "Publish products.js to GitHub Pages, backups, and security"]
  };

  function switchTab(tabId) {
    if (!TAB_META[tabId]) return;
    state.activeTab = tabId;

    document.querySelectorAll(".nav-item").forEach(function (btn) {
      btn.classList.toggle("is-active", btn.getAttribute("data-tab") === tabId);
    });

    document.querySelectorAll(".tab-panel").forEach(function (panel) {
      var active = panel.id === "tab-" + tabId;
      panel.hidden = !active;
      panel.classList.toggle("is-active", active);
    });

    document.getElementById("page-title").textContent = TAB_META[tabId][0];
    document.getElementById("page-subtitle").textContent = TAB_META[tabId][1];

    closeMobileSidebar();
    renderAll();
  }

  function openMobileSidebar() {
    document.getElementById("admin-sidebar").classList.add("is-open");
    document.getElementById("sidebar-backdrop").hidden = false;
  }

  function closeMobileSidebar() {
    document.getElementById("admin-sidebar").classList.remove("is-open");
    document.getElementById("sidebar-backdrop").hidden = true;
  }

  function initPinLock() {
    var pin = readStorage(KEYS.ADMIN_PIN, "");
    var lockBtn = document.getElementById("topbar-lock-btn");
    var overlay = document.getElementById("pin-lock-overlay");
    var statusLabel = document.getElementById("pin-status-label");

    if (pin) {
      lockBtn.hidden = false;
      overlay.hidden = false;
      statusLabel.textContent = "PIN lock is currently enabled.";
    } else {
      lockBtn.hidden = true;
      overlay.hidden = true;
      statusLabel.textContent = "PIN lock is currently disabled.";
    }
  }

  /* ========================================================================
     Renderers
     ======================================================================== */

  function renderNavCounts() {
    document.getElementById("nav-count-products").textContent = state.products.length;
    document.getElementById("nav-count-categories").textContent = state.categories.length;
    document.getElementById("nav-count-orders").textContent = state.orders.length;
  }

  function renderOverview() {
    var total = state.products.length;
    var inStock = state.products.filter(function (p) { return p.inStock; }).length;
    var outStock = total - inStock;
    var avgPrice = total
      ? Math.round(state.products.reduce(function (sum, p) { return sum + Number(p.price || 0); }, 0) / total)
      : 0;
    var revenue = state.orders
      .filter(function (o) { return o.status !== "Cancelled"; })
      .reduce(function (sum, o) { return sum + Number(o.total || 0); }, 0);

    var kpis = [
      { label: "Total Catalog SKUs", value: total, meta: state.categories.length + " active categories" },
      { label: "Stock Availability", value: inStock + " / " + total, meta: outStock ? outStock + " out of stock" : "All SKUs ready to ship" },
      { label: "Average Item Price", value: formatMoney(avgPrice), meta: "Luxury menswear positioning" },
      { label: "Order Volume", value: formatMoney(revenue), meta: state.orders.length + " recorded orders" }
    ];

    document.getElementById("kpi-grid").innerHTML = kpis.map(function (k) {
      return (
        '<div class="kpi-card">' +
          '<div class="kpi-card__label">' + escapeHtml(k.label) + "</div>" +
          '<div class="kpi-card__value">' + escapeHtml(k.value) + "</div>" +
          '<div class="kpi-card__meta">' + escapeHtml(k.meta) + "</div>" +
        "</div>"
      );
    }).join("");

    // Category distribution chart
    var maxCount = 1;
    var counts = state.categories.map(function (c) {
      var count = state.products.filter(function (p) { return p.category === c.name; }).length;
      if (count > maxCount) maxCount = count;
      return { name: c.name, count: count };
    });

    document.getElementById("category-chart").innerHTML = counts.map(function (row) {
      var pct = Math.round((row.count / maxCount) * 100);
      return (
        '<div class="bar-row">' +
          '<div class="bar-row__label">' + escapeHtml(row.name) + "</div>" +
          '<div class="bar-row__track"><div class="bar-row__fill" style="width:' + pct + '%"></div></div>' +
          '<div class="bar-row__count">' + row.count + "</div>" +
        "</div>"
      );
    }).join("");

    // Merchandising & storefront pulse
    var newCount = state.products.filter(function (p) { return p.isNewArrival; }).length;
    var bestCount = state.products.filter(function (p) { return p.isBestSeller; }).length;
    var cart = readStorage(KEYS.CART, []);
    var wishlist = readStorage(KEYS.WISHLIST, []);
    var newsletter = readStorage(KEYS.NEWSLETTER, []);

    var pulseRows = [
      ["New Arrivals Flagged", newCount + " SKUs"],
      ["Best Sellers Flagged", bestCount + " SKUs"],
      ["Browser Shopping Bag", (Array.isArray(cart) ? cart.length : 0) + " items"],
      ["Browser Wishlist Saved", (Array.isArray(wishlist) ? wishlist.length : 0) + " items"],
      ["Newsletter Subscribers", (Array.isArray(newsletter) ? newsletter.length : 0) + " emails"]
    ];

    document.getElementById("pulse-list").innerHTML = pulseRows.map(function (r) {
      return (
        '<div class="pulse-item">' +
          "<span>" + escapeHtml(r[0]) + "</span>" +
          '<span class="pulse-item__val">' + escapeHtml(r[1]) + "</span>" +
        "</div>"
      );
    }).join("");

    // Recent orders table
    renderOrdersTable(state.orders.slice(0, 5), "overview-orders-table", true);
  }

  function getFilteredProducts() {
    var q = state.prodSearch.trim().toLowerCase();
    var list = state.products.filter(function (p) {
      if (state.prodCategory !== "all" && p.category !== state.prodCategory) return false;
      if (state.prodStock === "in" && !p.inStock) return false;
      if (state.prodStock === "out" && p.inStock) return false;
      if (state.prodFlag === "new" && !p.isNewArrival) return false;
      if (state.prodFlag === "best" && !p.isBestSeller) return false;
      if (q) {
        var hay = [p.id, p.name, p.category, p.productType, p.description].join(" ").toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    list.sort(function (a, b) {
      if (state.prodSort === "price-asc") return a.price - b.price;
      if (state.prodSort === "price-desc") return b.price - a.price;
      if (state.prodSort === "bestseller") return (a.bestSellerRank || 999) - (b.bestSellerRank || 999);
      if (state.prodSort === "name") return a.name.localeCompare(b.name);
      return (b.createdOrder || 0) - (a.createdOrder || 0);
    });

    return list;
  }

  function renderProducts() {
    var catSelect = document.getElementById("prod-filter-category");
    var currentVal = state.prodCategory;
    catSelect.innerHTML = '<option value="all">All Categories</option>' +
      state.categories.map(function (c) {
        return '<option value="' + escapeHtml(c.name) + '">' + escapeHtml(c.name) + "</option>";
      }).join("");
    catSelect.value = currentVal;

    var list = getFilteredProducts();
    var wrap = document.getElementById("products-table-wrap");

    if (!list.length) {
      wrap.innerHTML = '<p class="card__sub" style="padding:20px 0;">No products match your current filters.</p>';
      updateBulkBar();
      return;
    }

    var rowsHtml = list.map(function (p) {
      var img = resolveAdminAsset(p.images && p.images[0]);
      var checked = state.selectedIds.has(p.id) ? "checked" : "";
      var swatches = (p.colors || []).slice(0, 4).map(function (c) {
        return '<span class="swatch-dot" title="' + escapeHtml(c.name) + '" style="background:' + escapeHtml(c.hex) + '"></span>';
      }).join("");
      var flags = [];
      if (p.isNewArrival) flags.push('<span class="badge badge--info">New</span>');
      if (p.isBestSeller) flags.push('<span class="badge badge--warn">Best Seller</span>');
      if (!flags.length) flags.push('<span class="badge badge--neutral">Core</span>');

      return (
        "<tr>" +
          '<td><input type="checkbox" class="prod-select-cb" data-id="' + escapeHtml(p.id) + '" ' + checked + ' aria-label="Select ' + escapeHtml(p.name) + '"></td>' +
          "<td>" +
            '<div class="prod-cell">' +
              '<img class="prod-cell__img" src="' + escapeHtml(img) + '" alt="' + escapeHtml(p.name) + '">' +
              "<div>" +
                '<div class="prod-cell__name">' + escapeHtml(p.name) + "</div>" +
                '<div class="prod-cell__sku">' + escapeHtml(p.id) + " · " + escapeHtml(p.productType) + "</div>" +
              "</div>" +
            "</div>" +
          "</td>" +
          "<td>" + escapeHtml(p.category) + "</td>" +
          "<td><strong>" + formatMoney(p.price) + "</strong></td>" +
          '<td><div class="swatch-dots">' + swatches + "</div></td>" +
          "<td>" + escapeHtml((p.sizes || []).join(", ")) + "</td>" +
          "<td>" +
            '<label class="switch" title="Toggle stock status">' +
              '<input type="checkbox" class="stock-toggle-cb" data-id="' + escapeHtml(p.id) + '" ' + (p.inStock ? "checked" : "") + ">" +
              '<span class="switch__slider"></span>' +
            "</label>" +
          "</td>" +
          "<td>" + flags.join(" ") + "</td>" +
          "<td>" +
            '<div class="row-actions">' +
              '<button class="btn btn--ghost btn--xs edit-prod-btn" type="button" data-id="' + escapeHtml(p.id) + '">Edit</button>' +
              '<button class="btn btn--ghost btn--xs dup-prod-btn" type="button" data-id="' + escapeHtml(p.id) + '">Duplicate</button>' +
              '<button class="btn btn--ghost btn--xs del-prod-btn" type="button" data-id="' + escapeHtml(p.id) + '" style="color:var(--status-danger-text)">Delete</button>' +
            "</div>" +
          "</td>" +
        "</tr>"
      );
    }).join("");

    wrap.innerHTML =
      "<table>" +
        "<thead><tr>" +
          '<th><input id="select-all-prods" type="checkbox" aria-label="Select all"></th>' +
          "<th>Product</th><th>Category</th><th>Price</th><th>Colors</th><th>Sizes</th><th>In Stock</th><th>Highlights</th><th>Actions</th>" +
        "</tr></thead>" +
        "<tbody>" + rowsHtml + "</tbody>" +
      "</table>";

    updateBulkBar();
  }

  function updateBulkBar() {
    var bar = document.getElementById("bulk-bar");
    var count = state.selectedIds.size;
    bar.hidden = count === 0;
    document.getElementById("bulk-count").textContent = count + " selected";
  }

  function renderCategories() {
    var grid = document.getElementById("categories-grid");
    grid.innerHTML = state.categories.map(function (c) {
      var count = state.products.filter(function (p) { return p.category === c.name; }).length;
      return (
        '<article class="cat-card">' +
          '<img class="cat-card__img" src="' + escapeHtml(resolveAdminAsset(c.image)) + '" alt="' + escapeHtml(c.name) + '">' +
          '<div class="cat-card__body">' +
            '<h3 class="cat-card__title">' + escapeHtml(c.name) + "</h3>" +
            '<p class="cat-card__sub">' + escapeHtml(c.subtitle) + "</p>" +
            '<div class="cat-card__footer">' +
              '<span class="badge badge--neutral">' + count + " products</span>" +
              '<div class="row-actions">' +
                '<button class="btn btn--ghost btn--xs edit-cat-btn" type="button" data-id="' + escapeHtml(c.id) + '">Edit</button>' +
                '<button class="btn btn--ghost btn--xs del-cat-btn" type="button" data-id="' + escapeHtml(c.id) + '" style="color:var(--status-danger-text)">Delete</button>' +
              "</div>" +
            "</div>" +
          "</div>" +
        "</article>"
      );
    }).join("");
  }

  function statusBadgeClass(status) {
    if (status === "Delivered") return "badge--success";
    if (status === "Shipped") return "badge--info";
    if (status === "Processing" || status === "Pending") return "badge--warn";
    return "badge--danger";
  }

  function renderOrdersTable(list, targetId, compact) {
    var wrap = document.getElementById(targetId);
    if (!list.length) {
      wrap.innerHTML = '<p class="card__sub" style="padding:16px 0;">No orders found.</p>';
      return;
    }

    var rows = list.map(function (o) {
      var statusCell = compact
        ? '<span class="badge ' + statusBadgeClass(o.status) + '">' + escapeHtml(o.status) + "</span>"
        : '<select class="select order-status-select" data-id="' + escapeHtml(o.id) + '" style="min-width:130px;padding:5px 8px;">' +
            ["Pending", "Processing", "Shipped", "Delivered", "Cancelled"].map(function (st) {
              return '<option value="' + st + '"' + (o.status === st ? " selected" : "") + ">" + st + "</option>";
            }).join("") +
          "</select>";

      return (
        "<tr>" +
          "<td><strong>" + escapeHtml(o.id) + "</strong></td>" +
          "<td>" + escapeHtml(o.customer) + '<div class="prod-cell__sku">' + escapeHtml(o.email) + "</div></td>" +
          "<td>" + escapeHtml(o.productName) + " (" + escapeHtml(o.size) + " × " + o.qty + ")</td>" +
          "<td><strong>" + formatMoney(o.total) + "</strong></td>" +
          "<td>" + escapeHtml(o.date) + "</td>" +
          "<td>" + statusCell + "</td>" +
          (compact ? "" : '<td><button class="btn btn--ghost btn--xs del-order-btn" type="button" data-id="' + escapeHtml(o.id) + '" style="color:var(--status-danger-text)">Delete</button></td>') +
        "</tr>"
      );
    }).join("");

    wrap.innerHTML =
      "<table>" +
        "<thead><tr><th>Order</th><th>Customer</th><th>Item</th><th>Total</th><th>Date</th><th>Status</th>" + (compact ? "" : "<th>Actions</th>") + "</tr></thead>" +
        "<tbody>" + rows + "</tbody>" +
      "</table>";
  }

  function renderOrders() {
    var q = state.orderSearch.trim().toLowerCase();
    var filtered = state.orders.filter(function (o) {
      if (state.orderStatus !== "all" && o.status !== state.orderStatus) return false;
      if (q) {
        var hay = [o.id, o.customer, o.email, o.productName].join(" ").toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
    renderOrdersTable(filtered, "orders-table-wrap", false);
  }

  function renderCustomers() {
    var subs = readStorage(KEYS.NEWSLETTER, []);
    var listEl = document.getElementById("subscribers-list");
    if (!Array.isArray(subs) || !subs.length) {
      listEl.innerHTML = '<p class="card__sub mt-md">No newsletter subscribers saved in this browser yet.</p>';
    } else {
      listEl.innerHTML = subs.map(function (email, idx) {
        return (
          '<div class="simple-list__item">' +
            "<span>" + escapeHtml(email) + "</span>" +
            '<button class="btn btn--ghost btn--xs del-sub-btn" type="button" data-idx="' + idx + '" style="color:var(--status-danger-text)">Remove</button>' +
          "</div>"
        );
      }).join("");
    }

    var cart = readStorage(KEYS.CART, []);
    var wishlist = readStorage(KEYS.WISHLIST, []);
    var prefs = readStorage(KEYS.PREFS, {});
    document.getElementById("session-inspector").innerHTML =
      '<div class="pulse-item"><span>Shopping Bag Items</span><span class="pulse-item__val">' + (Array.isArray(cart) ? cart.length : 0) + "</span></div>" +
      '<div class="pulse-item"><span>Wishlist Saved SKUs</span><span class="pulse-item__val">' + (Array.isArray(wishlist) ? wishlist.length : 0) + "</span></div>" +
      '<div class="pulse-item"><span>Customer Fit Preferences</span><span class="pulse-item__val">' + escapeHtml(JSON.stringify(prefs || {})) + "</span></div>";
  }

  function renderAll() {
    renderNavCounts();
    updateSyncStatus();
    if (state.activeTab === "overview") renderOverview();
    if (state.activeTab === "products") renderProducts();
    if (state.activeTab === "categories") renderCategories();
    if (state.activeTab === "orders") renderOrders();
    if (state.activeTab === "customers") renderCustomers();
  }

  /* ========================================================================
     Product Drawer (Add / Edit)
     ======================================================================== */

  function addColorRow(name, hex) {
    var list = document.getElementById("pf-colors-list");
    var row = document.createElement("div");
    row.className = "color-row";
    row.innerHTML =
      '<input type="text" class="input pf-color-name" placeholder="Color name (e.g. Black)" value="' + escapeHtml(name || "") + '" required>' +
      '<input type="color" class="color-picker pf-color-hex" value="' + escapeHtml(hex || "#171717") + '">' +
      '<button type="button" class="icon-btn pf-remove-color" aria-label="Remove color">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>' +
      "</button>";
    row.querySelector(".pf-remove-color").addEventListener("click", function () {
      if (list.children.length > 1) row.remove();
    });
    list.appendChild(row);
  }

  function updateImagePreviews() {
    var img1 = document.getElementById("pf-img-1").value.trim();
    var img2 = document.getElementById("pf-img-2").value.trim() || img1;
    document.getElementById("pf-preview-1").src = resolveAdminAsset(img1);
    document.getElementById("pf-preview-2").src = resolveAdminAsset(img2);
  }

  function openProductDrawer(product) {
    var catSelect = document.getElementById("pf-category");
    catSelect.innerHTML = state.categories.map(function (c) {
      return '<option value="' + escapeHtml(c.name) + '">' + escapeHtml(c.name) + "</option>";
    }).join("");

    var isEdit = Boolean(product);
    document.getElementById("product-drawer-title").textContent = isEdit ? "Edit Product" : "Add Product";
    document.getElementById("pf-original-id").value = isEdit ? product.id : "";

    var nextNum = state.products.length + 1;
    var defaultId = "rbr-" + String(nextNum).padStart(3, "0");

    document.getElementById("pf-id").value = isEdit ? product.id : defaultId;
    document.getElementById("pf-price").value = isEdit ? product.price : 85;
    document.getElementById("pf-name").value = isEdit ? product.name : "";
    document.getElementById("pf-category").value = isEdit ? product.category : (state.categories[0] ? state.categories[0].name : "T-Shirts");
    document.getElementById("pf-type").value = isEdit ? product.productType : "";
    document.getElementById("pf-desc").value = isEdit ? product.description : "";
    document.getElementById("pf-details").value = isEdit && Array.isArray(product.details) ? product.details.join("\n") : "";
    document.getElementById("pf-img-1").value = isEdit && product.images ? (product.images[0] || "") : "./assets/products/rbr-001-1.jpg";
    document.getElementById("pf-img-2").value = isEdit && product.images ? (product.images[1] || "") : "./assets/products/rbr-001-2.jpg";
    document.getElementById("pf-sizes").value = isEdit && Array.isArray(product.sizes) ? product.sizes.join(", ") : "S, M, L, XL";
    document.getElementById("pf-stock-status").value = isEdit ? (product.stockStatus || "In Stock — Ready to Ship") : "In Stock — Ready to Ship";
    document.getElementById("pf-rank").value = isEdit ? (product.bestSellerRank || 10) : nextNum;
    document.getElementById("pf-instock").checked = isEdit ? Boolean(product.inStock) : true;
    document.getElementById("pf-new").checked = isEdit ? Boolean(product.isNewArrival) : true;
    document.getElementById("pf-best").checked = isEdit ? Boolean(product.isBestSeller) : false;

    var colorsList = document.getElementById("pf-colors-list");
    colorsList.innerHTML = "";
    if (isEdit && Array.isArray(product.colors) && product.colors.length) {
      product.colors.forEach(function (c) { addColorRow(c.name, c.hex); });
    } else {
      addColorRow("Black", "#171717");
    }

    updateImagePreviews();
    document.getElementById("drawer-backdrop").hidden = false;
    document.getElementById("product-drawer").hidden = false;
  }

  function closeProductDrawer() {
    document.getElementById("drawer-backdrop").hidden = true;
    document.getElementById("product-drawer").hidden = true;
  }

  /* ========================================================================
     Export generators (products.js & JSON)
     ======================================================================== */

  function generateProductsJsSource() {
    var payload = {
      categories: state.categories,
      products: state.products,
      siteConfig: state.siteConfig
    };
    return (
      "(function () {\n" +
      '  "use strict";\n\n' +
      "  window.RABAR_CATEGORIES = " + JSON.stringify(payload.categories, null, 2).replace(/\n/g, "\n  ") + ";\n\n" +
      "  window.RABAR_PRODUCTS = " + JSON.stringify(payload.products, null, 2).replace(/\n/g, "\n  ") + ";\n\n" +
      "  window.RABAR_SITE_CONFIG = " + JSON.stringify(payload.siteConfig, null, 2).replace(/\n/g, "\n  ") + ";\n\n" +
      "  try {\n" +
      '    var adminCats = localStorage.getItem("rabar_admin_categories_v1");\n' +
      '    var adminProds = localStorage.getItem("rabar_admin_products_v1");\n' +
      '    var adminCfg = localStorage.getItem("rabar_admin_site_config_v1");\n' +
      "    if (adminCats) window.RABAR_CATEGORIES = JSON.parse(adminCats);\n" +
      "    if (adminProds) window.RABAR_PRODUCTS = JSON.parse(adminProds);\n" +
      "    if (adminCfg) window.RABAR_SITE_CONFIG = Object.assign({}, window.RABAR_SITE_CONFIG, JSON.parse(adminCfg));\n" +
      "  } catch (e) {}\n" +
      "})();\n"
    );
  }

  /* ========================================================================
     GitHub Live Sync & Image Upload Helpers
     ======================================================================== */

  var isPublishing = false;

  async function publishToGitHub(commitMessage) {
    if (!window.RABAR_GITHUB || !window.RABAR_GITHUB.isConfigured()) {
      switchTab("settings");
      showToast("Connect your GitHub Token in Settings first.");
      return false;
    }
    if (isPublishing) return false;
    isPublishing = true;

    var topBtn = document.getElementById("topbar-publish-gh-btn");
    var setBtn = document.getElementById("gh-publish-now-btn");
    if (topBtn) topBtn.disabled = true;
    if (setBtn) setBtn.disabled = true;

    try {
      showToast("Publishing catalog to GitHub...");
      var result = await window.RABAR_GITHUB.commitTextFile(
        "products.js",
        generateProductsJsSource(),
        commitMessage || ("Publish catalog update (" + state.products.length + " products) via RABAR Admin")
      );
      localStorage.removeItem(KEYS.ADMIN_PRODUCTS);
      localStorage.removeItem(KEYS.ADMIN_CATEGORIES);
      localStorage.removeItem(KEYS.ADMIN_SITE_CONFIG);
      updateSyncStatus();
      showToast("Published to GitHub! Live site updates in ~1 min.");
      if (state.activeTab === "settings") refreshGitHubStatusBox();
      return Boolean(result);
    } catch (err) {
      showToast("GitHub publish failed: " + (err && err.message ? err.message : "Unknown error"));
      return false;
    } finally {
      isPublishing = false;
      if (topBtn) topBtn.disabled = false;
      if (setBtn) setBtn.disabled = false;
    }
  }

  function maybeAutoPublish(reason) {
    if (!window.RABAR_GITHUB || !window.RABAR_GITHUB.isConfigured()) return;
    if (!window.RABAR_GITHUB.getConfig().autoPublish) return;
    publishToGitHub(reason);
  }

  async function pullFromGitHub() {
    if (!window.RABAR_GITHUB) return;
    try {
      showToast("Pulling latest products.js from GitHub...");
      var code = await window.RABAR_GITHUB.fetchLatestProductsJs();
      var sandboxWin = {};
      var runner = new Function("window", code + "\nreturn window;");
      var parsed = runner(sandboxWin);

      if (Array.isArray(parsed.RABAR_PRODUCTS)) state.products = parsed.RABAR_PRODUCTS;
      if (Array.isArray(parsed.RABAR_CATEGORIES)) state.categories = parsed.RABAR_CATEGORIES;
      if (parsed.RABAR_SITE_CONFIG && typeof parsed.RABAR_SITE_CONFIG === "object") {
        state.siteConfig = Object.assign({}, state.siteConfig, parsed.RABAR_SITE_CONFIG);
      }
      localStorage.removeItem(KEYS.ADMIN_PRODUCTS);
      localStorage.removeItem(KEYS.ADMIN_CATEGORIES);
      localStorage.removeItem(KEYS.ADMIN_SITE_CONFIG);
      populateSiteConfigForm();
      renderAll();
      showToast("Synced latest catalog from GitHub.");
    } catch (err) {
      showToast("Pull failed: " + (err && err.message ? err.message : "Unknown error"));
    }
  }

  async function refreshGitHubStatusBox() {
    var box = document.getElementById("gh-connection-status");
    var badge = document.getElementById("gh-badge");
    if (!box || !window.RABAR_GITHUB) return;

    if (!window.RABAR_GITHUB.isConfigured()) {
      box.hidden = true;
      return;
    }

    box.hidden = false;
    box.innerHTML = "<span>Checking GitHub repository &amp; Pages status...</span>";

    try {
      var info = await window.RABAR_GITHUB.testConnection();
      var pages = await window.RABAR_GITHUB.getPagesStatus();
      var commits = await window.RABAR_GITHUB.getRecentCommits(3);

      if (badge) {
        badge.textContent = info.canPush ? "Connected (Read & Write)" : "Read-Only Token";
        badge.className = "status-pill " + (info.canPush ? "status-pill--ok" : "status-pill--err");
      }

      var html =
        "<div><strong>Repository:</strong> <a href=\"" + escapeHtml(info.htmlUrl) + "\" target=\"_blank\" rel=\"noopener\">" +
        escapeHtml(info.fullName) + "</a> (branch: <code>" + escapeHtml(window.RABAR_GITHUB.getConfig().branch) + "</code>)</div>" +
        "<div><strong>Authenticated as:</strong> @" + escapeHtml(info.userLogin) +
        (info.canPush ? " — Write access verified" : " — <strong>Missing Contents: Write permission!</strong>") + "</div>";

      if (pages && pages.status) {
        html += "<div><strong>GitHub Pages Build:</strong> " + escapeHtml(pages.status) +
          (pages.updated_at ? " (" + escapeHtml(new Date(pages.updated_at).toLocaleString()) + ")" : "") + "</div>";
      }
      if (Array.isArray(commits) && commits.length) {
        html += "<div><strong>Latest Commit:</strong> " + escapeHtml(commits[0].commit.message.split("\n")[0]) + "</div>";
      }
      box.innerHTML = html;
    } catch (err) {
      if (badge) {
        badge.textContent = "Connection Error";
        badge.className = "status-pill status-pill--err";
      }
      box.innerHTML = "<div><strong>Error:</strong> " + escapeHtml(err && err.message ? err.message : "Could not connect to GitHub") + "</div>";
    }
  }

  function populateGitHubForm() {
    if (!window.RABAR_GITHUB) return;
    var cfg = window.RABAR_GITHUB.getConfig();
    var ownerEl = document.getElementById("gh-owner");
    var repoEl = document.getElementById("gh-repo");
    var branchEl = document.getElementById("gh-branch");
    var tokenEl = document.getElementById("gh-token");
    var autoEl = document.getElementById("gh-auto-publish");
    if (ownerEl) ownerEl.value = cfg.owner || "";
    if (repoEl) repoEl.value = cfg.repo || "";
    if (branchEl) branchEl.value = cfg.branch || "main";
    if (tokenEl) tokenEl.value = cfg.token || "";
    if (autoEl) autoEl.checked = Boolean(cfg.autoPublish);
  }

  function populateSiteConfigForm() {
    var cfg = state.siteConfig || {};
    var map = {
      "sc-hero-title": cfg.heroTitle || "RABAR",
      "sc-hero-subtitle": cfg.heroSubtitle || "STYLE. CONFIDENCE. YOU.",
      "sc-hero-desc": cfg.heroDesc || "Discover modern essentials designed for everyday confidence.",
      "sc-hero-cta": cfg.heroCta || "SHOP NOW",
      "sc-free-shipping": cfg.freeShippingThreshold != null ? cfg.freeShippingThreshold : 150,
      "sc-shipping-fee": cfg.standardShippingFee != null ? cfg.standardShippingFee : 15,
      "sc-announcement": cfg.announcement || ""
    };
    Object.keys(map).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.value = map[id];
    });
  }

  async function handleImageUpload(file, targetPath, targetInputId, previewImgId) {
    if (!file) return;
    var inputEl = document.getElementById(targetInputId);
    var previewEl = previewImgId ? document.getElementById(previewImgId) : null;

    if (previewEl) {
      previewEl.src = URL.createObjectURL(file);
    }

    if (!window.RABAR_GITHUB || !window.RABAR_GITHUB.isConfigured()) {
      if (inputEl) inputEl.value = "./" + targetPath;
      showToast("Connect GitHub Token in Settings to upload images directly.");
      return;
    }

    try {
      showToast("Uploading " + targetPath + " to GitHub...");
      await window.RABAR_GITHUB.uploadImageFile(targetPath, file, "Upload " + targetPath + " via RABAR Admin");
      if (inputEl) inputEl.value = "./" + targetPath;
      showToast("Uploaded " + targetPath + " to GitHub!");
    } catch (err) {
      showToast("Image upload failed: " + (err && err.message ? err.message : "Unknown error"));
    }
  }

  function downloadFile(filename, content, mime) {
    var blob = new Blob([content], { type: mime });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  /* ========================================================================
     Event Wiring
     ======================================================================== */

  function bindEvents() {
    // Sidebar & navigation
    document.querySelectorAll(".nav-item").forEach(function (btn) {
      btn.addEventListener("click", function () {
        switchTab(btn.getAttribute("data-tab"));
      });
    });

    document.querySelectorAll("[data-goto]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        switchTab(btn.getAttribute("data-goto"));
      });
    });

    document.getElementById("sidebar-open-btn").addEventListener("click", openMobileSidebar);
    document.getElementById("sidebar-close-btn").addEventListener("click", closeMobileSidebar);
    document.getElementById("sidebar-backdrop").addEventListener("click", closeMobileSidebar);

    // Topbar actions
    document.getElementById("topbar-add-product-btn").addEventListener("click", function () {
      openProductDrawer(null);
    });
    document.getElementById("topbar-export-js-btn").addEventListener("click", function () {
      downloadFile("products.js", generateProductsJsSource(), "application/javascript");
      showToast("Downloaded updated products.js");
    });
    document.getElementById("topbar-publish-gh-btn").addEventListener("click", function () {
      publishToGitHub();
    });

    // Product filters
    document.getElementById("prod-search").addEventListener("input", function (e) {
      state.prodSearch = e.target.value;
      renderProducts();
    });
    document.getElementById("prod-filter-category").addEventListener("change", function (e) {
      state.prodCategory = e.target.value;
      renderProducts();
    });
    document.getElementById("prod-filter-stock").addEventListener("change", function (e) {
      state.prodStock = e.target.value;
      renderProducts();
    });
    document.getElementById("prod-filter-flag").addEventListener("change", function (e) {
      state.prodFlag = e.target.value;
      renderProducts();
    });
    document.getElementById("prod-sort").addEventListener("change", function (e) {
      state.prodSort = e.target.value;
      renderProducts();
    });

    // Products table delegation
    document.getElementById("products-table-wrap").addEventListener("change", function (e) {
      var target = e.target;
      if (target.id === "select-all-prods") {
        var visible = getFilteredProducts();
        if (target.checked) {
          visible.forEach(function (p) { state.selectedIds.add(p.id); });
        } else {
          visible.forEach(function (p) { state.selectedIds.delete(p.id); });
        }
        renderProducts();
      } else if (target.classList.contains("prod-select-cb")) {
        var id = target.getAttribute("data-id");
        if (target.checked) state.selectedIds.add(id);
        else state.selectedIds.delete(id);
        updateBulkBar();
      } else if (target.classList.contains("stock-toggle-cb")) {
        var pid = target.getAttribute("data-id");
        var prod = state.products.find(function (p) { return p.id === pid; });
        if (prod) {
          prod.inStock = target.checked;
          prod.stockStatus = target.checked ? "In Stock — Ready to Ship" : "Currently Out of Stock";
          saveProducts();
          showToast(prod.name + (prod.inStock ? " marked In Stock" : " marked Out of Stock"));
        }
      }
    });

    document.getElementById("products-table-wrap").addEventListener("click", function (e) {
      var btn = e.target.closest("button");
      if (!btn) return;
      var id = btn.getAttribute("data-id");
      var prod = state.products.find(function (p) { return p.id === id; });
      if (!prod) return;

      if (btn.classList.contains("edit-prod-btn")) {
        openProductDrawer(prod);
      } else if (btn.classList.contains("dup-prod-btn")) {
        var copy = JSON.parse(JSON.stringify(prod));
        copy.id = "rbr-" + String(state.products.length + 1).padStart(3, "0") + "-" + Math.floor(Math.random() * 90 + 10);
        copy.name = prod.name + " (Copy)";
        copy.createdOrder = state.products.length + 1;
        state.products.unshift(copy);
        saveProducts();
        renderAll();
        showToast("Product duplicated.");
      } else if (btn.classList.contains("del-prod-btn")) {
        if (confirm('Delete "' + prod.name + '"?')) {
          state.products = state.products.filter(function (p) { return p.id !== id; });
          state.selectedIds.delete(id);
          saveProducts();
          renderAll();
          showToast("Product deleted.");
        }
      }
    });

    // Bulk actions
    document.getElementById("bulk-instock-btn").addEventListener("click", function () {
      state.products.forEach(function (p) {
        if (state.selectedIds.has(p.id)) {
          p.inStock = true;
          p.stockStatus = "In Stock — Ready to Ship";
        }
      });
      saveProducts();
      renderAll();
      showToast("Selected products marked In Stock.");
    });

    document.getElementById("bulk-outstock-btn").addEventListener("click", function () {
      state.products.forEach(function (p) {
        if (state.selectedIds.has(p.id)) {
          p.inStock = false;
          p.stockStatus = "Currently Out of Stock";
        }
      });
      saveProducts();
      renderAll();
      showToast("Selected products marked Out of Stock.");
    });

    document.getElementById("bulk-new-btn").addEventListener("click", function () {
      state.products.forEach(function (p) {
        if (state.selectedIds.has(p.id)) p.isNewArrival = !p.isNewArrival;
      });
      saveProducts();
      renderAll();
      showToast("Toggled New Arrival flag for selected products.");
    });

    document.getElementById("bulk-delete-btn").addEventListener("click", function () {
      if (!confirm("Delete " + state.selectedIds.size + " selected products?")) return;
      state.products = state.products.filter(function (p) { return !state.selectedIds.has(p.id); });
      state.selectedIds.clear();
      saveProducts();
      renderAll();
      showToast("Selected products deleted.");
    });

    // Product Drawer events
    document.getElementById("product-drawer-close").addEventListener("click", closeProductDrawer);
    document.getElementById("pf-cancel-btn").addEventListener("click", closeProductDrawer);
    document.getElementById("drawer-backdrop").addEventListener("click", closeProductDrawer);
    document.getElementById("pf-add-color-btn").addEventListener("click", function () { addColorRow("", "#171717"); });
    document.getElementById("pf-img-1").addEventListener("input", updateImagePreviews);
    document.getElementById("pf-img-2").addEventListener("input", updateImagePreviews);

    document.getElementById("product-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var origId = document.getElementById("pf-original-id").value;
      var newId = document.getElementById("pf-id").value.trim();

      var colors = [];
      document.querySelectorAll("#pf-colors-list .color-row").forEach(function (row) {
        var cname = row.querySelector(".pf-color-name").value.trim();
        var chex = row.querySelector(".pf-color-hex").value;
        if (cname) colors.push({ name: cname, hex: chex });
      });

      var img1 = document.getElementById("pf-img-1").value.trim();
      var img2 = document.getElementById("pf-img-2").value.trim();
      var images = [img1];
      if (img2) images.push(img2);

      var productData = {
        id: newId,
        name: document.getElementById("pf-name").value.trim(),
        category: document.getElementById("pf-category").value,
        productType: document.getElementById("pf-type").value.trim(),
        price: Number(document.getElementById("pf-price").value),
        description: document.getElementById("pf-desc").value.trim(),
        details: document.getElementById("pf-details").value.split("\n").map(function (s) { return s.trim(); }).filter(Boolean),
        images: images,
        sizes: document.getElementById("pf-sizes").value.split(",").map(function (s) { return s.trim(); }).filter(Boolean),
        colors: colors,
        inStock: document.getElementById("pf-instock").checked,
        stockStatus: document.getElementById("pf-stock-status").value.trim() || "In Stock — Ready to Ship",
        isNewArrival: document.getElementById("pf-new").checked,
        isBestSeller: document.getElementById("pf-best").checked,
        createdOrder: state.products.length + 1,
        bestSellerRank: Number(document.getElementById("pf-rank").value) || 10
      };

      if (origId) {
        var idx = state.products.findIndex(function (p) { return p.id === origId; });
        if (idx !== -1) {
          productData.createdOrder = state.products[idx].createdOrder || productData.createdOrder;
          state.products[idx] = productData;
        }
      } else {
        state.products.unshift(productData);
      }

      saveProducts();
      closeProductDrawer();
      renderAll();
      showToast(origId ? "Product updated." : "Product created.");
    });

    // Categories
    document.getElementById("add-category-btn").addEventListener("click", function () {
      document.getElementById("category-modal-title").textContent = "Add Category";
      document.getElementById("cf-original-id").value = "";
      document.getElementById("cf-id").value = "";
      document.getElementById("cf-name").value = "";
      document.getElementById("cf-subtitle").value = "";
      document.getElementById("cf-image").value = "./assets/categories/shirts.jpg";
      document.getElementById("category-modal").hidden = false;
    });

    document.getElementById("category-modal-close").addEventListener("click", function () {
      document.getElementById("category-modal").hidden = true;
    });
    document.getElementById("cf-cancel-btn").addEventListener("click", function () {
      document.getElementById("category-modal").hidden = true;
    });

    document.getElementById("category-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var origId = document.getElementById("cf-original-id").value;
      var cat = {
        id: document.getElementById("cf-id").value.trim(),
        name: document.getElementById("cf-name").value.trim(),
        subtitle: document.getElementById("cf-subtitle").value.trim(),
        image: document.getElementById("cf-image").value.trim()
      };
      if (origId) {
        var idx = state.categories.findIndex(function (c) { return c.id === origId; });
        if (idx !== -1) state.categories[idx] = cat;
      } else {
        state.categories.push(cat);
      }
      saveCategories();
      document.getElementById("category-modal").hidden = true;
      renderAll();
      showToast(origId ? "Category updated." : "Category added.");
    });

    document.getElementById("categories-grid").addEventListener("click", function (e) {
      var btn = e.target.closest("button");
      if (!btn) return;
      var id = btn.getAttribute("data-id");
      var cat = state.categories.find(function (c) { return c.id === id; });
      if (!cat) return;

      if (btn.classList.contains("edit-cat-btn")) {
        document.getElementById("category-modal-title").textContent = "Edit Category";
        document.getElementById("cf-original-id").value = cat.id;
        document.getElementById("cf-id").value = cat.id;
        document.getElementById("cf-name").value = cat.name;
        document.getElementById("cf-subtitle").value = cat.subtitle;
        document.getElementById("cf-image").value = cat.image;
        document.getElementById("category-modal").hidden = false;
      } else if (btn.classList.contains("del-cat-btn")) {
        if (confirm('Delete category "' + cat.name + '"?')) {
          state.categories = state.categories.filter(function (c) { return c.id !== id; });
          saveCategories();
          renderAll();
          showToast("Category deleted.");
        }
      }
    });

    // Orders
    document.getElementById("order-search").addEventListener("input", function (e) {
      state.orderSearch = e.target.value;
      renderOrders();
    });
    document.getElementById("order-filter-status").addEventListener("change", function (e) {
      state.orderStatus = e.target.value;
      renderOrders();
    });

    document.getElementById("add-order-btn").addEventListener("click", function () {
      var prodSelect = document.getElementById("of-product");
      prodSelect.innerHTML = state.products.map(function (p) {
        return '<option value="' + escapeHtml(p.id) + '">' + escapeHtml(p.name) + " (" + formatMoney(p.price) + ")</option>";
      }).join("");
      document.getElementById("order-modal").hidden = false;
    });

    document.getElementById("order-modal-close").addEventListener("click", function () {
      document.getElementById("order-modal").hidden = true;
    });
    document.getElementById("of-cancel-btn").addEventListener("click", function () {
      document.getElementById("order-modal").hidden = true;
    });

    document.getElementById("order-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var prodId = document.getElementById("of-product").value;
      var prod = state.products.find(function (p) { return p.id === prodId; }) || { name: "Custom Item", price: 0 };
      var qty = Math.max(1, Number(document.getElementById("of-qty").value) || 1);
      var newOrder = {
        id: "ORD-" + Math.floor(1050 + Math.random() * 8900),
        customer: document.getElementById("of-customer").value.trim(),
        email: document.getElementById("of-email").value.trim(),
        productId: prodId,
        productName: prod.name,
        size: document.getElementById("of-size").value.trim() || "M",
        qty: qty,
        total: (prod.price || 0) * qty,
        status: document.getElementById("of-status").value,
        date: new Date().toISOString().slice(0, 10)
      };
      state.orders.unshift(newOrder);
      saveOrders();
      document.getElementById("order-modal").hidden = true;
      e.target.reset();
      renderAll();
      showToast("Order " + newOrder.id + " created.");
    });

    document.getElementById("orders-table-wrap").addEventListener("change", function (e) {
      if (!e.target.classList.contains("order-status-select")) return;
      var id = e.target.getAttribute("data-id");
      var order = state.orders.find(function (o) { return o.id === id; });
      if (order) {
        order.status = e.target.value;
        saveOrders();
        showToast("Order " + id + " marked " + order.status);
      }
    });

    document.getElementById("orders-table-wrap").addEventListener("click", function (e) {
      var btn = e.target.closest(".del-order-btn");
      if (!btn) return;
      var id = btn.getAttribute("data-id");
      if (confirm("Delete order " + id + "?")) {
        state.orders = state.orders.filter(function (o) { return o.id !== id; });
        saveOrders();
        renderAll();
        showToast("Order deleted.");
      }
    });

    // Customers & Newsletter
    document.getElementById("add-subscriber-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var email = document.getElementById("new-subscriber-email").value.trim().toLowerCase();
      if (!email) return;
      var subs = readStorage(KEYS.NEWSLETTER, []);
      if (!Array.isArray(subs)) subs = [];
      if (subs.indexOf(email) === -1) subs.push(email);
      writeStorage(KEYS.NEWSLETTER, subs);
      e.target.reset();
      renderCustomers();
      showToast("Subscriber added.");
    });

    document.getElementById("subscribers-list").addEventListener("click", function (e) {
      var btn = e.target.closest(".del-sub-btn");
      if (!btn) return;
      var idx = Number(btn.getAttribute("data-idx"));
      var subs = readStorage(KEYS.NEWSLETTER, []);
      if (Array.isArray(subs)) {
        subs.splice(idx, 1);
        writeStorage(KEYS.NEWSLETTER, subs);
        renderCustomers();
      }
    });

    document.getElementById("export-subscribers-btn").addEventListener("click", function () {
      var subs = readStorage(KEYS.NEWSLETTER, []);
      var csv = "email\n" + (Array.isArray(subs) ? subs.join("\n") : "");
      downloadFile("rabar-subscribers.csv", csv, "text/csv");
      showToast("Exported subscribers CSV.");
    });

    // GitHub Sync & Storefront Settings
    document.getElementById("gh-config-form").addEventListener("submit", function (e) {
      e.preventDefault();
      if (!window.RABAR_GITHUB) return;
      window.RABAR_GITHUB.saveConfig({
        owner: document.getElementById("gh-owner").value.trim(),
        repo: document.getElementById("gh-repo").value.trim(),
        branch: document.getElementById("gh-branch").value.trim() || "main",
        token: document.getElementById("gh-token").value.trim(),
        autoPublish: document.getElementById("gh-auto-publish").checked
      });
      updateSyncStatus();
      refreshGitHubStatusBox();
      showToast("GitHub settings saved. Testing connection...");
    });

    document.getElementById("gh-publish-now-btn").addEventListener("click", function () {
      publishToGitHub();
    });

    document.getElementById("gh-pull-btn").addEventListener("click", function () {
      pullFromGitHub();
    });

    document.getElementById("gh-disconnect-btn").addEventListener("click", function () {
      if (!window.RABAR_GITHUB) return;
      window.RABAR_GITHUB.clearToken();
      populateGitHubForm();
      updateSyncStatus();
      refreshGitHubStatusBox();
      showToast("GitHub token cleared from this browser.");
    });

    document.getElementById("site-config-form").addEventListener("submit", function (e) {
      e.preventDefault();
      state.siteConfig = {
        heroTitle: document.getElementById("sc-hero-title").value.trim() || "RABAR",
        heroSubtitle: document.getElementById("sc-hero-subtitle").value.trim() || "STYLE. CONFIDENCE. YOU.",
        heroDesc: document.getElementById("sc-hero-desc").value.trim() || "",
        heroCta: document.getElementById("sc-hero-cta").value.trim() || "SHOP NOW",
        freeShippingThreshold: Number(document.getElementById("sc-free-shipping").value) || 150,
        standardShippingFee: Number(document.getElementById("sc-shipping-fee").value) || 15,
        announcement: document.getElementById("sc-announcement").value.trim()
      };
      saveSiteConfig("Update storefront content & shipping settings");
      showToast("Storefront settings saved.");
    });

    // Direct Image Uploads to GitHub
    document.getElementById("pf-upload-1").addEventListener("change", function (e) {
      var file = e.target.files[0];
      if (!file) return;
      var sku = (document.getElementById("pf-id").value.trim() || "rbr-new").replace(/[^a-zA-Z0-9_-]/g, "");
      var ext = (file.name.split(".").pop() || "jpg").toLowerCase();
      handleImageUpload(file, "assets/products/" + sku + "-1." + ext, "pf-img-1", "pf-preview-1");
      e.target.value = "";
    });

    document.getElementById("pf-upload-2").addEventListener("change", function (e) {
      var file = e.target.files[0];
      if (!file) return;
      var sku = (document.getElementById("pf-id").value.trim() || "rbr-new").replace(/[^a-zA-Z0-9_-]/g, "");
      var ext = (file.name.split(".").pop() || "jpg").toLowerCase();
      handleImageUpload(file, "assets/products/" + sku + "-2." + ext, "pf-img-2", "pf-preview-2");
      e.target.value = "";
    });

    document.getElementById("cf-upload-image").addEventListener("change", function (e) {
      var file = e.target.files[0];
      if (!file) return;
      var slug = (document.getElementById("cf-id").value.trim() || "category").replace(/[^a-zA-Z0-9_-]/g, "");
      var ext = (file.name.split(".").pop() || "jpg").toLowerCase();
      handleImageUpload(file, "assets/categories/" + slug + "." + ext, "cf-image", null);
      e.target.value = "";
    });

    // Settings & Exports
    document.getElementById("settings-download-js").addEventListener("click", function () {
      downloadFile("products.js", generateProductsJsSource(), "application/javascript");
      showToast("Downloaded products.js");
    });

    document.getElementById("settings-copy-js").addEventListener("click", function () {
      navigator.clipboard.writeText(generateProductsJsSource()).then(function () {
        showToast("Copied products.js to clipboard.");
      });
    });

    document.getElementById("export-json-btn").addEventListener("click", function () {
      var backup = {
        exportedAt: new Date().toISOString(),
        categories: state.categories,
        products: state.products,
        orders: state.orders
      };
      downloadFile("rabar-backup.json", JSON.stringify(backup, null, 2), "application/json");
      showToast("Exported JSON backup.");
    });

    document.getElementById("import-json-input").addEventListener("change", function (e) {
      var file = e.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var data = JSON.parse(reader.result);
          if (Array.isArray(data.products)) state.products = data.products;
          if (Array.isArray(data.categories)) state.categories = data.categories;
          if (Array.isArray(data.orders)) state.orders = data.orders;
          saveProducts();
          saveCategories();
          saveOrders();
          renderAll();
          showToast("Backup imported successfully.");
        } catch (err) {
          showToast("Invalid JSON backup file.");
        }
      };
      reader.readAsText(file);
    });

    document.getElementById("reset-catalog-btn").addEventListener("click", function () {
      if (!confirm("Reset all products and categories to factory defaults?")) return;
      localStorage.removeItem(KEYS.ADMIN_PRODUCTS);
      localStorage.removeItem(KEYS.ADMIN_CATEGORIES);
      localStorage.removeItem(KEYS.ADMIN_SITE_CONFIG);
      loadInitialData();
      populateSiteConfigForm();
      renderAll();
      showToast("Catalog reset to factory defaults.");
    });

    // PIN Lock
    document.getElementById("pin-settings-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var val = document.getElementById("pin-set-input").value.trim();
      if (val) {
        writeStorage(KEYS.ADMIN_PIN, val);
        showToast("Admin PIN saved.");
      } else {
        localStorage.removeItem(KEYS.ADMIN_PIN);
        showToast("Admin PIN disabled.");
      }
      e.target.reset();
      initPinLock();
    });

    document.getElementById("topbar-lock-btn").addEventListener("click", function () {
      document.getElementById("pin-lock-overlay").hidden = false;
      document.getElementById("pin-unlock-input").value = "";
      document.getElementById("pin-unlock-error").hidden = true;
    });

    document.getElementById("pin-unlock-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var entered = document.getElementById("pin-unlock-input").value.trim();
      var saved = readStorage(KEYS.ADMIN_PIN, "");
      if (entered === saved) {
        document.getElementById("pin-lock-overlay").hidden = true;
        document.getElementById("pin-unlock-error").hidden = true;
      } else {
        document.getElementById("pin-unlock-error").hidden = false;
      }
    });
  }

  /* ========================================================================
     Bootstrap
     ======================================================================== */

  loadInitialData();
  bindEvents();
  populateGitHubForm();
  populateSiteConfigForm();
  initPinLock();
  renderAll();
  refreshGitHubStatusBox();
})();
