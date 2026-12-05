# Gramly

Personal single-user web app for recipes: name, image, ingredients and steps. Macros (kcal, protein, carbs, fat) are calculated automatically from ingredients and can be edited manually. No backend, no accounts, everything runs in the browser.

The UI is bilingual: Czech and English. Code, variable names and commits are in English.

## Stack

- Vite + React + TypeScript (strict)
- Tailwind CSS + shadcn/ui, Lucide icons
- React Router
- IndexedDB via Dexie (because of images, not localStorage)
- Open Food Facts API for food data
- Vitest for tests

## Commands

```bash
npm run dev      # dev server
npm run build    # production build
npm run test     # Vitest
npm run lint     # ESLint
```

`npm run build` and `npm run test` must pass after every change.

## Structure

```
src/
  components/    # UI components (ui/ = shadcn)
  pages/         # RecipeList, RecipeDetail, RecipeEditor
  lib/
    db.ts        # Dexie database
    macros.ts    # calculateMacros + tests next to it (macros.test.ts)
    off.ts       # Open Food Facts client
    image.ts     # image resizing and conversion
  i18n/
    cs.ts        # Czech strings (source of truth for keys)
    en.ts        # English strings, typed against cs.ts
    index.tsx    # LanguageProvider, useT() hook, formatters
  types.ts       # data model
```

## Data model

```ts
type Macros = { kcal: number; protein: number; carbs: number; fat: number }; // per 100 g

type Ingredient = {
  id: string;
  name: string;
  source: 'openfoodfacts' | 'manual';
  offCode?: string;
  macros: Macros;
  macrosOverride?: Macros; // manual edit, takes precedence
};

type RecipeIngredient = { ingredientId: string; grams: number };

type Recipe = {
  id: string;
  name: string;
  image?: Blob;
  servings: number;
  ingredients: RecipeIngredient[];
  steps: string;
  createdAt: number;
  updatedAt: number;
};
```

Ingredient is a personal ingredient library; one ingredient can be used in many recipes (M:N via RecipeIngredient).

## Macro calculation rules

- Macros are NEVER stored on the recipe. Always compute them with `calculateMacros(recipe, ingredients)` in `lib/macros.ts`.
- Total = sum of `grams / 100 * value per 100 g`; per serving = total / `servings`.
- Use `macrosOverride` if present, otherwise `macros`.
- Round only when displaying: kcal to whole numbers, grams to 1 decimal place.
- `calculateMacros` is a pure function and must have tests. Reference case: 200 g chicken breast (110 kcal, 23 P, 0 C, 1.5 F) + 100 g rice (130 kcal, 2.6 P, 28 C, 0.4 F), 2 servings → per serving 175 kcal, 24.3 P, 14 C, 1.7 F.

## Open Food Facts

- `GET https://world.openfoodfacts.org/api/v2/search?search_terms=...&fields=code,product_name,product_name_cs,product_name_en,nutriments&page_size=10`
- Fields: `energy-kcal_100g`, `proteins_100g`, `carbohydrates_100g`, `fat_100g`. Treat all of them as optional; hide products without macros.
- Rate limit is 10 searches per minute: debounce 500 ms, search from 3 characters, cache queries in memory.
- Autocomplete shows ingredients from the personal library first, API results below them.
- A selected ingredient is saved to the library; the API is not called for it again.
- API error or rate limit → show a message and offer manual ingredient entry.

## Languages (i18n)

- Supported languages: Czech (`cs`) and English (`en`). No i18n library; a small typed dictionary is enough.
- Every UI string goes through `useT()`. No hardcoded user-facing text in components.
- `en.ts` must have exactly the same keys as `cs.ts` (enforce with TypeScript, e.g. `const en: typeof cs`).
- Default language comes from `navigator.language` (`cs*` → Czech, anything else → English). The user can switch it in the header; the choice is saved in localStorage.
- Format numbers with `Intl.NumberFormat` for the current language (Czech uses a decimal comma: `24,3 g`).
- Macro abbreviations are translated too: cs `B / S / T`, en `P / C / F`.
- Recipe content (names, steps, ingredient names) is user data and is never translated.
- Open Food Facts: request `product_name_cs,product_name_en,product_name` in `fields` and show the name in the current language, falling back to `product_name`.

## Images

Before saving, resize to max width 1200 px, convert to WebP and store as a Blob. Display via `URL.createObjectURL` and call `revokeObjectURL` when done.

## Design

Clean, lots of whitespace, food photos are the focus. Colors:

| Purpose | Color |
| --- | --- |
| Background | `#FAFAF7`, cards white |
| Text / secondary text | `#1C1C1A` / `#6B6B66` |
| Accent (buttons, links, logo) | `#3F7D58` |
| Protein | `#3B82F6` |
| Carbs | `#F59E0B` |
| Fat | `#EC4899` |

- Macro colors are used only for macros, consistently everywhere (ring chart, badges, numbers).
- Font: Inter / system, headings 600, numbers `tabular-nums`.
- Border radius: cards 16 px, buttons and inputs 10 px. Only subtle shadows, no borders everywhere.
- No gradients and no emoji in the UI.
- Mobile-first, touch targets at least 44 px. Recipe grid 3 / 2 / 1 columns, max content width 1100 px.
- Animations subtle only, 150–200 ms.
- Logo: the text "gramly" in lowercase in the accent color.

## How to work

- Do one step at a time and don't touch finished parts without a reason.
- Before a larger change, briefly describe the plan.
- Don't add new dependencies without asking.
- No `any`; use types from `types.ts`.
- Deleting a recipe always requires confirmation.
- Don't add features outside this spec (accounts, backend, daily goals) until I ask for them.
