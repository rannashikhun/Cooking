import { registerRootComponent } from 'expo';
import { Platform } from 'react-native';
import App from './src/App';
import GoogleLoginPage from './src/GoogleLoginPage';

// The Windows app opens "?glogin=..." in the normal browser for Google sign-in.
const isGoogleLoginPage =
  Platform.OS === 'web' &&
  typeof window !== 'undefined' &&
  !!window.location &&
  new URLSearchParams(window.location.search).has('glogin');

registerRootComponent(isGoogleLoginPage ? GoogleLoginPage : App);
