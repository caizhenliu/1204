let draftItems = [];

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function syncFilterUI() {
  const category = document.getElementById("category-select").value;
  const keyword = document.getElementById("keyword-input").value.trim();

  document.querySelectorAll(".cat-tab").forEach((tab) => {
    const active = tab.dataset.category === category;
    tab.classList.toggle("is-active", active);
    tab.setAttribute("aria-selected", active ? "true" : "false");
  });

  const resetBtn = document.getElementById("btn-reset-filter");
  if (resetBtn) {
    resetBtn.hidden = category === "全部" && keyword === "";
  }
}

function updateCatalogReadout(count, category, keyword) {
  const countEl = document.getElementById("catalog-count");
  const statusEl = document.getElementById("catalog-filter-status");
  if (countEl) {
    countEl.textContent = `${String(count).padStart(2, "0")} 項設備`;
  }
  if (statusEl) {
    const parts = [];
    parts.push(category && category !== "全部" ? `分類：${category}` : "全系列上架品項");
    if (keyword) {
      parts.push(`關鍵字：「${keyword}」`);
    }
    statusEl.textContent = parts.join(" ／ ");
  }
}

function buildSpecMarkup(specsText) {
  const raw = String(specsText || "").trim();
  if (!raw) return "";
  const segments = raw
    .split(/[、,，]/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (segments.length <= 1) {
    return `<p class="specimen-specs">${escapeHtml(raw)}</p>`;
  }

  const chips = segments.map((seg) => `<li>${escapeHtml(seg)}</li>`).join("");
  return `<ul class="spec-chip-list" aria-label="規格要點">${chips}</ul>`;
}

async function loadProducts() {
  const category = document.getElementById("category-select").value;
  const keyword = document.getElementById("keyword-input").value.trim();

  syncFilterUI();

  const params = new URLSearchParams();
  params.set("active_only", "true");
  if (category && category !== "全部") {
    params.set("category", category);
  }
  if (keyword) {
    params.set("keyword", keyword);
  }

  const grid = document.getElementById("product-grid");
  grid.classList.remove("has-featured");
  grid.innerHTML = '<div class="catalog-state-message">載入中…</div>';

  try {
    const res = await fetch(`${API_BASE}/api/products?${params.toString()}`);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const products = await res.json();

    updateCatalogReadout(products.length, category, keyword);

    if (!products.length) {
      grid.innerHTML =
        '<div class="catalog-state-message">找不到符合條件的產品，請調整分類或關鍵字後重試。</div>';
      return;
    }

    grid.classList.toggle("has-featured", products.length >= 3);

    grid.innerHTML = products
      .map((p) => {
        const safeId = escapeHtml(p.id);
        const safeName = escapeHtml(p.name);
        const safeCat = escapeHtml(p.category);
        const safeImg = escapeHtml(p.image_url);
        const formattedPrice = Number(p.price).toLocaleString();
        const inquiryHref = `/inquiry.html?product=${encodeURIComponent(p.id)}`;

        return `
        <article class="product-card" data-product-id="${safeId}">
          <div class="specimen-stage">
            <img src="${safeImg}" alt="${safeName}" width="480" height="360" loading="lazy" />
          </div>
          <div class="specimen-body">
            <div class="specimen-header">
              <span class="specimen-sku">編號 ${safeId}</span>
              <span class="specimen-category">${safeCat}</span>
            </div>
            <h3>${safeName}</h3>
            ${buildSpecMarkup(p.specs)}
            <div class="specimen-footer">
              <div class="price-block">
                <span class="price-caption">建議售價</span>
                <span class="price-text">NT$ ${formattedPrice}</span>
              </div>
              <div class="specimen-actions">
                <button
                  type="button"
                  class="btn-draft-add"
                  data-action="add-draft"
                  data-id="${safeId}"
                  data-name="${safeName}"
                  data-price="${Number(p.price)}"
                >
                  + 加入暫存清單
                </button>
                <a href="${inquiryHref}" class="link-direct-inquiry">立即詢價</a>
              </div>
            </div>
          </div>
        </article>
      `;
      })
      .join("");
  } catch (err) {
    updateCatalogReadout(0, category, keyword);
    grid.innerHTML = `<div class="catalog-state-message catalog-state-error">載入產品失敗：${escapeHtml(err.message)}</div>`;
  }
}

function addToDraft(id, name, price) {
  draftItems.push({ id, name, price: Number(price) });
  renderDraftList();
}

function removeFromDraft(index) {
  draftItems.splice(index, 1);
  renderDraftList();
}

function clearDraft() {
  draftItems = [];
  renderDraftList();
}

function renderDraftList() {
  const ul = document.getElementById("draft-list");
  const countBadge = document.getElementById("draft-count");
  const subtotalEl = document.getElementById("draft-subtotal");
  const clearBtn = document.getElementById("btn-clear-draft");
  const proceedLink = document.getElementById("link-proceed-inquiry");

  if (countBadge) {
    countBadge.textContent = `${draftItems.length} 項`;
  }

  const subtotal = draftItems.reduce((sum, item) => sum + Number(item.price || 0), 0);
  if (subtotalEl) {
    subtotalEl.textContent = `NT$ ${subtotal.toLocaleString()}`;
  }

  if (clearBtn) {
    clearBtn.disabled = draftItems.length === 0;
  }

  if (proceedLink) {
    const lastItem = draftItems[draftItems.length - 1];
    proceedLink.href = lastItem
      ? `/inquiry.html?product=${encodeURIComponent(lastItem.id)}`
      : "/inquiry.html";
  }

  if (!draftItems.length) {
    ul.innerHTML = '<li class="draft-empty">尚未加入任何產品</li>';
    return;
  }

  ul.innerHTML = draftItems
    .map(
      (item, idx) => `
      <li class="draft-item">
        <span class="draft-index">#${String(idx + 1).padStart(2, "0")}</span>
        <span class="draft-item-info">
          <span class="draft-item-sku">[${escapeHtml(item.id)}]</span>
          <span class="draft-item-name">${escapeHtml(item.name)}</span>
        </span>
        <span class="draft-item-right">
          <span>NT$ ${Number(item.price).toLocaleString()}</span>
          <button
            type="button"
            class="draft-remove-btn"
            data-remove-index="${idx}"
            aria-label="移除 ${escapeHtml(item.name)}"
          >移除</button>
        </span>
      </li>
    `
    )
    .join("");
}

document.addEventListener("DOMContentLoaded", () => {
  renderUserPanel();
  renderDraftList();
  loadProducts();

  document.getElementById("btn-search").addEventListener("click", loadProducts);

  document.getElementById("category-select").addEventListener("change", loadProducts);

  document.getElementById("keyword-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      loadProducts();
    }
  });

  document.querySelectorAll(".cat-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      const categorySelect = document.getElementById("category-select");
      categorySelect.value = tab.dataset.category;
      loadProducts();
    });
  });

  const resetBtn = document.getElementById("btn-reset-filter");
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      document.getElementById("category-select").value = "全部";
      document.getElementById("keyword-input").value = "";
      loadProducts();
    });
  }

  document.getElementById("product-grid").addEventListener("click", (e) => {
    const btn = e.target.closest('[data-action="add-draft"]');
    if (!btn) return;
    addToDraft(btn.dataset.id, btn.dataset.name, Number(btn.dataset.price));
    const originalLabel = btn.textContent;
    btn.classList.add("just-added");
    btn.textContent = "已加入暫存";
    window.setTimeout(() => {
      btn.classList.remove("just-added");
      btn.textContent = originalLabel;
    }, 900);
  });

  document.getElementById("draft-list").addEventListener("click", (e) => {
    const removeBtn = e.target.closest("[data-remove-index]");
    if (!removeBtn) return;
    removeFromDraft(Number(removeBtn.dataset.removeIndex));
  });

  const clearBtn = document.getElementById("btn-clear-draft");
  if (clearBtn) {
    clearBtn.addEventListener("click", clearDraft);
  }
});
