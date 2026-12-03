import type { Config } from 'tailwindcss';
export default {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: { extend: {
    colors: { classpulse: { canvas:'#111E22', surface:'#1B2C32', teal:'#43717B', tealDeep:'#386069', sand:'#C9C1B6', cream:'#DDD6CC', text:'#F3F5F4', muted:'#94A6AB', present:'#4E8A7E', absent:'#C26B63', late:'#C9A465', excused:'#6B8BA4' } },
    borderRadius: { card:'24px', row:'16px' },
    fontFamily: { sans:['Plus Jakarta Sans','Inter','Cairo','IBM Plex Sans Arabic','Noto Sans Arabic','system-ui','sans-serif'] },
  } },
  plugins: [],
} satisfies Config;
