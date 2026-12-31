import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useStore } from './store';
import { font, radius } from './theme';
import { Button, Icon, IconButton, T, songs } from './ui';

export default function AddSheet({ bottom }) {
  const { c, adding, setAdding, playlists, newPlaylist, addTo } = useStore();
  const [name, setName] = useState('');
  const close = () => { setAdding(null); setName(''); };
  const make = () => { if (name.trim()) { newPlaylist(name, adding); close(); } };
  return <Modal visible={!!adding} transparent animationType="fade" onRequestClose={close}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: 'rgba(8,14,40,0.5)' }}>
      <Pressable accessibilityLabel="Close" onPress={close} style={{ flex: 1, alignSelf: 'stretch' }} />
      <View style={{ width: '100%', maxWidth: 520, maxHeight: '80%', backgroundColor: c.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingBottom: bottom + 20, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}><T kind="h2" size={22}>Add to a playlist</T><T color={c.mute} numberOfLines={1}>{adding?.title}</T></View>
          <IconButton label="Close" onPress={close}><Icon name="close" color={c.ink} /></IconButton>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <TextInput value={name} onChangeText={setName} onSubmitEditing={make} placeholder="New playlist name" placeholderTextColor={c.mute} accessibilityLabel="Name for the new playlist" maxLength={80}
            style={{ flex: 1, minWidth: 0, minHeight: 52, paddingHorizontal: 18, borderRadius: radius, borderWidth: 2, borderColor: c.line, backgroundColor: c.card, fontFamily: font.r, fontSize: 17, color: c.ink }} />
          <Button primary title="Create" onPress={make} />
        </View>
        <ScrollView keyboardShouldPersistTaps="handled">{playlists.map((p) => {
          const inIt = p.tracks.some((t) => t.key === adding?.key);
          return <Pressable key={p.id} accessibilityRole="button" disabled={inIt} onPress={() => { addTo(p.id, adding); close(); }} style={{ minHeight: 56, justifyContent: 'center' }}>
            <T kind="s" size={17} numberOfLines={1}>{p.name}</T><T size={14} color={c.mute}>{inIt ? 'Already in this playlist' : songs(p.tracks.length)}</T></Pressable>;
        })}</ScrollView>
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}
