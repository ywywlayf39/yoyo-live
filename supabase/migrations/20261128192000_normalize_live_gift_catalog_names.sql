-- Keep the live gift catalogue labels and artwork aligned with their actual effects.
-- Coin prices, categories, points, settlement, and withdrawal logic are intentionally unchanged.
update public.gift_catalog
set name = case id
  when '5746752d-037a-411a-b3fc-56c7d866aef7'::uuid then 'موكب الحصان الذهبي'
  when 'af719202-542e-4f1e-ba70-9a94701fc0ec'::uuid then 'قلعة الكريستال المتوهجة'
  when '9ab32d26-7879-4985-ab2a-5540377696d2'::uuid then 'التاج الإمبراطوري'
  else name
end,
emoji = case id
  when '2bb1c384-c484-4a13-9ffa-1c172e995749'::uuid then '🪑'
  when '6405d9b5-ed79-4a0c-9b85-b7cafcc36d08'::uuid then '🦁'
  else emoji
end
where id in (
  '5746752d-037a-411a-b3fc-56c7d866aef7',
  'af719202-542e-4f1e-ba70-9a94701fc0ec',
  '9ab32d26-7879-4985-ab2a-5540377696d2',
  '2bb1c384-c484-4a13-9ffa-1c172e995749',
  '6405d9b5-ed79-4a0c-9b85-b7cafcc36d08'
);
