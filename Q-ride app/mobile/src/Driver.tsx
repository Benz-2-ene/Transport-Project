import { useEffect, useState } from 'react';
import { Alert, Linking, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import * as Location from 'expo-location';
import { api, ApiError, C, key, naira } from './lib';
import { Btn, s } from './Rider';

interface Offer { id: string; category: string; pickup: string; destination: string; distanceKm: number; driverEarningsMinor: number; paymentMethod: string }
interface Ride { id: string; status: string; pickup: { label: string }; destination: { label: string }; agreedFareMinor: number }

const NEXT: Record<string, { action: string; label: string }> = {
  driver_accepted: { action: 'start_pickup', label: 'Start pickup' },
  driver_en_route: { action: 'arrive', label: 'I’ve arrived' },
  driver_arrived: { action: 'start_trip', label: 'Start trip' },
  trip_started: { action: 'complete', label: 'Complete trip' },
};

/** Minimal driver UI (PRD §16): large targets, real GPS while online, PIN before trip start. */
export function Driver() {
  const [online, setOnline] = useState(false);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [ride, setRide] = useState<Ride | null>(null);
  const [pin, setPin] = useState('');

  useEffect(() => {
    if (!online) return;
    let sub: Location.LocationSubscription | null = null;
    (async () => {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) { Alert.alert('Location needed', 'Enable location to receive ride requests.'); setOnline(false); return; }
      sub = await Location.watchPositionAsync({ accuracy: Location.Accuracy.High, timeInterval: 5000, distanceInterval: 10 }, p =>
        api('/api/v1/drivers/location', { lat: p.coords.latitude, lng: p.coords.longitude, heading: p.coords.heading, speed: p.coords.speed, accuracy: p.coords.accuracy }).catch(() => undefined));
    })();
    return () => { sub?.remove(); };
  }, [online]);

  useEffect(() => {
    if (!online || ride) return;
    const load = () => api<{ offers: Offer[] }>('/api/v1/dispatch').then(r => setOffers(r.offers)).catch(() => undefined);
    load();
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [online, ride]);

  async function act(rideId: string, action: string) {
    try {
      const r = await api<{ ride: Ride }>(`/api/v1/rides/${rideId}/transition`, { action, pin: action === 'start_trip' ? pin : undefined }, key(action));
      setRide(r.ride); setPin('');
    } catch (e) { Alert.alert('Error', e instanceof ApiError ? e.message : 'Try again'); }
  }

  const next = ride ? NEXT[ride.status] : undefined;
  return (
    <ScrollView contentContainerStyle={s.pad}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={s.h1}>{online ? 'You’re online' : 'You’re offline'}</Text>
        <Switch value={online} onValueChange={setOnline} trackColor={{ true: C.green }} accessibilityLabel="Online" />
      </View>
      {ride ? <>
        <Text style={s.eyebrow}>ACTIVE TRIP · {ride.status.replace(/_/g, ' ').toUpperCase()}</Text>
        <Text style={s.h1}>{ride.pickup.label} → {ride.destination.label}</Text>
        <Text style={s.muted}>Fare {naira(ride.agreedFareMinor)}</Text>
        <Btn label="Navigate" outline onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(ride.status === 'trip_started' ? ride.destination.label : ride.pickup.label)}`)} />
        {next?.action === 'start_trip' && <TextInput style={{ borderWidth: 2, borderColor: C.line, borderRadius: 12, padding: 14, fontSize: 22, textAlign: 'center', letterSpacing: 6 }} keyboardType="number-pad" maxLength={4} placeholder="Rider PIN" value={pin} onChangeText={setPin} accessibilityLabel="Rider trip PIN" />}
        {next && <Btn label={next.label} onPress={() => act(ride.id, next.action)} />}
        {!next && <Btn label="Back to requests" onPress={() => setRide(null)} />}
      </> : online ? (offers.length ? offers.slice(0, 1).map(o => (
        <View key={o.id} style={{ gap: 8 }}>
          <Text style={s.eyebrow}>NEW REQUEST · {o.category}</Text>
          <Text style={{ fontSize: 40, fontWeight: '800', color: C.navy }}>{naira(o.driverEarningsMinor)}</Text>
          <Text style={s.tileTitle}>{o.pickup} → {o.destination}</Text>
          <Text style={s.muted}>{o.distanceKm} km · {o.paymentMethod}</Text>
          <Btn label="Accept" onPress={() => act(o.id, 'accept')} />
          <Btn label="Decline" outline onPress={() => setOffers(x => x.slice(1))} />
        </View>
      )) : <Text style={s.muted}>Looking for riders nearby…</Text>) : <Text style={s.muted}>Go online to receive requests.</Text>}
    </ScrollView>
  );
}
