import AsyncStorage from '@react-native-async-storage/async-storage';
import { BricolageGrotesque_700Bold } from '@expo-google-fonts/bricolage-grotesque/700Bold';
import { BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque/800ExtraBold';
import { Figtree_400Regular } from '@expo-google-fonts/figtree/400Regular';
import { Figtree_600SemiBold } from '@expo-google-fonts/figtree/600SemiBold';
import { Figtree_700Bold } from '@expo-google-fonts/figtree/700Bold';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import Slider from '@react-native-community/slider';
import { BackHandler, Pressable, ScrollView, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AccountProvider, useAccount } from './src/account';
import Account, { AccountForm } from './src/screens/Account';
import Album from './src/screens/Album';
import Home from './src/screens/Home';
import Library from './src/screens/Library';
import Playlist from './src/screens/Playlist';
import Player from './src/screens/Player';
import Search from './src/screens/Search';
import Watch from './src/screens/Watch';
import Welcome from './src/screens/Welcome';
import { artId } from './src/shared';
import AddSheet from './src/AddSheet';
import { StoreProvider, useClock, useStore } from './src/store';
import { barHeight, droid, sideWidth, wide as isWide } from './src/theme';
import { Cover, Icon, IconButton, T, mmss } from './src/ui';

export default function App() {
  const [ok, failed] = useFonts({ BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold, Figtree_400Regular, Figtree_600SemiBold, Figtree_700Bold });
  if (!ok && !failed) return null;
  return <SafeAreaProvider><StoreProvider><AccountProvider><Shell /></AccountProvider></StoreProvider></SafeAreaProvider>;
}

// The website keeps itself on the device, so it opens with no connection.
if (Platform.OS === 'web' && 'serviceWorker' in navigator && !__DEV__) navigator.serviceWorker.register('/sw.js').catch(() => {});

const TABS = [['home', 'Home'], ['search', 'Search'], ['library', 'Library']];

function Shell() {
  const { ready, c, notice, now } = useStore();
  const wide = isWide(useWindowDimensions().width);
  const inset = useSafeAreaInsets();
  const [seen, setSeen] = useState(null);
  const { ready: known, user } = useAccount();
  const [guest, setGuest] = useState(null);
  const [tab, setTab] = useState('home');
  const [album, setAlbum] = useState(null);
  const [full, setFull] = useState(false);
  const [find, setFind] = useState('');
  useEffect(() => { AsyncStorage.getItem('satchel.guest').then((v) => setGuest(!!v), () => setGuest(false)); }, []);
  useEffect(() => { AsyncStorage.getItem('satchel.seen').then((v) => setSeen(!!v), () => setSeen(false)); }, []);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (full) setFull(false); else if (album) setAlbum(null); else if (tab !== 'home') setTab('home'); else return false;
      return true;
    });
    return () => sub.remove();
  }, [full, album, tab]);

  if (!ready || !known || seen === null || guest === null) return <View style={{ flex: 1, backgroundColor: c.bg }} />;
  if (!seen) return <><StatusBar style="light" /><Welcome inset={inset} start={() => { setSeen(true); AsyncStorage.setItem('satchel.seen', '1').catch(() => {}); }} /></>;
  if (!user && !guest) return <><StatusBar style="dark" /><ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24, paddingTop: inset.top + 24, paddingBottom: inset.bottom + 24, width: '100%', maxWidth: 500, alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
    <AccountForm asGuest={() => { setGuest(true); AsyncStorage.setItem('satchel.guest', '1').catch(() => {}); }} /></ScrollView></>;
  if (full && now) return <><StatusBar style="auto" /><Player inset={inset} close={() => setFull(false)} /><AddSheet bottom={inset.bottom} /></>;

  const Screen = { home: Home, search: Search, library: Library }[tab];
  const pad = wide ? { padding: 20, paddingHorizontal: 40, paddingTop: 36, paddingBottom: now ? 130 : 40, width: '100%', maxWidth: 1120 }
    : { padding: 20, paddingTop: inset.top + 14, paddingBottom: barHeight + inset.bottom + 40, width: '100%', maxWidth: 760, alignSelf: 'center' };
  const go = (id) => { setTab(id); setAlbum(null); };
  const edge = wide ? { marginLeft: sideWidth } : null;
  return <View style={{ flex: 1, backgroundColor: c.bg }}>
    <StatusBar style={c.dark ? 'light' : 'dark'} />
    {/* The tab stays mounted under an open album, so its place in the list is kept. */}
    <ScrollView key={tab} style={album ? { display: 'none' } : [{ flex: 1 }, edge]} contentContainerStyle={pad} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"><Screen open={setAlbum} find={find} setFind={setFind} search={(t) => { setFind(t); go('search'); }} /></ScrollView>
    {/* A video covers the screen, and the search it came from waits underneath. */}
    {album?.video ? <Watch key={album.video.id} start={album.video} list={album.list} back={() => setAlbum(null)} inset={inset} wide={wide} /> : album ? <ScrollView key={album.id || album.playlist || 'account'} style={[{ flex: 1 }, edge]} contentContainerStyle={pad}>{album.account ? <Account back={() => setAlbum(null)} /> : album.playlist ? <Playlist id={album.playlist} back={() => setAlbum(null)} /> : <Album album={album} back={() => setAlbum(null)} />}</ScrollView> : null}
    <AddSheet bottom={inset.bottom} />
    {album?.video ? null : wide ? <Desk tab={tab} go={go} openPlayer={() => setFull(true)} /> : null}
    {wide || album?.video ? null : <View style={[{ position: 'absolute', backgroundColor: c.card, borderColor: c.line },
      droid ? { left: 0, right: 0, bottom: 0, paddingBottom: inset.bottom, borderTopWidth: 1 }
        : { left: 12, right: 12, bottom: Math.max(inset.bottom - 12, 10), borderRadius: 30, borderWidth: 1, shadowColor: '#0A1232', shadowOpacity: 0.18, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } }]}>
      {notice ? <T kind="s" size={15} accessibilityLiveRegion="polite" style={{ paddingHorizontal: 18, paddingTop: 12 }}>{notice}</T> : null}
      {now ? <Mini openPlayer={() => setFull(true)} /> : null}
      <View style={{ flexDirection: 'row', padding: 6 }}>{TABS.map(([id, name]) => {
        const on = tab === id, color = on ? (droid ? c.ink : c.acc) : c.mute;
        return <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={name} onPress={() => go(id)} style={{ flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 2 }}>
          <View style={{ width: 64, height: droid ? 32 : 26, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: droid && on ? c.chip : 'transparent' }}><Icon name={id} color={color} /></View>
          <T kind="s" size={13} color={color}>{name}</T></Pressable>;
      })}</View>
    </View>}
  </View>;
}

function Mini({ openPlayer }) {
  const { c, now, toggle } = useStore();
  const { playing } = useClock();
  return <View style={{ flexDirection: 'row', alignItems: 'center', padding: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.line }}>
    <Pressable accessibilityRole="button" accessibilityLabel={`Open player, ${now.title}`} onPress={openPlayer} style={{ flex: 1, minWidth: 0, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Cover id={artId(now)} size={46} round={droid ? 10 : 18} />
      <View style={{ flex: 1, minWidth: 0 }}><T kind="s" numberOfLines={1}>{now.title}</T><T size={14} color={c.mute} numberOfLines={1}>{now.artist}</T></View>
    </Pressable>
    <IconButton label={playing ? 'Pause' : 'Play'} onPress={toggle}><Icon name={playing ? 'pause' : 'play'} size={28} color={c.ink} solid /></IconButton>
  </View>;
}

// Computer screens: navigation on the left and a full player bar along the bottom.
function Desk({ tab, go, openPlayer }) {
  const { c, notice, now, queue, toggle, skip, seek } = useStore();
  const k = useClock();
  const total = k.duration || now?.seconds || 1, last = queue.index >= queue.list.length - 1;
  return <>
    <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: sideWidth, backgroundColor: c.card, borderRightWidth: 1, borderColor: c.line, padding: 18, gap: 4 }}>
      <T kind="h" size={27} style={{ paddingHorizontal: 12, paddingTop: 14, paddingBottom: 20 }}>Satchel</T>
      {TABS.map(([id, name]) => <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: tab === id }} onPress={() => go(id)}
        style={{ minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 12, borderRadius: 14, backgroundColor: tab === id ? c.chip : 'transparent' }}>
        <Icon name={id} color={tab === id ? c.ink : c.mute} /><T kind="s" size={17} color={tab === id ? c.ink : c.mute}>{name}</T></Pressable>)}
      {notice ? <T kind="s" size={15} accessibilityLiveRegion="polite" style={{ padding: 12 }}>{notice}</T> : null}
    </View>
    {now ? <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 88, backgroundColor: c.card, borderTopWidth: 1, borderColor: c.line, flexDirection: 'row', alignItems: 'center', gap: 24, paddingHorizontal: 20 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Open player, ${now.title}`} onPress={openPlayer} style={{ width: 270, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Cover id={artId(now)} size={56} round={10} /><View style={{ flex: 1, minWidth: 0 }}><T kind="s" numberOfLines={1}>{now.title}</T><T size={14} color={c.mute} numberOfLines={1}>{now.artist}</T></View></Pressable>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <IconButton label="Previous song" onPress={() => skip(-1)}><Icon name="prev" size={26} color={c.ink} solid /></IconButton>
        <IconButton label={k.playing ? 'Pause' : 'Play'} size={52} onPress={toggle} style={{ borderRadius: 26, backgroundColor: c.acc }}><Icon name={k.playing ? 'pause' : 'play'} size={28} color={c.onAcc} solid /></IconButton>
        <IconButton label="Next song" disabled={last} onPress={() => skip(1)}><Icon name="next" size={26} color={last ? c.line : c.ink} solid /></IconButton>
      </View>
      <T size={14} color={c.mute}>{mmss(Math.min(k.time, total))}</T>
      <Slider accessibilityLabel="Position in song" style={{ flex: 1, height: 40 }} minimumValue={0} maximumValue={total} value={Math.min(k.time, total)} minimumTrackTintColor={c.acc} maximumTrackTintColor={c.mute} thumbTintColor={c.acc} onSlidingComplete={seek} />
      <T size={14} color={c.mute}>{mmss(total)}</T>
    </View> : null}
  </>;
}
