# Automatiseren App Requirements

## Doel
Doel van deze web applicatie is om kinderen te leren automatiseren. Dit zijn voor nu tafels die een kind moet kennen en snel moet kunnen oplossen.

De volgende tafels moeten worden geoefend:

- Tafel van 1
- Tafel van 2
- Tafel van 3
- Tafel van 4
- Tafel van 5
- Tafel van 6
- Tafel van 7
- Tafel van 8
- Tafel van 9
- Tafel van 10

## Functionaliteiten

- Een som bestaat uit de geselecteerde tafel maal een tweede factor van 1 t/m 10.
  Voorbeeld: de tafel van 2 heeft sommen als `2x1`, `2x2`, ... `2x10`.
- De gebruiker kan één tafel selecteren om te oefenen.
- De gebruiker kan meerdere tafels door elkaar oefenen en kiest zelf welke tafels deel uitmaken van de oefening.
- Voor één tafel bevat een sessie maximaal 10 sommen.
- Voor een gemengde oefening bevat een sessie 10 sommen die willekeurig worden gekozen uit de geselecteerde tafels.
- Voor één tafel kan worden gekozen voor oplopende sommen (factor 1 t/m 10) of willekeurige sommen.
- Een numerieke invoer wordt gebruikt voor het antwoord.
- Het antwoord wordt ingediend met de Enter-toets of een antwoordknop.
- Na het indienen wordt het antwoord direct gecontroleerd.
- Na het antwoord wordt feedback getoond. Bij een goed antwoord wordt dit groen gemarkeerd. Bij een fout antwoord wordt dit rood gemarkeerd en wordt het juiste antwoord getoond.
- De gebruiker kan instellen of na een antwoord direct de volgende som verschijnt of dat een aparte knop `Volgende` nodig is. Standaard verschijnt direct de volgende som; de feedback blijft zichtbaar bij die som.
- De gebruiker heeft instelbare bedenktijd:
  - Bereik: 3 t/m 15 seconden.
  - Standaard: 7 seconden.
- Er wordt geen tijdsbalk getoond.
- Wanneer de bedenktijd verstreken is, telt het antwoord als fout.
- Bij een fout antwoord of time-out wordt geen automobielonderdeel verdiend.
- Ook bij een gemengde oefening levert elk goed antwoord een onderdeel op en leveren 10 goede antwoorden een auto op. Gemengde oefeningen voltooien geen afzonderlijke tafel.
- Een sessie bestaat uit 10 pogingen. Alleen goede antwoorden tellen mee voor de beloning.
- De gebruiker heeft in één sessie geen aparte poging om een fout beantwoorde som direct of aan het einde opnieuw te maken.
- Een tafel is pas voltooid wanneer alle 10 antwoorden goed zijn.
- Na een onvoltooide sessie begint de gebruiker opnieuw. Alle reeds verdiende onderdelen voor die auto worden dan gewist en opnieuw opgebouwd.
- Instellingen, voortgang, beloningen en verzamelde auto's worden opgeslagen in de persistent storage van de browser.

## Beloningssysteem

- Doel is om onderdelen van auto's te verzamelen.
- Elke auto bestaat uit 10 onderdelen.
- Na elk goed antwoord verschijnt één onderdeel van de auto.
- Pas na 10 goede antwoorden is een auto compleet.
- Wanneer alle antwoorden goed zijn, wordt de complete auto op een geanimeerde manier in elkaar gezet en weergegeven.
- Voorbeelden van onderdelen zijn wielen, motor, deuren, ramen, carrosserie en licht.
- Na voltooiing van een tafel wordt de bijbehorende auto toegevoegd aan de verzameling.

## Auto's

- Er zijn 17 fictieve, geïnspireerde autoontwerpen beschikbaar.
- Bij het voltooien van een tafel wordt willekeurig een van deze 17 auto's toegewezen.
- Ook na een foutloze gemengde oefening wordt willekeurig een auto toegewezen.
- Elke tafel heeft dus één eigen beloning, maar een al eerder gekozen auto kan opnieuw worden toegewezen.
- De fictieve merken en namen mogen niet gelijk zijn aan echte merk- of modelnamen.
- De volgende fictieve auto's kunnen worden verzameld:
  - Porsche 911
  - Maserati Quattroporte
  - Ferrari F40
  - Mercedes-Benz SLR
  - Lamborghini Aventador
  - Bugatti Veyron
  - McLaren P1
  - Aston Martin DB11
  - Koenigsegg Jesko
  - Pagani Huayra
  - Velora RS
  - Ionblade GT
  - Orion RS
  - Voltaro GT
  - Orion Azure
  - Voltaro R

## Technische Vereisten

- Verschillende instellingen en beloningen moeten kunnen worden opgeslagen in browser persistent storage.
- De volgende gegevens moeten afzonderlijk of in een totale reset worden verwijderd:
  - Instellingen
  - Beloningen en verzamelde auto's
  - Voortgang per tafel
  - Automobielonderdelen van lopende sessies
  - Alle opgeslagen gegevens in één reset
- Voortgang van de gebruiker moet worden opgeslagen en kunnen worden gereset.
- De webapplicatie moet worden gehost op GitHub Pages.
- Auto's moeten er visueel mooi uitzien (three.js?) en op het eind ronddraaien. Je kan ook op de deurek klikken om ze te openen. Motorkap openen, lichten en knipperlichten bedienen moet mogelijk zijn.
- Interacties zoals het openen van deuren, motorkap en het bedienen van lichten moeten soepel en visueel aantrekkelijk zijn.
- Project moet op Github pages draaien maar ook lokaal in een browser kunnen worden uitgevoerd.

