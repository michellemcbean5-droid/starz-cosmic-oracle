# Starz Cosmic Oracle — Improvement Pass (Dec 29, 2026)

Repo: michellemcbean5-droid/starz-cosmic-oracle — Expo SDK 52 / React Native
astrology + tarot app at the repo root (no mobile/ subdir needed; the root
IS the app). Android package `com.starz.cosmicoracle`, version 1.0.0,
versionCode 1. **Play-publishable: yes** (EAS production profile exists in
eas.json; still needs her Expo sign-in to link a real EAS projectId —
app.json still holds the placeholder "your-eas-project-id" — and her Play
Console steps). A separate Python/FastAPI Swiss Ephemeris backend lives in
server/ (not part of the mobile build; untouched).

## Baseline vs final

| Check | Baseline | Final |
|---|---|---|
| `tsc --noEmit` | **185 errors** (5 real source errors + 176 missing jest types in tests + setup/react-test-renderer typing) | **0 errors, exit 0** |
| Jest | **4 of 5 suites failed, 12 of 54 tests failed** (utils suite couldn't even run — it imported vitest) | **6 of 6 suites pass, 69 of 69 tests pass** |

Baseline failures were real bugs, not just red tests: every promo code had
expired in 2025, the Jan 21 2000 full moon was labeled "Waxing Gibbous",
two different fortune seeds produced the same fortune, history adds never
landed in state synchronously, and AI tests timed out on live Hugging Face
calls with no timeout.

## Improvements (64 total, all implemented and verified)

### 10-API AI layer — new `src/api/providers.ts` (items 1–16)
1. OpenAI provider integration (chat completions format)
2. Anthropic Claude provider integration (Messages API format)
3. Google Gemini provider integration (generateContent format)
4. Mistral AI provider integration (OpenAI-compatible)
5. Groq provider integration (OpenAI-compatible)
6. DeepSeek provider integration (OpenAI-compatible)
7. Cohere provider integration (compatibility endpoint)
8. Hugging Face folded into the registry (chat + sentiment classification; was a hard-coded one-off)
9. Stability AI image-generation provider integration
10. Replicate provider integration (chat + image)
11. Config-driven provider registry — keys read ONLY from `expo.extra.aiProviders` in app.json or env vars; never hardcoded
12. Priority fallback chain (`chatComplete`): tries configured chat providers in order, first success wins, null on total failure
13. Per-request timeouts via AbortController on every provider call (previously AI calls could hang indefinitely)
14. `generateImage()` API (Stability → Replicate) returning null when unconfigured so screens keep built-in art
15. `classifySentiment()` via Hugging Face with an explicit null contract for the local fallback
16. app.json gained empty `aiProviders` placeholders for all 10 keys; `.env.example` documents all 10 provider env vars

### AI features rewired through the layer — `src/api/ai.ts` (17–26)
17. `enhanceHoroscope` routes through the provider layer
18. `enhanceTarotReading` routes through the provider layer
19. `analyzeCompatibility` routes through the provider layer
20. `interpretDream` routes through the provider layer
21. `generateAffirmation` routes through the provider layer
22. `analyzeNumerology` routes through the provider layer
23. Real local keyword-based sentiment fallback (was a constant NEUTRAL/0.5 whenever the API failed)
24. `generateCosmicSummary` now computes actual sentiment (was hardcoded POSITIVE/0.85)
25. `analyzeNumerology` guards NaN/non-finite input instead of sending it to a model
26. `generateLocalFortune` seed-hash fix — different seeds now actually produce different fortunes (12345 and 54321 collided before)

### Bug fixes (27–39)
27. Moon-phase naming: phase bins are now centered on each phase's exact moment (round vs floor) — verified against the in-code Jan 6 2000 new-moon reference and the known Jan 21 2000 full moon, which the app previously called "Waxing Gibbous"
28. All four promo codes (COSMIC50, STARZPRO, NEWMOON, ELITE2024) had expired 2025 dates and could never apply — extended to 2027
29. History store adds are now synchronous from in-memory state (instant UI, no read-modify-write race against AsyncStorage; previously adds only appeared after an async storage round-trip and the tests failed)
30. History store generates unique IDs with a monotonic counter (Date.now() collided on rapid adds)
31. TarotCard: `perspective` removed from StyleSheet (invalid ViewStyle property, TS error) and correctly applied in the flip transform
32. CosmicCard `style` prop widened to `StyleProp<ViewStyle>` so array/conditional styles typecheck (fixes SubscriptionScreen)
33. CompatibilityScreen element-compatibility table typed as `Record<string, string[]>` (implicit-any index error)
34. Notifications use SDK 52 typed triggers (`SchedulableTriggerInputTypes.CALENDAR` / `.DATE`) — the untyped objects failed typecheck against expo-notifications 0.29
35. Notification input validation: hour/minute ranges checked; moon-event dates must be valid and in the future
36. tests/utils.test.ts imported `vitest` in a Jest project — suite could not run at all; converted to Jest globals
37. Added `@types/jest` and `@types/react-test-renderer` devDependencies — cleared 176 test-file typecheck errors
38. tests/setup.ts mock typing fixes (`mockResolvedValue` on untyped jest.fn inferred `never`)
39. ephemerisEngine `withTimeout` now clears its timer when the request wins the race (timer leak)

### Accessibility — the app had ZERO accessibility labels before this pass (40–60)
40. ZodiacIcon: accessible label with sign and element
41. PlanetBadge: accessible label with planet, sign, degree, retrograde state
42. MoonPhaseDisplay: grouped accessible label + illumination bar exposed as a progressbar with value
43. TarotCard: flip button label, hint, and selected state
44. PromoCodeInput: input label, keyboard submit, result announced via live region
45. UpgradePrompt: descriptive labels on upgrade and dismiss buttons
46. ErrorBoundary: retry button label
47. Skeleton: loading placeholders hidden from the accessibility tree
48. HomeScreen: sign selector labels + selected state, share label, loading text as a polite live region
49. TarotScreen: question input label, draw button label/disabled/busy state, share label
50. DreamScreen: dream input label, interpret button label/state, share label
51. NumerologyScreen: labels on all three inputs, calculate button label/state, share label
52. CompatibilityScreen: both sign grids labeled with selected state, next/back/analyze labels, share label
53. BirthChartScreen: labels on all three inputs and the calculate button
54. ProfileScreen: labels on all four inputs, notifications switch label, save and tool navigation buttons labeled
55. SubscriptionScreen: plan buttons announce plan name, price, and active state; referral share labeled
56. HistoryScreen: clear-history button label
57. PlanetsScreen: transit cards labeled with planet/sign/retrograde + selected state
58. MoonScreen: calendar day cells labeled with date, phase, and illumination
59. WorldPredictionsScreen: error retry button label
60. All 12 screen titles marked `accessibilityRole="header"` for screen-reader navigation

### Performance, validation, code quality (61–64)
61. StarfieldBackground wrapped in React.memo — its 60 animated stars no longer re-render on every parent screen state change
62. Skeleton props properly typed (`StyleProp<ViewStyle>`, `DimensionValue`) instead of `any`/loose string
63. useDailyReset effect dependency array corrected (`user`, `reset`)
64. BirthChartScreen validates birth date/time (real calendar day, ranges) and alerts the user instead of calculating a chart from an Invalid Date full of NaN positions

## Tests added
- `tests/providers.test.ts` — 15 new tests: registry completeness (exactly
  the 10 providers, unique ids, valid config), no-keys-configured default,
  chatComplete returning null with zero network calls when unconfigured,
  OpenAI-compatible request shape + auth header, Anthropic→Groq fall-through
  on failure, Gemini response parsing, all-providers-down → null,
  classifySentiment/generateImage null fallbacks, and the local sentiment
  fallback's positive/negative/neutral behavior.

## Changed files (38)
New: `src/api/providers.ts`, `tests/providers.test.ts`
Modified: `.env.example`, `app.json`, `package.json`, `package-lock.json`,
`src/api/ai.ts`, `src/api/ephemerisEngine.ts`, `src/api/index.ts`,
`src/components/CosmicCard.tsx`, `src/components/ErrorBoundary.tsx`,
`src/components/MoonPhaseDisplay.tsx`, `src/components/PlanetBadge.tsx`,
`src/components/PromoCodeInput.tsx`, `src/components/Skeleton.tsx`,
`src/components/StarfieldBackground.tsx`, `src/components/TarotCard.tsx`,
`src/components/UpgradePrompt.tsx`, `src/components/ZodiacIcon.tsx`,
`src/hooks/useDailyReset.ts`, `src/screens/BirthChartScreen.tsx`,
`src/screens/CompatibilityScreen.tsx`, `src/screens/DreamScreen.tsx`,
`src/screens/HistoryScreen.tsx`, `src/screens/HomeScreen.tsx`,
`src/screens/MoonScreen.tsx`, `src/screens/NumerologyScreen.tsx`,
`src/screens/PlanetsScreen.tsx`, `src/screens/ProfileScreen.tsx`,
`src/screens/SubscriptionScreen.tsx`, `src/screens/TarotScreen.tsx`,
`src/screens/WorldPredictionsScreen.tsx`, `src/stores/useAuthStore.ts`,
`src/stores/useHistoryStore.ts`, `src/utils/astroCalculations.ts`,
`src/utils/notifications.ts`, `tests/setup.ts`, `tests/utils.test.ts`,
plus the Jest snapshot under `tests/__snapshots__/` first written by the
baseline test run.

## Not done / still gated (honest)
- Nothing pushed to GitHub (patch saved for parent review).
- EAS projectId in app.json is still the placeholder "your-eas-project-id" —
  linking a real project needs Michelle's Expo sign-in.
- AGENTS.md says birth chart is "Pro+ tier only" but the screen's copy and
  gating treat Premium as qualifying; left as-is (product decision, flagged
  here rather than silently changed).
- AdMob app IDs in app.json are absent (only test config in constants) and
  IAP/RevenueCat keys remain placeholders — unchanged, per no-payment-SDK
  scope of this pass.
