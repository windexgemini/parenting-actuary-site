(function () {
  'use strict';

  const state = {
    data: null,
    activeCategory: '全部',
    selectedItem: null,
    lastResultText: '',
    highlightedIndex: -1,
    listboxOpen: false,
    justSelectedAt: 0,
  };

  function stripCategoryCode(cat) {
    return String(cat || '').replace(/^\d{2}\s+/, '').trim();
  }

  function formatNormalRange(item) {
    if (!item) return '-';
    if (typeof item.normal_low_price === 'number' && typeof item.normal_high_price === 'number') {
      return `$${formatNumber(item.normal_low_price, 2)}～$${formatNumber(item.normal_high_price, 2)}`;
    }
    const base = Number(item.median_unit_price) || 0;
    return `$${formatNumber(base * 0.96, 2)}～$${formatNumber(base * 1.03, 2)}`;
  }

  function formatNumber(num, decimals) {
    if (typeof num !== 'number' || Number.isNaN(num)) return '-';
    return num.toLocaleString('zh-TW', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  }

  function trackEvent(eventName, params) {
    if (typeof window.gtag === 'function') {
      window.gtag('event', eventName, params || {});
    }
  }

  function initGA4(ga4Id) {
    if (!ga4Id || typeof ga4Id !== 'string' || !ga4Id.trim()) return;
    const id = ga4Id.trim();
    const s = document.createElement('script');
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
    document.head.appendChild(s);

    window.dataLayer = window.dataLayer || [];
    window.gtag = function () {
      window.dataLayer.push(arguments);
    };
    window.gtag('js', new Date());
    window.gtag('config', id);
  }

  function applyLinks(links) {
    if (!links) return;
    const map = [
      ['hero-openchat-btn', links.openchat],
      ['diag-openchat-btn', links.openchat],
      ['footer-openchat-link', links.openchat],
      ['floating-openchat-btn', links.openchat],
      ['footer-lineoa-link', links.line_oa],
      ['wishlist-btn', links.wishlist],
      ['footer-wishlist-link', links.wishlist],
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
      track.innerHTML = '<p class="section-desc">近期折扣整理中，歡迎先使用下方 3 秒測價工具。</p>';
      return;
    }

    deals.forEach((deal) => {
      const card = document.createElement('article');
      card.className = 'deal-card';

      const top = document.createElement('div');
      top.className = 'deal-top';

      const cat = document.createElement('span');
      cat.className = 'deal-cat';
      cat.textContent = deal.badge || `🟢 ${deal.category || '精選'}`;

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

    const categories = ['全部', ...new Set(items.map((item) => stripCategoryCode(item.category)).filter(Boolean))];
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

  function getCategoryFilteredItems(items) {
    if (state.activeCategory === '全部') return items;
    return items.filter((item) => stripCategoryCode(item.category) === state.activeCategory);
  }

  function filterDiagnosticItems(items, query) {
    const base = getCategoryFilteredItems(items);
    const tokens = String(query || '')
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    if (tokens.length === 0) return base;

    return base.filter((item) => {
      const haystack = `${item.name || ''} ${stripCategoryCode(item.category)}`.toLowerCase();
      return tokens.every((tok) => haystack.includes(tok));
    });
  }

  function renderDiagListbox(items, query) {
    const listbox = document.getElementById('diag-listbox');
    const searchInput = document.getElementById('diag-search');
    if (!listbox || !searchInput) return;

    const matches = filterDiagnosticItems(items, query);
    listbox.innerHTML = '';

    if (matches.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'diag-empty';
      empty.textContent = '找不到符合的品項，試著換個關鍵字或切換「全部」分類';
      listbox.appendChild(empty);
      state.highlightedIndex = -1;
      return;
    }

    if (state.highlightedIndex >= matches.length) {
      state.highlightedIndex = 0;
    }

    matches.forEach((item, idx) => {
      const li = document.createElement('li');
      li.className = 'diag-option';
      if (state.selectedItem && state.selectedItem.id === item.id) {
        li.classList.add('is-selected');
      }
      if (idx === state.highlightedIndex) {
        li.classList.add('is-highlighted');
      }
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', state.selectedItem && state.selectedItem.id === item.id ? 'true' : 'false');
      li.dataset.itemId = item.id;

      const nameSpan = document.createElement('span');
      nameSpan.className = 'diag-option-name';
      nameSpan.textContent = item.name;
      li.appendChild(nameSpan);

      if (state.activeCategory === '全部') {
        const catSpan = document.createElement('span');
        catSpan.className = 'diag-option-cat';
        catSpan.textContent = stripCategoryCode(item.category);
        li.appendChild(catSpan);
      }

      li.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        state.justSelectedAt = Date.now();
        selectItem(item);
        closeDiagListbox(true);
        searchInput.blur();
        trackEvent('select_diagnostic_item', { item_id: item.id, item_name: item.name });
      });

      listbox.appendChild(li);
    });
  }

  function openDiagListbox(showAllInCategory) {
    const listbox = document.getElementById('diag-listbox');
    const searchInput = document.getElementById('diag-search');
    if (!listbox || !searchInput) return;

    const items = (state.data && state.data.diagnostic_items) || [];
    const query = showAllInCategory ? '' : searchInput.value;
    state.listboxOpen = true;
    state.highlightedIndex = -1;
    listbox.hidden = false;
    searchInput.setAttribute('aria-expanded', 'true');
    renderDiagListbox(items, query);
  }

  function closeDiagListbox(restoreSelectedText) {
    const listbox = document.getElementById('diag-listbox');
    const searchInput = document.getElementById('diag-search');
    if (!listbox || !searchInput) return;

    state.listboxOpen = false;
    state.highlightedIndex = -1;
    listbox.hidden = true;
    searchInput.setAttribute('aria-expanded', 'false');
    if (restoreSelectedText && state.selectedItem) {
      searchInput.value = state.selectedItem.name;
    }
  }

  function populateItemSelect(items) {
    const filtered = getCategoryFilteredItems(items);
    if (filtered.length > 0) {
      selectItem(filtered[0]);
    }
    if (state.listboxOpen) {
      renderDiagListbox(items, '');
    }
  }

  // 輸入防呆：讓爸媽直接輸入包裝上的「總抽數 / 總克數 / 總毫升數」，背後再換算成基準單位
  function getInputConfig(item) {
    const label = item.unit_label || '片';
    if (label === '10抽') {
      return { title: '總抽數', unitInput: '抽', scale: 10, defaultInput: Math.round(item.default_qty * 10) };
    }
    if (label === '100g') {
      return { title: '總重量', unitInput: '克 (g)', scale: 100, defaultInput: Math.round(item.default_qty * 100) };
    }
    if (label === '10ml') {
      return { title: '總容量', unitInput: 'ml', scale: 10, defaultInput: Math.round(item.default_qty * 10) };
    }
    if (label === '100ml') {
      return { title: '總容量', unitInput: 'ml', scale: 100, defaultInput: Math.round(item.default_qty * 100) };
    }
    return { title: '總數', unitInput: label, scale: 1, defaultInput: item.default_qty };
  }

  function selectItem(item) {
    state.selectedItem = item;
    const cfg = getInputConfig(item);
    const searchInput = document.getElementById('diag-search');
    const qtyTitle = document.getElementById('diag-qty-title');
    const unitLabel = document.getElementById('diag-unit-label');
    const qtyInput = document.getElementById('diag-qty');
    const priceInput = document.getElementById('diag-price');

    if (searchInput) searchInput.value = item.name;
    if (qtyTitle) qtyTitle.textContent = cfg.title;
    if (unitLabel) unitLabel.textContent = cfg.unitInput;
    if (qtyInput) qtyInput.value = cfg.defaultInput;
    if (priceInput) {
      priceInput.placeholder = item.placeholder_price ? `例如：${item.placeholder_price}` : '請輸入賣場價格';
    }
    evaluateDiagnostic();
  }

  function setNeedleAngle(deg) {
    const needle = document.getElementById('gauge-needle');
    if (needle) {
      needle.style.transform = `rotate(${deg}deg)`;
    }
  }

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  function computeAngleJitter(seedText, maxAbsDeg) {
    // 決定性輕量雜湊（FNV-1a）：相同商品與價格維持一致角度，但加入微幅模糊空間防止逆推真實門檻
    let h = 2166136261;
    const str = String(seedText || '');
    for (let i = 0; i < str.length; i += 1) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const normalized = ((h >>> 0) % 10001) / 10000;
    return (normalized * 2 - 1) * maxAbsDeg;
  }

  function evaluateDiagnostic() {
    const item = state.selectedItem;
    const priceInput = document.getElementById('diag-price');
    const qtyInput = document.getElementById('diag-qty');
    const couponInput = document.getElementById('diag-coupon');

    const resultBox = document.getElementById('diag-result');
    const priceEl = document.getElementById('gauge-price');
    const badgeEl = document.getElementById('result-badge');
    const mathEl = document.getElementById('result-math');
    const noteEl = document.getElementById('result-note');
    const copyBtn = document.getElementById('copy-diag-btn');

    if (!item || !resultBox || !priceEl || !badgeEl || !mathEl || !noteEl) return;

    const cfg = getInputConfig(item);
    const rawPrice = parseFloat(priceInput.value);
    const rawQty = parseFloat(qtyInput.value);
    const coupon = parseFloat(couponInput.value) || 0;

    resultBox.classList.remove('is-idle', 'is-green', 'is-yellow', 'is-red');

    const normalRangeText = formatNormalRange(item);

    if (Number.isNaN(rawPrice) || rawPrice <= 0 || Number.isNaN(rawQty) || rawQty <= 0) {
      resultBox.classList.add('is-idle');
      setNeedleAngle(0);
      priceEl.innerHTML = `NT$ -- <span class="gauge-price-unit">/ ${item.unit_label}</span>`;
      badgeEl.textContent = '等待輸入價格';
      mathEl.textContent = `目前對照基準：${item.name}（平常約 ${normalRangeText} / ${item.unit_label}）`;
      noteEl.textContent = '填好左邊的賣場價格與數量，3 秒就知道現在是好價還是買貴！';
      state.lastResultText = '';
      if (copyBtn) copyBtn.hidden = true;
      return;
    }

    const netPrice = Math.max(0, rawPrice - coupon);
    const normalizedQty = rawQty / cfg.scale;
    const unitPrice = netPrice / normalizedQty;
    const lowThreshold = item.low_unit_price * 1.03;
    const formattedUnitPrice = formatNumber(unitPrice, 2);
    const needleJitter = computeAngleJitter(`${item.id}|${formattedUnitPrice}`, 2);

    // 注意：診斷器依規範「不秀 %」，僅給出明確燈號與單價比較
    priceEl.innerHTML = `NT$ ${formattedUnitPrice} <span class="gauge-price-unit">/ ${item.unit_label}</span>`;
    mathEl.textContent = `平常約 ${normalRangeText} / ${item.unit_label}`;

    let statusLabel = '';
    if (unitPrice <= lowThreshold) {
      resultBox.classList.add('is-green');
      const ratio = lowThreshold > 0 ? (lowThreshold - unitPrice) / lowThreshold : 0;
      setNeedleAngle(clamp(-24 - ratio * 50 + needleJitter, -72, -23));
      statusLabel = '🟢 可以買｜已達近期低點';
      badgeEl.textContent = statusLabel;
      noteEl.textContent = '這個價格已經來到近期漂亮區間，有需要可以直接入手或囤箱。';
    } else if (unitPrice <= item.median_unit_price) {
      resultBox.classList.add('is-yellow');
      const span = Math.max(0.01, item.median_unit_price - lowThreshold);
      const pos = (unitPrice - lowThreshold) / span;
      setNeedleAngle(clamp(-14 + pos * 28 + needleJitter, -16, 16));
      statusLabel = '🟡 再看看｜落在平常合理區間';
      badgeEl.textContent = statusLabel;
      noteEl.textContent = '這價格跟平常電商售價差不多，家裡急用再買應急即可，不建議大量囤箱。';
    } else {
      resultBox.classList.add('is-red');
      const over = item.median_unit_price > 0 ? (unitPrice - item.median_unit_price) / item.median_unit_price : 0.2;
      setNeedleAngle(clamp(24 + over * 60 + needleJitter, 23, 72));
      statusLabel = '🔴 不要買｜高於平常售價';
      badgeEl.textContent = statusLabel;
      noteEl.textContent = '目前賣場價格偏貴，先忍住別結帳，進群等下次降到 🟢 好價再出手更省錢！';
    }

    state.lastResultText =
      `【育兒精算師查價結果】${item.name}\n` +
      `實算單價：NT$ ${formattedUnitPrice} / ${item.unit_label}（平常約 ${normalRangeText}）\n` +
      `判斷：${statusLabel}\n` +
      `我也用這個 3 秒查價：${window.location.href.split('#')[0]}`;

    if (copyBtn) {
      copyBtn.hidden = false;
      copyBtn.textContent = '📋 複製結果傳給隊友';
    }
  }

  function renderArticles(articles) {
    const grid = document.getElementById('articles-grid');
    if (!grid) return;
    grid.innerHTML = '';

    if (!Array.isArray(articles) || articles.length === 0) return;

    articles.forEach((art) => {
      const isUpcoming = !art.url || art.url === '#articles';
      const card = document.createElement(isUpcoming ? 'article' : 'a');
      card.className = `article-card${isUpcoming ? ' is-upcoming' : ''}`;

      if (!isUpcoming) {
        card.href = art.url;
        if (art.url.startsWith('http')) {
          card.target = '_blank';
          card.rel = 'noopener noreferrer';
        }
      }

      card.innerHTML = `
        <div>
          <span class="article-tag">${art.tag || '選品評測'}</span>
          <h3 class="article-title">${art.title}</h3>
          <p class="article-desc">${art.desc || ''}</p>
        </div>
        <span class="article-cta">${isUpcoming ? '即將上架（籌備中）' : '閱讀完整評測 →'}</span>
      `;
      grid.appendChild(card);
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
    const combobox = document.getElementById('diag-combobox');
    const searchInput = document.getElementById('diag-search');
    const toggleBtn = document.getElementById('diag-search-toggle');
    const priceInput = document.getElementById('diag-price');
    const qtyInput = document.getElementById('diag-qty');
    const couponInput = document.getElementById('diag-coupon');
    const copyBtn = document.getElementById('copy-diag-btn');

    if (searchInput) {
      searchInput.addEventListener('focus', () => {
        if (Date.now() - state.justSelectedAt < 350) return;
        openDiagListbox(true);
        searchInput.select();
      });

      searchInput.addEventListener('click', () => {
        if (Date.now() - state.justSelectedAt < 350) return;
        if (!state.listboxOpen) {
          openDiagListbox(true);
          searchInput.select();
        }
      });

      searchInput.addEventListener('input', () => {
        const items = (state.data && state.data.diagnostic_items) || [];
        if (!state.listboxOpen) {
          state.listboxOpen = true;
          const listbox = document.getElementById('diag-listbox');
          if (listbox) listbox.hidden = false;
          searchInput.setAttribute('aria-expanded', 'true');
        }
        state.highlightedIndex = 0;
        renderDiagListbox(items, searchInput.value);
      });

      searchInput.addEventListener('keydown', (e) => {
        const items = (state.data && state.data.diagnostic_items) || [];
        const isFresh = state.selectedItem && searchInput.value === state.selectedItem.name;
        const matches = filterDiagnosticItems(items, isFresh ? '' : searchInput.value);

        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (!state.listboxOpen) {
            openDiagListbox(isFresh);
          } else if (matches.length > 0) {
            state.highlightedIndex = (state.highlightedIndex + 1) % matches.length;
            renderDiagListbox(items, isFresh ? '' : searchInput.value);
          }
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (state.listboxOpen && matches.length > 0) {
            state.highlightedIndex = (state.highlightedIndex - 1 + matches.length) % matches.length;
            renderDiagListbox(items, isFresh ? '' : searchInput.value);
          }
        } else if (e.key === 'Enter') {
          if (state.listboxOpen && matches.length > 0) {
            e.preventDefault();
            const pick = matches[Math.max(0, state.highlightedIndex)] || matches[0];
            selectItem(pick);
            closeDiagListbox(true);
            trackEvent('select_diagnostic_item', { item_id: pick.id, item_name: pick.name });
          }
        } else if (e.key === 'Escape') {
          closeDiagListbox(true);
          searchInput.blur();
        }
      });
    }

    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        if (state.listboxOpen) {
          closeDiagListbox(true);
        } else {
          openDiagListbox(true);
          if (searchInput) searchInput.focus();
        }
      });
    }

    document.addEventListener('click', (e) => {
      if (state.listboxOpen && combobox && !combobox.contains(e.target)) {
        closeDiagListbox(true);
      }
    });

    [priceInput, qtyInput, couponInput].forEach((input) => {
      if (input) input.addEventListener('input', evaluateDiagnostic);
    });

    if (copyBtn) {
      copyBtn.addEventListener('click', async () => {
        if (!state.lastResultText) return;
        try {
          await navigator.clipboard.writeText(state.lastResultText);
          copyBtn.textContent = '✅ 已複製！快貼給隊友看';
          trackEvent('copy_diagnostic_result', {
            item_id: state.selectedItem ? state.selectedItem.id : '',
          });
          setTimeout(() => {
            copyBtn.textContent = '📋 複製結果傳給隊友';
          }, 2500);
        } catch (err) {
          console.error('Copy failed:', err);
        }
      });
    }

    ['hero-openchat-btn', 'diag-openchat-btn', 'floating-openchat-btn'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('click', () => trackEvent('click_openchat_cta', { source: id }));
      }
    });

    const wishBtn = document.getElementById('wishlist-btn');
    if (wishBtn) {
      wishBtn.addEventListener('click', () => trackEvent('click_wishlist_form'));
    }
  }

  const HERO_MASCOTS = [
    { src: 'assets/mascot_otter.png', width: 151, height: 180 },
    { src: 'assets/mascot_pony.png', width: 148, height: 180 },
    { src: 'assets/mascot_seal.png', width: 169, height: 180 },
    { src: 'assets/mascot_eevee.png', width: 140, height: 180 },
  ];

  function initHeroMascot() {
    const img = document.getElementById('hero-mascot-img');
    if (!img || !HERO_MASCOTS.length) return;
    const chosen = HERO_MASCOTS[Math.floor(Math.random() * HERO_MASCOTS.length)];
    img.src = chosen.src;
    img.width = chosen.width;
    img.height = chosen.height;
  }

  async function init() {
    initHeroMascot();
    initFloatingBar();
    bindEvents();

    try {
      const res = await fetch('data.json', { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed to fetch data.json');
      const data = await res.json();
      state.data = data;

      initGA4(data.ga4_id);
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
