// Executado APENAS no CI via workflow_dispatch (nunca rodar localmente nos 8 GB RAM)
const config = {
  testDir: './tests/e2e',
  timeout: 60_000,
  retries: 1,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3000',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium-mobile', use: { viewport: { width: 390, height: 844 } } },
    { name: 'chromium-desktop', use: { viewport: { width: 1280, height: 800 } } },
  ],
};

export default config;
