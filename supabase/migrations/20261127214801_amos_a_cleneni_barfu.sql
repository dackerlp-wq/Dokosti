-- Sort by declared composition and add the six agreed Amos products.
insert into public.suppliers (name, email, phone)
select 'Maso od Amose', 'masoamos@gmail.com', '736403777'
where not exists (select 1 from public.suppliers where lower(name) in ('maso od amose', 'maso amos'));

with assortment(slug, variant, line, kind, weight, price, cost, meat, complete, composition, dosage) as (
  values
    ('amos-best-balance-hovezi-dospely-400g', 'Best Balance hovězí pro dospělé psy 400 g', 'barf', null, 400, 99, 73, 'hovezi', true, 'Hovězí maso, ovesné vločky, jablko, pšeničné otruby, sladový květ, červená řepa, hnědá mořská řasa, vaječná skořápka.', 'Kompletní krmivo pro dospělé psy podle výrobce. Denní dávku stanovte podle pokynů na obalu.'),
    ('amos-best-balance-hovezi-stene-400g', 'Best Balance hovězí pro štěňata 400 g', 'barf', null, 400, 105, 78, 'hovezi', true, 'Hovězí svalovina, mrkev, jablko, konopné otruby, kelpa, lněné semínko, vaječná skořápka, pivovarské kvasnice.', 'Kompletní krmivo pro štěňata podle výrobce. Denní dávku stanovte podle pokynů na obalu s ohledem na růst.'),
    ('amos-kruti-mlete-bez-kosti-500g', 'krůtí mleté bez kosti 500 g', 'maso', 'svalovina', 500, 75, 56, 'kruti', false, 'Mleté krůtí maso bez kostí.', 'Podávejte rozmražené jako svalovinovou složku krmné dávky.'),
    ('amos-jehneci-mlete-bez-kosti-500g', 'jehněčí mleté bez kosti 500 g', 'maso', 'svalovina', 500, 89, 64, 'jehneci', false, 'Mleté jehněčí maso bez kostí.', 'Podávejte rozmražené jako svalovinovou složku krmné dávky.'),
    ('amos-kruta-se-zeleninou-500g', 'krůta se zeleninou 500 g', 'barf', null, 500, 75, 54, 'kruti', false, 'Krůtí maso s kostí, sezónní zelenina a ovoce.', 'Podávejte rozmražené jako součást krmné dávky. Obsahuje kosti.'),
    ('amos-kachna-se-zeleninou-500g', 'kachna se zeleninou 500 g', 'barf', null, 500, 80, 60, 'kachni', false, 'Kachní maso s kostí, sezónní zelenina a ovoce.', 'Podávejte rozmražené jako součást krmné dávky. Obsahuje kosti.')
)
insert into public.products (
  slug, variant, line, kind, weight_grams, price_czk, store_price_czk, purchase_price_czk,
  meats, is_complete, composition, intro, dosage, storage_note, producer, supplier_id,
  animals, storage, unit, vat_rate, is_published, in_stock, stock_qty, is_new
)
select a.slug, a.variant, a.line::public.product_line, a.kind, a.weight, a.price, a.price, a.cost,
  array[a.meat], a.complete, a.composition, a.composition, a.dosage,
  'Uchovávejte zmrazené. Rozmrazujte v lednici a řiďte se pokyny na obalu.',
  'Maso od Amose', s.id, array['pes']::public.animal[], 'mrazene', 'ks', 12, true, false, 0, true
from assortment a
cross join lateral (
  select id from public.suppliers
  where lower(name) in ('maso od amose', 'maso amos')
  order by created_at, id limit 1
) s
on conflict (slug) do nothing;

update public.products
set kind = 'vnitrnosti'
where line = 'maso' and slug in (
  'barf-drstky-neprane-1kg', 'barf-drstky-prane-krajene-1kg',
  'barf-srdce-hovezi-krajene-1kg', 'barf-srdce-kachni-500g', 'barf-srdce-kureci-1kg',
  'barf-vemeno-krajene-1kg', 'barf-zaludky-kureci-1kg'
);

update public.products
set line = 'barf', kind = null, bone_class = null,
    dosage = 'Podávejte syrové, rozmražené. Masová směs pro sestavení krmné dávky podle složení.'
where line = 'maso' and slug in (
  'barf-droby-a-orez-special-1kg', 'barf-droby-a-orez-special-mrkev-1kg',
  'barf-kachna-s-kurecim-1kg', 'barf-losos-s-kurecim-1kg',
  'barf-svalovina-hovezi-s-chrupavkou-300g', 'barf-svalovina-kruti-s-chrupavkou-300g'
);
