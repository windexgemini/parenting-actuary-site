(function () {
  'use strict';

  const state = {
    data: null,
    activeCategory: '全部',
    selectedItem: null,
  };

  function formatNumber(num, decimals) {
    if (typeof num !== 'number' || Number.isNaN(num)) return '-';
    return num.toLocaleString('zh-TW', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  }

  function applyLinks(links) {
    if (!links) return;
    const map = [
      ['hero-openchat-btn', links.openchat],
      ['footer-openchat-link', links.openchat],
      ['floating-openchat-btn', links.openchat],
      ['footer-lineoa-link', links.line_oa],
      ['vocus-home-link', links.vocus],
      ['footer-vocus-link', links.vocus],
    ];
    map.forEach(([id, url]) => {
      const el = document.getElementById(id);
      if (el && url) {
        el.href = url;
        if (url.startsWith('#')) {
          el.removeAttribute('target');
          el.removeAttribute('rel');
        }
      }
    });
  }

  function renderAnnouncement(text) {
    const bar = document.getElementById('announcement-bar');
    if (!bar) return;
    if (text && text.trim()) {
      bar.textContent = text.trim();
      bar.hidden = false;
    } else {
      bar.hidden = true;
    }
  }

  function renderDeals(deals, updatedAt) {
    const updatedEl = document.getElementById('deals-updated');
    if (updatedEl && updatedAt) {
      updatedEl.textContent = `資料更新：${updatedAt}`;
    }

    const track = document.getElementById('deals-track');
    if (!track) return;
    track.innerHTML = '';

    if (!Array.isArray(deals) || deals.length === 0) {
      track.innerHTML = '<p class="section-desc">近期戰績整理中，歡迎先使用下方防買貴診斷器。</p>';
      return;
    }

    deals.forEach((deal) => {
      const card = document.createElement('article');
      card.className = 'deal-card';

      const top = document.createElement('div');
      top.className = 'deal-top';

      const cat = document.createElement('span');
      cat.className = 'deal-cat';
      cat.textContent = deal.category || '精選';

      const save = document.createElement('span');
      save.className = 'deal-save tabular-nums';
      save.textContent = `現省 ${deal.save_pct}%`;

      top.append(cat, save);

      const name = document.createElement('h3');
      name.className = 'deal-name';
      name.textContent = deal.name;

      const pricing = document.createElement('div');
      pricing.className = 'deal-pricing tabular-nums';

      const captured = document.createElement('span');
      captured.className = 'deal-captured';
      captured.textContent = `$${formatNumber(deal.captured_unit_price, 2)}`;

      const unit = document.createElement('span');
      unit.className = 'deal-unit';
      unit.textContent = `/ ${deal.unit_label}`;

      const median = document.createElement('span');
      median.className = 'deal-median';
      median.textContent = `平常 $${formatNumber(deal.median_unit_price, 2)}`;

      pricing.append(captured, unit, median);

      const foot = document.createElement('div');
      foot.className = 'deal-foot tabular-nums';
      foot.innerHTML = `<span>${deal.platform || '官方直營'}</span><span>總價 $${formatNumber(deal.captured_total_price, 0)}・${deal.date || ''}</span>`;

      card.append(top, name, pricing, foot);
      track.appendChild(card);
    });
  }

  function renderCategoryTabs(items) {
    const tabsContainer = document.getElementById('cat-tabs');
    if (!tabsContainer) return;

    const categories = ['全部', ...new Set(items.map((item) => item.category))];
    tabsContainer.innerHTML = '';

    categories.forEach((cat) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cat-tab${cat === state.activeCategory ? ' active' : ''}`;
      btn.textContent = cat;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', cat === state.activeCategory ? 'true' : 'false');
      btn.addEventListener('click', () => {
        state.activeCategory = cat;
        renderCategoryTabs(items);
        populateItemSelect(items);
      });
      tabsContainer.appendChild(btn);
    });
  }

  function populateItemSelect(items) {
    const select = document.getElementById('diag-item');
    if (!select) return;

    const filtered = state.activeCategory === '全部'
      ? items
      : items.filter((item) => item.category === state.activeCategory);

    select.innerHTML = '';
    filtered.forEach((item) => {
      const opt = document.createElement('option');
      opt.value = item.id;
      opt.textContent = `[${item.category}] ${item.name}`;
      select.appendChild(opt);
    });

    if (filtered.length > 0) {
      selectItem(filtered[0]);
    }
  }

  function selectItem(item) {
    state.selectedItem = item;
    const unitLabel = document.getElementById('diag-unit-label');
    const qtyInput = document.getElementById('diag-qty');
    const priceInput = document.getElementById('diag-price');

    if (unitLabel) unitLabel.textContent = item.unit_label;
    if (qtyInput) {
      qtyInput.value = item.default_qty;
    }
    if (priceInput) {
      priceInput.placeholder = item.placeholder_price ? `例如：${item.placeholder_price}` : '請輸入賣場價格';
    }
    evaluateDiagnostic();
  }

  function evaluateDiagnostic() {
    const item = state.selectedItem;
    const priceInput = document.getElementById('diag-price');
    const qtyInput = document.getElementById('diag-qty');
    const couponInput = document.getElementById('diag-coupon');

    const resultBox = document.getElementById('diag-result');
    const badgeEl = document.getElementById('result-badge');
    const mathEl = document.getElementById('result-math');
    const noteEl = document.getElementById('result-note');

    if (!item || !resultBox || !badgeEl || !mathEl || !noteEl) return;

    const rawPrice = parseFloat(priceInput.value);
    const qty = parseFloat(qtyInput.value);
    const coupon = parseFloat(couponInput.value) || 0;

    resultBox.classList.remove('is-idle', 'is-green', 'is-yellow', 'is-red');

    if (Number.isNaN(rawPrice) || rawPrice <= 0 || Number.isNaN(qty) || qty <= 0) {
      resultBox.classList.add('is-idle');
      badgeEl.textContent = '等待輸入價格';
      mathEl.textContent = `目前對照基準：${item.name}（90 天平常約 $${formatNumber(item.median_unit_price, 2)} / ${item.unit_label}）`;
      noteEl.textContent = '輸入賣場標價後，會立即幫您判斷屬於綠燈、黃燈或紅燈區間。';
      return;
    }

    const netPrice = Math.max(0, rawPrice - coupon);
    const unitPrice = netPrice / qty;
    const lowThreshold = item.low_unit_price * 1.03;

    // 注意：紅綠燈診斷器依規範「不秀 %」，僅給出明確燈號與單價比較
    mathEl.textContent = `試算單價：約 $${formatNumber(unitPrice, 2)} / ${item.unit_label}（90 天平常約 $${formatNumber(item.median_unit_price, 2)}）`;

    if (unitPrice <= lowThreshold) {
      resultBox.classList.add('is-green');
      badgeEl.textContent = '🟢 綠燈｜接近或達近期低點，推薦入手';
      noteEl.textContent = '這個價格已經來到近 90 天的漂亮區間，有需要可以直接補貨。';
    } else if (unitPrice <= item.median_unit_price) {
      resultBox.classList.add('is-yellow');
      badgeEl.textContent = '🟡 黃燈｜落在平常售價區間，急用可買';
      noteEl.textContent = '不算買貴但也還沒到低點；若家裡快用完可先買，不急的話建議進群等通知。';
    } else {
      resultBox.classList.add('is-red');
      badgeEl.textContent = '🔴 紅燈｜高於近期平常售價，建議先觀望';
      noteEl.textContent = '目前賣場價格偏高，建議先別急著結帳，可加入好價群等下次降價提醒。';
    }
  }

  function renderArticles(articles) {
    const grid = document.getElementById('articles-grid');
    if (!grid) return;
    grid.innerHTML = '';

    if (!Array.isArray(articles) || articles.length === 0) return;

    articles.forEach((art) => {
      const a = document.createElement('a');
      a.className = 'article-card';
      a.href = art.url || '#articles';
      if (art.url && !art.url.startsWith('#')) {
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
      }

      a.innerHTML = `
        <div>
          <span class="article-tag">${art.tag || '選品評測'}</span>
          <h3 class="article-title">${art.title}</h3>
          <p class="article-desc">${art.desc || ''}</p>
        </div>
        <span class="article-cta">閱讀完整評測 →</span>
      `;
      grid.appendChild(a);
    });
  }

  function initFloatingBar() {
    const heroCta = document.getElementById('hero-cta-wrap');
    const floatingBar = document.getElementById('floating-bar');
    if (!heroCta || !floatingBar || !('IntersectionObserver' in window)) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const pastHero = !entry.isIntersecting && entry.boundingClientRect.top < 0;
          floatingBar.classList.toggle('is-visible', pastHero);
          floatingBar.setAttribute('aria-hidden', pastHero ? 'false' : 'true');
        });
      },
      { threshold: 0 }
    );
    observer.observe(heroCta);
  }

  function bindEvents() {
    const select = document.getElementById('diag-item');
    const priceInput = document.getElementById('diag-price');
    const qtyInput = document.getElementById('diag-qty');
    const couponInput = document.getElementById('diag-coupon');

    if (select) {
      select.addEventListener('change', () => {
        const items = (state.data && state.data.diagnostic_items) || [];
        const found = items.find((item) => item.id === select.value);
        if (found) selectItem(found);
      });
    }

    [priceInput, qtyInput, couponInput].forEach((input) => {
      if (input) input.addEventListener('input', evaluateDiagnostic);
    });
  }

  async function init() {
    initFloatingBar();
    bindEvents();

    try {
      const res = await fetch('data.json', { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed to fetch data.json');
      const data = await res.json();
      state.data = data;

      applyLinks(data.links);
      renderAnnouncement(data.announcement);
      renderDeals(data.recent_deals, data.updated_at);
      renderCategoryTabs(data.diagnostic_items || []);
      populateItemSelect(data.diagnostic_items || []);
      renderArticles(data.articles);
    } catch (err) {
      console.error(err);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
