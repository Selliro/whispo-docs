import { defineConfig } from 'vitepress'

export default defineConfig({
  title: 'Whispo Docs',
  description: 'Documentation for the Whispo Shopify theme.',
  cleanUrls: true,
  themeConfig: {
    outline: { level: [2, 3], label: 'On this page' },
    search: { provider: 'local' }
  }
})
