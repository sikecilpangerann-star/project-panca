(() => {
  'use strict';

  /*
   * PANCAA TRACK-TRADD V1
   * TradingView Data via RapidAPI
   *
   * SECURITY:
   * This plugin NEVER stores the RapidAPI key in browser/localStorage.
   * The frontend calls your own backend:
   *   /api/trading/price
   *   /api/trading/search
   *   /api/trading/indicators
   *   /api/trading/ta
   *   /api/trading/news/stock
   *   /api/trading/news/crypto
   *   /api/trading/market-data
   *   /api/trading/economy
   *   /api/trading/markets
   *   /api/trading/token
   *
   * Put RAPIDAPI_KEY in server/.env, NOT in this file.
   *
   * Requires panca-shared.js to be loaded first.
   */

  const plugin = {
    id: 'panca-track-tradd-v1',
    name: 'Track-Tradd V1',
    version: '1.0.0',
    description: 'Trading dashboard: price, market search, TA indicators, news, market data, world economy and market metadata.'
  };

  let root = null;
  let timer = null;

  const shared = () => {
    const s = window.PancaShared;
    if (!s) throw new Error('panca-shared.js must be loaded before panca-track-tradd-v1.js');
    return s;
  };

  const esc = (v) => shared().escapeHtml(v);
  const money = (v) => shared().formatNumber(v);
  const api = (path, options) => shared().fetchJson(path, options);

  function css() {
    shared().injectStyle('ptt-v1-style', `
      .ptt-v1{font-family:inherit;color:inherit}
      .ptt-v1 *{box-sizing:border-box}
      .ptt-head{display:flex;justify-content:space-between;gap:10px;align-items:flex-start;margin-bottom:14px}
      .ptt-title{font-size:22px;font-weight:950}
      .ptt-sub{font-size:10px;opacity:.55;margin-top:4px}
      .ptt-actions,.ptt-tabs,.ptt-row{display:flex;gap:8px;flex-wrap:wrap}
      .ptt-v1 button{border:0;border-radius:10px;padding:9px 12px;background:rgba(255,255,255,.08);color:inherit;cursor:pointer;font-weight:800}
      .ptt-v1 button:hover{background:rgba(255,255,255,.14)}
      .ptt-v1 button.active{background:rgba(150,100,255,.25);outline:1px solid rgba(180,130,255,.35)}
      .ptt-v1 input,.ptt-v1 select{width:100%;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.04);color:inherit;border-radius:10px;padding:11px;outline:0}
      .ptt-v1 option{background:#15151b;color:#fff}
      .ptt-search{display:grid;grid-template-columns:1fr auto auto;gap:8px;margin-bottom:10px}
      .ptt-form{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:10px 0}
      .ptt-card{border:1px solid rgba(255,255,255,.09);border-radius:15px;background:rgba(255,255,255,.035);padding:13px}
      .ptt-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:9px}
      .ptt-stat b{display:block;font-size:18px;margin-top:5px}
      .ptt-label{font-size:9px;opacity:.5;text-transform:uppercase;letter-spacing:.08em}
      .ptt-status{font-size:10px;opacity:.65;min-height:20px;padding:6px 0}
      .ptt-output{margin-top:10px}
      .ptt-table{width:100%;border-collapse:collapse;font-size:11px}
      .ptt-table th,.ptt-table td{text-align:left;padding:8px;border-bottom:1px solid rgba(255,255,255,.07);vertical-align:top}
      .ptt-table th{opacity:.55;font-size:9px;text-transform:uppercase}
      .ptt-news{display:grid;gap:8px}
      .ptt-news a{color:inherit;text-decoration:none}
      .ptt-news article{padding:10px;border:1px solid rgba(255,255,255,.08);border-radius:12px;background:rgba(255,255,255,.025)}
      .ptt-news strong{display:block;margin-bottom:5px}
      .ptt-mini{font-size:9px;opacity:.5}
      .ptt-positive{font-weight:900}
      .ptt-negative{font-weight:900}
      .ptt-pre{white-space:pre-wrap;word-break:break-word;font-size:10px;max-height:420px;overflow:auto;background:rgba(0,0,0,.2);padding:10px;border-radius:10px}
      .ptt-empty{text-align:center;padding:25px;opacity:.55;border:1px dashed rgba(255,255,255,.1);border-radius:12px}
      @media(max-width:700px){
        .ptt-search,.ptt-form{grid-template-columns:1fr}
        .ptt-head{display:block}
        .ptt-actions{margin-top:9px}
      }
    `);
  }

  function setStatus(text) {
    shared().textSetter(() => root)('#ptt-status', text);
  }

  function setOutput(html) {
    shared().htmlSetter(() => root)('#ptt-output', html);
  }

  function home() {
    stopAuto();
    shared().navigateHome();
  }

  function unmount() {
    stopAuto();
    if (root) root.innerHTML = '';
    root = null;
  }

  function stopAuto() {
    if (timer) clearInterval(timer);
    timer = null;
  }

  function startAuto() {
    stopAuto();
    timer = setInterval(() => {
      const symbol = root?.querySelector('#ptt-symbol')?.value?.trim();
      if (symbol) loadPrice(true);
    }, 30000);
  }

  function normalizePrice(data) {
    const raw = shared().unwrap(data);
    if (Array.isArray(raw)) return raw[raw.length - 1] || {};
    return raw || {};
  }

  const getNumber = (obj, keys) => shared().pickNumber(obj, keys);

  async function loadPrice(silent = false) {
    const symbol = root?.querySelector('#ptt-symbol')?.value?.trim() || 'BINANCE:BTCUSDT';
    const timeframe = root?.querySelector('#ptt-timeframe')?.value || '1';
    const range = root?.querySelector('#ptt-range')?.value || '10';

    if (!silent) setStatus(`Mengambil price ${symbol}...`);

    try {
      const data = await api('/api/trading/price', { query: { symbol, timeframe, range } });
      const obj = normalizePrice(data);

      const price = getNumber(obj, ['close','price','last','value','c']);
      const open = getNumber(obj, ['open','o']);
      const high = getNumber(obj, ['high','h']);
      const low = getNumber(obj, ['low','l']);
      const volume = getNumber(obj, ['volume','v']);

      setOutput(`
        <div class="ptt-grid">
          <div class="ptt-card ptt-stat"><span class="ptt-label">Symbol</span><b>${esc(symbol)}</b></div>
          <div class="ptt-card ptt-stat"><span class="ptt-label">Last / Close</span><b>${money(price)}</b></div>
          <div class="ptt-card ptt-stat"><span class="ptt-label">Open</span><b>${money(open)}</b></div>
          <div class="ptt-card ptt-stat"><span class="ptt-label">High</span><b>${money(high)}</b></div>
          <div class="ptt-card ptt-stat"><span class="ptt-label">Low</span><b>${money(low)}</b></div>
          <div class="ptt-card ptt-stat"><span class="ptt-label">Volume</span><b>${money(volume)}</b></div>
        </div>
        <div class="ptt-card" style="margin-top:9px">
          <div class="ptt-label">Raw API Response</div>
          <pre class="ptt-pre">${esc(JSON.stringify(data,null,2))}</pre>
        </div>
      `);

      if (!silent) setStatus(`✓ Price diperbarui • auto-refresh 30 detik.`);
    } catch (e) {
      setStatus(`❌ ${e.message}`);
    }
  }

  async function searchMarket() {
    const q = root?.querySelector('#ptt-market-search')?.value?.trim() || 'AAPL';
    const filter = root?.querySelector('#ptt-filter')?.value || 'stock';

    setStatus(`Mencari market: ${q}...`);

    try {
      const data = await api('/api/trading/search', { query: { query: q, filter } });
      const list = shared().toList(data);

      if (!list.length) {
        setOutput(`<div class="ptt-empty">Tidak ada hasil untuk <b>${esc(q)}</b>.</div>`);
        return;
      }

      setOutput(`
        <div class="ptt-card">
          <table class="ptt-table">
            <thead><tr><th>Symbol</th><th>Exchange</th><th>Name</th><th>Type</th></tr></thead>
            <tbody>
              ${list.slice(0,50).map(x => `
                <tr>
                  <td>${esc(x.symbol || x.ticker || x.full_name || '-')}</td>
                  <td>${esc(x.exchange || x.exchange_name || '-')}</td>
                  <td>${esc(x.description || x.name || x.title || '-')}</td>
                  <td>${esc(x.type || x.instrument_type || filter)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `);

      setStatus(`✓ ${Math.min(list.length,50)} hasil ditampilkan.`);
    } catch (e) {
      setStatus(`❌ ${e.message}`);
    }
  }

  async function loadTA() {
    const symbol = root?.querySelector('#ptt-ta-symbol')?.value?.trim() || 'NASDAQ:AAPL';
    const indicators = root?.querySelector('#ptt-indicators')?.checked;

    setStatus(`Mengambil technical analysis ${symbol}...`);

    try {
      const path = indicators ? '/api/trading/indicators' : '/api/trading/ta';

      const data = await api(path, { query: { symbol } });
      const obj = shared().unwrap(data);

      setOutput(`
        <div class="ptt-card">
          <div class="ptt-label">Technical Analysis</div>
          <h3 style="margin:6px 0">${esc(symbol)}</h3>
          <pre class="ptt-pre">${esc(JSON.stringify(obj,null,2))}</pre>
        </div>
      `);

      setStatus('✓ Technical analysis diterima.');
    } catch (e) {
      setStatus(`❌ ${e.message}`);
    }
  }

  async function loadMarketData() {
    const symbol = root?.querySelector('#ptt-md-symbol')?.value?.trim() || 'NASDAQ:AAPL';
    setStatus(`Mengambil market data ${symbol}...`);

    try {
      const data = await api('/api/trading/market-data', { query: { symbol } });
      const obj = shared().unwrap(data);

      setOutput(`
        <div class="ptt-card">
          <div class="ptt-label">Market Data</div>
          <h3 style="margin:6px 0">${esc(symbol)}</h3>
          <pre class="ptt-pre">${esc(JSON.stringify(obj,null,2))}</pre>
        </div>
      `);

      setStatus('✓ Market data diterima.');
    } catch (e) {
      setStatus(`❌ ${e.message}`);
    }
  }

  function renderNews(list) {
    const arr = shared().toList(list);
    if (!arr.length) return `<div class="ptt-empty">Tidak ada berita.</div>`;

    return `
      <div class="ptt-news">
        ${arr.slice(0,30).map(n => {
          const pick = shared().pickField;
          const titleText = pick(n, ['title','headline','name'], 'Untitled');
          const url = pick(n, ['url','link','article_url'], '#');
          const source = pick(n, ['source','publisher','author'], '');
          const time = pick(n, ['published','published_at','datetime','date'], '');
          return `
            <article>
              <a href="${esc(url)}" target="_blank" rel="noopener noreferrer">
                <strong>${esc(titleText)}</strong>
              </a>
              <div class="ptt-mini">${esc(source)} ${source && time ? '•' : ''} ${esc(time)}</div>
            </article>
          `;
        }).join('')}
      </div>
    `;
  }

  async function loadStockNews() {
    const symbol = root?.querySelector('#ptt-news-symbol')?.value?.trim() || 'NASDAQ:AAPL';
    setStatus(`Mengambil berita saham ${symbol}...`);

    try {
      const data = await api('/api/trading/news/stock', { query: { symbol, lang: 'en', market_country: 'US' } });
      setOutput(renderNews(data));
      setStatus('✓ Berita saham diterima.');
    } catch (e) {
      setStatus(`❌ ${e.message}`);
    }
  }

  async function loadCryptoNews() {
    setStatus('Mengambil berita crypto...');

    try {
      const data = await api('/api/trading/news/crypto', { query: { lang: 'en' } });
      setOutput(renderNews(data));
      setStatus('✓ Berita crypto diterima.');
    } catch (e) {
      setStatus(`❌ ${e.message}`);
    }
  }

  async function loadEconomy() {
    setStatus('Mengambil world economy indicators...');

    try {
      const data = await api('/api/trading/economy', { query: { category: 'gdp,lbr' } });
      setOutput(`
        <div class="ptt-card">
          <div class="ptt-label">World Economy Indicators</div>
          <pre class="ptt-pre">${esc(JSON.stringify(shared().unwrap(data),null,2))}</pre>
        </div>
      `);
      setStatus('✓ Data ekonomi diterima.');
    } catch (e) {
      setStatus(`❌ ${e.message}`);
    }
  }

  async function loadMarkets() {
    setStatus('Mengambil market metadata...');

    try {
      const data = await api('/api/trading/markets');
      setOutput(`
        <div class="ptt-card">
          <div class="ptt-label">Markets Metadata</div>
          <pre class="ptt-pre">${esc(JSON.stringify(shared().unwrap(data),null,2))}</pre>
        </div>
      `);
      setStatus('✓ Metadata market diterima.');
    } catch (e) {
      setStatus(`❌ ${e.message}`);
    }
  }

  async function generateToken() {
    setStatus('Meminta token dari API...');

    try {
      const data = await api('/api/trading/token');
      setOutput(`
        <div class="ptt-card">
          <div class="ptt-label">Generated Token Response</div>
          <pre class="ptt-pre">${esc(JSON.stringify(data,null,2))}</pre>
        </div>
      `);
      setStatus('✓ Token endpoint berhasil dipanggil.');
    } catch (e) {
      setStatus(`❌ ${e.message}`);
    }
  }

  function mount(container) {
    if (!container) return;
    unmount();

    root = container;
    css();

    container.innerHTML = `
      <section class="ptt-v1">
        <div class="ptt-head">
          <div>
            <div class="ptt-title">📈 Track-Tradd V1</div>
            <div class="ptt-sub">TradingView Data • RapidAPI • Price • TA • News • Market</div>
          </div>
          <div class="ptt-actions">
            <button id="ptt-home">← Beranda</button>
            <button id="ptt-close">✕ Close</button>
          </div>
        </div>

        <div class="ptt-tabs">
          <button class="active" data-tab="price">💹 Price</button>
          <button data-tab="search">🔎 Market Search</button>
          <button data-tab="ta">📊 Technical Analysis</button>
          <button data-tab="market">🌐 Market Data</button>
          <button data-tab="news">📰 News</button>
          <button data-tab="economy">🌍 Economy</button>
          <button data-tab="meta">⚙ Markets</button>
        </div>

        <div id="ptt-status" class="ptt-status">Siap. Pastikan backend TradingView/RapidAPI sudah dipasang.</div>

        <div id="ptt-panel-price" class="ptt-panel">
          <div class="ptt-form">
            <div><div class="ptt-label">Symbol</div><input id="ptt-symbol" value="BINANCE:BTCUSDT"></div>
            <div><div class="ptt-label">Timeframe</div><input id="ptt-timeframe" value="1"></div>
            <div><div class="ptt-label">Range</div><input id="ptt-range" type="number" value="10" min="1" max="500"></div>
            <div style="display:flex;align-items:end;gap:7px">
              <button id="ptt-load-price">📈 Load</button>
              <button id="ptt-auto">⟳ Auto</button>
            </div>
          </div>
          <div id="ptt-output" class="ptt-output"><div class="ptt-empty">Masukkan symbol lalu tekan Load.</div></div>
        </div>

        <div id="ptt-panel-search" class="ptt-panel" hidden>
          <div class="ptt-search">
            <input id="ptt-market-search" value="AAPL" placeholder="AAPL, BTC, TSLA...">
            <select id="ptt-filter"><option value="stock">stock</option><option value="crypto">crypto</option><option value="forex">forex</option></select>
            <button id="ptt-search-market">🔎 Search</button>
          </div>
        </div>

        <div id="ptt-panel-ta" class="ptt-panel" hidden>
          <div class="ptt-search">
            <input id="ptt-ta-symbol" value="NASDAQ:AAPL" placeholder="NASDAQ:AAPL">
            <button id="ptt-load-ta">📊 TA</button>
            <button id="ptt-load-indicators">📌 Indicators</button>
          </div>
        </div>

        <div id="ptt-panel-market" class="ptt-panel" hidden>
          <div class="ptt-search">
            <input id="ptt-md-symbol" value="NASDAQ:AAPL">
            <button id="ptt-load-md">🌐 Load Market Data</button>
          </div>
        </div>

        <div id="ptt-panel-news" class="ptt-panel" hidden>
          <div class="ptt-row">
            <input id="ptt-news-symbol" value="NASDAQ:AAPL" placeholder="NASDAQ:AAPL">
            <button id="ptt-stock-news">📰 Stock News</button>
            <button id="ptt-crypto-news">₿ Crypto News</button>
          </div>
        </div>

        <div id="ptt-panel-economy" class="ptt-panel" hidden>
          <div class="ptt-card">
            <div class="ptt-label">World Economy</div>
            <p>GDP + LBR indicators</p>
            <button id="ptt-economy">🌍 Load Economy</button>
          </div>
        </div>

        <div id="ptt-panel-meta" class="ptt-panel" hidden>
          <div class="ptt-card">
            <div class="ptt-label">Market Metadata</div>
            <button id="ptt-markets">⚙ Load Markets</button>
            <button id="ptt-token">🔑 Test Token Endpoint</button>
          </div>
        </div>
      </section>
    `;

    const panels = [...container.querySelectorAll('.ptt-panel')];
    container.querySelectorAll('[data-tab]').forEach(btn => {
      btn.onclick = () => {
        container.querySelectorAll('[data-tab]').forEach(x => x.classList.remove('active'));
        btn.classList.add('active');
        panels.forEach(p => p.hidden = p.id !== `ptt-panel-${btn.dataset.tab}`);
      };
    });

    container.querySelector('#ptt-load-price').onclick = () => loadPrice(false);
    container.querySelector('#ptt-auto').onclick = () => {
      if (timer) {
        stopAuto();
        setStatus('Auto-refresh dimatikan.');
      } else {
        startAuto();
        setStatus('Auto-refresh aktif: 30 detik.');
      }
    };

    container.querySelector('#ptt-search-market').onclick = searchMarket;
    container.querySelector('#ptt-load-ta').onclick = loadTA;
    container.querySelector('#ptt-load-indicators').onclick = () => {
      container.querySelector('#ptt-indicators').checked = true;
      loadTA();
    };
    container.querySelector('#ptt-load-md').onclick = loadMarketData;
    container.querySelector('#ptt-stock-news').onclick = loadStockNews;
    container.querySelector('#ptt-crypto-news').onclick = loadCryptoNews;
    container.querySelector('#ptt-economy').onclick = loadEconomy;
    container.querySelector('#ptt-markets').onclick = loadMarkets;
    container.querySelector('#ptt-token').onclick = generateToken;
    container.querySelector('#ptt-close').onclick = unmount;
    container.querySelector('#ptt-home').onclick = home;

    container.querySelector('#ptt-symbol').onkeydown = e => {
      if (e.key === 'Enter') loadPrice(false);
    };
    container.querySelector('#ptt-market-search').onkeydown = e => {
      if (e.key === 'Enter') searchMarket();
    };
    container.querySelector('#ptt-ta-symbol').onkeydown = e => {
      if (e.key === 'Enter') loadTA();
    };
    container.querySelector('#ptt-md-symbol').onkeydown = e => {
      if (e.key === 'Enter') loadMarketData();
    };
    container.querySelector('#ptt-news-symbol').onkeydown = e => {
      if (e.key === 'Enter') loadStockNews();
    };

    // Compatibility element for the indicator button.
    const hidden = document.createElement('input');
    hidden.type = 'checkbox';
    hidden.id = 'ptt-indicators';
    hidden.style.display = 'none';
    container.appendChild(hidden);

    loadPrice(false);
  }

  shared().registerPlugin({ ...plugin, mount });
})();
