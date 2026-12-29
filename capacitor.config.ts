import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.muntasir.wildterrain4x4',
  appName: 'Wild Terrain 4x4',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  },
  android: {
    backgroundColor: '#0e1611',
    allowMixedContent: false
  }
};

export default config;
