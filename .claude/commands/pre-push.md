---
description: Paralelna revizija izmjena prije pusha — 4 agenta (RLS, i18n, perf, responsive)
allowed-tools: Agent, Bash(git:*), Read, Grep, Glob
---

Uradi **paralelnu reviziju** trenutnih izmjena prije pusha na `main`.

## Korak 1 — utvrdi opseg
Pokreni `git status --short` i `git diff --stat HEAD`. Ako je radno stablo čisto,
uzmi opseg `git diff --stat main@{u}..HEAD` (necommitovano vs. već commitovano).
Ako nema nikakvih izmjena, reci to i stani — ne pokreći agente uzalud.

## Korak 2 — pusti agente ODJEDNOM
U **jednoj poruci** pozovi sva četiri agenta (paralelno, ne jedan po jedan):
`rls-auditor`, `i18n-guard`, `perf-guard`, `responsive-dark`.

Svakom u promptu proslijedi **konkretan opseg** (listu izmijenjenih fajlova iz koraka 1),
da ne skeniraju cijeli repo. Preskoči agenta kojem opseg nije relevantan i **reci da si ga
preskočio i zašto** — npr. bez izmjena u `supabase/migrations/` i bez novih Supabase upita
nema potrebe za `rls-auditor`; bez CSS/JSX izmjena nema potrebe za `responsive-dark`.

## Korak 3 — objedini nalaze
Jedna tabela, poređana po ozbiljnosti, ne četiri odvojena izvještaja:

| Ozbiljnost | Agent | Fajl:linija | Problem | Ispravka |

Ukloni duplikate (isti fajl prijavljen od dva agenta). Odvojeno navedi nepotvrđene osumnjičene.

## Korak 4 — presuda
Zaključi jednim od tri:
- **SPREMNO ZA PUSH** — nema blokera
- **POPRAVITI PRIJE PUSHA** — izlistaj tačno šta, po redoslijedu
- **TRAŽI ODLUKU** — nalaz kod kojeg ispravka nije očigledna

Zatim podsjeti na fiksni redoslijed: `npm run check` → `npm run db:push` → `git push`.
Migracije uvijek IDU PRIJE frontenda.

**Ne popravljaj ništa sam u ovoj komandi** — ovo je revizija. Ispravke su zaseban, svjestan korak.
