# Validazione del flusso live — Scout Calcio V1

## Regola di prova

Obiettivo: Cate deve poter registrare un evento ordinario in **2 tocchi** (giocatore + evento) e un evento con dettaglio in **massimo 3 tocchi**. Il pannello non deve bloccare la visione della partita.

## Sequenza simulata: 14:21–15:02

| Tempo | Azione osservata | Tocchi nell’app | Dati salvati/derivati | Esito UX |
|---|---|---:|---|---|
| 14:21 | #6 recupera a centrocampo | `#6 → Recupero → Centro` | recupero, zona, minuto, punteggio | 3 tocchi, accettabile |
| 14:24 | #8 supera un avversario | `#8 → Dribbling +` | dribbling riuscito | 2 tocchi, rapido |
| 14:29 | #11 effettua un cross riuscito | `#11 → Cross +` | cross riuscito | 2 tocchi, rapido |
| 14:31 | #9 tira fuori | `#9 → Tiro → Fuori` | tiro, esito, catena azione | 3 tocchi, accettabile |
| 14:48 | #4 commette fallo | `#4 → Fallo fatto` | fallo, minuto, punteggio | 2 tocchi, rapido |
| 14:52 | #4 viene ammonito | `#4 → Giallo` | cartellino, minuto | 2 tocchi, rapido |
| 15:02 | #6 intercetta in attacco | `#6 → Intercetto → Attacco` | intercetto **e recupero** senza doppio inserimento | 3 tocchi, accettabile |

Totale: **17 tocchi per 7 eventi**, media **2,43 tocchi/evento**.

## Seconda sequenza: azione da gol

| Tempo | Azione osservata | Tocchi |
|---|---|---:|
| 32:14 | #6 recupero alto | `#6 → Recupero → Attacco` = 3 |
| 32:18 | #10 passaggio chiave | `#10 → Passaggio chiave` = 2 |
| 32:21 | #9 segna | `#9 → Tiro → Gol` = 3 |

L’app collega gli eventi ravvicinati nella stessa catena: il gol vale anche come tiro e tiro in porta; il passaggio chiave immediatamente precedente diventa assist; il recupero alto può essere riconosciuto come origine dell’azione pericolosa.

## Correzioni progettuali emerse dalla prova

1. **Giocatore prima dell’evento**: riduce ambiguità e permette pulsanti evento molto grandi.
2. **Esiti già separati** per duelli, dribbling, cross e falli: niente finestre aggiuntive.
3. **Zona richiesta solo** per recupero, intercetto e palla persa; è facoltativa e può essere saltata.
4. **Tiro in pannello compatto** con cinque esiti: gol, parato/in porta, fuori, legno, respinto.
5. **Annulla sempre visibile**: un solo tocco, nessuna conferma.
6. **Punteggio automatico** quando si registra un gol; pulsante separato per il gol avversario.
7. **Catena automatica** su finestra temporale breve: nessun tocco aggiuntivo durante il live.
8. **Salvataggio locale immediato** dopo ogni evento per evitare perdita dati.

## Decisione V1

Il flusso è sostenibile per un singolo scout se vengono rilevati gli eventi significativi e non tutti i passaggi. La V1 implementa il percorso a 2–3 tocchi, le dipendenze automatiche, la timeline, i KPI essenziali e l’esportazione dei dati.