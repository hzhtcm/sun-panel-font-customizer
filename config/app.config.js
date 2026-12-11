export default {
  appJsonVersion: '1.1',
  author: 'hzhtcm',
  microAppId: 'hzhtcm-font-customizer',
  version: '1.1.0',
  entry: 'main.js',
  icon: 'icon.png',
  debug: false,

  appInfo: {
    appName: '$t:APP_NAME',
    description: '$t:APP_DESCRIPTION',
    networkDescription: '$t:NETWORK_DESCRIPTION',
  },

  locales: {
    'zh-CN': 'zh-CN.json',
    'en-US': 'en-US.json',
  },

  defaultLocale: 'zh-CN',

  permissions: [],

  networkDomains: [],

  dataNodes: {},
};
