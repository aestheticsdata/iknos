# Iknos — refonte UI, thème D (Signal × Instrument)

Handoff pour Claude Code. Objectif : refaire l'UI d'Iknos avec ce thème : sombre uniquement (le thème clair est supprimé), très lisible, dataviz sobre dans l'esprit D3, sans aucun effet de glow. Commence par `ANSWERS.md`.

Contenu du zip :

| Chemin | Rôle |
|---|---|
| `screens/*.png` | Capture de chaque écran maquetté (référence visuelle) |
| `mockups-source/*.dc.html` | Source HTML des maquettes : valeurs exactes (tailles, couleurs, espacements, données de démo). Référence à lire, pas du code à copier. Ce n'est pas exécutable tel quel. |
| `theme/globals.css` | Tokens Tailwind v4 + variables shadcn/ui, prêts à brancher |
| `ANSWERS.md` | Réponses validées à tes 20 questions (à lire avant de coder) |

Stack : Next.js, Tailwind v4, **shadcn/ui** pour tous les composants, **lucide-react** pour les icônes, graphiques **shadcn/ui Chart (Recharts)**.

---

## 1. Logo et favicon : ne pas les refaire

**Réutiliser le logo et le favicon existants d'Iknos, déjà dans le repo** (le glyphe blanc « poing / quatre doigts »). Dans les maquettes, le glyphe de la sidebar et de la connexion est une capture de ce logo existant (`/_blob/…` dans le HTML source). Ne pas l'exporter ni le redessiner : utiliser le fichier du repo. Le wordmark « IKNOS » à côté est en texte : Sora 700, `tracking-[.14em]`, `text-slate-200`.

---

## 2. Couleurs

Toutes les couleurs sont celles de la **palette par défaut de Tailwind**. Les **4 seules couleurs custom** sont les surfaces « ink », qui portent l'identité bleu nuit du thème (`gray-900` est trop bleu et trop clair) :

| Token | Hex | Usage |
|---|---|---|
| `ink-950` | `#0a0d12` | fond de l'app, sidebar, panneaux latéraux |
| `ink-900` | `#10141b` | cartes, inputs, fond des graphiques |
| `ink-850` | `#141a23` | lignes survolées/sélectionnées, chips, tooltips |
| `ink-800` | `#1b222d` | bordures, séparateurs |

Le reste :

| Rôle | Classe Tailwind |
|---|---|
| Texte principal | `text-slate-200` |
| Texte secondaire | `text-slate-300` |
| Texte discret, labels, axes | `text-slate-400` (jamais plus sombre pour du texte : contraste) |
| Accent (actif, liens, CTA, LIVE) | `cyan-400` ; fond actif `cyan-950` ; texte sur bouton cyan `cyan-950` |
| Segment / hover neutre | `bg-slate-800` |
| Ok / passed | `emerald-400` (texte `emerald-300`), fond chip `emerald-950` |
| Warn | `amber-500` (texte `amber-300`), fond chip `amber-500/15` |
| Error / critical | `red-500` (texte `red-400`), fond chip `red-500/15`, ligne en erreur `red-500/5`, bordure `red-500/25` |
| Neutre dans les graphes (info, no checks) | `slate-500` / `slate-700` |

Les couleurs de statut (emerald, amber, red) ne servent **jamais** de couleur de série. Elles sont toujours accompagnées d'une icône ou d'un libellé (● error, ▲ warn, ▲ failed…).

**Séries de graphiques** (ordre fixe, jamais recyclé ; palette validée daltonisme + contraste sur `ink-900`) :
`chart-1` cyan-600 `#0891b2` → `chart-2` pink-600 `#db2777` → `chart-3` blue-500 `#3b82f6` → `chart-4` lime-600 `#65a30d`. Au-delà de 4 séries, regrouper en « Other ». La couleur suit l'entité, pas son rang.

## 3. Typographie

| Police | Usage |
|---|---|
| **Sora** 500–700 (`font-display`) | titres de page (≈26 px), gros chiffres KPI (24–32 px), wordmark |
| **Inter** 400–600 (`font-sans`) | toute l'UI : nav, boutons, labels (12–13.5 px) |
| **JetBrains Mono** 400–500 (`font-mono`) | timestamps, routes, ids, trace ids, valeurs de tableau, ticks d'axes (10–12.5 px) |

`tabular-nums` sur tous les chiffres alignés. Taille minimale : 10 px (ticks d'axes uniquement).

## 4. Structure commune

- **Sidebar compacte** (232 px, `bg-ink-950`, bordure droite `ink-800`, hauteur 100vh). Elle doit montrer au moins 15 services sans défiler sur un écran de 800 px de haut. Voir `screens/components-sidebar.png` et `mockups-source/DSidebar.dc.html`.
  - **Densité** : chaque vue fait 28 px de haut (texte 12,5 px, icône 15 px) ; chaque service et chaque groupe 24 px (texte 12 px, icône 12 px) ; écart entre blocs 10 px ; marges 8 px. Libellés de section en mono 9,5 px.
  - **En-tête** (28 px) : logo existant 18 px, wordmark Sora 13,5 px, bouton replier (`PanelLeftClose`, ⌘B → barre d'icônes de 52 px).
  - **Sélecteur de nœud** sur une ligne de 28 px.
  - **Vues** :
    - Logs, Metrics, Traffic, Hosts ;
    - Ingest (badge `lag 0` vert, orange ou rouge selon le lag) ;
    - **AI**, un groupe repliable (`Sparkles`) qui contient Runs, Quality, Versions et Test sets en retrait. Il est fermé par défaut, avec le compteur de runs sur la ligne du groupe, et s'ouvre automatiquement quand une de ses pages est active ;
    - Issues, Alerts (compteurs).
  - **Services** : la liste prend toute la hauteur restante (`flex-1 min-h-0 overflow-y-auto`), sans hauteur maximale fixe. Elle se compose de :
    - une ligne de filtre de 26 px (placeholder « 66 services », raccourci `S`) avec à droite un bouton **« 2 ↓ »** qui ne garde que les services en erreur ;
    - une section **Pinned** (services épinglés, persistés en localStorage, clic droit ou menu « Pin ») ;
    - la section **All**, avec les compteurs OK / DOWN ;
    - les groupes, **repliés par défaut**, avec leur nombre de services et un point de santé. Seuls les groupes qui ont un problème ou le service actif s'ouvrent automatiquement. Les services d'un groupe sont indentés sous un trait vertical `ink-800` ;
    - chaque service : icône de type, nom (tronqué), sparkline de 30 px, point de santé.
  - **Pied de sidebar** (30 px, une seule ligne) : avatar 20 px, résumé ingest cliquable (`● 877 ev/h · lag 0` → page Ingest), bouton déconnexion. Le grand bloc ingest et la ligne profil séparée sont supprimés.
- **Topbar** (60 px) : fil d'Ariane, recherche globale ⌘K, état du collector, période (15m/1h/24h/7d/14d en segmented control), bouton LIVE (cyan), horloge (mono).
- Contenu : `p-6`, `gap-4/5`. Arrondis réduits : cartes et panneaux `rounded-xl` (10 px), petits blocs 7–8 px, boutons et inputs `rounded-lg` (6 px), chips `rounded-full`. Cartes : `bg-card border border-border rounded-xl`. Un panneau de détail à droite (`ink-950`, 320–420 px) remplace les modales (Logs, Issues).

## 5. Écrans

| Capture | Écran | Points clés |
|---|---|---|
| `01-logs.png` | Logs | compteurs par niveau ; barre de requête ; histogramme empilé par niveau ; table ; panneau détail (méta, « même message 24 h », JSON, CTA trace) |
| `02-traffic.png` | Traffic | KPI ; courbes visiteurs et pages vues sur 7 j avec tooltip ; top sources ; cartes site |
| `03-ai-runs.png` | Pipeline runs | filtres ; jauge des checks ; barres par service ; nuage des durées en échelle log, coloré par statut ; table |
| `04-trace.png` | Trace | KPI ; waterfall ; panneau du span sélectionné |
| `05-issues.png` | Issues | onglets ; stats ; mini histogramme 48 h par ligne ; détail en panneau |
| `06-alerts.png` | Alerts | frise des déclenchements ; une carte par alerte avec la courbe et le seuil |
| `07-service-page.png` | Page service | en-tête runtime ; onglets ; 5 KPI ; requêtes et latence par heure ; top routes ; réponses par statut ; frise des redémarrages |
| `08-compare-runs.png` | Comparer A/B | mode « tentatives d'une trace / deux traces » ; KPI A et B ; timeline sur un axe commun (attente hachurée) ; tableau des différences ; état « pas de sorties (metadata only) » |
| `09-metrics-routes.png` | Metrics | KPI ; table des routes (p50/p95/p99, erreurs, tendance) ; détail d'une route (distribution des latences, percentiles, requêtes les plus lentes) |
| `10-traffic-site.png` | Traffic d'un site | KPI ; barres empilées humains/bots par heure ; pages ; sources ; pays et appareils |
| `11-ai-quality.png` | AI quality | KPI ; taux de checks réussis par jour et par service ; gates les plus en échec ; tableau par prompt ; état vide « pas encore de revue humaine » |
| `12-ai-versions.png` | AI versions | grille prompt × modèle en heatmap séquentielle cyan (« not run » en pointillés) ; historique des versions ; cellule sélectionnée |
| `13-ai-test-sets.png` | AI test sets | liste des sets ; détail d'un set (note explicative, run, appels modèle) |
| `14-login.png` | Connexion | formulaire ; panneau d'aperçu ; l'inscription réutilise cette carte (champ nom en plus) |
| `15-states-empty-loading-error.png` | États | skeletons (table, graphique, panneau) ; 3 états vides ; erreur de requête ; bannières collector et Kafka ; session expirée |
| `16-mobile-logs.png`, `17-mobile-event-detail.png` | Mobile 390 px | logs en cartes, filtres en chips qui défilent ; détail plein écran avec whois repliable et actions en bas |
| `18-ingest-kafka.png` | Ingest (Kafka) | pipeline Sources → Kafka → Collector → Storage avec débit et état de chaque étape ; produit vs consommé sur 24 h ; lag du consumer avec seuil d'alerte ; tables des topics et des consumer groups |
| `components-sidebar.png` | Sidebar compacte | composant partagé |

Les données des maquettes sont des exemples : brancher les vraies API existantes. Les captures font environ 920 px de large ; les valeurs exactes sont dans `mockups-source/`.

## 6. Règles de dataviz (style D3, sobre)

- **Traits fins** : 1,25 px (`vector-effect: non-scaling-stroke`), courbes lissées (`d3.curveMonotoneX` ou équivalent, sans dépassement), jamais plus épais.
- **Aires** : dégradé vertical léger d'une seule teinte, opacité ≈ 0,18–0,2 en haut → 0 en bas. **Pas d'aire sous un graphique multi-lignes** (percentiles, pass rate par service) : des lignes seules.
- **Barres** : couleur **pleine, sans dégradé**, coins de 1 px en haut, 1–2 px d'écart. Empilées : segments pleins, statut ou série selon le graphique.
- Barres horizontales et waterfall : couleur pleine.
- Points : 8–10 px, liseré de 2 px couleur `ink-900`.
- **Aucun glow** : pas de `drop-shadow`, de `blur` ni de `box-shadow` lumineux.
- Grille : traits pleins très discrets (`slate-400` à ~7 % d'opacité), ligne de base `slate-800`. Axes en mono `text-slate-400` 10 px.
- Une seule échelle Y par graphique (jamais de double axe).
- Survol : crosshair + tooltip (`bg-popover`, bordure `slate-800`, valeurs en mono), et tooltip par barre ou par point.
- Légende dès 2 séries. Pas de valeur affichée sur chaque point.
- Heatmap (AI versions) : une seule teinte (cyan), opacité proportionnelle à la valeur ; « not run » en pointillés.
- Bibliothèque : shadcn/ui Chart (Recharts), ou d3-shape pour les tracés.

## 7. Composants shadcn à utiliser

`Sidebar` (collapsible="icon"), `Button`, `Badge`, `Card`, `Table`, `Tabs`, `ToggleGroup` (périodes, métrique), `Select` / `DropdownMenu` (filtres), `Input`, `Command` (⌘K), `Sheet` ou panneau latéral fixe (détails), `Tooltip`, `ScrollArea`, `Chart`.

## 8. Responsive

**Cible principale : MacBook Pro 13" (viewport ≈ 1440 × 900, parfois 1280 × 800 selon la mise à l'échelle).** Les maquettes sont dessinées à 1440 px de large. Elles sont plus hautes que 900 px : la page défile, mais il faut garder au-dessus de la ligne de flottaison la barre de requête, les KPI et le graphique principal.

- **1280–1440 (cible)** : sidebar ouverte (264 px), panneau de détail à droite (320–380 px), grilles de KPI sur 4–5 colonnes. Repasser chaque écran en 1280 × 800 : quand un panneau de détail est ouvert, la table garde au moins 560 px et défile horizontalement si besoin.
- **≥ 1680 / grand écran externe** : pas d'étirement infini. Les tables et graphiques prennent la largeur, mais les grilles de cartes passent en `auto-fill minmax(290px,1fr)` (Traffic monte à 4–5 colonnes). Le panneau de détail peut aller jusqu'à 440 px. Les lignes de texte (README de trace, stack) gardent une largeur de lecture maximale d'environ 80 caractères.
- **< 1024 (tablette)** : sidebar repliée en barre d'icônes par défaut. Le panneau de détail devient un `Sheet` qui glisse par-dessus au lieu de rétrécir la table.
- **< 768 (mobile, usage secondaire : consulter une alerte ou un log en déplacement)** :
  - la sidebar devient un `Sheet` ouvert par un bouton menu ;
  - la topbar ne garde que le fil d'Ariane, la loupe (⌘K) et LIVE ; la période passe dans un menu ;
  - les KPI passent en 2 colonnes ;
  - les tables deviennent des listes de cartes (heure, niveau, service, message sur 2 lignes) ;
  - le détail s'ouvre en plein écran ;
  - la frise des alertes et le waterfall défilent horizontalement dans leur conteneur.
- Cibles tactiles ≥ 44 px sur mobile. Survol remplacé par un tap (tooltip au tap sur les graphiques).

## 9. Écrans sans maquette

Hosts (voir ANSWERS.md §3) et l'inscription : appliquer les mêmes patterns.

Les noms de topics, de consumer groups et les chiffres de la page Ingest sont des exemples : brancher les vrais (admin Kafka + métriques du collector).
