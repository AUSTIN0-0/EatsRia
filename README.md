# EatsRia – custom cake ordering website

React + Vite + Tailwind website (`src/`) talking to a Supabase backend (`supabase/`).

## Run it on your computer
1. `npm install`
2. Open `src/config/supabaseProject.ts` and paste your Supabase **anon key** (and check the project id).
3. `npm run dev` → open the address it prints (usually http://localhost:5173)
4. Before sharing: `npm run typecheck` then `npm run build` (output goes to `dist/`)

## Where is everything? (src/)
| Folder / file | What it is |
|---|---|
| `App.tsx` | The "brain": which page is showing, who is logged in, the cart, orders |
| `pages/` | One file per screen: `Home`, `MenuPage`, `ProductPage`, `CartPage`, `TrackingPage`, `AccountPage`, `GalleryPage`, `AboutPage`, `ReviewsPage`... |
| `components/` | Reusable pieces: `Header`, `Footer`, `Checkout`, `AuthModal` (login/signup), `ReceiptModal`, `CartDrawer`, `Chatbot`... |
| `admin/` | The admin dashboard. `AdminDashboard.tsx` is the frame, `sections/` are its screens (Orders, Products...), `modals/` are its pop-ups, `useAdminDashboard.tsx` holds its data and actions |
| `lib/backend.ts` | Every call from the website to the server (login, orders, reviews...) |
| `lib/supabaseClient.ts` | Connects to Supabase |
| `config/supabaseProject.ts` | **Your Supabase project id + anon key** |
| `data/catalog.ts` | The built-in menu: categories, cakes, flavors, prices |
| `utils/helpers.ts` | Small helpers (phone check, price/date formatting, payment labels) |
| `types.ts` | The shapes of data (Order, Product, CartItem...) |
| `styles/` | `index.css` = main look (colors, layout); `cart.css`, `ingredients.css`, `flavor-images.css` = extra styles for those features |
| `assets/fonts/` | Fonts (hosted by us, not by Figma) |

Pictures live in `public/assets/`.

## Common changes
- Change wording on the home page → `src/pages/Home.tsx`
- Change colors / fonts → `src/styles/index.css`
- Change the starter menu or prices → `src/data/catalog.ts` (admins can also edit products in the dashboard)
- Change what an admin screen shows → `src/admin/sections/<Name>Section.tsx`
- Change the checkout form → `src/components/Checkout.tsx`

## The server (supabase/)
- `functions/make-server-ace761ff/` – the server code. Deploy: `npx supabase functions deploy make-server-ace761ff`
- `FIRST_TIME_SETUP.sql` – run once in the Supabase SQL Editor of a new project
- `migrations/` – database history. Needed now: the first two files. The rest are only for the optional "relational mode".
- `scripts/`, `testing/`, `RELATIONAL_MIGRATION_PLAN.md` – developer tools for relational mode. Safe to ignore.

## Make yourself admin
After signing up in the website, run this in the Supabase SQL Editor:
```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data,'{}'::jsonb) || '{"role":"ADMIN"}'::jsonb
where email = 'YOUR_EMAIL';
```
Then sign out and back in.

## Safety rules
- Only the public **anon** key goes in the website code. Never the `service_role` key.
- The site hides itself from Google (`index.html` and `public/robots.txt`). Remove both when you want it to be found.
