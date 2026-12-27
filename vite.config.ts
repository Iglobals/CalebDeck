import { defineConfig, loadEnv } from 'vite'
import path from 'path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    define: {
      'import.meta.env.VITE_ICA_CLIENT_ID': JSON.stringify(env.ICA_CLIENT_ID || ''),
    },
    plugins: [
      // The React and Tailwind plugins are both required for Make, even if
      // Tailwind is not being actively used â€“ do not remove them
      react(),
      tailwindcss(),
    ],
    resolve: {
      alias: {
        // Alias @ to the src directory
        '@': path.resolve(__dirname, './src'),
      },
    },
  
    // File types to support raw imports. Never add .css, .tsx, or .ts files to this.
    assetsInclude: ['**/*.svg', '**/*.csv'],
  
    server: {
      port: 3000,
      strictPort: false,
      proxy: {
        '/api': {
          target: 'https://calebdeck.com',
          changeOrigin: true,
        }
      }
    },
  
    build: {
      target: 'esnext',
      minify: 'esbuild',
      rollupOptions: {
        input: { main: path.resolve(__dirname, 'index.html'), admin: path.resolve(__dirname, 'admin.html') },
        output: {
          manualChunks: {
            'react-vendor': ['react', 'react-dom', 'react-router'],
            'firebase-vendor': ['firebase/app', 'firebase/auth', 'firebase/firestore'],
            'ui-vendor': ['lucide-react', '@radix-ui/react-dialog', '@radix-ui/react-popover', 'framer-motion']
          }
        }
      }
    }
  }
})
