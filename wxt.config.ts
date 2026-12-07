import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'AI Article Language Tutor',
    description: 'Вчи мову через діалоги за будь-якими статтями',
    permissions: ['sidePanel', 'activeTab', 'scripting'],
    action: {
      default_title: 'Відкрити тренажер',
    },
  },
});
