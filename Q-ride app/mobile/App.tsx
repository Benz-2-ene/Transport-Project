import { useEffect, useState } from 'react';
import { Pressable, SafeAreaView, StatusBar, Text, View } from 'react-native';
import type { Session } from '@supabase/supabase-js';
import { C, supabase } from './src/lib';
import { SignIn } from './src/SignIn';
import { Rider } from './src/Rider';
import { Driver } from './src/Driver';

/** J'Ride native app: Rider and Driver modes share one sign-in; the server enforces which actions each account may take. */
export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [mode, setMode] = useState<'rider' | 'driver'>('rider');

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (!session) return <><StatusBar barStyle="light-content" /><SignIn /></>;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.sandMist }}>
      <StatusBar barStyle="light-content" />
      <View style={{ backgroundColor: C.navy, padding: 16, paddingTop: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ color: C.white, fontSize: 22, fontWeight: '800', letterSpacing: 1 }}>J<Text style={{ color: C.goldLight }}>’</Text>RIDE</Text>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {(['rider', 'driver'] as const).map(m => (
            <Pressable key={m} onPress={() => setMode(m)} style={{ paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, backgroundColor: mode === m ? C.goldLight : 'transparent' }}>
              <Text style={{ color: mode === m ? C.navy : C.white, fontWeight: '700', textTransform: 'capitalize' }}>{m}</Text>
            </Pressable>
          ))}
          <Pressable onPress={() => supabase.auth.signOut()} style={{ paddingVertical: 6, paddingHorizontal: 8 }}><Text style={{ color: C.sand }}>Sign out</Text></Pressable>
        </View>
      </View>
      {mode === 'rider' ? <Rider /> : <Driver />}
    </SafeAreaView>
  );
}
