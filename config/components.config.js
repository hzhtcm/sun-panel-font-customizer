import { FontCustomizer } from '../src/components/fontCustomizer.js';

export default {
  pages: {
    'font-customizer-main': {
      component: FontCustomizer,
      type: 'main',
      background: '#f5f7fb',
      backgroundDark: '#0f172a',
      headerTextColor: '#1f2937',
      headerTextColorDark: '#e5e7eb',
      width: 780,
      height: 680,
      showFullscreenBtn: true,
      resize: true,
      move: true,
    },
  },

  widgets: {},
};
