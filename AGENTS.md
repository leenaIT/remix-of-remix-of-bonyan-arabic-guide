<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## BUNYAN architecture
- Spatial limits come only from the pure-TS `src/lib/geometry.ts` (tested); AI/mock services supply parameters, never dimensions — keeps geometry deterministic and testable.
- Legacy AI, GIS and plan demonstrations use `src/lib/services.ts` and `src/lib/mock-data.ts`; the selected-parcel workspace uses separate configurable JSON datasets, with regulatory values and excerpts reviewed against original PDF pages, so independent legacy scenarios never become real-parcel findings.
- 3D scenes load via `Scene3D` (ClientOnly + lazy) so three.js never runs during SSR.
- App pages wrap content in `AppShell` (right-side RTL nav); i18n via `src/lib/i18n.tsx`.
- The map-first home workspace gates analysis behind parcel and project selection and keeps conversation, map, and source-viewer state in-place to preserve the user journey.
- PDF documents use immutable asset pointers and local source configuration; React-PDF and its worker load lazily in the browser to avoid SSR evaluation.
- Project geographic rings through `geometry.ts` to metre coordinates; absent verified spatial parameters, use a separately labeled illustrative villa and centroid-scaled coverage comparisons, never inferred legal envelopes.
- The selected-parcel scene uses a dedicated browser-only illustration branch; coverage ratios and floor count come from verified JSON, while model heights/materials remain explicitly illustrative to isolate legacy scenarios.
- Compare coverage automatically on ground-level illustrative polygons, with source-area arithmetic in geometry.ts; missing height/setback limits remain text-only so no fabricated spatial envelope is drawn.
- Automatic review is keyed to a confirmed selection; effect cleanup resets only interrupted guards so StrictMode/save remounts cannot strand timers, completed reviews do not replay on callback changes, and failed/unresolved completion stops with explicit retry.
- Keep parcel geometry invisible until selection; focus the Leaflet map only on explicit selection, never on panel resize, so document and chat interactions retain geographic navigation.
- Scripted answers use numbered document/page citations and a single workflow status; assistant expansion keeps its mounted state, and arbitrary plan uploads are preview-only rather than assigned demo findings.
- Interactive parcel details use a pure regulatory-JSON adapter and shared dialog selection state; missing areas and floor ratios stay unavailable rather than becoming invented findings.
- Claude follow-ups stream through the native Messages gateway in a server-only handler with verified JSON context; the existing scripted initial review remains separate, and session-only chat is not persisted.
- AI endpoint safety uses server-only database pauses and atomic hashed-visitor rate counters; provider denials require owner recovery rather than reload retries.
- Map search and previous-project examples share a presentation-only location catalog; only the verified parcel can activate regulatory analysis, preventing mock locations from inheriting real findings.
- The workspace previous-project dropdown uses one sorted adapter for saved snapshots and undated catalog demos; browser-persisted demo tombstones never alter the catalog, and deletion dialogs live outside popover content to survive focus transitions.
- The root serves the landing page, /workspace serves the map flow, and /welcome redirects home; workspace entry links must target /workspace so direct entry remains the landing page.
- Saved guest projects use Cloud storage behind server-only hashed 256-bit browser capability checks (no public table access); confirmation UUIDs make retries idempotent and stored land/project snapshots reopen the confirmed workspace without adding account signup.
- Welcome-page animations are isolated presentation-only explorers; illustrative regulation previews never supply values to parcel analysis.
- The prepared-blueprint simulation lives in `src/data/blueprint-sample.json` + `src/lib/blueprint-sample.ts` (tested): recognized only by SHA-256 of file bytes, with its own rectangular plot and 3D branch (`BlueprintIllustration`) that replaces the parcel illustration only while the sample review is active — keeps sample findings from leaking into parcel 725.
- Workspace journeys share `RegulatoryResultCard` presentation and browser-only `scene-materials` finishes; independent regulatory data and geometry remain separate to prevent cross-journey findings.
- The regulation-update notice is a labeled demo dataset (`src/data/regulation-update.json`) with pure selection logic in `src/lib/regulation-update.ts` and a workspace-only hook gated on the land-selection stage; its scripted agent message carries no citations and never enters the chat grounding, so demo updates cannot become parcel findings.
- Land-use choices and adapted project types live in `src/lib/land-use.ts` (tested) and are saved in project payloads and passed to the assistant/grounding as user intent only, keeping all regulatory rules anchored to the parcel's official classification.
- New-project dropdown options are separate from legacy snapshot validation; selection changes clear project type so explicit confirmation cannot reuse an incompatible type while older projects remain readable.
- Color-coded Riyadh GIS overlays live in `src/data/regulatory-gis.json` + `src/lib/gis-spatial.ts` (six distinct CSS-tokenized irregular layers at 25–40% fill opacity, zoom-level labels, overlapping point inspection, and parcel overlap calculation); demonstration boundaries stay explicitly labeled separately from verified PDF clauses.
- Autonomous regulatory reasoning and deterministic constraint solving live in `src/data/regulatory-framework.json` + `src/lib/regulatory-engine.ts` (tested), feeding `Scene3D`, `Assistant`, `UploadPanel`, Claude grounding, and `/report` via `src/lib/active-report.ts` without fabricating precedence rules.
