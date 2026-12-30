import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'id.lumen.reader',
  appName: 'Lumen Reader',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    hostname: 'localhost',
  },
  android: {
    allowMixedContent: false,
  },
  plugins: {
    // Routes external HTTP(S) through Android's native stack. This keeps public OPDS
    // catalogues and dictionary endpoints working even when their servers omit CORS headers.
    CapacitorHttp: {
      enabled: true,
    },
  },
};

export default config;
