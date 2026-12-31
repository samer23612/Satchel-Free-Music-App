import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, TextInput, View } from 'react-native';
import { useAccount } from '../account';
import { SITE } from '../config';
import { useStore } from '../store';
import { droid, font, radius } from '../theme';
import { Button, Icon, IconButton, Problem, T } from '../ui';

function Field({ label, ...rest }) {
  const { c } = useStore();
  return <View style={{ gap: 6 }}><T kind="s" size={15}>{label}</T>
    <TextInput accessibilityLabel={label} autoCapitalize="none" autoCorrect={false} {...rest}
      style={{ minHeight: 52, paddingHorizontal: 18, borderRadius: radius, borderWidth: 2, borderColor: c.line, backgroundColor: c.card, fontFamily: font.r, fontSize: 17, color: c.ink }} /></View>;
}
function TextButton({ title, onPress }) {
  const { c } = useStore();
  return <Pressable accessibilityRole="button" onPress={onPress} style={{ minHeight: 44, justifyContent: 'center' }}><T kind="s" color={c.acc}>{title}</T></Pressable>;
}
const Wrong = ({ text }) => (text ? <T kind="s" accessibilityLiveRegion="assertive" accessibilityRole="alert">{text}</T> : null);

export function AccountForm({ asGuest }) {
  const { c } = useStore();
  const { signup, login, reset } = useAccount();
  const [mode, setMode] = useState('signup');
  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [code, setCode] = useState('');
  const [show, setShow] = useState(false), [wrong, setWrong] = useState(''), [busy, setBusy] = useState(false);
  const title = { signup: 'Create your account', login: 'Log in', reset: 'Reset your password' }[mode];
  const go = async () => {
    if (busy) return;
    setBusy(true); setWrong('');
    try { await { signup, login, reset }[mode]({ email, password, ...(mode === 'reset' ? { code } : null) }); } catch (e) { setWrong(e.message); setBusy(false); }
  };
  const to = (m) => { setMode(m); setWrong(''); };
  return <View style={{ gap: 18 }}>
    <T kind="h" size={34} accessibilityRole="header">{title}</T>
    {mode === 'signup' ? <T color={c.mute}>It's free. We keep your email, a scrambled password and the days you use the app. Song plays are counted, but not who played them.</T> : null}
    {mode === 'reset' ? <T color={c.mute}>Ask the person who runs this app for a reset code. It works for one day.</T> : null}
    <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" textContentType="username" maxLength={200} />
    {mode === 'reset' ? <Field label="Reset code" value={code} onChangeText={setCode} maxLength={20} /> : null}
    <View><Field label={mode === 'reset' ? 'New password' : 'Password'} value={password} onChangeText={setPassword} secureTextEntry={!show} onSubmitEditing={go} maxLength={200}
      autoComplete={mode === 'login' ? 'current-password' : 'new-password'} textContentType={mode === 'login' ? 'password' : 'newPassword'} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><T size={14} color={c.mute}>{mode === 'login' ? '' : 'At least 8 characters'}</T><TextButton title={show ? 'Hide password' : 'Show password'} onPress={() => setShow(!show)} /></View></View>
    <Wrong text={wrong} />
    <Button primary title={busy ? 'One moment' : { signup: 'Create account', login: 'Log in', reset: 'Save new password' }[mode]} disabled={busy} onPress={go} />
    <View>
      {mode === 'signup' ? <TextButton title="I already have an account" onPress={() => to('login')} /> : <TextButton title="Create a new account" onPress={() => to('signup')} />}
      {mode === 'login' ? <TextButton title="Forgot your password?" onPress={() => to('reset')} /> : null}
      <TextButton title="Privacy and terms" onPress={() => Linking.openURL(`${SITE}/privacy.html`)} />
      {asGuest ? <TextButton title="Continue as a guest" onPress={asGuest} /> : null}
    </View>
  </View>;
}

export default function Account({ back }) {
  const { c } = useStore();
  const { user, logout, remove } = useAccount();
  const [sure, setSure] = useState(false), [password, setPassword] = useState(''), [wrong, setWrong] = useState('');
  return <View style={{ gap: 22, maxWidth: 640 }}>
    <IconButton label="Back" onPress={back} size={44} style={{ marginLeft: -10 }}><Icon name={droid ? 'backDroid' : 'backIos'} size={26} color={c.ink} /></IconButton>
    {!user ? <AccountForm /> : <>
      <View><T kind="h" size={34} accessibilityRole="header">Account</T><T color={c.mute}>{user.email}</T></View>
      {user.owner ? <Owner /> : null}
      <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}><Button title="Log out" onPress={logout} />{!sure ? <Button title="Delete account" onPress={() => setSure(true)} /> : null}</View>
      {sure ? <View style={{ gap: 14 }}><T>This deletes your account for good. Songs, likes and playlists stay on this device.</T>
        <Field label="Your password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" />
        <Wrong text={wrong} />
        <View style={{ flexDirection: 'row', gap: 10 }}><Button title="Delete for good" onPress={() => remove(password).catch((e) => setWrong(e.message))} /><Button title="Keep account" onPress={() => { setSure(false); setPassword(''); setWrong(''); }} /></View></View> : null}
    </>}
  </View>;
}

function Owner() {
  const { c } = useStore();
  const { stats, resetCode } = useAccount();
  const [d, setD] = useState(null), [bad, setBad] = useState('');
  const [email, setEmail] = useState(''), [code, setCode] = useState(''), [wrong, setWrong] = useState('');
  const load = () => { setBad(''); stats().then(setD, (e) => setBad(e.message)); };
  useEffect(load, []);
  if (bad) return <Problem text={bad} retry={load} />;
  if (!d) return <ActivityIndicator color={c.acc} style={{ alignSelf: 'flex-start' }} />;
  const top = Math.max(...d.days.map((x) => x.n), 1), date = (s) => new Date(`${s}T12:00:00Z`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return <View style={{ gap: 18, borderTopWidth: 1, borderBottomWidth: 1, borderColor: c.line, paddingVertical: 20 }}>
    <T kind="h2" size={22} accessibilityRole="header">People using Satchel</T>
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}><T kind="h" size={48}>{d.accounts}</T><T color={c.mute}>{`${d.accounts === 1 ? 'account' : 'accounts'}, ${d.newWeek} new this week`}</T></View>
    <View>{[['Today', d.today], ['Last 7 days', d.week], ['Last 30 days', d.month]].map(([name, v]) => <View key={name} style={{ flexDirection: 'row', justifyContent: 'space-between', minHeight: 40, alignItems: 'center' }}>
      <T kind="s">{name}</T><T color={c.mute}>{`${v.users} logged in, ${v.guests} ${v.guests === 1 ? 'guest' : 'guests'}`}</T></View>)}</View>
    <View accessible accessibilityLabel={`People each day for 14 days: ${d.days.map((x) => `${date(x.day)} ${x.n}`).join(', ')}`} style={{ gap: 6 }}>
      <T kind="s" size={15}>{`People each day, most ${Math.max(...d.days.map((x) => x.n))}`}</T>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 90 }}>{d.days.map((x) => <View key={x.day} style={{ flex: 1, height: Math.max(3, (x.n / top) * 90), borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: x.n ? c.acc : c.line }} />)}</View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T size={13} color={c.mute}>{date(d.days[0].day)}</T><T size={13} color={c.mute}>{date(d.days[13].day)}</T></View>
    </View>
    <Most title="Most played, last 30 days" list={d.plays} none="No plays counted yet." />
    <Most title="Searches that found no free music" list={d.misses} none="None so far." />
    <T size={14} color={c.mute}>A guest is counted once per device. Days follow UTC time. Only you can see this.</T>
    <View style={{ gap: 12 }}><T kind="s">Someone forgot their password?</T>
      <Field label="Their email" value={email} onChangeText={(t) => { setEmail(t); setCode(''); }} keyboardType="email-address" />
      <Wrong text={wrong} />
      {code ? <T selectable>{`Send them this code: ${code}. It works once, for one day.`}</T> : null}
      <Button title="Make a reset code" onPress={() => { setWrong(''); resetCode(email).then((r) => setCode(r.code), (e) => setWrong(e.message)); }} style={{ alignSelf: 'flex-start' }} />
      <T size={14} color={c.mute}>Make sure it's really them first. The code lets them into the account.</T></View>
  </View>;
}

function Most({ title, list = [], none }) {
  const { c } = useStore();
  return <View style={{ gap: 4 }}><T kind="s">{title}</T>{list.length ? list.map((x) => <View key={x.text} style={{ flexDirection: 'row', gap: 12, minHeight: 32, alignItems: 'center' }}>
    <T color={c.mute} numberOfLines={1} style={{ flex: 1 }}>{x.text}</T><T kind="s">{x.n}</T></View>) : <T color={c.mute}>{none}</T>}</View>;
}
