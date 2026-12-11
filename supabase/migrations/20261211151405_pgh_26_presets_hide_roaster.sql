-- Status: APPLIED to production 2026-12-11 (version 20261211151405). Data only.
-- PGH '26 Advent presets are named by day only ("PGH '26 - Day 04"), so typing
-- in the Name box doesn't reveal which roaster is behind which day.
update public.coffee_presets
   set coffee_name = 'PGH ''26 - Day ' || lpad(sort_order::text, 2, '0')
 where collection = 'pgh-26';
