# LIVISI Smart Home

LIVISI SHC (früher RWE/innogy): Thermostate, Steckdosen, Rollläden, Sensoren

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **LIVISI Smart Home** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Reiter **Konfiguration** und tragen Sie ein:

- **SHC-Adresse**: die IP-Adresse Ihres LIVISI Smart Home Controllers (vergeben Sie ihm im Router eine feste Adresse).
- **SHC-Passwort**: das lokale Passwort des Controllers.

Speichern Sie: Die Integration meldet sich **direkt in Ihrem Heimnetz** am SHC an (Port 8080, keine LIVISI-Cloud, kein Konto) und zeigt ihren Status. Die Schaltfläche **Verbindung testen und Geräte aktualisieren** prüft die Verbindung und zählt die Geräte.

## Verwendung

Steckdosen, Schalter, Thermostate (Zieltemperatur, Temperatur, Luftfeuchtigkeit), Fenster-/Türsensoren, Rollläden und Wandsender erscheinen im Reiter **Erkennung**. Fügen Sie sie Ihren Dashboards und Szenen hinzu. Änderungen am SHC oder am Gerät werden über den Ereignisstrom des SHC in Echtzeit an Gladys übermittelt; bricht die Verbindung ab, verbindet sich die Integration selbst neu.

Unterstützte Eigenschaften: Ein/Aus, Zieltemperatur, Temperatur, Luftfeuchtigkeit, geöffnet/geschlossen, Rollladenposition, Tastendrücke an Wandsendern. Geräte ohne eine dieser Eigenschaften (der SHC selbst) werden ignoriert.

## Szenen und Dashboards

**Auslöser**

- _Fenster oder Tür geöffnet/geschlossen_: Ein Fenster-/Türsensor wechselt den Zustand.
- _Gerät verloren oder gefunden_: Ein Gerät ist nicht mehr oder wieder erreichbar.
- _Wandtaster gedrückt_: Eine Taste eines Wandsenders wird gedrückt (kurz oder lang).

**Aktionen**

- _Thermostat-Temperatur einstellen_ (Ausgabe `applied`).
- _Rollladenposition einstellen_, 0 bis 100 % (Ausgabe `applied`).
- _SHC-Geräte aktualisieren_ (Ausgabe `devices`).

**Widget**: _SHC-Status_ zeigt die Verbindung, die Geräteanzahl, die nicht erreichbaren Geräte, eine Live-Temperatur und eine Schaltfläche zum Aktualisieren.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-livisi-smart-home/issues).
