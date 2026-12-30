# Packliste

Gemeinsame Packliste mit drei Koffern (zwei Personen und Flugzeug), eigenen Vorlagen, Abgleich in Echtzeit und Offline-Betrieb. Läuft als Web-App auf dem Home-Bildschirm.

Die Personen heißen zuerst „Name 1“ und „Name 2“. Ändern: in der App ganz unten auf **Namen ändern**.

## Einrichten

1. **App online stellen:** Dieses Repository kopieren und unter Settings → Pages „Deploy from a branch“ mit `main` wählen.
2. **Datenbank:** Auf console.firebase.google.com ein Projekt anlegen und Firestore Database im Produktionsmodus erstellen.
3. **Zugangscode:** Unter Authentication „E-Mail/Passwort“ einschalten und einen Nutzer mit der E-Mail `wir@packliste.example` anlegen. Das Passwort ist euer Zugangscode (mindestens 12 Zeichen).
4. **Regeln:** Unter Firestore → Rules einfügen und veröffentlichen:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if request.auth != null
        && request.auth.token.email == 'wir@packliste.example';
    }
  }
}
```

5. **Verbinden:** In den Firebase-Projekteinstellungen eine Web-App hinzufügen und den Abschnitt `const firebaseConfig = {…}` in `config.js` einfügen. Diese Angaben sind öffentlich gedacht, den Schutz übernehmen Code und Regeln.
6. **Starten:** Seite öffnen, zum Home-Bildschirm hinzufügen, Code eingeben.

Persönliche Listen gehören nicht in dieses Repository, sie liegen nur in der Datenbank.
 .
