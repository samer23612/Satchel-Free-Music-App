import { Platform } from 'react-native';
// Where accounts live. The website talks to itself; the phone app and the test page use this address.
export const SITE = 'https://satchel.samvr8489.workers.dev';
export const API = Platform.OS === 'web' && !__DEV__ ? '' : SITE;
