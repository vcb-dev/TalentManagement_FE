import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

/**
 * Đọc file Word (.docx → trình soạn thảo tài liệu hành chính) — chunk riêng để chỉ nạp khi mở file
 * Word để sửa (import động), không dồn vào `vendor-misc` nạp ngay từ đầu.
 */
const MAMMOTH_MODULES =
  /node_modules\/(mammoth|lop|duck|option|underscore|dingbat-to-unicode|@xmldom\/xmldom)\//

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiTarget = (env.VITE_API_URL || 'http://127.0.0.1:3003').replace(/\/$/, '')

  return {
    plugins: [
      tanstackRouter({
        target: 'react',
        autoCodeSplitting: true,
        routesDirectory: './src/app/routes',
        generatedRouteTree: './src/app/routeTree.gen.ts',
      }),
      react(),
      tailwindcss(),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return

            // React core (trước đây rơi vào vendor-misc — chiếm phần lớn dung lượng)
            if (
              id.includes('node_modules/react-dom') ||
              id.includes('node_modules/react/') ||
              id.includes('node_modules/scheduler')
            ) {
              return 'vendor-react'
            }

            if (id.includes('node_modules/xlsx')) {
              return 'vendor-xlsx'
            }

            if (id.includes('node_modules/exceljs')) {
              return 'vendor-exceljs'
            }

            if (id.includes('node_modules/@tanstack/')) {
              return 'vendor-tanstack'
            }

            if (id.includes('node_modules/recharts')) {
              return 'vendor-charts'
            }

            if (id.includes('node_modules/@radix-ui/')) {
              return 'vendor-radix'
            }

            if (id.includes('node_modules/lucide-react')) {
              return 'vendor-icons'
            }

            if (
              id.includes('node_modules/@tiptap/') ||
              id.includes('node_modules/prosemirror-') ||
              id.includes('node_modules/orderedmap') ||
              id.includes('node_modules/rope-sequence') ||
              id.includes('node_modules/w3c-keyname')
            ) {
              return 'vendor-editor'
            }

            if (
              id.includes('node_modules/framer-motion') ||
              id.includes('node_modules/motion-dom') ||
              id.includes('node_modules/motion-utils')
            ) {
              return 'vendor-motion'
            }

            // Bộ đọc file .doc đời cũ — cũng chỉ nạp khi mở file Word.
            if (/node_modules\/(@file-viewer\/doc|dompurify)\//.test(id)) {
              return 'vendor-msdoc'
            }

            if (MAMMOTH_MODULES.test(id)) {
              return 'vendor-mammoth'
            }

            if (
              id.includes('node_modules/docx') ||
              id.includes('node_modules/jszip') ||
              id.includes('node_modules/pako') ||
              id.includes('node_modules/xml')
            ) {
              return 'vendor-docx'
            }

            if (id.includes('node_modules/canvas-confetti')) {
              return 'vendor-effects'
            }

            if (id.includes('node_modules/zod')) {
              return 'vendor-zod'
            }

            if (
              id.includes('node_modules/react-hook-form') ||
              id.includes('node_modules/@hookform/resolvers')
            ) {
              return 'vendor-forms'
            }

            if (id.includes('node_modules/xstate') || id.includes('node_modules/@xstate/')) {
              return 'vendor-xstate'
            }

            if (
              id.includes('node_modules/date-fns') ||
              id.includes('node_modules/react-day-picker')
            ) {
              return 'vendor-dates'
            }

            if (
              id.includes('node_modules/axios') ||
              id.includes('node_modules/zustand') ||
              id.includes('node_modules/sonner') ||
              id.includes('node_modules/clsx') ||
              id.includes('node_modules/class-variance-authority') ||
              id.includes('node_modules/tailwind-merge')
            ) {
              return 'vendor-client-core'
            }

            return 'vendor-misc'
          },
        },
      },
    },
    server: {
      port: 5173,
      // Ngrok: *.ngrok-free.dev / *.ngrok-free.app (miễn phí); *.ngrok.io
      allowedHosts: ['.ngrok-free.dev', '.ngrok-free.app', '.ngrok.io'],
      proxy: {
        '/uploads': { target: apiTarget, changeOrigin: true },
        '/company-landing': { target: apiTarget, changeOrigin: true },
      },
    },
  }
})
