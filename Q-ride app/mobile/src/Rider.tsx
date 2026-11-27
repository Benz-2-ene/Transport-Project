import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import * as Location from 'expo-location';
import { api, ApiError, C, estimateTrip, key, naira, PLACES } from './lib';

interface Quote { category: string; categoryName: string; tagline: string; fareMinor: number }
interface Ride { id: string; status: string; agreedFareMinor: number; tripPin?: string; quote: { categoryName: string } }
const DONE = ['settled', 'customer_cancelled', 'driver_cancelled', 'cancelled', 'no_driver_found', 'expired', 'payment_failed'];

export function Rider() {
  const [from, setFrom] = useState(PLACES[0]);
  const [to, setTo] = useState(PLACES[1]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [cat, setCat] = useState('jgo');
  const [pay, setPay] = useState<'cash' | 'wallet' | 'card'>('cash');
  const [ride, setRide] = useState<Ride | null>(null);
  const [busy, setBusy] = useState(false);
  const trip = estimateTrip(from, to);

  useEffect(() => {
    api<{ quotes: Quote[] }>('/api/v1/fare-estimate', { distanceKm: trip.km, durationMinutes: trip.minutes }).then(r => setQuotes(r.quotes)).catch(() => setQuotes([]));
  }, [from, to]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!ride || DONE.includes(ride.status)) return;
    const t = setInterval(() => api<{ ride: Ride }>(`/api/v1/rides/${ride.id}`).then(r => setRide(r.ride)).catch(() => undefined), 5000);
    return () => clearInterval(t);
  }, [ride?.id, ride?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  async function request() {
    setBusy(true);
    try {
      const r = await api<{ ride: Ride; payment?: { authorizationUrl: string } }>('/api/v1/rides', { pickup: from, destination: to, category: cat, paymentMethod: pay, distanceKm: trip.km, durationMinutes: trip.minutes }, key('ride'));
      setRide(r.ride);
      if (r.payment) await Linking.openURL(r.payment.authorizationUrl);
    } catch (e) { Alert.alert('Could not request', e instanceof ApiError ? e.message : 'Try again'); } finally { setBusy(false); }
  }

  async function act(path: string, body: unknown) {
    try { const r = await api<{ ride?: Ride; url?: string }>(path, body, key('a')); if (r.ride) setRide(r.ride); return r; }
    catch (e) { Alert.alert('Error', e instanceof ApiError ? e.message : 'Try again'); }
  }

  async function sos() {
    Alert.alert('Send SOS?', 'The J’Ride safety team will be alerted with your location.', [{ text: 'Cancel' }, { text: 'Send SOS', style: 'destructive', onPress: async () => {
      const perm = await Location.requestForegroundPermissionsAsync();
      const pos = perm.granted ? await Location.getCurrentPositionAsync({}) : null;
      await act('/api/v1/safety', { kind: 'sos', rideId: ride?.id, lat: pos?.coords.latitude, lng: pos?.coords.longitude });
      Alert.alert('SOS sent', 'If you are in danger, call 112 now.', [{ text: 'Call 112', onPress: () => Linking.openURL('tel:112') }, { text: 'OK' }]);
    } }]);
  }

  if (ride) return (
    <ScrollView contentContainerStyle={s.pad}>
      <Text style={s.eyebrow}>CURRENT TRIP</Text>
      <Text style={s.h1}>{ride.quote.categoryName} · {naira(ride.agreedFareMinor)}</Text>
      <Text style={s.status}>{ride.status.replace(/_/g, ' ')}</Text>
      {ride.tripPin && !DONE.includes(ride.status) && <Text style={s.muted}>Trip PIN: <Text style={s.pin}>{ride.tripPin}</Text></Text>}
      {!DONE.includes(ride.status) && <>
        <Btn label="Share trip" onPress={async () => { const r = await act(`/api/v1/rides/${ride.id}/share`, {}); if (r?.url) Share.share({ message: r.url }); }} outline />
        <Btn label="Cancel ride" onPress={() => act(`/api/v1/rides/${ride.id}/transition`, { action: 'cancel' })} outline />
        <Btn label="SOS" onPress={sos} danger />
      </>}
      {DONE.includes(ride.status) && <Btn label="Book another ride" onPress={() => setRide(null)} />}
    </ScrollView>
  );

  return (
    <ScrollView contentContainerStyle={s.pad}>
      <Text style={s.h1}>Where are you going?</Text>
      <Text style={s.eyebrow}>PICKUP</Text>
      <Chips items={PLACES} value={from.label} onPick={setFrom} />
      <Text style={s.eyebrow}>DESTINATION</Text>
      <Chips items={PLACES} value={to.label} onPick={setTo} />
      <Text style={s.muted}>{trip.km} km · about {trip.minutes} min</Text>
      {quotes.map(q => (
        <Pressable key={q.category} style={[s.tile, cat === q.category && s.tileOn]} onPress={() => setCat(q.category)} accessibilityRole="radio" accessibilityState={{ checked: cat === q.category }}>
          <View><Text style={s.tileTitle}>{q.categoryName}</Text><Text style={s.muted}>{q.tagline}</Text></View>
          <Text style={s.tileTitle}>{naira(q.fareMinor)}</Text>
        </Pressable>
      ))}
      <Text style={s.eyebrow}>PAYMENT</Text>
      <Chips items={[{ label: 'cash' }, { label: 'wallet' }, { label: 'card' }]} value={pay} onPick={p => setPay(p.label as typeof pay)} />
      <Btn label={busy ? '' : `Request ${quotes.find(q => q.category === cat)?.categoryName ?? 'ride'}`} onPress={request} busy={busy} />
    </ScrollView>
  );
}

function Chips<T extends { label: string }>({ items, value, onPick }: { items: T[]; value: string; onPick: (i: T) => void }) {
  return <View style={s.chips}>{items.map(i => <Pressable key={i.label} onPress={() => onPick(i)} style={[s.chip, value === i.label && s.chipOn]}><Text style={[s.chipText, value === i.label && { color: C.white }]}>{i.label}</Text></Pressable>)}</View>;
}

export function Btn({ label, onPress, outline, danger, busy }: { label: string; onPress: () => void; outline?: boolean; danger?: boolean; busy?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={busy} accessibilityRole="button" style={[s.btn, outline && s.btnOutline, danger && { backgroundColor: C.red }]}>
      {busy ? <ActivityIndicator color={C.white} /> : <Text style={[s.btnText, outline && { color: C.royal }]}>{label}</Text>}
    </Pressable>
  );
}

export const s = StyleSheet.create({
  pad: { padding: 20, paddingBottom: 60, gap: 10 },
  h1: { fontSize: 26, fontWeight: '700', color: C.ink },
  eyebrow: { fontSize: 11, letterSpacing: 1.4, color: C.muted, fontWeight: '700', marginTop: 8 },
  muted: { color: C.muted },
  status: { fontSize: 18, color: C.royal, fontWeight: '700', textTransform: 'capitalize' },
  pin: { fontSize: 24, fontWeight: '800', color: C.royal, letterSpacing: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: C.line, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 12, backgroundColor: C.white },
  chipOn: { backgroundColor: C.royal, borderColor: C.royal },
  chipText: { color: C.ink, fontWeight: '600', textTransform: 'capitalize' },
  tile: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: C.white, borderWidth: 1.5, borderColor: C.line, borderRadius: 12, padding: 14 },
  tileOn: { borderColor: C.royal, backgroundColor: '#EEF2FC' },
  tileTitle: { fontSize: 16, fontWeight: '700', color: C.ink },
  btn: { backgroundColor: C.royal, borderRadius: 14, padding: 16, alignItems: 'center', minHeight: 58, justifyContent: 'center', marginTop: 6 },
  btnOutline: { backgroundColor: C.white, borderWidth: 1.5, borderColor: C.line },
  btnText: { color: C.white, fontWeight: '700', fontSize: 17 },
});
