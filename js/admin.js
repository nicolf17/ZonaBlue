(() => {
  const AUTH_KEY = "zb_admin_auth";
  const DATA_KEY = "zb_admin_products";
  const ADMIN_USER = "admin";
  const ADMIN_PASS = "zonablue";
  const DEFAULT_IMG = "assets/products/canva/p6-1.jpg";
  const DEFAULT_POS = "center 38%";

  const $ = (id) => document.getElementById(id);
  const authScreen = $("adminAuth");
  const panel = $("adminPanel");
  const passInput = $("adminPass");
  const listEl = $("adminList");
  const modal = $("productModal");
  const form = $("productForm");

  // --- Datos ---
  const getProducts = () => {
    try {
      const raw = localStorage.getItem(DATA_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return window.ZB_PRODUCTS || [];
  };
  const saveProducts = (list) => localStorage.setItem(DATA_KEY, JSON.stringify(list));

  const esc = (s) =>
    String(s == null ? "" : s).replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
    );
  /* Pesos sin decimales: acepta "90000", "90.000" o "$90.000" */
  const num = (v) => {
    const digits = String(v).replace(/\D/g, "");
    return digits ? Number(digits) : null;
  };
  const money = (n) => "$" + Number(n).toLocaleString("es-CO");
  const splitList = (v) => v.split(",").map((s) => s.trim()).filter(Boolean);
  const slugify = (s) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "producto";
  const uniqueId = (name) => {
    const ids = new Set(getProducts().map((p) => p.id));
    const base = slugify(name);
    let id = base;
    for (let n = 2; ids.has(id); n++) id = `${base}-${n}`;
    return id;
  };
  /* El panel vive en /admin, las rutas del catalogo son relativas a la raiz */
  const imgSrc = (src) => (/^(https?:|data:|\/)/.test(src) ? src : "/" + src);

  // --- Modal ---
  function openModal(p) {
    const cats = [
      ...new Set([...(window.ZB_PRODUCTS || []), ...getProducts()].map((x) => x.category)),
    ].filter(Boolean);
    $("formCategory").innerHTML =
      '<option value="">-- Selecciona categoría --</option>' +
      cats.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("");

    const d = p || {};
    $("modalTitle").textContent = p ? `Editando: ${p.name}` : "Nuevo producto";
    $("formId").value = d.id || "";
    $("formName").value = d.name || "";
    $("formCategory").value = d.category || "";
    $("formPrice").value = d.price == null ? "" : d.price;
    $("formOldPrice").value = d.oldPrice == null ? "" : d.oldPrice;
    $("formTag").value = d.tag || "";
    $("formColors").value = (d.colors || []).join(", ");
    $("formSizes").value = (d.sizes || []).join(", ");
    $("formDesc").value = d.description || "";
    $("formDetails").value = (d.details || []).join(", ");
    $("formPromo").checked = !!d.promo;
    $("formImage").value = (d.images && d.images[0]) || "";
    $("formImagePos").value = d.imagePos || DEFAULT_POS;

    modal.hidden = false;
    modal.classList.add("is-open");
    document.body.style.overflow = "hidden";
    $("formName").focus();
  }

  function closeModal() {
    modal.classList.remove("is-open");
    modal.hidden = true;
    document.body.style.overflow = "";
  }

  function productFromForm(prev) {
    const colors = splitList($("formColors").value);
    const sizes = splitList($("formSizes").value);
    const name = $("formName").value.trim();
    /* Conserva las fotos extra de la galeria al editar */
    const extraImages = ((prev && prev.images) || []).slice(1);
    return {
      ...prev,
      id: prev ? prev.id : uniqueId(name),
      name,
      category: $("formCategory").value,
      price: num($("formPrice").value),
      oldPrice: num($("formOldPrice").value),
      promo: $("formPromo").checked,
      tag: $("formTag").value.trim() || null,
      colors: colors.length ? colors : ["Único"],
      sizes: sizes.length ? sizes : ["Única"],
      description: $("formDesc").value.trim(),
      details: splitList($("formDetails").value),
      images: [$("formImage").value.trim() || DEFAULT_IMG, ...extraImages],
      imagePos: $("formImagePos").value || DEFAULT_POS,
    };
  }

  // --- Render ---
  function render() {
    const list = getProducts();
    const stat = (n, label) =>
      `<div class="admin-stat"><span class="admin-stat-num">${n}</span><span class="admin-stat-label">${label}</span></div>`;
    $("adminStats").innerHTML =
      stat(list.length, "Productos") +
      stat(list.filter((p) => p.promo).length, "En promoción") +
      stat(new Set(list.map((p) => p.category).filter(Boolean)).size, "Categorías");

    listEl.innerHTML = list.length
      ? list
          .map(
            (p) => `
          <div class="admin-card">
            <button type="button" class="btn btn--small admin-card-del" data-action="del" data-id="${esc(p.id)}">Borrar</button>
            <button type="button" class="btn btn--small admin-card-edit" data-action="edit" data-id="${esc(p.id)}">Editar</button>
            <div class="admin-card-media">
              <img src="${esc(imgSrc((p.images && p.images[0]) || DEFAULT_IMG))}" alt="${esc(p.name)}" loading="lazy" />
            </div>
            <div class="admin-card-body">
              <strong>${esc(p.name)}</strong>
              <span>${esc(p.category)} · ${p.price == null ? "Precio por WhatsApp" : money(p.price)} ${p.promo ? '<span class="admin-badge">PROMO</span>' : ""}</span>
              ${p.oldPrice ? `<span class="admin-old">Antes: ${money(p.oldPrice)}</span>` : ""}
            </div>
          </div>`
          )
          .join("")
      : '<p class="admin-empty">No hay productos todavía.</p>';
  }

  function showPanel() {
    authScreen.hidden = true;
    panel.hidden = false;
    render();
  }

  // --- Eventos ---
  $("adminLoginForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const ok = $("adminUser").value.trim() === ADMIN_USER && passInput.value === ADMIN_PASS;
    $("adminError").hidden = ok;
    if (!ok) return;
    localStorage.setItem(AUTH_KEY, "1");
    showPanel();
  });

  document.querySelector(".toggle-password").addEventListener("click", (e) => {
    const show = passInput.type === "password";
    passInput.type = show ? "text" : "password";
    e.currentTarget.setAttribute("aria-label", show ? "Ocultar contraseña" : "Ver contraseña");
  });

  $("adminLogout").addEventListener("click", () => {
    localStorage.removeItem(AUTH_KEY);
    location.reload();
  });

  $("adminNew").addEventListener("click", () => openModal(null));

  listEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const list = getProducts();
    const p = list.find((x) => x.id === btn.dataset.id);
    if (!p) return;
    if (btn.dataset.action === "edit") openModal(p);
    else if (confirm(`¿Borrar "${p.name}"?`)) {
      saveProducts(list.filter((x) => x.id !== p.id));
      render();
    }
  });

  modal.querySelectorAll("[data-modal-close]").forEach((el) => el.addEventListener("click", closeModal));
  $("formCancel").addEventListener("click", closeModal);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modal.hidden) closeModal();
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const list = [...getProducts()];
    const idx = list.findIndex((x) => x.id === $("formId").value);
    const product = productFromForm(list[idx]);
    if (!product.name) return;
    if (idx >= 0) list[idx] = product;
    else list.push(product);
    saveProducts(list);
    render();
    closeModal();
  });

  if (localStorage.getItem(AUTH_KEY) === "1") showPanel();
})();
