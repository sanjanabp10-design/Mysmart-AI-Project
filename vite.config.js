import os from 'node:os'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

function getLanAddress() {
  const addresses = Object.entries(os.networkInterfaces())
    .flatMap(([name, networkAddresses]) =>
      (networkAddresses || [])
        .filter(address =>
          (address.family === 'IPv4' || address.family === 4) &&
          !address.internal
        )
        .map(address => ({ name, address: address.address }))
    )

  const isPrivateAddress = address =>
    /^10\./.test(address) ||
    /^192\.168\./.test(address) ||
    /^172\.(1[6-9]|2[0-9]|3[01])\./.test(address)
  const isWirelessInterface = name => /wi-?fi|wlan|wireless/i.test(name)

  addresses.sort((first, second) =>
    (Number(!isPrivateAddress(first.address)) * 2 +
      Number(!isWirelessInterface(first.name))) -
    (Number(!isPrivateAddress(second.address)) * 2 +
      Number(!isWirelessInterface(second.name)))
  )

  return addresses[0]?.address
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const lanAddress = getLanAddress()
  const publicAppUrl = env.VITE_PUBLIC_APP_URL ||
    process.env.VITE_PUBLIC_APP_URL ||
    (mode === 'development' && lanAddress
      ? `http://${lanAddress}:5173`
      : '')

  return {
    define: {
      'import.meta.env.VITE_PUBLIC_APP_URL': JSON.stringify(publicAppUrl)
    },
    plugins: [react()],
    server: {
      host: '0.0.0.0',
      port: 5173,
      strictPort: true,
      proxy: {
        '/api': {
          target: 'http://127.0.0.1:8000',
          changeOrigin: true
        }
      }
    }
  }
})
