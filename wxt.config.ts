import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'AI Article Language Tutor',
    description: 'Вчи мову через діалоги за будь-якими статтями',
    permissions: ['sidePanel', 'activeTab', 'scripting', 'storage'],
    host_permissions: ['<all_urls>'],
    action: {
      default_title: 'Відкрити тренажер',
    },
  },
});
