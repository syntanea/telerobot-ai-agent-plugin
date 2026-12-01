# TeleRobot AI Agent — połączenia telefoniczne dla Twojego asystenta AI

[English](./README.md) · **Polski**

<p align="center">
  <img src="assets/logo.png" alt="TeleRobot" width="128" height="128" />
</p>

**Daj Grok Botowi, Cursorowi, Claude’owi i innym asystentom AI prawdziwy polski telefon.**  
Ten plugin łączy Twojego agenta z [TeleRobotem](https://telerobot.pl) przez MCP: może wykonywać połączenia wychodzące, śledzić rozmowę na żywo i wrócić z jasnym wynikiem.

Dla **małych firm** i **użytku osobistego** w Polsce: potwierdzenie wizyty, dopytanie o przesyłkę, szybkie pytanie, follow-up z klientem — bez siedzenia samemu na linii.

| | |
|---|---|
| **Produkt** | [telerobot.pl](https://telerobot.pl) |
| **Live MCP** | `https://mcp.telerobot.pl/mcp` |
| **Id pluginu** | `telerobot-ai-agent` |
| **Akceptowalne użycie** | [telerobot.pl/acceptable-use](https://telerobot.pl/acceptable-use) |

---

## Po co to jest

Twój asystent już dobrze planuje i pisze. Słabo radzi sobie z **zadzwonieniem po polsku** i wróceniem z tym, co ustalono.

TeleRobot to wiodąca polska platforma głosu AI. To repozytorium to **otwarty plugin**, który podłącza tę możliwość do agentów mówiących MCP — na start **Grok Bot** i **Cursor**, a także Claude Desktop / Claude Code i każdy klient z remote MCP.

Ty dalej rozmawiasz z asystentem. TeleRobot prowadzi rozmowę głosową. Twój agent dostaje status, pytania w trakcie połączenia i uporządkowane podsumowanie na koniec.

---

## Dla kogo

**Mała firma**  
Salony, gabinety, rzemiosło, lokalne usługi — „zadzwoń do klienta i potwierdź jutro na 10”, „zapytaj, czy część dotarła”, „sprawdź, czy nadal przyjdą”.

**Użytek osobisty**  
Dentysta, kurier, sekretariat szkoły, znajomy, z którym coś ustalasz — kiedy wolisz, żeby asystent ogarnął telefon.

Nie do cold callingu, spamu ani masowego lead-genu. Zobacz [zasady akceptowalnego użycia](https://telerobot.pl/acceptable-use).

---

## Co potrafi Twój agent

Po podłączeniu pluginu:

1. **Sprawdza** numer (normalizacja + kontrola bezpieczeństwa) przed wybieraniem  
2. **Startuje** połączenie wychodzące z krótkim briefem (do kogo, po co, jak wygląda sukces) — także **dry run** bez dzwonienia  
3. **Śledzi rozmowę na żywo** — statusy i pytania od agenta głosowego, gdy potrzebuje Twojej decyzji  
4. **Odpowiada** na te pytania, żeby rozmówca nie wisiał w próżni  
5. **Dostaje wynik** — podsumowanie, szczegóły, zobowiązania, otwarte pytania — albo wcześniej prosi o rozłączenie  

Pod spodem to bot TeleRobot **AI Agent** (domyślnie polski głos) na prawdziwym numerze, sterowany przez narzędzia MCP Twojego asystenta.

---

## Szybki start (Grok Bot)

Zanim listing w marketplace będzie żywy, dodaj **własny remote MCP**:

1. Otwórz **Connect apps** → dodaj custom connector (Remote HTTPS)  
2. **Server URL:** `https://mcp.telerobot.pl/mcp`  
3. Nagłówki:
   - `Authorization`: `Bearer atok_…` (klucz API z panelu TeleRobot → AI Agent → klucze API)  
   - `X-Telerobot-Bot-Id`: UUID bota AI Agent  
4. Poproś np. *„Użyj TeleRobota i wypisz moje boty AI Agent”*, potem *„Dry-run połączenia do … z celem: …”*

Po akceptacji marketplace: zainstaluj **TeleRobot** / `telerobot-ai-agent` z Connect apps i ustaw te same dwie zmienne w ustawieniach pluginu.

---

## Inne asystenty (Cursor, Claude, …)

Ten sam remote MCP:

```json
{
  "mcpServers": {
    "telerobot-ai-agent": {
      "url": "https://mcp.telerobot.pl/mcp",
      "headers": {
        "Authorization": "Bearer atok_…",
        "X-Telerobot-Bot-Id": "uuid-of-ai-agent-bot"
      }
    }
  }
}
```

**Fallback stdio** (lokalny Node, Claude Desktop / offline):

```json
{
  "mcpServers": {
    "telerobot-ai-agent": {
      "command": "npx",
      "args": ["-y", "https://panel.telerobot.pl/mcp/ai-agent-mcp.tgz"],
      "env": {
        "TELEROBOT_API_KEY": "atok_…",
        "TELEROBOT_BOT_ID": "uuid-of-ai-agent-bot"
      }
    }
  }
}
```

REST (bez MCP): `https://api.telerobot.pl/functions/v1/agent-api` z tym samym Bearerem.

---

## Narzędzia MCP

| Narzędzie | Typ | Cel |
|---|---|---|
| `lookup_number` | odczyt | Normalizacja + firewall / geo |
| `list_bots` | odczyt | Lista Twoich botów AI Agent |
| `start_call` | zapis | Połączenie (lub `dry_run`) |
| `wait_for_event` | odczyt | Long-poll kolejnego zdarzenia |
| `answer_question` | zapis | Odpowiedź na pytanie agenta głosowego |
| `hangup_call` | zapis | Prośba o rozłączenie |
| `get_call` | odczyt | Status (+ wynik po zakończeniu) |
| `get_result` | odczyt | Sam wynik strukturalny |
| `list_calls` | odczyt | Ostatnie połączenia |

Dołączony skill: [`skills/place-outbound-call`](./skills/place-outbound-call/SKILL.md) — przebieg pracy dla agentów ładujących skille.

---

## Co jest w repozytorium

```text
.cursor-plugin/plugin.json   # manifest marketplace (Grok Bot / Cursor)
mcp.json                     # Streamable HTTP MCP + placeholdery ${VAR}
worker/                      # Cloudflare Worker (live: mcp.telerobot.pl)
src/index.mjs                # serwer MCP stdio (MIT)
skills/place-outbound-call/  # skill przebiegu połączenia
assets/logo.png
```

**Plugin jest darmowy i na licencji MIT.** Hostowane API głosu i panel TeleRobot to osobny produkt (konto + plan).

Dla deweloperów: [`SUBMISSION.md`](./SUBMISSION.md) (checklista marketplace), [`worker/README.md`](./worker/README.md) (deploy Workera MCP).

---

## Bezpieczeństwo

- Potwierdź numer i cel przed prawdziwym wybieraniem  
- Soft/hard blocki, geo, limity wydatków i współbieżności egzekwuje serwer  
- Na połączeniu jest ujawnienie AI / TeleRobota (otwarcie wymuszane po stronie serwera)  
- Przestrzegaj [akceptowalnego użycia](https://telerobot.pl/acceptable-use)

---

## Licencja

MIT — zobacz [`LICENSE`](./LICENSE).
