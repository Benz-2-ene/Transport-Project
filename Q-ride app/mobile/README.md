# J'Ride mobile (Expo)

Native rider and driver app for Android and iOS. It uses the same J'Ride API and Supabase sign-in as the web apps.

```bash
cd mobile
cp .env.example .env      # set EXPO_PUBLIC_API_URL to your deployment + Supabase public values
npm install
npx expo start            # scan the QR code with Expo Go on your phone
```

- **Rider:** pick pickup and destination, see server-priced fares, request (cash / wallet / card), trip PIN, share trip, cancel, SOS.
- **Driver:** go online (real GPS, sent every 5 s), accept offers, navigate, enter the rider's PIN, complete the trip.

Store builds: `npx eas-cli@latest build --platform android|ios` (needs an Expo account).
