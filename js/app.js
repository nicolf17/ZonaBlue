(() => {
  const cfg = window.ZB_CONFIG;

  /* El panel /admin guarda un borrador solo en este navegador (vista previa) */
  const DRAFT_KEY = "zb_admin_draft";
  const readDraft = () => {
    try {
      const draft = JSON.parse(localStorage.getItem(DRAFT_KEY));
      return Array.isArray(draft) ? draft : null;
    } catch {
      return null;
    }
  };
  const draftProducts = readDraft();
  const products = draftProducts || window.ZB_PRODUCTS;
  const getProducts = () => products;

  const esc = (v) =>
    String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const QUOTE = "Precio por WhatsApp";
  let activeFilter = "all";
  let searchTerm = "";
  let selectedProduct = null;
  let selectedSize = null;
  let selectedColor = null;
  let galleryImages = [];
  let galleryIndex = 0;
  let lastFocused = null;

  const PAGE_SIZE = 12;

  const catalogEl = document.getElementById("catalog");
  const catalogMoreEl = document.getElementById("catalogMore");
  const promosCatalogEl = document.getElementById("promos-catalog");
  const promosMoreEl = document.getElementById("promosMore");
  const filtersEl = document.getElementById("filters");
  const modal = document.getElementById("productModal");
  const toast = document.getElementById("toast");
  const navToggle = document.getElementById("navToggle");
  const navDrawer = document.getElementById("navDrawer");

  const money = (n) =>
    new Intl.NumberFormat("es-CO", {
      style: "currency",
      currency: "COP",
      maximumFractionDigits: 0,
    }).format(n);

  const priceLabel = (p) => (p.price == null ? QUOTE : money(p.price));

  /* Con precio: el anterior va tachado. Promo sin precio: se muestra como referencia. */
  const oldPriceLabel = (p) => {
    if (!p.oldPrice) return "";
    if (p.price != null) return p.oldPrice > p.price ? money(p.oldPrice) : "";
    return p.promo ? `Antes ${money(p.oldPrice)}` : "";
  };
  const oldPriceClass = (p) => `product__old${p.price == null ? " is-reference" : ""}`;

  const waLink = (text) => {
    const msg = encodeURIComponent(text);
    return `https://wa.me/${cfg.whatsapp}?text=${msg}`;
  };

  const defaultWaText =
    "Hola Zona Blue 👋 Vi el catálogo y quiero más info / hacer un pedido.";

  function setWaHrefs() {
    const href = waLink(defaultWaText);
    ["waMain", "fabWa", "heroWa"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.setAttribute("href", href);
    });
    const rosa = document.getElementById("rosaWa");
    if (rosa) {
      rosa.setAttribute(
        "href",
        waLink("Hola Zona Blue 👋 Quiero ver la línea mujer (Zona Rosa). ¿Qué tienen disponible?")
      );
    }
  }

  const imagesOf = (p) => (p.images && p.images.length ? p.images : [p.image]);

  const normalize = (v) =>
    String(v).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

  /* Palabras que usa la gente y que no aparecen en el nombre del producto */
  const SYNONYMS = {
    camisas: "camiseta remera tshirt",
    polos: "camiseta",
    buzos: "buso hoodie saco chaqueta sudadera conjunto",
    gorras: "cachucha cap",
    gafas: "lentes",
    boxers: "ropa interior calzoncillo",
    bolsos: "morral maleta mochila",
  };

  const searchText = (p) =>
    normalize(
      [p.name, p.category, SYNONYMS[p.category], p.tag, ...(p.colors || [])].join(" ")
    );

  function filteredProducts() {
    const words = normalize(searchTerm).split(/\s+/).filter(Boolean);
    return getProducts().filter(
      (p) =>
        (activeFilter === "all" || p.category === activeFilter) &&
        words.every((w) => searchText(p).includes(w))
    );
  }

  /* Las fotos del catálogo tienen una versión liviana de 320px */
  const srcsetOf = (src) =>
    /\/canva\/[^/]+\.webp$/.test(src)
      ? `srcset="${esc(src.replace(/\.webp$/, "-320.webp"))} 320w, ${esc(src)} 450w" sizes="(min-width: 1100px) 250px, (min-width: 560px) 32vw, 46vw"`
      : "";

  function buildProductCard(p, i) {
    /* Solo se muestra la etiqueta cuando es de promoción; las demás (Importada, Nuevo, etc.) se ocultan */
    const isPromoTag = p.tag && /hot|liquidación|promo|50%/i.test(p.tag);
    const tagClass = isPromoTag ? "product__tag--hot" : "";
    const tag = isPromoTag ? `<span class="product__tag ${tagClass}">${esc(p.tag)}</span>` : "";
    const old = oldPriceLabel(p) ? `<span class="${oldPriceClass(p)}">${oldPriceLabel(p)}</span>` : "";
    const img = imagesOf(p)[0];
    const priceClass = p.price == null ? "product__price is-quote" : "product__price";
    return `
    <button type="button" class="product" data-open="${esc(p.id)}" style="animation-delay:${i * 35}ms">
      <div class="product__media">
        ${tag}
        <img src="${esc(img)}" ${srcsetOf(img)} alt="${esc(p.name)}" width="450" height="800" loading="lazy" decoding="async" style="object-position:${esc(p.imagePos || "center")}" />
      </div>
      <div class="product__body">
        <h3 class="product__name">${esc(p.name)}</h3>
        <div class="product__prices">
          <span class="${priceClass}">${priceLabel(p)}</span>
          ${old}
        </div>
        <span class="product__cta">Ver detalle</span>
      </div>
    </button>`;
  }

  function bindTilt(container) {
    if (window.matchMedia("(hover: none)").matches) return; // skip touch devices
    container.querySelectorAll(".product").forEach((card) => {
      let frame = 0;
      let lastEvent = null;
      card.addEventListener("mousemove", (e) => {
        lastEvent = e;
        if (frame) return;
        frame = requestAnimationFrame(() => {
          frame = 0;
          if (!lastEvent) return;
          const r = card.getBoundingClientRect();
          const x = ((lastEvent.clientX - r.left) / r.width - 0.5) * 2; // -1 to 1
          const y = ((lastEvent.clientY - r.top) / r.height - 0.5) * -2; // -1 to 1
          card.style.transform = `perspective(700px) rotateY(${x * 7}deg) rotateX(${y * 5}deg) scale(1.03)`;
        });
      });
      card.addEventListener("mouseleave", () => {
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        lastEvent = null;
        card.style.transform = "";
      });
    });
  }

  /* Fallback: evita íconos de imagen rota en conexiones lentas o archivos faltantes */
  const FALLBACK_IMG =
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 450 800"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0d1424"/><stop offset="1" stop-color="#050508"/></linearGradient></defs><rect width="450" height="800" fill="url(#g)"/><text x="225" y="392" fill="#3d7bff" font-family="Arial,sans-serif" font-size="46" font-weight="bold" text-anchor="middle">ZONA</text><text x="225" y="444" fill="#e8eef8" font-family="Arial,sans-serif" font-size="46" font-weight="bold" text-anchor="middle">BLUE</text><text x="225" y="486" fill="#8ea6c8" font-family="Arial,sans-serif" font-size="17" text-anchor="middle">Foto próximamente</text></svg>`
    );

  document.addEventListener(
    "error",
    (e) => {
      const img = e.target;
      if (!img || img.tagName !== "IMG" || img.dataset.fallbackApplied) return;
      img.dataset.fallbackApplied = "1";
      img.removeAttribute("srcset");
      img.src = FALLBACK_IMG;
    },
    true
  );

  function bindCards(container) {
    container.querySelectorAll("[data-open]").forEach((btn) => {
      btn.addEventListener("click", () => openModal(btn.dataset.open));
    });
    bindTilt(container);
  }

  /* Cuadrícula con "Ver más": agrega PAGE_SIZE prendas cada vez */
  function createGrid({ grid, more, status, getList, noun, emptyText }) {
    let shown = 0;

    function update(total) {
      if (status) status.textContent = total ? `Mostrando ${shown} de ${total} ${noun}` : "Sin resultados";
      const left = total - shown;
      more.hidden = left <= 0;
      more.innerHTML =
        left > 0
          ? `<button type="button" class="btn btn--ghost catalog__more-btn">Ver más <span class="catalog__more-count">+${left}</span></button>`
          : "";
    }

    function append() {
      const list = getList();
      const next = list.slice(shown, shown + PAGE_SIZE);
      const frag = document.createElement("div");
      frag.innerHTML = next.map(buildProductCard).join("");
      bindCards(frag);
      const first = frag.firstElementChild;
      while (frag.firstChild) grid.appendChild(frag.firstChild);
      shown += next.length;
      update(list.length);
      return first;
    }

    function reset() {
      shown = 0;
      grid.innerHTML = "";
      if (getList().length) append();
      else {
        grid.innerHTML = `<p class="empty">${emptyText}</p>`;
        update(0);
      }
    }

    more.addEventListener("click", (e) => {
      if (e.target.closest("button")) append()?.focus({ preventScroll: true });
    });

    return { reset };
  }

  const catalogGrid = createGrid({
    grid: catalogEl,
    more: catalogMoreEl,
    status: document.getElementById("catalogStatus"),
    getList: filteredProducts,
    noun: "prendas",
    emptyText: "No encontramos prendas con esa búsqueda. Pregúntanos por WhatsApp.",
  });

  const promosGrid = createGrid({
    grid: promosCatalogEl,
    more: promosMoreEl,
    status: document.getElementById("promosStatus"),
    getList: () => getProducts().filter((p) => p.promo),
    noun: "promos",
    emptyText: "No hay promos activas en este momento. ¡Volvemos pronto!",
  });

  function paintThumbs(src) {
    document.querySelectorAll("#modalThumbs .modal__thumb").forEach((t) => {
      t.classList.toggle("is-active", t.dataset.src === src);
    });
  }

  function updateGalleryChrome() {
    const countEl = document.getElementById("modalCount");
    if (countEl) {
      const visible = galleryImages.length > 1;
      countEl.classList.toggle("is-hidden", !visible);
      if (visible) countEl.textContent = `${galleryIndex + 1} / ${galleryImages.length}`;
    }
  }

  function goGallery(dir) {
    if (galleryImages.length < 2) return;
    const next =
      (galleryIndex + (dir > 0 ? 1 : -1) + galleryImages.length) % galleryImages.length;
    setModalImage(galleryImages[next]);
  }

  function setModalImage(src) {
    const img = document.getElementById("modalImage");
    const idx = galleryImages.indexOf(src);
    if (idx < 0) return;
    galleryIndex = idx;
    img.src = src;
    img.style.objectPosition = selectedProduct?.imagePos || "center";
    delete img.dataset.fallbackApplied;
    /* Crossfade suave al cambiar de toma */
    img.style.opacity = "0";
    img.addEventListener("load", () => (img.style.opacity = "1"), { once: true });
    img.addEventListener("error", () => (img.style.opacity = "1"), { once: true });
    paintThumbs(src);
    updateGalleryChrome();
  }

  function renderThumbs() {
    const thumbsEl = document.getElementById("modalThumbs");
    const mediaEl = modal.querySelector(".modal__media");
    mediaEl?.classList.toggle("has-gallery", galleryImages.length > 1);
    if (galleryImages.length > 1) {
      thumbsEl.hidden = false;
      thumbsEl.innerHTML = galleryImages
        .map(
          (src, i) =>
            `<button type="button" class="modal__thumb${i === 0 ? " is-active" : ""}" data-src="${esc(src)}" aria-label="Ver foto ${i + 1}">
               <img src="${esc(src)}" alt="" width="58" height="58" loading="lazy" />
             </button>`
        )
        .join("");
    } else {
      thumbsEl.hidden = true;
      thumbsEl.innerHTML = "";
    }
  }

  const productUrl = (id) => {
    const url = new URL(location.href);
    url.search = "";
    url.hash = "";
    url.searchParams.set("prenda", id);
    return url.href;
  };

  /* pushUrl: agrega la ficha al historial para que "atrás" la cierre */
  function openModal(id, pushUrl = true) {
    const product = getProducts().find((p) => p.id === id);
    if (!product) return;
    lastFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    selectedProduct = product;
    selectedSize = product.sizes?.[0] || null;
    selectedColor = product.colors?.[0] || null;
    galleryImages = imagesOf(product);
    galleryIndex = 0;

    const mainImg = document.getElementById("modalImage");
    mainImg.alt = product.name;
    setModalImage(galleryImages[0]);
    renderThumbs();

    document.getElementById("modalTitle").textContent = product.name;
    document.getElementById("modalDesc").textContent = product.description;

    const priceEl = document.getElementById("modalPrice");
    priceEl.textContent = priceLabel(product);
    priceEl.classList.toggle("is-quote", product.price == null);

    const oldEl = document.getElementById("modalOld");
    oldEl.textContent = oldPriceLabel(product);
    oldEl.hidden = !oldEl.textContent;
    oldEl.classList.toggle("is-reference", product.price == null);

    const tagEl = document.getElementById("modalTag");
    tagEl.textContent = product.tag || product.category;
    tagEl.style.display = "inline-block";

    document.getElementById("modalSizes").innerHTML = (product.sizes || [])
      .map(
        (s) =>
          `<button type="button" class="option${s === selectedSize ? " is-selected" : ""}" data-size="${esc(s)}" aria-pressed="${s === selectedSize}">${esc(s)}</button>`
      )
      .join("");

    document.getElementById("modalColors").innerHTML = (product.colors || [])
      .map(
        (c) =>
          `<button type="button" class="option${c === selectedColor ? " is-selected" : ""}" data-color="${esc(c)}" aria-pressed="${c === selectedColor}">${esc(c)}</button>`
      )
      .join("");

    document.getElementById("modalDetails").innerHTML = (product.details || [])
      .map((d) => `<li>${esc(d)}</li>`)
      .join("");

    updateModalWa();
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    document.body.style.overscrollBehavior = "contain";
    document.getElementById("modalScroll").scrollTop = 0;
    modal.querySelector(".modal__sheet").focus({ preventScroll: true });
    if (pushUrl) history.pushState({ zbModal: true }, "", productUrl(product.id));
  }

  function updateModalWa() {
    if (!selectedProduct) return;
    const lines = [
      "Hola Zona Blue 👋 Quiero pedir:",
      `• Producto: ${selectedProduct.name}`,
    ];
    if (selectedSize) lines.push(`• Talla: ${selectedSize}`);
    if (selectedColor) lines.push(`• Color: ${selectedColor}`);
    lines.push(
      selectedProduct.price == null
        ? "• Precio: ¿me confirmas el precio?"
        : `• Precio: ${money(selectedProduct.price)}`
    );
    lines.push("¿Está disponible?");
    if (location.protocol === "https:") lines.push(productUrl(selectedProduct.id));
    const href = waLink(lines.join("\n"));
    document.getElementById("modalWa").href = href;
  }

  function closeModal() {
    const wasOpen = modal.classList.contains("is-open");
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    document.body.style.overscrollBehavior = "";
    selectedProduct = null;
    galleryImages = [];
    galleryIndex = 0;
    if (wasOpen && lastFocused && document.contains(lastFocused)) {
      lastFocused.focus({ preventScroll: true });
    }
    lastFocused = null;
    if (wasOpen && history.state?.zbModal) history.back();
  }

  /* Atrás / adelante del navegador */
  window.addEventListener("popstate", () => {
    const id = new URLSearchParams(location.search).get("prenda");
    const isOpen = modal.classList.contains("is-open");
    if (id && !isOpen) openModal(id, false);
    if (!id && isOpen) closeModal();
  });

  async function shareProduct() {
    if (!selectedProduct) return;
    const url = productUrl(selectedProduct.id);
    if (navigator.share) {
      try {
        await navigator.share({ title: `${selectedProduct.name} · Zona Blue`, url });
      } catch {
        /* El usuario canceló */
      }
      return;
    }
    copyText(url);
  }

  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add("is-show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toast.classList.remove("is-show"), 1800);
  }

  async function copyText(value) {
    try {
      await navigator.clipboard.writeText(value);
      showToast("Copiado ✓");
    } catch {
      showToast("No se pudo copiar");
    }
  }

  /* Events */
  const searchEl = document.getElementById("catalogSearch");

  function setFilter(name) {
    activeFilter = name;
    filtersEl.querySelectorAll(".filter-chip").forEach((chip) => {
      const on = chip.dataset.filter === name;
      chip.classList.toggle("is-active", on);
      chip.setAttribute("aria-pressed", String(on));
    });
  }

  filtersEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-filter]");
    if (!btn) return;
    searchTerm = "";
    searchEl.value = "";
    setFilter(btn.dataset.filter);
    catalogGrid.reset();
  });

  /* La búsqueda recorre todo el catálogo, no solo la categoría activa */
  searchEl.addEventListener("input", () => {
    searchTerm = searchEl.value;
    setFilter("all");
    catalogGrid.reset();
  });

  searchEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter") searchEl.blur();
  });

  document.getElementById("modalShare").addEventListener("click", shareProduct);

  modal.addEventListener("click", (e) => {
    if (e.target.closest("[data-close-modal]")) closeModal();

    const navBtn = e.target.closest(".modal__nav");
    if (navBtn) {
      e.preventDefault();
      goGallery(navBtn.classList.contains("modal__nav--prev") ? -1 : 1);
      return;
    }

    const thumb = e.target.closest(".modal__thumb");
    if (thumb && selectedProduct) {
      setModalImage(thumb.dataset.src);
      return;
    }

    const sizeBtn = e.target.closest("[data-size]");
    if (sizeBtn) {
      selectedSize = sizeBtn.dataset.size;
      modal.querySelectorAll("[data-size]").forEach((b) => {
        b.classList.toggle("is-selected", b === sizeBtn);
        b.setAttribute("aria-pressed", String(b === sizeBtn));
      });
      updateModalWa();
    }

    const colorBtn = e.target.closest("[data-color]");
    if (colorBtn) {
      selectedColor = colorBtn.dataset.color;
      modal.querySelectorAll("[data-color]").forEach((b) => {
        b.classList.toggle("is-selected", b === colorBtn);
        b.setAttribute("aria-pressed", String(b === colorBtn));
      });
      const linked = selectedProduct?.colorImages?.[selectedColor];
      if (linked) setModalImage(linked);
      updateModalWa();
    }
  });

  /* Swipe gallery on mobile */
  let touchStartX = null;
  const media = modal.querySelector(".modal__media");
  media?.addEventListener(
    "touchstart",
    (e) => {
      touchStartX = e.changedTouches[0].clientX;
    },
    { passive: true }
  );
  media?.addEventListener(
    "touchend",
    (e) => {
      if (touchStartX == null || galleryImages.length < 2) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      touchStartX = null;
      if (Math.abs(dx) < 45) return;
      goGallery(dx < 0 ? 1 : -1);
    },
    { passive: true }
  );

  document.addEventListener("keydown", (e) => {
    if (!modal.classList.contains("is-open")) return;
    if (e.key === "Escape") closeModal();
    if (e.key === "Tab") {
      const focusables = Array.from(
        modal.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')
      ).filter((el) => el.offsetParent !== null);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
    if (galleryImages.length > 1 && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
      goGallery(e.key === "ArrowRight" ? 1 : -1);
    }
  });

  navToggle?.addEventListener("click", () => {
    const open = !navDrawer.classList.contains("is-open");
    navDrawer.classList.toggle("is-open", open);
    navToggle.classList.toggle("is-open", open);
    navToggle.setAttribute("aria-expanded", open ? "true" : "false");
    document.body.classList.toggle("nav-open", open);
  });

  navDrawer?.querySelectorAll("a").forEach((a) => {
    a.addEventListener("click", () => {
      navDrawer.classList.remove("is-open");
      navToggle.classList.remove("is-open");
      navToggle.setAttribute("aria-expanded", "false");
      document.body.classList.remove("nav-open");
    });
  });

  /* Reveal on scroll */
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
  );
  document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

  /* Sync config into DOM */
  document.getElementById("year").textContent = new Date().getFullYear();
  document.getElementById("contactPhone").textContent = cfg.whatsappDisplay;
  document.getElementById("nequiValue").textContent = cfg.payments.nequi;
  document.getElementById("nuValue").textContent = cfg.payments.nu;
  document.getElementById("nequiKeyValue").textContent = cfg.payments.nequiKey;
  document.getElementById("payHolder").textContent = cfg.payments.holder;

  document.querySelectorAll("[data-copy]").forEach((btn) => {
    if (btn.dataset.copy === "3106598295") btn.dataset.copy = cfg.payments.nequi;
    if (btn.dataset.copy === "1014991618") btn.dataset.copy = cfg.payments.nu;
    if (btn.dataset.copy === "@3106598295") btn.dataset.copy = cfg.payments.nequiKey;
    btn.addEventListener("click", () => copyText(btn.dataset.copy));
  });

  /* WhatsApp flotante: en móvil se aparta al bajar y donde taparía otros botones */
  const fab = document.getElementById("fabWa");
  const covered = new Set();
  let lastY = window.scrollY;
  let goingDown = false;
  const paintFab = () => fab.classList.toggle("is-away", goingDown || covered.size > 0);
  window.addEventListener(
    "scroll",
    () => {
      const y = window.scrollY;
      if (Math.abs(y - lastY) < 8) return;
      goingDown = y > lastY && y > 200;
      lastY = y;
      paintFab();
    },
    { passive: true }
  );
  const fabIO = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => (en.isIntersecting ? covered.add(en.target) : covered.delete(en.target)));
      paintFab();
    },
    { rootMargin: "-60% 0px 0px 0px" }
  );
  ["pagos", "contacto"].forEach((id) => fabIO.observe(document.getElementById(id)));

  if (draftProducts) {
    const bar = document.createElement("a");
    bar.className = "draft-bar";
    bar.href = "admin/";
    bar.textContent = "Vista previa: ves un borrador que solo está en este navegador. Volver al panel";
    document.body.prepend(bar);
  }

  setWaHrefs();
  catalogGrid.reset();
  promosGrid.reset();

  /* Enlace directo a una prenda: ?prenda=id */
  const linkedId = new URLSearchParams(location.search).get("prenda");
  if (linkedId) {
    if (!history.state?.zbModal) history.replaceState(null, "", location.pathname + location.hash);
    openModal(linkedId, !history.state?.zbModal);
  }
})();
