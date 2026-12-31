import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { radius } from '../theme';
import { T } from '../ui';

const ART = [
  ['#1F4BD8', ['#FFC931', 'M30 52a20 20 0 0 1 40 0z'], ['#101A45', 'M0 52h100v48H0z'], ['#8FB8FF', 'M0 66q12.5-8 25 0t25 0t25 0t25 0v6q-12.5 8-25 0t-25 0t-25 0t-25 0z']],
  ['#F2542D', ['#FFC931', 'M50 12a30 38 0 0 1 0 76a30 38 0 0 1 0-76z'], ['#FFF3D6', 'M50 12a12 38 0 0 1 0 76a12 38 0 0 1 0-76z'], ['#2A1533', 'M38 6h24v8H38zM38 86h24v8H38z']],
  ['#BFE3D0', ['#0F5C4A', 'M0 100V60L25 35L50 60V100z'], ['#E8604C', 'M50 100V60L75 35L100 60V100z'], ['#FFF3D6', 'M20 100V74h10v26zM70 100V74h10v26z']],
  ['#FFC931', ['#E0355E', 'M0 0h50a50 50 0 0 1-50 50z'], ['#E0355E', 'M100 100H50a50 50 0 0 1 50-50z'], ['#16213E', 'M34 50a16 16 0 1 0 32 0a16 16 0 1 0-32 0z']],
  ['#151B34', ['#FF6B9D', 'M0 74L100 34V48L0 88z'], ['#FFC931', 'M0 50L100 10V18L0 58z'], ['#8FD3FF', 'M60 78a11 11 0 1 0 22 0a11 11 0 1 0-22 0z']],
  ['#FF9EB5', ['#146B4B', 'M0 100C20 40 40 40 50 100z'], ['#0C3F33', 'M40 100C55 20 80 20 95 100z'], ['#FFF1C2', 'M16 28a11 11 0 1 0 22 0a11 11 0 1 0-22 0z']],
];
export default function Welcome({ start, inset }) {
  const { width, height } = useWindowDimensions();
  // Wide windows put the pictures beside the words. Tall ones put them on top, and take less room on short phones.
  const side = width > height && width >= 600;
  const cols = side ? 2 : 3, rows = side ? 3 : 2;
  const artW = side ? width / 2 : width, artH = side ? height : Math.min((width / 3) * 2, height * (height < 640 ? 0.28 : 0.45));
  return <View style={[StyleSheet.absoluteFill, { backgroundColor: '#2447F0', flexDirection: side ? 'row' : 'column' }]}>
    <View style={{ width: artW, height: artH, flexDirection: 'row', flexWrap: 'wrap', overflow: 'hidden' }}>{ART.map(([bg, ...shapes]) => <View key={bg} style={{ width: `${100 / cols}%`, height: artH / rows, backgroundColor: bg }}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice"><Rect width="100" height="100" fill={bg} />{shapes.map(([f, d]) => <Path key={d} d={d} fill={f} />)}</Svg></View>)}</View>
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: side ? 'center' : 'space-between', gap: 32, padding: side ? Math.max(24, width * 0.04) : 24, paddingBottom: inset.bottom + 24 }}>
      <View style={{ gap: 14, maxWidth: 520 }}>
        <T kind="b" size={17} color="#FFFFFF">Satchel</T>
        <T kind="h" size={side && width >= 1000 ? 60 : 44} color="#FFFFFF" style={{ lineHeight: side && width >= 1000 ? 62 : 47 }} accessibilityRole="header">Free music you can carry.</T>
        <T size={18} color="#FFFFFF" style={{ lineHeight: 25 }}>Nothing to pay. Download songs from independent artists, and watch famous singers on YouTube.</T>
        <T size={15} color="#FFFFFF" style={{ lineHeight: 21 }}>Satchel has no ads of its own. YouTube may show some in its videos.</T>
      </View>
      <Pressable accessibilityRole="button" onPress={start} style={{ minHeight: 58, maxWidth: 520, borderRadius: radius, backgroundColor: '#FFC931', alignItems: 'center', justifyContent: 'center' }}><T kind="b" size={18} color="#111A33">Start listening</T></Pressable>
    </ScrollView>
  </View>;
}
