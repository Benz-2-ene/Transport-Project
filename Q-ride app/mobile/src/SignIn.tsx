import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { C, supabase } from './lib';

/** Email OTP sign-in (PRD §8). The server assigns roles; the app never chooses one. */
export function SignIn() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  async function go() {
    setBusy(true); setMsg('');
    const { error } = sent
      ? await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' })
      : await supabase.auth.signInWithOtp({ email: email.trim() });
    setBusy(false);
    if (error) setMsg(error.message); else if (!sent) { setSent(true); setMsg('Enter the code we emailed you.'); }
  }

  return (
    <View style={s.wrap}>
      <Text style={s.brand}>J<Text style={{ color: C.goldLight }}>’</Text>RIDE</Text>
      <Text style={s.tag}>Move Smarter. Ride Better.</Text>
      <TextInput style={s.input} placeholder="you@example.com" placeholderTextColor={C.muted} autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} accessibilityLabel="Email" />
      {sent && <TextInput style={s.input} placeholder="Code" placeholderTextColor={C.muted} keyboardType="number-pad" value={code} onChangeText={setCode} accessibilityLabel="Verification code" />}
      <Pressable style={s.btn} onPress={go} disabled={busy || !email} accessibilityRole="button">
        {busy ? <ActivityIndicator color={C.white} /> : <Text style={s.btnText}>{sent ? 'Verify and continue' : 'Send code'}</Text>}
      </Pressable>
      {!!msg && <Text style={s.msg}>{msg}</Text>}
      <Text style={s.foot}>Built by MB-Connect Dev Team</Text>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: C.navy, padding: 24, justifyContent: 'center' },
  brand: { color: C.white, fontSize: 40, fontWeight: '800', letterSpacing: 2, textAlign: 'center' },
  tag: { color: C.sand, textAlign: 'center', marginBottom: 32 },
  input: { backgroundColor: C.white, borderRadius: 12, padding: 16, fontSize: 16, marginBottom: 12, color: C.ink },
  btn: { backgroundColor: C.royal, borderRadius: 12, padding: 16, alignItems: 'center', minHeight: 54, justifyContent: 'center' },
  btnText: { color: C.white, fontWeight: '700', fontSize: 16 },
  msg: { color: C.goldLight, marginTop: 12, textAlign: 'center' },
  foot: { color: '#8C9AB8', textAlign: 'center', marginTop: 40, fontSize: 12 },
});
