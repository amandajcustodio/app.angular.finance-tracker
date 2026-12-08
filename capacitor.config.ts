import type { CapacitorConfig } from '@capacitor/cli';

/**
 * O APK carrega o app publicado na Vercel (server.url). Assim:
 *  - app e API ficam no MESMO domínio → os cookies de sessão seguros funcionam sem CORS;
 *  - qualquer deploy novo na Vercel já chega ao APK, sem gerar outro APK.
 * Defina a URL de produção do frontend antes de rodar `npx cap sync android`.
 */
const APP_URL = process.env['CAP_SERVER_URL'] ?? 'https://SUBSTITUA-PELA-URL-DO-APP.vercel.app';

const config: CapacitorConfig = {
  appId: 'br.com.financeflow.app',
  appName: 'Finance Tracker',
  webDir: 'dist/financeflow/browser',
  server: {
    url: APP_URL,
    cleartext: false,
    androidScheme: 'https',
    allowNavigation: [new URL(APP_URL).host],
  },
  android: {
    allowMixedContent: false,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    PushNotifications: { presentationOptions: ['badge', 'sound', 'alert'] },
  },
};

export default config;
