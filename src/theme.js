import { Platform } from 'react-native';
export const droid = Platform.OS === 'android';
export const light = { bg: '#F3F5FA', card: '#FFFFFF', ink: '#111A33', mute: '#566079', line: '#D8DEEB', acc: '#2447F0', onAcc: '#FFFFFF', chip: '#E1E7F6', dark: false };
export const dark = { bg: '#0F1630', card: '#1B2444', ink: '#F4F6FF', mute: '#A9B3D1', line: '#2F3A65', acc: '#FFC931', onAcc: '#111A33', chip: '#27325A', dark: true };
export const font = { h: 'BricolageGrotesque_800ExtraBold', h2: 'BricolageGrotesque_700Bold', r: 'Figtree_400Regular', s: 'Figtree_600SemiBold', b: 'Figtree_700Bold' };
export const radius = droid ? 16 : 28;
export const barHeight = droid ? 134 : 146;
export const wide = (w) => w >= 900;
export const sideWidth = 232;
