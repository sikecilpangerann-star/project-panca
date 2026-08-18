/* PANCAA Codingg - Shared plugin utilities.
 * Load this file before any panca-*.js plugin; it exposes window.PancaShared.
 */
(() => {
  'use strict';

  const HTML_ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => HTML_ENTITIES[c]);

  const buildUrl = (path, query) => {
    if (!query) return path;
    const entries = Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== '');
    if (!entries.length) return path;
    const search = new URLSearchParams(entries.map(([k, v]) => [k, String(v)])).toString();
    return path + (path.includes('?') ? '&' : '?') + search;
  };

  async function fetchJson(path, options = {}) {
    const { query, ...init } = options;
    const response = await fetch(buildUrl(path, query), { credentials: 'same-origin', ...init });

    const text = await response.text();
    let data = {};
    try { data = text ? JSON.parse(text) : {}; }
    catch (_) { data = { raw: text }; }

    if (!response.ok) {
      throw new Error(data.error || data.message || data.raw || `HTTP ${response.status}`);
    }
    return data;
  }

  const postJson = (path, body = {}, options = {}) => fetchJson(path, {
    method: 'POST',
    body: typeof body === 'string' ? body : JSON.stringify(body),
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }
  });

  const pickField = (obj, keys, fallback = '') => {
    for (const key of keys) {
      if (obj && obj[key] !== undefined && obj[key] !== null && obj[key] !== '') return obj[key];
    }
    return fallback;
  };

  const pickNumber = (obj, keys) => {
    for (const key of keys) {
      if (obj && obj[key] !== undefined && obj[key] !== null && obj[key] !== '') {
        const n = Number(obj[key]);
        if (Number.isFinite(n)) return n;
      }
    }
    return null;
  };

  const LIST_KEYS = ['data', 'result', 'results', 'items'];

  function toList(payload) {
    if (Array.isArray(payload)) return payload;
    if (!payload || typeof payload !== 'object') return [];
    for (const key of LIST_KEYS) {
      const value = payload[key];
      if (Array.isArray(value)) return value;
      if (value && typeof value === 'object' && Array.isArray(value.items)) return value.items;
    }
    return [];
  }

  const unwrap = (payload) => pickField(payload, ['data', 'result'], null) ?? payload;

  const URL_KEYS = ['video', 'video_url', 'videoUrl', 'stream', 'stream_url', 'streamUrl', 'url', 'playUrl', 'play_url', 'm3u8', 'mp4', 'download_url'];
  const isHttpUrl = (v) => typeof v === 'string' && /^https?:\/\//.test(v);

  function findMediaUrl(node) {
    if (!node) return '';
    if (isHttpUrl(node)) return node;
    if (Array.isArray(node)) {
      for (const item of node) {
        const found = findMediaUrl(item);
        if (found) return found;
      }
      return '';
    }
    if (typeof node === 'object') {
      for (const key of URL_KEYS) if (isHttpUrl(node[key])) return node[key];
      for (const key in node) {
        const found = findMediaUrl(node[key]);
        if (found) return found;
      }
    }
    return '';
  }

  function injectStyle(id, cssText) {
    if (document.getElementById(id)) return;
    const style = document.createElement('style');
    style.id = id;
    style.textContent = cssText;
    document.head.appendChild(style);
  }

  function navigateHome() {
    if (typeof window.showPage === 'function') return window.showPage('home');
    if (typeof window.navigateTo === 'function') return window.navigateTo('home');
    location.hash = '#home';
  }

  function registerPlugin(plugin) {
    const plugins = Array.isArray(window.PANCA_PLUGINS) ? window.PANCA_PLUGINS : [];
    window.PANCA_PLUGINS = plugins;
    const key = plugin.id || plugin.name;
    if (plugins.some((p) => (p.id || p.name) === key)) return plugin;
    plugins.push(plugin);
    return plugin;
  }

  const formatDuration = (seconds) => {
    const total = Number(seconds) || 0;
    return Math.floor(total / 60) + ':' + String(Math.floor(total % 60)).padStart(2, '0');
  };

  const formatNumber = (value, options = { maximumFractionDigits: 8 }) => {
    if (value === null || value === undefined || value === '') return '-';
    const n = Number(value);
    if (!Number.isFinite(n)) return escapeHtml(value);
    return new Intl.NumberFormat('en-US', options).format(n);
  };

  function textSetter(getRoot) {
    return (selector, text) => {
      const el = getRoot()?.querySelector(selector);
      if (el) el.textContent = text;
    };
  }

  function htmlSetter(getRoot) {
    return (selector, html) => {
      const el = getRoot()?.querySelector(selector);
      if (el) el.innerHTML = html;
    };
  }

  window.PancaShared = {
    escapeHtml,
    buildUrl,
    fetchJson,
    postJson,
    pickField,
    pickNumber,
    toList,
    unwrap,
    findMediaUrl,
    injectStyle,
    navigateHome,
    registerPlugin,
    formatDuration,
    formatNumber,
    textSetter,
    htmlSetter
  };
})();
