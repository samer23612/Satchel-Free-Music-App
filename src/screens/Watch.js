import { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useStore } from '../store';
import { droid } from '../theme';
import { Button, Icon, IconButton, T, VideoRow } from '../ui';
import VideoPlayer from '../VideoPlayer';

// The player stays in view above the list: YouTube's videos must be visible while they play.
export default function Watch({ start, list, back, inset, wide }) {
  const { c, watched, offline } = useStore();
  const [at, setAt] = useState(() => Math.max(0, list.findIndex((v) => v.id === start.id)));
  const [failed, setFailed] = useState(false);
  const { width, height } = useWindowDimensions();
  const v = list[at], next = list[at + 1];
  useEffect(() => { setFailed(false); watched(v); }, [v.id]);
  const side = wide && width > height;
  const w = side ? Math.min(width - 420, ((height - 180) * 16) / 9) : width, h = Math.max(200, Math.min((w * 9) / 16, height * 0.7));
  return <View style={{ flex: 1, backgroundColor: c.bg, flexDirection: side ? 'row' : 'column', paddingTop: inset.top }}>
    <View style={{ width: w }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10 }}><IconButton label="Back" onPress={back}><Icon name={droid ? 'backDroid' : 'backIos'} size={26} color={c.ink} /></IconButton><T kind="s" color={c.mute}>Playing from YouTube</T></View>
      <View style={{ width: w, height: h, backgroundColor: '#000' }}>
        {failed || offline ? <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 20 }}>
          <T kind="s" color="#FFFFFF" style={{ textAlign: 'center' }}>{offline ? 'Videos need an internet connection.' : "The owner of this video doesn't allow it to play here."}</T>
          {offline ? null : <Button title="Open in YouTube" onPress={() => Linking.openURL(`https://www.youtube.com/watch?v=${v.id}`)} />}</View>
          : <VideoPlayer id={v.id} title={v.title} onEnd={() => next && setAt(at + 1)} onFail={() => setFailed(true)} />}
      </View>
      <View style={{ paddingHorizontal: 20, paddingVertical: 14, gap: 2 }}><T kind="h2" size={20} numberOfLines={2} accessibilityRole="header">{v.title}</T><T color={c.mute}>{v.channel}</T></View>
    </View>
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: side ? 60 : 0, paddingBottom: inset.bottom + 24 }}>
      {list.length > 1 ? <T kind="h2" size={18}>More from this search</T> : null}
      {list.map((x, i) => (i === at ? null : <VideoRow key={x.id} video={x} onPress={() => setAt(i)} />))}
      <Pressable accessibilityRole="link" onPress={() => Linking.openURL('https://www.youtube.com/t/terms')} style={{ minHeight: 44, justifyContent: 'center' }}><T size={14} color={c.acc}>YouTube Terms of Service</T></Pressable>
    </ScrollView>
  </View>;
}
