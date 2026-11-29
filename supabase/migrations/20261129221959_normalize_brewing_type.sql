-- Status: APPLIED to production 2026-11-29 (version 20261129221959).
-- One-off data cleanup: trim brew method text, fold case-only variants of the
-- standard methods to their standard spelling, and turn blanks into null.
-- Changed 3 rows ('drip', 'Drip ' -> 'Drip'; '' -> null). Idempotent.
update public.coffee_entries set brewing_type = null
 where brewing_type is not null and btrim(brewing_type) = '';
update public.coffee_entries e set brewing_type = m.canonical
  from (values ('Pourover'),('Drip'),('Espresso'),('Espresso+Milk'),('Instant'),('V60'),('Origami'),('Aeropress'),('Chemex'),('Kalita'),('French Press'),('Cold Brew'),('Moka Pot')) as m(canonical)
 where e.brewing_type is not null
   and lower(btrim(e.brewing_type)) = lower(m.canonical)
   and e.brewing_type <> m.canonical;
