# RekenRacers

Een browserapp om de tafels van 1 t/m 10 te oefenen en bij foutloze oefeningen fictieve auto's te verzamelen. De complete auto's zijn interactieve 3D-modellen in Three.js; de losse onderdelen zijn afbeeldingen. De elf uitvoeringen combineren vier sportieve basisvormen met unieke kleuren, velgen, striping, rallydetails, spoilers/wingdelen en remklauwen. Achterste knipperlichten werken apart van de voorlichten. Instellingen, voortgang, sessies en auto's worden in de lokale browseropslag bewaard.

## Lokaal starten

Open `index.html` rechtstreeks in een moderne browser. Je kunt ook een lokale server starten vanuit de projectmap, bijvoorbeeld:

```sh
python3 -m http.server 8000
```

Open daarna `http://localhost:8000`.

## Publiceren op GitHub Pages

1. Push `index.html`, `styles.css`, `app.js`, `vendor/`, `assets/models/model-data.js` en `assets/parts/` naar GitHub.
2. Kies in de repository-instellingen onder **Pages** de gewenste branch en map (bijvoorbeeld de root van `main`).
3. Open de door GitHub Pages getoonde URL.

De gebruikte paden zijn relatief, zodat de app in de repository-root en vanuit een GitHub Pages-projectpad werkt.

Three.js en de modellen zijn lokaal meegeleverd, zodat de app ook zonder internet en zonder buildstap werkt. Voor 3D-weergave is een browser met WebGL nodig. De auto's in de garage zijn met slepen te draaien en weerspiegelen op het draaiplateau; zonder garageachtergrond verschijnt een zachte schaduw. De knoppen bedienen de deuren, motorkap, lichten en knipperlichten. Bij wijzigingen aan `car-viewer.js` of de GLB-modellen bouw je de gebundelde viewer en modelgegevens opnieuw met `npm install` en `npm run build`.

### Bronnen van de 3D-modellen

De basisauto's zijn van [tevy](https://tevy.dev/) en beschikbaar onder [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/):

- [Klassieke coupé](https://tevy.dev/models/classic-coupe)
- [Muscle car](https://tevy.dev/models/muscle-car)
- [Rallyauto](https://tevy.dev/models/rally-car)
- [Sportwagen](https://tevy.dev/models/supercar)

De oorspronkelijke modellen zijn aangepast door kleuren en bediening toe te voegen. Three.js is MIT-gelicentieerd; de licentietekst staat in `vendor/THREE-LICENSE.txt`.

## Oefeningen en beloningen

- Een tafelrace bevat de tien factoren 1 t/m 10, op volgorde of willekeurig.
- Een gemengde oefening bevat tien willekeurige sommen uit de gekozen tafels. Goede antwoorden leveren auto-onderdelen op; tien goede antwoorden leveren een willekeurig gekozen auto op. Een gemengde oefening voltooit geen afzonderlijke tafel.
- Alleen 10 goede antwoorden in één tafelrace voltooien de tafel en belonen een willekeurig gekozen auto.
- De bedenktijd is instelbaar van 3 t/m 15 seconden en staat standaard op 7 seconden.
- De zichtbare afteller kan via **Instellingen** aan- en uitgezet worden en staat standaard uit. De bedenktijd blijft ook zonder zichtbare afteller actief.
- Na een antwoord verschijnt standaard direct de volgende som, met feedback op het vorige antwoord. Via **Instellingen** kun je kiezen om zelf op **Volgende** te drukken.
- De gekozen volgorde, laatst gekozen tafel en geselecteerde tafels voor een gemengde oefening worden in de browser onthouden.
- Instellingen, voortgang, beloningen en een lopende sessie kunnen afzonderlijk worden gewist via **Instellingen**.
