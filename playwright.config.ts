import { defineConfig, devices } from '@playwright/test'

// Adegan 3D di Chromium memakai GPU. Uji lain memakai jalur ringan supaya hasilnya sama di semua peramban.
const gpu = { launchOptions: { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } }
const light = { contextOptions: { reducedMotion: 'reduce' as const } }

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  workers: 4,
  reporter: [['list']],
  use: { trace: 'retain-on-failure' },
  webServer: { command: 'node tests/peladen.ts', port: 4835, reuseExistingServer: false },
  projects: [
    { name: 'unit', testDir: 'tests/unit' },
    { name: 'bangun', testMatch: 'bangun.setup.ts' },
    { name: 'chromium', testDir: 'tests/e2e', testIgnore: '3d.spec.ts', dependencies: ['bangun'], use: { ...devices['Desktop Chrome'], ...light } },
    { name: 'firefox', testDir: 'tests/e2e', testIgnore: ['3d.spec.ts', 'berkas.spec.ts'], dependencies: ['bangun'], use: { ...devices['Desktop Firefox'], ...light } },
    { name: 'webkit', testDir: 'tests/e2e', testIgnore: ['3d.spec.ts', 'berkas.spec.ts'], dependencies: ['bangun'], use: { ...devices['Desktop Safari'], ...light } },
    { name: '3d', testDir: 'tests/e2e', testMatch: '3d.spec.ts', workers: 2, dependencies: ['bangun'], use: { ...devices['Desktop Chrome'], ...gpu } },
  ],
})
