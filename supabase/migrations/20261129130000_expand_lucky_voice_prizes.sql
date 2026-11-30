-- Expand lucky prizes shown in live and voice-room lucky gifts.
-- All rewards are cosmetic inventory items; this migration never changes wallets or withdrawal points.
insert into public.yoyo_lucky_rewards
  (id, name, emoji, rarity, rarity_label, reward_type, reward_value, weight, active)
values
  ('yoyo_sparkle_frame_badge', 'شارة بريق YOYO', '✨', 'common', 'عادي', 'profile_badge', 'yoyo-sparkle', 24, true),
  ('rose_heart_sticker', 'ملصق قلب ملكي', '💖', 'common', 'عادي', 'sticker', 'royal-heart', 22, true),
  ('moonlight_title', 'لقب فارس القمر', '🌙', 'rare', 'نادر', 'title', 'moon-knight', 16, true),
  ('phoenix_flame_sticker', 'ملصق العنقاء النارية', '🔥', 'rare', 'نادر', 'sticker', 'phoenix-flame', 12, true),
  ('galaxy_profile_badge', 'شارة حارس المجرة', '🌌', 'epic', 'ملحمي', 'profile_badge', 'galaxy-guardian', 9, true),
  ('diamond_star_sticker', 'ملصق نجمة الألماس', '💎', 'epic', 'ملحمي', 'sticker', 'diamond-star', 7, true),
  ('royal_yoyo_title', 'لقب أسطورة YOYO', '👑', 'legendary', 'أسطوري', 'title', 'yoyo-legend', 4, true)
on conflict (id) do update set
  name = excluded.name,
  emoji = excluded.emoji,
  rarity = excluded.rarity,
  rarity_label = excluded.rarity_label,
  reward_type = excluded.reward_type,
  reward_value = excluded.reward_value,
  weight = excluded.weight,
  active = excluded.active;

notify pgrst, 'reload schema';
