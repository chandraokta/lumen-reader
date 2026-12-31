// Thin bridge to Capacitor's built-in SystemBars plugin (Android). In a regular browser every
// call is a no-op, so the same UI code powers both the PWA and the Android WebView shell.
import { registerPlugin } from '@capacitor/core';
import { isNativeApp } from './utils';

interface SystemBarsPlugin {
  show(options?: { bar?: '' | 'StatusBar' | 'NavigationBar' }): Promise<void>;
  hide(options?: { bar?: '' | 'StatusBar' | 'NavigationBar' }): Promise<void>;
  setStyle(options: { style: 'LIGHT' | 'DARK' | 'DEFAULT'; bar?: '' | 'StatusBar' | 'NavigationBar' }): Promise<void>;
}

const systemBars = registerPlugin<SystemBarsPlugin>('SystemBars');

/** Hide/show both system bars. Used while the reader's own chrome is hidden for distraction-free reading. */
export async function setSystemBarsHidden(hidden: boolean): Promise<void> {
  if (!isNativeApp()) return;
  try {
    if (hidden) await systemBars.hide({ bar: '' });
    else await systemBars.show({ bar: '' });
  } catch {
    // A WebView without the plugin (e.g. PWA in a browser) simply keeps the normal system bars.
  }
}

/** Tell Android whether the background behind system icons is dark (DARK => light icons). */
export async function setSystemBarsStyle(darkBackground: boolean): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await systemBars.setStyle({ style: darkBackground ? 'DARK' : 'LIGHT' });
  } catch {
    // Non-fatal; the page content and safe-area padding still work without icon tinting.
  }
}
