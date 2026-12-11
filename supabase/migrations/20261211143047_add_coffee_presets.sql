-- Status: APPLIED to production 2026-12-11 (version 20261211143047). Additive; applied before the app deploy.
-- Shared coffee presets: coffees anyone approved can find from the Name box
-- on the log form. Picking one fills in the roaster, origin, variety,
-- process, flavour notes and notes; the user's own score and impressions stay
-- theirs. Read by approved users; written only by admins.
-- Seeded with the 25 coffees of the Pittsburgh coffee Advent calendar, 2026.
create table if not exists public.coffee_presets (
  id               uuid primary key default gen_random_uuid(),
  collection       text not null check (collection ~ '^[a-z0-9-]{1,40}$'),
  sort_order       integer not null,
  coffee_name      text not null check (char_length(coffee_name) between 1 and 200),
  roaster_name     text not null check (char_length(roaster_name) between 1 and 200),
  origin_countries text[] not null default '{}',
  varieties        text[] not null default '{}',
  processes        text[] not null default '{}',
  flavor_notes     text[] not null default '{}',
  notes            text not null default '' check (char_length(notes) <= 4000),
  created_at       timestamptz not null default now(),
  unique (collection, sort_order),
  unique (coffee_name)
);

alter table public.coffee_presets enable row level security;

revoke all on public.coffee_presets from anon;
grant select on public.coffee_presets to authenticated;
grant insert, update, delete on public.coffee_presets to authenticated;

create policy coffee_presets_select on public.coffee_presets
  for select to authenticated using (
    (select public.check_is_admin()) is true
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.approved = true)
  );
create policy coffee_presets_insert on public.coffee_presets
  for insert to authenticated with check ((select public.check_is_admin()) is true);
create policy coffee_presets_update on public.coffee_presets
  for update to authenticated
  using ((select public.check_is_admin()) is true)
  with check ((select public.check_is_admin()) is true);
create policy coffee_presets_delete on public.coffee_presets
  for delete to authenticated using ((select public.check_is_admin()) is true);

comment on table public.coffee_presets is
  'Shared coffees users can pick from the log form Name box. Read: approved users. Write: admins.';

insert into public.coffee_presets
  (collection, sort_order, coffee_name, roaster_name, origin_countries, varieties, processes, flavor_notes, notes)
values
  ('pgh-26', 1, 'PGH ''26 - Day 01 - Dynamic', 'Dynamic', array['Honduras']::text[], array['Catuai']::text[], array['Natural']::text[], array['Stone Fruit', 'Berries', 'Chocolate']::text[], 'Coffee: Fabio Caballero Jr. Catuai Super Natural
Producer: Fabio Caballero Jr.
Process: Super Natural, a natural-style process with fermentation.
Tasting notes: stone fruit, berries, chocolate.'),
  ('pgh-26', 2, 'PGH ''26 - Day 02 - Commonplace', 'Commonplace', array['India']::text[], array['Selection 9']::text[], array['Thermal Shock', 'Natural']::text[], array['Blueberry', 'Purple Grape', 'Almond', 'Cantaloupe']::text[], 'Coffee: Roaster''s Choice Ratnagiri Estate
Ratnagiri Estate (producers Ashok & Divya Patre), Chikmagalur, Karnataka. 1,335 m.
Process: thermal shock natural.
Tasting notes: blueberry, purple grape, almond, cantaloupe.'),
  ('pgh-26', 3, 'PGH ''26 - Day 03 - Prestogeorge', 'Prestogeorge', array['Mexico', 'Ethiopia', 'Guatemala']::text[], '{}'::text[], '{}'::text[], array['Roasted Malt', 'Dark Chocolate', 'Berry-like Sweetness', 'Caramelized Brown Sugar']::text[], 'Coffee: Three Rivers Blend
Mexico (Chiapas), Ethiopia, Guatemala (Antigua). Three-roast blend: Allegheny (light), Ohio (medium), Monongahela (medium-dark).
Tasting notes: roasted malt and dark chocolate aroma; bright, berry-like sweetness; smooth, long finish of caramelized brown sugar.'),
  ('pgh-26', 4, 'PGH ''26 - Day 04 - Colombino', 'Colombino', array['Colombia']::text[], array['Geisha / Gesha']::text[], array['Washed', 'Natural']::text[], array['Peaches', 'Jasmine', 'Floral Aromatics']::text[], 'Coffee: Duberney Cifuentes Geisha (washed and natural blend)
Huila. Producer Duberney Cifuentes. 3,343 ft (about 1,019 m).
Process: a blend of the washed lot and the same coffee as a natural.
Tasting notes (washed lot): peaches, jasmine, intoxicating floral aromatics. Light roast, medium-high acidity, light body.'),
  ('pgh-26', 5, 'PGH ''26 - Day 05 - Hilltop', 'Hilltop', array['India']::text[], array['Kents', 'Cauwery']::text[], array['Monsooned']::text[], array['Baker''s Chocolate', 'Creamy', 'Musty']::text[], 'Coffee: Indian Monsoon Malabar
Roasted by Thomas & Fisk Roasting.
Monsooned in Mangalore, patio sun-dried. 1,220–1,524 m. Light roast.
Tasting notes: baker''s chocolate, creamy, musty. Mild body, creamy finish.'),
  ('pgh-26', 6, 'PGH ''26 - Day 06 - Boredom Set', 'Boredom Set', array['Mexico']::text[], array['Typica', 'Bourbon', 'Caturra']::text[], array['Washed']::text[], array['Almond Torte', 'Papaya', 'Chocolate Sauce']::text[], 'Coffee: Good Coffee Program
Oaxaca. Red De Guadalupe Miramar.
Tasting notes: almond torte, papaya, chocolate sauce.'),
  ('pgh-26', 7, 'PGH ''26 - Day 07 - Macizo', 'Macizo', array['Ethiopia']::text[], array['Ethiopian Landrace']::text[], array['Natural']::text[], array['Black Tea', 'Floral', 'Rose Water', 'Sugar Cane']::text[], 'Coffee: Mundayo Natural Gr. 1 Organic
Oromia, Nensebo, West Arsi. AASH PLC washing station (about 750 smallholders). JARC varieties and local landraces. 1,950 m. Grade 1, organic.
Process: natural. Hand-sorted, dried on raised beds 20 to 25 days.
Tasting notes: black tea, floral, rose water, sugar cane.'),
  ('pgh-26', 8, 'PGH ''26 - Day 08 - Compass Point', 'Compass Point', array['Haiti']::text[], '{}'::text[], '{}'::text[], array['Exotic Spice', 'Chocolate', 'Malt', 'Burnt Sugar']::text[], 'Coffee: Haitian Premium – Cafe Kreyol – Zombie Desert – Dark
Tasting notes: dark roast. Full bodied, low acidity, great mouthfeel, robust and strong coffee with hints of exotic spice. Fuller bodied and creamy with clean chocolate and malt-like tastes and a hint of burnt sugar at the finish.'),
  ('pgh-26', 9, 'PGH ''26 - Day 09 - Burning Oaks', 'Burning Oaks', array['Uganda']::text[], '{}'::text[], array['Natural']::text[], array['Raspberry', 'Plum', 'Brown Sugar', 'Clementine', 'Black Tea']::text[], 'Coffee: Uganda Light Roast
Kasese District, Rwenzori Mountains. 1,700–2,200 m. Smallholders, Kyagalanyi Coffee.
Tasting notes: raspberry, plum, brown sugar, clementine, black tea. Medium body, mild acidity. Cup score 86.25.'),
  ('pgh-26', 10, 'PGH ''26 - Day 10 - Reginald''s', 'Reginald''s', array['Colombia', 'Ethiopia']::text[], '{}'::text[], array['Washed']::text[], array['Balanced', 'Sweet', 'Cocoa']::text[], 'Coffee: Schoolhouse Blend
Colombia base plus Yirgacheffe. Process: the Yirgacheffe is washed.
Tasting notes: balanced, sweet, cocoa. Their signature blend: a well-rounded medium roast, great for drip or espresso. Their flagship; drinkable and friendly.'),
  ('pgh-26', 11, 'PGH ''26 - Day 11 - De Fer', 'De Fer', array['Costa Rica']::text[], array['Caturra', 'Catuai', 'Bourbon', 'Villa Sarchi', 'Villalobos', 'Sarchimor', 'Venecia', 'Costa Rica 95']::text[], array['Natural']::text[], array['Fresh Strawberry', 'Raspberry', 'Strawberry Ice Cream', 'High-acid Red Wine', 'Cane Sugar']::text[], 'Coffee: Las Lajas
Foothills of the Poás Volcano near Sabanilla. Las Lajas Micromill (producers Francisca & Oscar Chacón). 1,400–1,600 m.
Process: natural ("Alma Negra", the producers'' own process): dried in a greenhouse and on raised beds, piled at night to slow drying.
Tasting notes: fresh strawberry, raspberry, strawberry ice cream, high-acid red wine. Cane sugar sweetness, silky, syrupy mouthfeel. Light roast.'),
  ('pgh-26', 12, 'PGH ''26 - Day 12 - Allegheny', 'Allegheny', '{}'::text[], '{}'::text[], '{}'::text[], '{}'::text[], 'Coffee: House Espresso Blend
Makes a great shot of espresso or a very heavy, full-bodied cup. No tasting notes listed.'),
  ('pgh-26', 13, 'PGH ''26 - Day 13 - It''s Still Coffee', 'It''s Still Coffee', array['Colombia']::text[], '{}'::text[], array['Co-fermented', 'Washed']::text[], array['Rose', 'Vanilla', 'Amaretto']::text[], 'Coffee: Cream Rose
Origin: Armenia, Colombia.
Process: washed co-fermentation.
Tasting notes: rose, vanilla, and amaretto.'),
  ('pgh-26', 14, 'PGH ''26 - Day 14 - Coffee Tree', 'Coffee Tree', array['Zambia']::text[], '{}'::text[], array['Anaerobic Natural']::text[], array['Grape', 'Blood Orange', 'Tobacco']::text[], 'Coffee: Zambia
Process: natural, anaerobic fermentation.
Tasting notes: grape, blood orange, tobacco.'),
  ('pgh-26', 15, 'PGH ''26 - Day 15 - Redstart', 'Redstart', array['Ethiopia']::text[], array['Ethiopian Landrace']::text[], array['Natural']::text[], array['Raspberry', 'Chocolate', 'Orange', 'Floral']::text[], 'Coffee: Ethiopia Birbir Sololiya
Asikana Cooperative (founded 2008 by Bodja Gelalcha). 1,620 m. Heirloom varieties.
Tasting notes: raspberry, chocolate, orange, floral. Label score 86. Smithsonian Bird-Friendly certified.'),
  ('pgh-26', 16, 'PGH ''26 - Day 16 - Convive', 'Convive', array['Colombia']::text[], array['Pink Bourbon']::text[], array['Anaerobic Washed']::text[], array['Fig', 'Maple', 'Tangerine']::text[], 'Coffee: Colombia Pink Bourbon
Finca San Agustin.
Tasting notes: fig, maple, tangerine. Light roast.'),
  ('pgh-26', 17, 'PGH ''26 - Day 17 - Redhawk', 'Redhawk', array['Colombia']::text[], '{}'::text[], array['Washed']::text[], array['Vanilla Pound Cake', 'Candied Orange Peel', 'Caramel Drizzle']::text[], 'Coffee: Colombia (Cauca)
Cauca. Farm: Namuña Cafe Agrario. 1,700–2,100 m.
Tasting notes: vanilla pound cake, candied orange peel, caramel drizzle.'),
  ('pgh-26', 18, 'PGH ''26 - Day 18 - Aspen', 'Aspen', array['India']::text[], '{}'::text[], array['Yeast Inoculated', 'Washed']::text[], array['Chocolate', 'Lavender', 'Lime', 'Sweet Spice']::text[], 'Coffee: India Kerehaklu Estate – Blossom Culture
Kerehaklu Estate, Chikmagalur, Karnataka.
Process: culture-inoculated washed (36-hour submerged fermentation).
Tasting notes: chocolate, lavender, lime, sweet spice.'),
  ('pgh-26', 19, 'PGH ''26 - Day 19 - 19 Coffee', '19 Coffee', array['Ethiopia']::text[], array['Ethiopian Landrace']::text[], array['Natural']::text[], array['Strawberry', 'Pineapple', 'Peach', 'Blueberry']::text[], 'Coffee: Ethiopia Gera
Ethiopia heirloom.
Tasting notes: strawberry, pineapple, peach, blueberry.'),
  ('pgh-26', 20, 'PGH ''26 - Day 20 - Standing Wave', 'Standing Wave', array['Brazil', 'Colombia']::text[], array['Catuai', 'Typica', 'Caturra']::text[], array['Pulped Natural', 'Washed']::text[], array['Vanilla', 'Baked Nuts', 'Cinnamon', 'Chocolate', 'Citrus', 'Baked Fruit', 'Cocoa']::text[], 'Coffee: Our House Espresso "Double Hydraulic" (70% Brazil, 30% Colombia)
Brazil: Red Catuai, 1,200 m, pulped natural (vanilla, baked nuts, cinnamon).
Colombia (Huila): Typica/Caturra, 1,800 m, washed (chocolate, citrus, baked fruit, cocoa).'),
  ('pgh-26', 21, 'PGH ''26 - Day 21 - La Prima', 'La Prima', array['Peru', 'Colombia']::text[], '{}'::text[], '{}'::text[], array['Brownie', 'Cinnamon', 'Orange']::text[], 'Coffee: Buon Natale 2026
Holiday blend.
Tasting notes: brownie, cinnamon, orange: rich chocolate brownie, baking spices, citrus. Medium roast.'),
  ('pgh-26', 22, 'PGH ''26 - Day 22 - Rockin'' Cat', 'Rockin'' Cat', array['Colombia']::text[], array['Caturra', 'Colombia']::text[], array['Washed']::text[], array['Cherry', 'Dark Chocolate', 'Orange']::text[], 'Coffee: FTO Colombia Sierra Nevada
Sierra Nevada. Producer Sol Naciente. 915–1,219 m. Organic, Fairtrade.
Tasting notes: cherry, dark chocolate, orange. Their note: solid coffee that brews every which way.'),
  ('pgh-26', 23, 'PGH ''26 - Day 23 - Dynamic', 'Dynamic', array['Ecuador']::text[], array['Pacamara']::text[], array['Honey']::text[], array['Hibiscus', 'Fruit Punch', 'Sugar Cane']::text[], 'Coffee: Galo Pacamara
Gualea Las Tolas, Pichincha. Finca Cruz Loma (founded 2015 by Galo Morales). 1,800 m.
Tasting notes: hibiscus, fruit punch, sugar cane.'),
  ('pgh-26', 24, 'PGH ''26 - Day 24 - De Fer', 'De Fer', array['Costa Rica', 'Guatemala']::text[], array['Caturra', 'Catuai', 'Bourbon', 'Villa Sarchi', 'Villalobos', 'Sarchimor', 'Venecia', 'Costa Rica 95', 'Catimor', 'Maragogype', 'Pache']::text[], array['Washed', 'Natural']::text[], array['Red Wine', 'Strawberry Jam', 'Dark Chocolate']::text[], 'Coffee: Light Up Night
Costa Rica (Las Lajas) and Guatemala (Quetzal, Huehuetenango). 1,400–2,200 m.
Tasting notes: red wine, strawberry jam, dark chocolate. A blend of Las Lajas (light, fruity, berry sweet) and Quetzal (medium Guatemalan, toffee and dark chocolate).'),
  ('pgh-26', 25, 'PGH ''26 - Day 25 - Ghost', 'Ghost', array['Guatemala']::text[], array['Geisha / Gesha']::text[], array['Washed']::text[], array['Lavender', 'Bergamot', 'Fresh Orange']::text[], 'Coffee: El Zapote
Tasting notes: lavender (aroma), bergamot (flavor), fresh orange (acidity), juicy finish.')
on conflict (collection, sort_order) do nothing;
