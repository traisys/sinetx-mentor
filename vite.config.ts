import { defineConfig, type UserConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

const root = __dirname;

// The main-process bundle. A single entry keeps it self-contained.
const electronAppConfig: UserConfig = {
  build: {
    outDir: 'dist-electron',
    emptyOutDir: true,
    target: 'node20',
    ssr: true,
    rollupOptions: {
      input: {
        main: resolve(root, 'src/main/index.ts')
      },
      output: {
        format: 'cjs',
        entryFileNames: '[name]/index.cjs'
      }
    }
  }
};

// The preload bundle is built separately and from a single entry so every
// shared module is inlined. A sandboxed preload can only require('electron'),
// so a shared chunk (e.g. ../assets/ipcChannels-*.cjs) would fail to load.
const electronPreloadConfig: UserConfig = {
  build: {
    outDir: 'dist-electron/preload',
    emptyOutDir: true,
    target: 'node20',
    ssr: true,
    rollupOptions: {
      input: resolve(root, 'src/preload/index.ts'),
      output: {
        format: 'cjs',
        entryFileNames: 'index.cjs'
      }
    }
  }
};

// Bundles the main-process modules individually so the runtime smoke test can
// require them directly inside a real Electron process.
const electronTestConfig: UserConfig = {
  build: {
    outDir: 'dist-electron-test',
    emptyOutDir: true,
    target: 'node20',
    ssr: true,
    rollupOptions: {
      input: {
        database: resolve(root, 'src/main/database.ts'),
        systemInfo: resolve(root, 'src/main/systemInfo.ts'),
        powershell: resolve(root, 'src/main/powershell.ts'),
        report: resolve(root, 'src/shared/report.ts')
      },
      output: {
        format: 'cjs',
        entryFileNames: '[name].cjs'
      }
    }
  }
};

/**
 * Build modes:
 *  - default: React renderer into dist/ (relative base so file:// works)
 *  - 'electron': main bundle into dist-electron/main as CommonJS
 *  - 'electron-preload': self-contained preload into dist-electron/preload
 *  - 'electron-test': individual main-process modules for the smoke test
 */
export default defineConfig(({ mode }): UserConfig => {
  if (mode === 'electron') return electronAppConfig;
  if (mode === 'electron-preload') return electronPreloadConfig;
  if (mode === 'electron-test') return electronTestConfig;

  return {
    plugins: [react()],
    base: './',
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      rollupOptions: {
        input: resolve(root, 'index.html'),
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('@mui/icons-material')) return 'vendor-mui-icons';
              return 'vendor';
            }
            return undefined;
          }
        }
      }
    },
    server: {
      port: 5173,
      strictPort: true
    }
  };
});
