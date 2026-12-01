# Scout Calcio V1

Web app mobile-first per registrare dal vivo gli eventi significativi di una partita di calcio e ricavare KPI individuali e di squadra.

## Avvio rapido

### Metodo più semplice

Apri `index.html` con un browser moderno. Tutte le funzioni principali funzionano senza installazione e i dati restano salvati nel browser.

### Metodo consigliato (PWA/offline)

Dalla cartella del progetto esegui:

```bash
python3 -m http.server 8080
```

Poi apri `http://localhost:8080`. Da Chrome/Edge/Safari puoi aggiungere la pagina alla schermata Home. Dopo la prima apertura, l’app può funzionare offline.

## Flusso live

1. Configura nomi squadra, avversari e rosa da **Partita**.
2. Avvia il cronometro.
3. Tocca il giocatore.
4. Tocca l’evento.
5. Per recupero/intercetto/perdita scegli la zona (oppure salta).
6. Per il tiro scegli l’esito.
7. Se sbagli, usa **Annulla ultimo**: non compare una conferma.

## Eventi V1

- Recupero, intercetto, palla persa
- Duello vinto/perso
- Dribbling riuscito/fallito
- Passaggio chiave
- Cross riuscito/fallito
- Tiro: gol, parato, fuori, legno, respinto
- Fallo fatto/subito
- Cartellino giallo
- Parata
- Sostituzione
- Gol avversario

## Derivazioni automatiche

- `Intercetto` vale anche come recupero.
- `Dribbling fallito` vale anche come palla persa.
- `Tiro → gol` vale come tiro, tiro in porta e gol.
- `Tiro → parato` vale come tiro e tiro in porta.
- Un passaggio chiave nella stessa azione, entro 15 secondi dal gol, viene attribuito come assist.
- Un recupero/intercetto entro 12 secondi dal gol viene registrato come origine dell’azione pericolosa.
- Il punteggio corrente, il minuto, il tempo e l’ID azione sono salvati automaticamente.

## KPI

La sezione KPI mostra recuperi, recuperi alti, perdite, saldo possesso, duelli vinti, tiri, precisione, conversione, passaggi chiave e assist. Il filtro per giocatore aggiunge minuti e valori per 90 minuti.

## Dati e privacy

I dati vengono salvati solo nel `localStorage` del browser. Non sono inviati a server esterni. La sezione **Dati** permette di:

- esportare/importare un backup JSON completo;
- esportare gli eventi in CSV per Excel;
- azzerare la partita mantenendo i nomi della rosa.

## File

- `index.html` — interfaccia
- `styles.css` — layout responsive
- `engine.js` — calcolo KPI ed esportazione
- `app.js` — stato, cronometro e interazioni
- `manifest.json`, `sw.js` — installazione PWA/offline
