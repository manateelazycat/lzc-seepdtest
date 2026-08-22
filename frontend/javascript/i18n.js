/**
 * i18n - 国际化支持
 * 自动检测浏览器语言，切换中英文界面
 * 使用 data-i18n 属性标记需要翻译的 HTML 元素
 * 使用 __('key') 函数翻译动态生成的文本
 */
(function () {
  'use strict';

  // 优先使用用户主动选择的语言，否则检测浏览器语言
  const browserLang = (navigator.language || navigator.userLanguage || 'en').startsWith('zh') ? 'zh' : 'en';
  let lang = browserLang;
  try {
    const savedLang = window.localStorage.getItem('librespeed-language');
    if (savedLang === 'zh' || savedLang === 'en') lang = savedLang;
  } catch (error) {
    // localStorage may be unavailable in private or restricted browsing modes
  }

  // 翻译字典
  const translations = {
    en: {
      'title': 'LibreSpeed - Free and Open Source Speedtest',
      'h1-title': 'Free and Open Source Speedtest.',
      'alt-select': 'select...',
      'current-server': 'current server',
      'searching-server': 'searching nearest server...',
      'privacy-warning': 'by clicking the start button you agree to our privacy policy',
      'choose-privacy': 'or choose your privacy options',
      'ping-label': 'Ping',
      'download-label': 'Download',
      'upload-label': 'Upload',
      'jitter-label': 'Jitter',
      'unit-ms': 'ms',
      'share-results': 'Share results',
      'alt-close': 'Close',
      'alt-results': 'Test results in graphical form',
      'copy-link': 'Copy link',
      // 隐私政策弹窗
      'privacy-title': 'Privacy Policy',
      'privacy-intro': 'This HTML5 speed test server is configured with telemetry enabled.',
      'privacy-what-header': 'What data we collect',
      'privacy-what-desc': 'At the end of the test, the following data is collected and stored:',
      'privacy-item-testid': 'Test ID',
      'privacy-item-time': 'Time of testing',
      'privacy-item-results': 'Test results (download and upload speed, ping and jitter)',
      'privacy-item-ip': 'IP address',
      'privacy-item-isp': 'ISP information',
      'privacy-item-location': 'Approximate location (inferred from IP address, not GPS)',
      'privacy-item-ua': 'User agent and browser locale',
      'privacy-item-log': 'Test log (contains no personal information)',
      'privacy-how-header': 'How we use the data',
      'privacy-how-desc': 'Data collected through this service is used to:',
      'privacy-how-item1': 'Allow sharing of test results (sharable image for forums, etc.)',
      'privacy-how-item2': 'To improve the service offered to you (for instance, to detect problems on our side)',
      'privacy-nodisclose': 'No personal information is disclosed to third parties.',
      'privacy-consent-header': 'Your consent',
      'privacy-consent-desc': 'By starting the test, you consent to the terms of this privacy policy.',
      'privacy-removal-header': 'Data removal',
      'privacy-removal-desc': 'If you want to have your information deleted, you need to provide either the ID of the test or your IP address. This is the only way to identify your data, without this information we won\'t be able to comply with your request.',
      'privacy-contact': 'Contact this email address for all deletion requests:',
      'privacy-developer': 'TO BE FILLED BY DEVELOPER',
      'close-privacy': 'Close',
      // 按钮状态（index.js 动态文字）
      'btn-loading': 'Loading...',
      'btn-start': 'Let\'s start',
      'btn-abort': 'Abort',
      'btn-restart': 'Restart',
      'copied': 'Copied!',
      'sponsor-prefix': 'Sponsor:',
      'connected-through': 'You are connected through:',
      'error-no-server': 'Can\'t reach any of the speedtest servers! But you\'re on this page. Something weird is going on with your network.',
      // 经典界面（index-classic.html）
      'selecting-server': 'Selecting a server...',
      'privacy-link': 'Privacy',
      'server-label': 'Server:',
      'test-id-prefix': 'Test ID:',
      'link-copied': 'Link copied',
      'try-modern': 'Try the modern design',
      'stability-test': 'Stability Test',
      'source-code': 'Source code',
      'hud-telemetry': 'TELEMETRY',
    },
    zh: {
      'title': 'LibreSpeed - 网速测试',
      'h1-title': '网速测试',
      'alt-select': '选择...',
      'current-server': '当前服务器',
      'searching-server': '正在搜索最近的服务器...',
      'privacy-warning': '点击开始按钮即表示您同意我们的隐私政策',
      'choose-privacy': '或选择您的隐私选项',
      'ping-label': '延迟',
      'download-label': '下载',
      'upload-label': '上传',
      'jitter-label': '抖动',
      'unit-ms': '毫秒',
      'share-results': '分享结果',
      'alt-close': '关闭',
      'alt-results': '测试结果的图形化展示',
      'copy-link': '复制链接',
      // 隐私政策弹窗
      'privacy-title': '隐私政策',
      'privacy-intro': '此 HTML5 测速服务器已启用遥测功能。',
      'privacy-what-header': '我们收集哪些数据',
      'privacy-what-desc': '测试结束时，将收集并存储以下数据：',
      'privacy-item-testid': '测试 ID',
      'privacy-item-time': '测试时间',
      'privacy-item-results': '测试结果（下载和上传速度、延迟和抖动）',
      'privacy-item-ip': 'IP 地址',
      'privacy-item-isp': 'ISP 信息',
      'privacy-item-location': '大致位置（从 IP 地址推断，非 GPS）',
      'privacy-item-ua': '用户代理和浏览器语言',
      'privacy-item-log': '测试日志（不含个人信息）',
      'privacy-how-header': '我们如何使用数据',
      'privacy-how-desc': '通过本服务收集的数据用于：',
      'privacy-how-item1': '允许分享测试结果（可分享的图片用于论坛等）',
      'privacy-how-item2': '改进为您提供的服务（例如，检测我们这边的问题）',
      'privacy-nodisclose': '不会向第三方披露任何个人信息。',
      'privacy-consent-header': '您的同意',
      'privacy-consent-desc': '开始测试即表示您同意本隐私政策的条款。',
      'privacy-removal-header': '数据删除',
      'privacy-removal-desc': '如果您希望删除您的信息，需要提供测试 ID 或您的 IP 地址。这是识别您数据的唯一方式，没有这些信息我们将无法满足您的请求。',
      'privacy-contact': '所有删除请求请联系此邮箱：',
      'privacy-developer': '待开发者填写',
      'close-privacy': '关闭',
      // 按钮状态（index.js 动态文字）
      'btn-loading': '加载中...',
      'btn-start': '开始测试',
      'btn-abort': '中止',
      'btn-restart': '重新测试',
      'copied': '已复制！',
      'sponsor-prefix': '赞助商：',
      'connected-through': '您当前的连接方式：',
      'error-no-server': '无法连接到任何测速服务器！但您已在此页面，您的网络可能存在问题。',
      // 经典界面（index-classic.html）
      'selecting-server': '正在选择服务器...',
      'privacy-link': '隐私',
      'server-label': '服务器：',
      'test-id-prefix': '测试 ID：',
      'link-copied': '链接已复制',
      'try-modern': '尝试现代设计',
      'stability-test': '稳定性测试',
      'source-code': '源代码',
      'hud-telemetry': '遥测',
    },
  };

  // 当前语言包
  let langPack = translations[lang] || translations.en;

  /**
   * 翻译函数 - 用于 JS 动态文本
   * @param {string} key 翻译键
   * @param {string} [fallback] 可选的回退文本
   * @returns {string} 翻译后的文本
   */
  window.__ = function (key, fallback) {
    return langPack[key] || fallback || key;
  };

  /**
   * 获取当前语言代码
   * @returns {string} 'zh' 或 'en'
   */
  window.__lang = function () {
    return lang;
  };

  /**
   * 切换界面语言并刷新当前页面文案
   * @param {string} nextLang - 'zh' 或 'en'
   */
  window.__setLang = function (nextLang) {
    if (nextLang !== 'zh' && nextLang !== 'en') return;
    lang = nextLang;
    langPack = translations[lang];
    try {
      window.localStorage.setItem('librespeed-language', lang);
    } catch (error) {
      // Continue without persistence if storage is unavailable
    }
    translateDOM();
  };

  /**
   * 替换已存在 DOM 元素的数据文本
   */
  function replaceDataText(element) {
    const key = element.getAttribute('data-i18n');
    if (!key) return;
    const translation = langPack[key];
    if (!translation) return;

    // 检查是否包含子元素（如 <a>、<br>），有则用 innerHTML，否则用 textContent
    const hasChildElements = element.children.length > 0;
    if (hasChildElements) {
      // 保留子元素结构，只替换纯文本节点
      let textNodes = [];
      const walk = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, null, false);
      while (walk.nextNode()) {
        textNodes.push(walk.currentNode);
      }
      if (textNodes.length > 0) {
        // 如果只有一个文本节点，直接替换
        if (textNodes.length === 1) {
          textNodes[0].textContent = translation;
        } else {
          // 多个文本节点：将所有文本节点内容合并替换为翻译文本
          // 但保留第一个节点设置文本，清空其他节点
          textNodes[0].textContent = translation;
          for (let i = 1; i < textNodes.length; i++) {
            textNodes[i].textContent = '';
          }
        }
      } else {
        element.textContent = translation;
      }
    } else {
      element.textContent = translation;
    }
  }

  // DOM 加载完成后扫描并翻译所有带 data-i18n 的元素
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', translateDOM);
  } else {
    translateDOM();
  }

  function translateDOM() {
    document.querySelectorAll('[data-i18n]').forEach(replaceDataText);

    // 处理 <title>
    const titleEl = document.querySelector('title');
    if (titleEl && titleEl.getAttribute('data-i18n')) {
      const key = titleEl.getAttribute('data-i18n');
      if (langPack[key]) {
        titleEl.textContent = langPack[key];
      }
    }

    // 处理 <html lang>
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';

    // 更新 logo 的语言切换提示
    const logoLanguageToggle = document.querySelector('#logo-language-toggle');
    if (logoLanguageToggle) {
      logoLanguageToggle.setAttribute('aria-label', lang === 'zh' ? '切换到英文' : 'Switch to Chinese');
      logoLanguageToggle.title = lang === 'zh' ? '切换到英文' : 'Switch to Chinese';
    }
  }

  function toggleLanguage() {
    window.__setLang(lang === 'zh' ? 'en' : 'zh');
  }

  function bindLogoLanguageToggle() {
    const logoLanguageToggle = document.querySelector('#logo-language-toggle');
    if (!logoLanguageToggle || logoLanguageToggle.dataset.languageBound === 'true') return;

    logoLanguageToggle.dataset.languageBound = 'true';
    logoLanguageToggle.addEventListener('click', toggleLanguage);
    logoLanguageToggle.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        toggleLanguage();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindLogoLanguageToggle);
  } else {
    bindLogoLanguageToggle();
  }

  // 导出以便在动态创建元素时使用
  window.__translateDOM = translateDOM;
})();
