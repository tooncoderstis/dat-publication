import { defineConfig } from '@slidev/cli'

export default defineConfig({
  theme: 'none',
  title: 'Kecamatan Taba Penanjung Dalam Angka 2026',
  canvasWidth: 559.37,
  canvasHeight: 793.7,
  aspectRatio: 559.37 / 793.7,
  fonts: {
    sans: 'Calibri, Segoe UI, Arial, sans-serif',
    serif: 'Times New Roman, serif',
    mono: 'Consolas, monospace',
  },
  export: {
    timeout: 180000,
    withClicks: false,
    dark: false,
  },
})
