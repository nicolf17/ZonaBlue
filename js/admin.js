/* Editor de catálogo. No hay servidor: guarda un borrador en este navegador
   (la tienda lo muestra como vista previa) y exporta products.js para publicarlo. */
(() => {
  const DRAFT_KEY = "zb_admin_draft";
  const $ = (id) => document.getElementById(id);
  const clone = (v) => JSON.parse(JSON.stringify(v));

  const listEl = $("list");
  const editor = $("editor");
  const form = $("form");
  const field = form.elements;
  let editingId = null;

  function readDraft() {
    try {
      const draft = JSON.parse(localStorage.getItem(DRAFT_KEY));
      return Array.isArray(draft) ? draft : null;
    } catch {
      return null;
    }
  }

  let products = readDraft() || clone(window.ZB_PRODUCTS);

  const splitBy = (text, sep) => text.split(sep).map((s) => s.trim()).filter(Boolean);

  /* Acepta 90000, 90.000 o $ 90.000. Vacío = null; inválido = undefined */
  function parsePrice(text) {
    const clean = text.replace(/[$\s.,]/g, "");
    if (!clean) return null;
    return /^\d+$/.test(clean) && Number(clean) > 0 ? Number(clean) : undefined;
  }

  const slugify = (text) =>
    text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "prenda";

  function uniqueId(name) {
    const base = slugify(name);
    let id = base;
    for (let n = 2; products.some((p) => p.id === id); n++) id = `${base}-${n}`;
    return id;
  }

  function save(message) {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(products));
      $("status").textContent = message;
    } catch {
      $("status").textContent = "No se pudo guardar en este navegador. Descarga products.js para no perder los cambios.";
    }
    renderStats();
  }

  function renderStats() {
    const noPrice = products.filter((p) => p.price == null).length;
    const promos = products.filter((p) => p.promo).length;
    $("stats").textContent = `${products.length} prendas · ${promos} en promo · ${noPrice} sin precio`;
    $("discard").disabled = !readDraft();
  }

  function priceInput(product, key, label) {
    const wrap = document.createElement("label");
    wrap.textContent = label;
    const input = document.createElement("input");
    input.inputMode = "numeric";
    input.value = product[key] ?? "";
    input.addEventListener("change", () => {
      const value = parsePrice(input.value);
      input.setAttribute("aria-invalid", String(value === undefined));
      if (value === undefined) {
        $("status").textContent = `"${input.value}" no es un precio válido. Usa solo números.`;
        return;
      }
      product[key] = value;
      input.value = value ?? "";
      save(`Guardado: ${product.name}`);
    });
    wrap.append(input);
    return wrap;
  }

  function renderList() {
    const term = slugify($("search").value || " ");
    const hasTerm = $("search").value.trim() !== "";
    const items = products.filter(
      (p) =>
        (!hasTerm || slugify(`${p.name} ${p.category}`).includes(term)) &&
        (!$("onlyNoPrice").checked || p.price == null)
    );
    listEl.replaceChildren(
      ...items.map((p) => {
        const li = document.createElement("li");
        const img = document.createElement("img");
        img.src = /^https?:/.test(p.images[0]) ? p.images[0] : `../${p.images[0]}`;
        img.alt = "";
        img.loading = "lazy";
        const info = document.createElement("div");
        info.className = "info";
        const name = document.createElement("strong");
        name.textContent = p.name;
        const meta = document.createElement("span");
        meta.textContent = `${p.category}${p.promo ? " · En promo" : ""}`;
        info.append(name, meta);
        const edit = document.createElement("button");
        edit.type = "button";
        edit.className = "btn";
        edit.textContent = "Editar";
        edit.setAttribute("aria-label", `Editar ${p.name}`);
        edit.addEventListener("click", () => openEditor(p));
        li.append(img, info, priceInput(p, "price", "Precio"), priceInput(p, "oldPrice", "Antes"), edit);
        return li;
      })
    );
    if (!items.length) {
      const li = document.createElement("li");
      li.textContent = "No hay prendas con ese filtro.";
      listEl.append(li);
    }
  }

  function openEditor(product) {
    editingId = product?.id ?? null;
    form.reset();
    $("formError").textContent = "";
    $("editorTitle").textContent = product ? `Editar: ${product.name}` : "Nueva prenda";
    $("remove").hidden = !product;
    const categories = [...new Set(window.ZB_PRODUCTS.map((p) => p.category))];
    field.category.replaceChildren(...categories.map((c) => new Option(c, c)));
    if (product) {
      for (const key of ["name", "category", "tag", "description", "price", "oldPrice"]) {
        field[key].value = product[key] ?? "";
      }
      field.promo.checked = Boolean(product.promo);
      field.sizes.value = (product.sizes || []).join(", ");
      field.colors.value = (product.colors || []).join(", ");
      field.details.value = (product.details || []).join(", ");
      field.images.value = (product.images || []).join("\n");
    }
    editor.showModal();
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = field.name.value.trim();
    const price = parsePrice(field.price.value);
    const oldPrice = parsePrice(field.oldPrice.value);
    const images = splitBy(field.images.value, "\n");
    const error =
      (!name && "Escribe el nombre.") ||
      ((price === undefined || oldPrice === undefined) && "Los precios deben ser solo números.") ||
      (!images.length && "Agrega al menos una foto.");
    if (error) {
      $("formError").textContent = error;
      return;
    }
    const index = products.findIndex((p) => p.id === editingId);
    /* Conserva los campos que el formulario no muestra (imagePos, colorImages) */
    const product = {
      imagePos: "center 38%",
      ...(index >= 0 ? products[index] : { id: uniqueId(name) }),
      name,
      category: field.category.value,
      price,
      oldPrice,
      promo: field.promo.checked,
      tag: field.tag.value.trim(),
      sizes: splitBy(field.sizes.value, ","),
      colors: splitBy(field.colors.value, ","),
      description: field.description.value.trim(),
      details: splitBy(field.details.value, ","),
      images,
    };
    if (index >= 0) products[index] = product;
    else products.unshift(product);
    save(`Guardado: ${name}`);
    renderList();
    editor.close();
  });

  $("cancel").addEventListener("click", () => editor.close());

  $("remove").addEventListener("click", () => {
    const product = products.find((p) => p.id === editingId);
    if (!product || !confirm(`¿Eliminar "${product.name}" del borrador?`)) return;
    products = products.filter((p) => p !== product);
    save(`Eliminada: ${product.name}`);
    renderList();
    editor.close();
  });

  $("new").addEventListener("click", () => openEditor(null));
  $("search").addEventListener("input", renderList);
  $("onlyNoPrice").addEventListener("change", renderList);

  $("discard").addEventListener("click", () => {
    if (!confirm("¿Descartar todos los cambios del borrador y volver al catálogo publicado?")) return;
    localStorage.removeItem(DRAFT_KEY);
    products = clone(window.ZB_PRODUCTS);
    $("status").textContent = "Borrador descartado.";
    renderStats();
    renderList();
  });

  $("export").addEventListener("click", () => {
    const code =
      "/* Catálogo Zona Blue — generado desde /admin.\n" +
      '   price: null muestra "Precio por WhatsApp" en la tarjeta. */\n' +
      `window.ZB_PRODUCTS = ${JSON.stringify(products, null, 2)};\n\n` +
      `window.ZB_CONFIG = ${JSON.stringify(window.ZB_CONFIG, null, 2)};\n`;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([code], { type: "text/javascript" }));
    link.download = "products.js";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    $("status").textContent = "Archivo descargado. Reemplaza js/products.js y sube el sitio.";
  });

  renderStats();
  renderList();
})();
