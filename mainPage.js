import { html, css } from 'lit';
import { SunPanelPageElement } from '@sun-panel/micro-app';

export class MainPage extends SunPanelPageElement {
  static properties = {
    spCtx: { type: Object, attribute: false },
  };

  render() {
    const darkMode = this.spCtx?.darkMode ?? false;

    return html`
      <div class="main-container" style="color: ${darkMode ? '#ffffff' : '#333333'}">
        <h2 class="main-title">${this.t('MAIN_PAGE_TITLE')}</h2>
        <p class="main-subtitle">${this.t('MAIN_PAGE_SUBTITLE')}</p>
        <p class="main-subtitle">${this.t('MAIN_PAGE_DEVELOPMENT_HINT')}</p>
      </div>
    `;
  }

  static styles = css`
    :host {
      display: block;
      width: 100%;
      height: 100%;
    }

    .main-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      height: 100%;
      padding: 20px;
      box-sizing: border-box;
      text-align: center;
      user-select: none;
    }

    .main-title {
      margin: 0;
      font-size: 48px;
      font-weight: 700;
      letter-spacing: 1px;
      background: linear-gradient(135deg, #ff6ec4, #7873f5, #4facfe);
      -webkit-background-clip: text;
      background-clip: text;
      -webkit-text-fill-color: transparent;
    }

    .main-subtitle {
      margin: 12px 0 0;
      font-size: 14px;
      opacity: 0.7;
    }
  `;
}
