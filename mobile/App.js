import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, AppState, BackHandler, Image, Linking, Platform,
  Pressable, StyleSheet, Text, View,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as ScreenOrientation from 'expo-screen-orientation';
import * as NavigationBar from 'expo-navigation-bar';
import { WebView } from 'react-native-webview';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import { gameFrame, gameInsets } from './landscape';
import { home, route, callback, signInRequest, signInLink, signInResult } from './navigation';

// iOS captures a matching scheme in the active ASWebAuthenticationSession.
// Android requires a registered intent filter, which Expo Go cannot install.
const autoLogin = Platform.OS === 'ios' || Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;
const source = { uri: home };

function openBrowser(url) {
  if (route(url) === 'block') return;
  Linking.openURL(url).catch(() => Alert.alert('Could not open this link in your browser.'));
}

function allowNavigation(request) {
  // A subframe request is not a request to launch a browser on the phone.
  if (request.isTopFrame === false) return true;
  const action = route(request.url);
  if (action === 'browser') openBrowser(request.url);
  return action === 'game';
}

function GameRoom({ insets }) {
  const web = useRef(null);
  const setInsets = Object.entries(insets).map(([side, value]) =>
    `document.documentElement?.style.setProperty('--app-${side}', '${value}px');`
  ).join('') + 'true;';
  useEffect(() => { web.current?.injectJavaScript(setInsets); }, [setInsets]);
  const canGoBack = useRef(false);
  const authenticating = useRef(false);

  function onMessage({ nativeEvent }) {
    authenticate(signInRequest(nativeEvent.url, nativeEvent.data));
  }

  function onOpenWindow({ nativeEvent }) {
    const request = signInLink(nativeEvent.targetUrl);
    if (request && autoLogin) authenticate(request);
    else openBrowser(nativeEvent.targetUrl);
  }

  async function authenticate(request) {
    if (!request || authenticating.current || !autoLogin) return;
    authenticating.current = true;
    let code = null;
    try {
      const result = await WebBrowser.openAuthSessionAsync(request.url, callback);
      code = signInResult(result, request.state);
    } catch {
      // The game offers retry and manual sign-in on cancellation or failure.
    } finally {
      authenticating.current = false;
    }
    const detail = JSON.stringify({ state: request.state, code });
    web.current?.injectJavaScript(
      `if (location.origin + '/' === ${JSON.stringify(home)}) {
        window.dispatchEvent(new CustomEvent('game-room-auth', { detail: ${detail} }));
      } true;`
    );
  }
  const [phase, setPhase] = useState('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    NavigationBar.setVisibilityAsync('hidden').catch(() => {});
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!canGoBack.current || !web.current) return false;
      web.current.goBack();
      return true;
    });
    return () => {
      listener.remove();
      NavigationBar.setVisibilityAsync('visible').catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (phase !== 'loading') return;
    const timer = setTimeout(() => setPhase('offline'), 25000);
    return () => clearTimeout(timer);
  }, [phase]);

  const fail = () => setPhase('offline');
  const retry = () => {
    canGoBack.current = false;
    setAttempt(n => n + 1);
    setPhase('loading');
  };

  return (
    <View style={styles.screen}>
      <StatusBar hidden />
      {phase !== 'offline' && (
        <WebView
          key={attempt}
          ref={web}
          style={styles.screen}
          source={source}
          automaticallyAdjustContentInsets={false}
          contentInsetAdjustmentBehavior="never"
          applicationNameForUserAgent={autoLogin ? 'GameRoomMobile/3' : 'GameRoomMobile/1'}
          injectedJavaScriptBeforeContentLoaded={(autoLogin ? 'window.gameRoomAuth = 3;' : '') + setInsets}
          onMessage={autoLogin ? onMessage : undefined}
          originWhitelist={['*']}
          onShouldStartLoadWithRequest={allowNavigation}
          onOpenWindow={onOpenWindow}
          onNavigationStateChange={state => { canGoBack.current = state.canGoBack; }}
          onLoad={() => { web.current?.injectJavaScript(setInsets); setPhase('ready'); }}
          onError={fail}
          onHttpError={({ nativeEvent }) => {
            if (nativeEvent.url === home) fail();
          }}
          onContentProcessDidTerminate={fail}
          onRenderProcessGone={fail}
          allowsBackForwardNavigationGestures
          automaticallyAdjustContentInsets={false}
          contentInsetAdjustmentBehavior="never"
          bounces={false}
          overScrollMode="never"
          allowsInlineMediaPlayback
          mediaCapturePermissionGrantType="prompt"
          domStorageEnabled
          incognito={false}
          thirdPartyCookiesEnabled={false}
          allowFileAccess={false}
          mixedContentMode="never"
        />
      )}
      {phase !== 'ready' && (
        <View style={styles.cover}>
          <Image source={require('./assets/mark.png')} style={styles.mark} />
          <Text style={styles.brand}>THE GAME ROOM</Text>
          <Text style={styles.version}>MOBILE · {Constants.expoConfig?.version}</Text>
          {phase === 'loading' ? (
            <ActivityIndicator color="#ffdc92" accessibilityLabel="Opening the game room" />
          ) : (
            <>
              <Text style={styles.message}>Couldn’t reach the game room. Check your connection and try again.</Text>
              <Pressable accessibilityRole="button" onPress={retry} style={styles.button}>
                <Text style={styles.label}>Try again</Text>
              </Pressable>
              <Pressable accessibilityRole="link" onPress={() => openBrowser(home)} style={styles.link}>
                <Text style={styles.linkText}>Open in browser</Text>
              </Pressable>
            </>
          )}
        </View>
      )}
    </View>
  );
}

function lockLandscape() {
  ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE)
    .catch(error => console.warn('Using landscape layout fallback', error));
}

function LandscapeWindow() {
  const insets = useSafeAreaInsets();
  const [size, setSize] = useState(null);
  const portrait = size && size.height > size.width;

  useEffect(() => {
    lockLandscape();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') lockLandscape();
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    // Expo Go can finish activating the project after our first lock request.
    if (!portrait) return;
    const retry = setTimeout(lockLandscape, 800);
    return () => clearTimeout(retry);
  }, [portrait]);

  function measure({ nativeEvent: { layout: { width, height } } }) {
    if (width > 0 && height > 0) setSize({ width, height });
  }

  return (
    <View style={styles.screen} onLayout={measure}>
      {size && (
        <View style={[styles.frame, gameFrame(size.width, size.height)]}>
          <GameRoom insets={gameInsets(insets, portrait)} />
        </View>
      )}
    </View>
  );
}

export default function App() {
  return <SafeAreaProvider><LandscapeWindow /></SafeAreaProvider>;
}

const styles = StyleSheet.create({
  frame: { position: 'absolute', left: 0, top: 0 },
  screen: { flex: 1, backgroundColor: '#0e1424' },
  cover: {
    ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#0e1424', paddingHorizontal: 28,
  },
  version: { color: '#b7bfd4', fontSize: 12, marginBottom: 16, letterSpacing: 1 },
  mark: { width: 82, height: 82 },
  brand: { color: '#ffdc92', fontSize: 17, letterSpacing: 3, fontWeight: '800', marginVertical: 14 },
  message: { color: '#e1e5f2', textAlign: 'center', maxWidth: 290, lineHeight: 21, marginBottom: 14 },
  button: { paddingHorizontal: 32, paddingVertical: 13, borderRadius: 24, backgroundColor: '#ffdc92' },
  label: { fontWeight: '700', color: '#11182d' },
  link: { padding: 14 },
  linkText: { color: '#ffdc92' },
});
