import { WebView } from 'react-native-webview';
import { SITE } from './config';
// The website's own page holds the player, so YouTube can see which app is showing the video.
export default function VideoPlayer({ id, onEnd, onFail }) {
  return <WebView key={id} source={{ uri: `${SITE}/watch.html?v=${encodeURIComponent(id)}` }} style={{ flex: 1, backgroundColor: '#000' }} allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false} allowsFullscreenVideo
    onMessage={(e) => { if (e.nativeEvent.data === 'ended') onEnd(); if (e.nativeEvent.data === 'failed') onFail(); }} />;
}
