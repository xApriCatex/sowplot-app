// The privacy policy, inside the app, so it can be read without a connection.
import { Body, H2, Muted, Screen } from '@/components/ui';

export default function Privacy() {
  return (
    <Screen edges={['left', 'right', 'bottom']}>
      <H2>Sowplot collects no data</H2>
      <Body>Sowplot has no account, no sign-in, no adverts and no analytics, and needs no internet connection. The people who make it never see your garden.</Body>

      <H2>Where your garden is kept</H2>
      <Body>Your beds, what you planted in each square, the jobs you ticked, your own crops and your settings are saved in Sowplot&apos;s own storage on this phone. If your phone makes its own backup (for example iCloud Backup), that backup includes them, under your Apple account&apos;s privacy terms.</Body>

      <H2>When anything leaves the phone</H2>
      <Body>Sowplot itself sends your garden nowhere. It leaves the phone only in the phone&apos;s own backups, if you have them turned on, in a garden backup you choose to save, and in a plan you choose to print or share. Those go wherever you pick in the share or print sheet.</Body>

      <H2>Files Sowplot makes</H2>
      <Body>A garden backup holds your bed names and sizes, what is in each square with any variety names you typed, which jobs you ticked and when, your own crops and your frost dates. It is first written to a temporary file for the share sheet; Sowplot deletes it when sharing ends, or at the next start if the app was closed first.</Body>

      <H2>Buying Pro</H2>
      <Body>Sowplot Pro is bought through Apple. Apple handles the payment; Sowplot only learns whether this Apple account owns Pro, and remembers that in the phone&apos;s keychain and in a small file in Sowplot&apos;s own storage, so Pro works offline. To check, the app asks Apple&apos;s store whether this account owns Pro, and for its price, when it starts and when you come back to it. Nothing about your garden goes with that check.</Body>

      <H2>Ratings</H2>
      <Body>Now and then, after you have looked at a finished bed plan, Sowplot may ask Apple to show its standard rating prompt, and keeps a note on this phone that it asked. Apple handles any rating you give; Sowplot learns nothing about it.</Body>

      <H2>Permissions</H2>
      <Body>Sowplot asks for no permissions: no location, no photos, no notifications. Restoring uses the phone&apos;s own file picker, which shows Sowplot only the file you choose.</Body>

      <H2>Deleting your data</H2>
      <Body>Deleting a bed deletes what was planted in it. Deleting the app removes your garden and settings from this phone, except a small note in the phone&apos;s keychain saying whether this phone has Pro, which can stay until the phone is reset. Files you shared elsewhere, and your phone&apos;s own backups, are not touched.</Body>

      <Muted>Last updated 24 December 2026.</Muted>
    </Screen>
  );
}
