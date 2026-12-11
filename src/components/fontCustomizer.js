import { SunPanelPageElement } from '@sun-panel/micro-app';
import { html, css } from 'lit';

const STYLE_ID = 'sun-panel-font-customizer-style';
const CACHE_KEY = 'font-customizer-config';

// 上传字体在 @font-face 中使用的固定族名，避免用户输入的特殊字符破坏 CSS
const UPLOAD_FAMILY = 'SPFontCustomizerUploaded';
const MAX_FONT_BYTES = 20 * 1024 * 1024;
const FONT_EXTS = ['woff2', 'woff', 'ttf', 'otf'];
const FONT_MIME = {
  woff2: 'font/woff2',
  woff: 'font/woff',
  ttf: 'font/ttf',
  otf: 'font/otf',
};

// 字体二进制放在 IndexedDB，localStorage 只保存配置元数据
const DB_NAME = 'sun-panel-font-customizer';
const DB_VERSION = 1;
const DB_STORE = 'fonts';
const DB_KEY = 'uploaded';

const DEFAULT_CONFIG = {
  mode: 'local',
  presetId: 'default',
  customFamily: '',
  webFamily: '',
  webUrl: '',
  localFileName: '',
  localFileSize: 0,
  weight: '400',
  style: 'normal',
  baseSize: '',
  titleSize: '',
  applyWeight: false,
};

const FONT_PRESETS = [
  { id: 'default', family: '' },
  { id: 'yahei', family: '"Microsoft YaHei", "PingFang SC", "Hiragino Sans GB", sans-serif' },
  { id: 'pingfang', family: '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif' },
  { id: 'source-han-sans', family: '"Source Han Sans SC", "Noto Sans SC", "Microsoft YaHei", sans-serif' },
  { id: 'source-han-serif', family: '"Source Han Serif SC", "Noto Serif SC", "Songti SC", serif' },
  { id: 'lxgw-wenkai', family: '"LXGW WenKai", "Kaiti SC", "STKaiti", serif' },
  { id: 'harmonyos', family: '"HarmonyOS Sans SC", "HarmonyOS Sans", "PingFang SC", sans-serif' },
  { id: 'misans', family: '"MiSans", "PingFang SC", "Microsoft YaHei", sans-serif' },
  { id: 'alibaba', family: '"Alibaba PuHuiTi", "PingFang SC", "Microsoft YaHei", sans-serif' },
];

function mergeConfig(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const merged = { ...DEFAULT_CONFIG };
  for (const key of Object.keys(DEFAULT_CONFIG)) {
    if (source[key] !== undefined && source[key] !== null) merged[key] = source[key];
  }
  if (!['local', 'system', 'web'].includes(merged.mode)) merged.mode = 'local';
  if (merged.presetId !== 'custom' && !FONT_PRESETS.some((item) => item.id === merged.presetId)) merged.presetId = 'default';
  if (!['normal', 'italic'].includes(merged.style)) merged.style = 'normal';
  if (!['100', '200', '300', '400', '500', '600', '700', '800', '900'].includes(String(merged.weight))) {
    merged.weight = '400';
  }
  return merged;
}

function escapeCssString(value) {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r/g, '')
    .replace(/\n/g, '\\A ');
}

function sanitizeFontUrl(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  try {
    const url = new URL(raw, window.location.href);
    if (!['http:', 'https:'].includes(url.protocol)) return '';
    return url.href;
  } catch {
    return '';
  }
}

function fontFormat(url) {
  const path = String(url).split('?')[0].toLowerCase();
  if (path.endsWith('.woff2')) return 'woff2';
  if (path.endsWith('.woff')) return 'woff';
  if (path.endsWith('.ttf')) return 'truetype';
  if (path.endsWith('.otf')) return 'opentype';
  return 'woff2';
}

function fontFormatFromExt(ext) {
  if (ext === 'ttf') return 'truetype';
  if (ext === 'otf') return 'opentype';
  return ext === 'woff' ? 'woff' : 'woff2';
}

function fontMime(ext) {
  return FONT_MIME[String(ext || '').toLowerCase()] || 'application/octet-stream';
}

function fileExt(name) {
  return String(name || '').split('.').pop().toLowerCase();
}

function formatBytes(bytes) {
  const value = Number(bytes) || 0;
  if (value >= 1024 * 1024) return `${(value / 1024 / 1024).toFixed(2)} MB`;
  if (value >= 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${value} B`;
}

// ---------------- IndexedDB：保存上传的字体二进制 ----------------
function openFontDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readFontRecord() {
  const db = await openFontDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(DB_STORE, 'readonly');
      const request = tx.objectStore(DB_STORE).get(DB_KEY);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

async function writeFontRecord(record) {
  const db = await openFontDb();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).put(record, DB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

async function clearFontRecord() {
  const db = await openFontDb();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).delete(DB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

function resolveFamily(config, hasLocalFont) {
  if (config.mode === 'local') {
    return hasLocalFont ? `"${UPLOAD_FAMILY}", sans-serif` : '';
  }
  if (config.mode === 'web') {
    const name = String(config.webFamily || '').trim();
    return name ? `"${escapeCssString(name)}", sans-serif` : '';
  }
  if (config.presetId === 'custom') {
    return String(config.customFamily || '').trim();
  }
  return FONT_PRESETS.find((item) => item.id === config.presetId)?.family || '';
}

function buildFontCss(config, localFont) {
  const hasLocalFont = Boolean(localFont && localFont.url);
  const family = resolveFamily(config, hasLocalFont);
  if (!family) return '';

  const rules = [];
  const webUrl = sanitizeFontUrl(config.webUrl);

  if (config.mode === 'local') {
    if (!hasLocalFont) return '';
    rules.push(
      `@font-face{font-family:"${UPLOAD_FAMILY}";src:url("${escapeCssString(localFont.url)}") format("${fontFormatFromExt(localFont.ext)}");font-weight:100 900;font-style:normal;font-display:swap;}`,
    );
  }

  if (config.mode === 'web') {
    const name = String(config.webFamily || '').trim();
    if (!name || !webUrl) return '';
    rules.push(`@font-face{font-family:"${escapeCssString(name)}";src:url("${escapeCssString(webUrl)}") format("${fontFormat(webUrl)}");font-weight:${config.weight};font-style:${config.style};font-display:swap;}`);
  }

  rules.push(`html,body,#app{font-family:${family}!important;}`);

  const textSelector = [
    '#app :where(div,span,p,h1,h2,h3,h4,h5,h6,a,button,input,textarea,label,li,td,th,small,strong)',
    ':not(.iconfont):not(.material-icons):not(.mdi):not([class*="icon-"]):not([class^="el-icon"]):not([class*="iconify"]):not(i):not(svg):not(svg *)',
  ].join('');
  rules.push(`${textSelector}{font-family:${family}!important;}`);

  rules.push('#app code,#app pre,#app kbd,#app samp{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace!important;}');
  rules.push('#app svg,#app svg *{font-family:initial!important;}');

  if (config.applyWeight) {
    rules.push(`html,body,#app{font-weight:${config.weight}!important;}`);
    rules.push(`${textSelector}{font-weight:${config.weight}!important;}`);
  }

  const baseSize = Number(config.baseSize);
  if (config.baseSize !== '' && Number.isFinite(baseSize) && baseSize >= 12 && baseSize <= 20) {
    rules.push(`html,body,#app{font-size:${baseSize}px!important;}`);
  }

  const titleSize = Number(config.titleSize);
  if (config.titleSize !== '' && Number.isFinite(titleSize) && titleSize >= 14 && titleSize <= 32) {
    rules.push(`#app :where(h1,h2,h3,.card-title,.item-name,.title){font-size:${titleSize}px!important;}`);
  }

  return rules.join('\n');
}

export class FontCustomizer extends SunPanelPageElement {
  static properties = {
    spCtx: { type: Object, attribute: false },
    config: { type: Object },
    loading: { type: Boolean },
    saving: { type: Boolean },
    uploading: { type: Boolean },
    localFont: { type: Object },
    message: { type: String },
    messageType: { type: String },
  };

  constructor() {
    super();
    this.config = { ...DEFAULT_CONFIG };
    this.loading = true;
    this.saving = false;
    this.uploading = false;
    this.localFont = null;
    this.message = '';
    this.messageType = 'info';
  }

  async onInitialized() {
    await this.loadSavedConfig();
  }

  async loadSavedConfig() {
    this.loading = true;
    try {
      const cache = this.spCtx?.api?.localCache?.user;
      if (cache?.get) {
        const saved = await cache.get(CACHE_KEY);
        if (saved) {
          this.config = mergeConfig(saved);
          if (this.config.mode === 'local') await this.restoreLocalFont();
          await this.applyStyle(this.config);
        }
      }
    } catch (error) {
      console.warn('[FontCustomizer] load config failed', error);
    } finally {
      this.loading = false;
    }
  }

  // 从 IndexedDB 取回已上传的字体，生成 blob URL 供 @font-face 使用
  async restoreLocalFont() {
    try {
      const record = await readFontRecord();
      if (!record?.data) return false;
      if (this.localFont?.url) URL.revokeObjectURL(this.localFont.url);
      const ext = record.ext || fileExt(record.fileName);
      const url = URL.createObjectURL(new Blob([record.data], { type: fontMime(ext) }));
      this.localFont = { fileName: record.fileName, size: record.size, ext, url };
      return true;
    } catch (error) {
      console.warn('[FontCustomizer] restore local font failed', error);
      return false;
    }
  }

  get isDark() {
    return Boolean(this.spCtx?.darkMode);
  }

  get currentFamily() {
    return resolveFamily(this.config, Boolean(this.localFont?.url)) || 'inherit';
  }

  get previewStyle() {
    const family = this.currentFamily;
    const size = Number(this.config.baseSize);
    const titleSize = Number(this.config.titleSize);
    return [
      `font-family:${family}`,
      Number.isFinite(size) && size >= 12 && size <= 20 ? `font-size:${size}px` : '',
      this.config.applyWeight ? `font-weight:${this.config.weight}` : '',
      titleSize ? `--preview-title-size:${titleSize}px` : '',
    ].filter(Boolean).join(';');
  }

  setConfig(key, value) {
    this.config = { ...this.config, [key]: value };
    this.message = '';
  }

  handleModeChange(event) {
    this.setConfig('mode', event.target.value);
  }

  handlePresetChange(event) {
    this.setConfig('presetId', event.target.value);
  }

  handleInput(key, event) {
    this.setConfig(key, event.target.value);
  }

  handleWeightToggle(event) {
    this.setConfig('applyWeight', event.target.checked);
  }

  async handleApply() {
    if (this.config.mode === 'local' && !this.localFont?.url) {
      this.showMessage(this.t('FONT_ERROR_LOCAL_MISSING'), 'error');
      return;
    }

    if (this.config.mode === 'web') {
      const name = String(this.config.webFamily || '').trim();
      const url = sanitizeFontUrl(this.config.webUrl);
      if (!name) {
        this.showMessage(this.t('FONT_ERROR_NAME'), 'error');
        return;
      }
      if (!url) {
        this.showMessage(this.t('FONT_ERROR_URL'), 'error');
        return;
      }
    }

    const cssText = buildFontCss(this.config, this.localFont);
    if (!cssText) {
      // 选择「默认字体」等价于恢复 Sun-Panel 自带字体
      if (this.config.mode === 'system' && this.config.presetId === 'default') {
        this.removeStyle();
        await this.saveConfig();
        return;
      }
      this.showMessage(this.t('FONT_ERROR_FAMILY'), 'error');
      return;
    }

    await this.applyStyle(this.config);
    await this.saveConfig();
  }

  async applyStyle(config) {
    const cssText = buildFontCss(config, this.localFont);
    if (!cssText) {
      this.removeStyle();
      return;
    }
    let style = document.getElementById(STYLE_ID);
    if (!style) {
      style = document.createElement('style');
      style.id = STYLE_ID;
      style.setAttribute('data-micro-app', 'hzhtcm-font-customizer');
      document.head.appendChild(style);
    }
    style.textContent = cssText;
  }

  removeStyle() {
    document.getElementById(STYLE_ID)?.remove();
  }

  async persistConfig() {
    const cache = this.spCtx?.api?.localCache?.user;
    if (cache?.set) await cache.set(CACHE_KEY, this.config);
  }

  async saveConfig() {
    this.saving = true;
    try {
      await this.persistConfig();
      this.showMessage(this.t('FONT_SAVED'), 'success');
    } catch (error) {
      console.warn('[FontCustomizer] save config failed', error);
      this.showMessage(this.t('FONT_SAVE_FAILED'), 'error');
    } finally {
      this.saving = false;
    }
  }

  // 选择字体文件 → 存入 IndexedDB → 生成本地 blob URL → 立即应用
  async handleFontFile(event) {
    const input = event.target;
    const file = input?.files?.[0];
    if (input) input.value = '';
    if (!file) return;

    const ext = fileExt(file.name);
    if (!FONT_EXTS.includes(ext)) {
      this.showMessage(this.t('FONT_ERROR_TYPE'), 'error');
      return;
    }
    if (file.size === 0) {
      this.showMessage(this.t('FONT_ERROR_EMPTY'), 'error');
      return;
    }
    if (file.size > MAX_FONT_BYTES) {
      this.showMessage(this.t('FONT_ERROR_SIZE'), 'error');
      return;
    }

    this.uploading = true;
    this.message = '';
    try {
      const buffer = await file.arrayBuffer();
      await writeFontRecord({
        fileName: file.name,
        size: file.size,
        ext,
        data: buffer,
        updatedAt: Date.now(),
      });
      if (this.localFont?.url) URL.revokeObjectURL(this.localFont.url);
      this.localFont = {
        fileName: file.name,
        size: file.size,
        ext,
        url: URL.createObjectURL(new Blob([buffer], { type: fontMime(ext) })),
      };
      this.config = {
        ...this.config,
        mode: 'local',
        localFileName: file.name,
        localFileSize: file.size,
      };
      await this.applyStyle(this.config);
      await this.persistConfig();
      this.showMessage(this.t('FONT_UPLOAD_OK'), 'success');
    } catch (error) {
      console.warn('[FontCustomizer] upload font failed', error);
      this.showMessage(this.t('FONT_UPLOAD_FAILED'), 'error');
    } finally {
      this.uploading = false;
    }
  }

  async handleRemoveLocalFont() {
    try {
      await clearFontRecord();
    } catch (error) {
      console.warn('[FontCustomizer] clear local font failed', error);
    }
    if (this.localFont?.url) URL.revokeObjectURL(this.localFont.url);
    this.localFont = null;
    this.config = { ...this.config, localFileName: '', localFileSize: 0 };
    this.removeStyle();
    try {
      await this.persistConfig();
    } catch (error) {
      console.warn('[FontCustomizer] persist config failed', error);
    }
    this.showMessage(this.t('FONT_LOCAL_REMOVED'), 'info');
  }

  async handleReset() {
    this.config = { ...DEFAULT_CONFIG };
    this.removeStyle();
    if (this.localFont?.url) URL.revokeObjectURL(this.localFont.url);
    this.localFont = null;
    try {
      await clearFontRecord();
    } catch (error) {
      console.warn('[FontCustomizer] clear local font failed', error);
    }
    try {
      const cache = this.spCtx?.api?.localCache?.user;
      if (cache?.del) await cache.del(CACHE_KEY);
    } catch (error) {
      console.warn('[FontCustomizer] clear config failed', error);
    }
    this.showMessage(this.t('FONT_RESET_DONE'), 'success');
  }

  showMessage(message, type = 'info') {
    this.message = message;
    this.messageType = type;
  }

  renderModeTabs() {
    const tabs = [
      { id: 'local', label: this.t('FONT_MODE_LOCAL') },
      { id: 'system', label: this.t('FONT_MODE_SYSTEM') },
      { id: 'web', label: this.t('FONT_MODE_WEB') },
    ];
    return html`
      <div class="mode-tabs" role="tablist">
        ${tabs.map((tab) => html`
          <button
            type="button"
            role="tab"
            aria-selected=${this.config.mode === tab.id}
            class=${this.config.mode === tab.id ? 'mode-tab active' : 'mode-tab'}
            @click=${() => this.setConfig('mode', tab.id)}
          >${tab.label}</button>
        `)}
      </div>
    `;
  }

  renderLocalForm() {
    const hasFont = Boolean(this.localFont?.url);
    const fileName = this.localFont?.fileName || this.config.localFileName || '';
    const fileSize = this.localFont?.size || this.config.localFileSize || 0;
    const ext = String(this.localFont?.ext || fileExt(fileName) || '').toUpperCase();
    const showCard = Boolean(fileName);
    let uploadTitle = this.t('FONT_LOCAL_UPLOAD');
    if (this.uploading) uploadTitle = this.t('FONT_LOCAL_LOADING');
    else if (hasFont) uploadTitle = this.t('FONT_LOCAL_REPLACE');
    const sizeLabel = fileSize ? formatBytes(fileSize) : '';
    const inUseLabel = hasFont ? ` · ${this.t('FONT_LOCAL_CURRENT')}` : '';

    return html`
      <div class="upload-area">
        <input
          id="font-file-input"
          class="file-input"
          type="file"
          accept=".woff2,.woff,.ttf,.otf,font/woff2,font/woff,font/ttf,font/otf"
          @change=${this.handleFontFile}
          ?disabled=${this.uploading}
        />
        <label class="upload-box" for="font-file-input">
          <span class="upload-icon" aria-hidden="true">↑</span>
          <span class="upload-title">${uploadTitle}</span>
          <span class="upload-hint">${this.t('FONT_LOCAL_EMPTY_HINT')}</span>
        </label>
      </div>

      ${showCard
    ? html`
            <div class="file-card">
              <div class="file-info">
                <span class="file-badge">${ext || 'FONT'}</span>
                <div class="file-text">
                  <strong>${fileName}</strong>
                  <span>${sizeLabel}${inUseLabel}</span>
                </div>
              </div>
              <button
                type="button"
                class="link-btn"
                @click=${this.handleRemoveLocalFont}
                ?disabled=${this.uploading}
              >${this.t('FONT_LOCAL_REMOVE')}</button>
            </div>
          `
    : ''}
    `;
  }

  renderSystemForm() {
    return html`
      <div class="field">
        <label>${this.t('FONT_PRESET_LABEL')}</label>
        <select @change=${this.handlePresetChange}>
          ${FONT_PRESETS.map((item) => html`
            <option value=${item.id} ?selected=${this.config.presetId === item.id}>${this.t(`FONT_PRESET_${item.id.replaceAll('-', '_').toUpperCase()}`)}</option>
          `)}
          <option value="custom" ?selected=${this.config.presetId === 'custom'}>${this.t('FONT_PRESET_CUSTOM')}</option>
        </select>
      </div>
      ${this.config.presetId === 'custom' ? html`
        <div class="field">
          <label>${this.t('FONT_CUSTOM_FAMILY_LABEL')}</label>
          <input
            type="text"
            .value=${this.config.customFamily}
            @input=${(event) => this.handleInput('customFamily', event)}
            placeholder=${this.t('FONT_CUSTOM_FAMILY_PLACEHOLDER')}
          />
          <p class="hint">${this.t('FONT_CUSTOM_FAMILY_HINT')}</p>
        </div>
      ` : html`
        <p class="hint">${this.t('FONT_SYSTEM_HINT')}</p>
      `}
    `;
  }

  renderWebForm() {
    return html`
      <div class="field">
        <label>${this.t('FONT_WEB_NAME_LABEL')}</label>
        <input
          type="text"
          .value=${this.config.webFamily}
          @input=${(event) => this.handleInput('webFamily', event)}
          placeholder=${this.t('FONT_WEB_NAME_PLACEHOLDER')}
        />
      </div>
      <div class="field">
        <label>${this.t('FONT_WEB_URL_LABEL')}</label>
        <input
          type="url"
          .value=${this.config.webUrl}
          @input=${(event) => this.handleInput('webUrl', event)}
          placeholder="https://example.com/font.woff2"
        />
        <p class="hint">${this.t('FONT_WEB_URL_HINT')}</p>
      </div>
      <div class="field-row">
        <div class="field">
          <label>${this.t('FONT_WEIGHT_LABEL')}</label>
          <select @change=${(event) => this.handleInput('weight', event)}>
            ${['300', '400', '500', '600', '700'].map((weight) => html`<option value=${weight} ?selected=${this.config.weight === weight}>${weight}</option>`)}
          </select>
        </div>
        <div class="field">
          <label>${this.t('FONT_STYLE_LABEL')}</label>
          <select @change=${(event) => this.handleInput('style', event)}>
            <option value="normal" ?selected=${this.config.style === 'normal'}>${this.t('FONT_STYLE_NORMAL')}</option>
            <option value="italic" ?selected=${this.config.style === 'italic'}>${this.t('FONT_STYLE_ITALIC')}</option>
          </select>
        </div>
      </div>
    `;
  }

  renderAdvanced() {
    return html`
      <details class="advanced">
        <summary>${this.t('FONT_ADVANCED')}</summary>
        <div class="advanced-body">
          <label class="check-row">
            <input type="checkbox" .checked=${this.config.applyWeight} @change=${this.handleWeightToggle} />
            <span>${this.t('FONT_APPLY_WEIGHT')}</span>
          </label>
          <div class="field-row">
            <div class="field">
              <label>${this.t('FONT_BASE_SIZE_LABEL')}</label>
              <input
                type="number"
                min="12"
                max="20"
                step="1"
                .value=${this.config.baseSize}
                @input=${(event) => this.handleInput('baseSize', event)}
                placeholder=${this.t('FONT_SIZE_UNCHANGED')}
              />
            </div>
            <div class="field">
              <label>${this.t('FONT_TITLE_SIZE_LABEL')}</label>
              <input
                type="number"
                min="14"
                max="32"
                step="1"
                .value=${this.config.titleSize}
                @input=${(event) => this.handleInput('titleSize', event)}
                placeholder=${this.t('FONT_SIZE_UNCHANGED')}
              />
            </div>
          </div>
          <p class="hint">${this.t('FONT_ADVANCED_HINT')}</p>
        </div>
      </details>
    `;
  }

  renderPreview() {
    return html`
      <div class="preview" style=${this.previewStyle}>
        <div class="preview-title">${this.t('FONT_PREVIEW_TITLE')}</div>
        <p>${this.t('FONT_PREVIEW_TEXT')}</p>
        <div class="preview-meta">${this.t('FONT_PREVIEW_META')}</div>
      </div>
    `;
  }

  render() {
    if (this.loading) {
      return html`<div class="loading">${this.t('FONT_LOADING')}</div>`;
    }

    return html`
      <div class="page">
        <header class="page-header">
          <div>
            <h1>${this.t('FONT_PAGE_TITLE')}</h1>
            <p class="subtitle">${this.t('FONT_PAGE_SUBTITLE')}</p>
          </div>
          <span class="badge">V2</span>
        </header>

        <section class="panel">
          ${this.renderModeTabs()}
          <div class="form-body">
            ${this.config.mode === 'local'
    ? this.renderLocalForm()
    : this.config.mode === 'system'
      ? this.renderSystemForm()
      : this.renderWebForm()}
            ${this.renderAdvanced()}
          </div>
        </section>

        <section class="panel preview-panel">
          <h2>${this.t('FONT_PREVIEW_HEADING')}</h2>
          ${this.renderPreview()}
        </section>

        ${this.message ? html`<div class="message ${this.messageType}">${this.message}</div>` : ''}

        <footer class="actions">
          <button type="button" class="btn ghost" @click=${this.handleReset} ?disabled=${this.saving}>
            ${this.t('FONT_RESET')}
          </button>
          <button type="button" class="btn primary" @click=${this.handleApply} ?disabled=${this.saving}>
            ${this.saving ? this.t('FONT_SAVING') : this.t('FONT_APPLY')}
          </button>
        </footer>
      </div>
    `;
  }

  static styles = css`
    :host {
      display: block;
      width: 100%;
      min-height: 100%;
      --fc-bg: #f5f7fb;
      --fc-panel: #ffffff;
      --fc-text: #1f2937;
      --fc-muted: #6b7280;
      --fc-border: #e5e7eb;
      --fc-primary: #4f46e5;
      --fc-primary-soft: #eef2ff;
      --fc-input: #ffffff;
      --fc-shadow: 0 8px 24px rgba(15, 23, 42, 0.06);
      color: var(--fc-text);
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', sans-serif;
    }

    :host([data-dark='true']) {
      --fc-bg: #0f172a;
      --fc-panel: #111c33;
      --fc-text: #e5e7eb;
      --fc-muted: #94a3b8;
      --fc-border: #243248;
      --fc-primary: #818cf8;
      --fc-primary-soft: #1e293b;
      --fc-input: #0b1426;
      --fc-shadow: 0 8px 24px rgba(0, 0, 0, 0.22);
    }

    * { box-sizing: border-box; }

    .page {
      min-height: 100%;
      padding: 22px;
      background: var(--fc-bg);
    }

    .page-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 16px;
      max-width: 760px;
      margin: 0 auto 16px;
    }

    h1 {
      margin: 0;
      font-size: 22px;
      line-height: 1.3;
    }

    .subtitle {
      margin: 6px 0 0;
      color: var(--fc-muted);
      font-size: 13px;
      line-height: 1.6;
    }

    .badge {
      flex: none;
      padding: 3px 9px;
      border-radius: 999px;
      background: var(--fc-primary-soft);
      color: var(--fc-primary);
      font-size: 12px;
      font-weight: 700;
    }

    .panel {
      max-width: 760px;
      margin: 0 auto 14px;
      padding: 18px;
      border: 1px solid var(--fc-border);
      border-radius: 14px;
      background: var(--fc-panel);
      box-shadow: var(--fc-shadow);
    }

    .mode-tabs {
      display: inline-flex;
      gap: 4px;
      padding: 4px;
      border-radius: 10px;
      background: var(--fc-bg);
    }

    .mode-tab {
      padding: 7px 16px;
      border: 0;
      border-radius: 7px;
      background: transparent;
      color: var(--fc-muted);
      font: inherit;
      font-size: 13px;
      cursor: pointer;
    }

    .mode-tab.active {
      background: var(--fc-panel);
      color: var(--fc-primary);
      font-weight: 600;
      box-shadow: 0 1px 4px rgba(15, 23, 42, 0.1);
    }

    .form-body { margin-top: 18px; }

    .upload-area { margin-bottom: 14px; }

    .file-input {
      position: absolute;
      width: 1px;
      height: 1px;
      opacity: 0;
      pointer-events: none;
    }

    .upload-box {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      padding: 22px 16px;
      border: 1.5px dashed var(--fc-border);
      border-radius: 10px;
      background: var(--fc-bg);
      text-align: center;
      cursor: pointer;
      transition: border-color 0.15s, background 0.15s;
    }

    .upload-box:hover {
      border-color: var(--fc-primary);
      background: var(--fc-primary-soft);
    }

    .upload-icon {
      width: 30px;
      height: 30px;
      border-radius: 50%;
      background: var(--fc-primary-soft);
      color: var(--fc-primary);
      font-size: 16px;
      font-weight: 700;
      line-height: 30px;
    }

    .upload-title {
      color: var(--fc-primary);
      font-size: 13px;
      font-weight: 600;
    }

    .upload-hint {
      color: var(--fc-muted);
      font-size: 12px;
      line-height: 1.6;
    }

    .file-card {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 11px 13px;
      border: 1px solid var(--fc-border);
      border-radius: 10px;
      background: var(--fc-panel);
    }

    .file-info {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }

    .file-badge {
      flex: none;
      padding: 3px 7px;
      border-radius: 6px;
      background: var(--fc-primary-soft);
      color: var(--fc-primary);
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.4px;
    }

    .file-text {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }

    .file-text strong {
      overflow: hidden;
      font-size: 13px;
      font-weight: 600;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .file-text span {
      color: var(--fc-muted);
      font-size: 12px;
    }

    .link-btn {
      flex: none;
      padding: 6px 10px;
      border: 1px solid var(--fc-border);
      border-radius: 7px;
      background: transparent;
      color: var(--fc-text);
      font: inherit;
      font-size: 12px;
      cursor: pointer;
    }

    .link-btn:hover:not(:disabled) {
      border-color: #f87171;
      color: #dc2626;
    }

    .link-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .field { margin-bottom: 15px; }

    .field-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
    }

    .field label {
      display: block;
      margin-bottom: 7px;
      font-size: 13px;
      font-weight: 600;
    }

    input[type='text'],
    input[type='url'],
    input[type='number'],
    select {
      width: 100%;
      height: 38px;
      padding: 0 11px;
      border: 1px solid var(--fc-border);
      border-radius: 8px;
      outline: none;
      background: var(--fc-input);
      color: var(--fc-text);
      font: inherit;
      font-size: 13px;
    }

    input:focus,
    select:focus {
      border-color: var(--fc-primary);
      box-shadow: 0 0 0 3px color-mix(in srgb, var(--fc-primary) 16%, transparent);
    }

    .hint {
      margin: 7px 0 0;
      color: var(--fc-muted);
      font-size: 12px;
      line-height: 1.6;
    }

    .advanced {
      border-top: 1px solid var(--fc-border);
      padding-top: 13px;
    }

    .advanced summary {
      color: var(--fc-muted);
      font-size: 13px;
      cursor: pointer;
      user-select: none;
    }

    .advanced-body { padding-top: 14px; }

    .check-row {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 14px;
      font-size: 13px;
    }

    .check-row input { accent-color: var(--fc-primary); }

    .preview-panel h2 {
      margin: 0 0 12px;
      font-size: 15px;
    }

    .preview {
      padding: 20px;
      border: 1px dashed var(--fc-border);
      border-radius: 10px;
      background: var(--fc-bg);
      line-height: 1.8;
    }

    .preview-title {
      margin-bottom: 8px;
      font-size: var(--preview-title-size, 19px);
      font-weight: 700;
    }

    .preview p { margin: 0 0 10px; }

    .preview-meta {
      color: var(--fc-muted);
      font-size: 12px;
    }

    .message {
      max-width: 760px;
      margin: 0 auto 14px;
      padding: 10px 13px;
      border-radius: 8px;
      font-size: 13px;
    }

    .message.success {
      background: #ecfdf5;
      color: #047857;
    }

    .message.error {
      background: #fef2f2;
      color: #b91c1c;
    }

    .message.info {
      background: var(--fc-primary-soft);
      color: var(--fc-primary);
    }

    .actions {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      max-width: 760px;
      margin: 0 auto;
    }

    .btn {
      min-width: 112px;
      height: 38px;
      padding: 0 18px;
      border: 1px solid transparent;
      border-radius: 8px;
      font: inherit;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }

    .btn:disabled { opacity: 0.6; cursor: wait; }

    .btn.primary {
      background: var(--fc-primary);
      color: #fff;
    }

    .btn.ghost {
      border-color: var(--fc-border);
      background: var(--fc-panel);
      color: var(--fc-text);
    }

    .loading {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 240px;
      color: var(--fc-muted);
    }

    @media (max-width: 560px) {
      .page { padding: 14px; }
      .panel { padding: 14px; }
      .field-row { grid-template-columns: 1fr; gap: 0; }
      .actions { flex-direction: column-reverse; }
      .btn { width: 100%; }
    }
  `;

  updated() {
    const dark = Boolean(this.spCtx?.darkMode);
    if (this.dataset.dark !== String(dark)) this.dataset.dark = String(dark);
  }
}
