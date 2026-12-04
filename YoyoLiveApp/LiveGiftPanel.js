import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, Animated, Image, Modal, ScrollView, StyleSheet, Text,
  TouchableOpacity, Vibration, View,
} from 'react-native';
import { supabase } from './supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer } from 'expo-audio';
import { GIFT_SOUND_ASSETS } from './giftSoundPlayers';


const giftSoundPlayers = {};

function makeGiftRequestId() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    return (char === 'x' ? random : (random & 0x3) | 0x8).toString(16);
  });
}

function playGiftSound(soundKey) {
  const key = GIFT_SOUND_ASSETS[soundKey] ? soundKey : 'soft-chime';
  try {
    if (!giftSoundPlayers[key]) {
      giftSoundPlayers[key] = createAudioPlayer(GIFT_SOUND_ASSETS[key]);
    }
    const player = giftSoundPlayers[key];
    Object.values(giftSoundPlayers).forEach((item) => { if (item !== player) item.pause(); });
    player.seekTo(0);
    player.play();
  } catch (error) { console.warn('Gift audio:', error?.message || error); }
}


const COLORS = {
  bg: '#0B0912', card: '#191424', card2: '#241B35',
  pink: '#F34E9B', gold: '#F5C451', white: '#FFFFFF', muted: '#AAA1B8',
};
const CATEGORIES = [
  { id: 'all', label: 'الكل' },
  { id: 'top', label: 'الشائع' },
  { id: 'vip', label: 'VIP' },
  { id: 'new', label: 'الجديد' },
];

const FREE_GIFTS = [
  { id: 'free-butterfly', name: 'فراشات سماوية', emoji: '🦋', animationKey: 'butterfly-flight' },
  { id: 'free-bunny', name: 'أرنب لطيف', emoji: '🐰', animationKey: 'bunny-hop' },
  { id: 'free-moon', name: 'قمر هادئ', emoji: '🌙', animationKey: 'moon-drift' },
  { id: 'free-meteor', name: 'شهاب مضيء', emoji: '☄️', animationKey: 'meteor-trail' },
  { id: 'free-balloons', name: 'بالونات ملونة', emoji: '🎈', animationKey: 'balloon-rise' },
  { id: 'free-kitty', name: 'قطة مرحة', emoji: '🐱', animationKey: 'cute-cat-bounce' },
];

const GIFT_ANIMATION_EFFECTS = {
  'heart-pulse': { particles: ["💗","💕","✨"], tint: '#F34E9B', duration: 5200, shake: false },
  'rose-bloom': { particles: ["🌹","🌸","✨"], tint: '#F08BAA', duration: 5200, shake: false },
  'clap-burst': { particles: ["👏","🎉","✨"], tint: '#F5C451', duration: 5200, shake: false },
  'cute-cat-bounce': { particles: ["🐱","🐾","💗"], tint: '#E6A6D7', duration: 5200, shake: false },
  'star-sparkle': { particles: ["⭐","✨","🌟"], tint: '#F5C451', duration: 5200, shake: false },
  'butterfly-flight': { particles: ["🦋","🌸","✨"], tint: '#8BC8F5', duration: 5200, shake: false },
  'playful-cat-yarn': { particles: ["🐈","🧶","🐾"], tint: '#D6A6FF', duration: 5200, shake: false },
  'moon-drift': { particles: ["🌙","⭐","✨"], tint: '#A9B5F5', duration: 5200, shake: false },
  'bunny-hop': { particles: ["🐰","🥕","✨"], tint: '#F3B5D2', duration: 5200, shake: false },
  'black-cat-moon': { particles: ["🐈‍⬛","🌙","✨"], tint: '#9B8ABF', duration: 5200, shake: false },
  'meteor-trail': { particles: ["☄️","🌠","✨"], tint: '#FF9B70', duration: 5200, shake: false },
  'white-tiger-leap': { particles: ["🐅","⚡","✨"], tint: '#DDE6F2', duration: 5200, shake: false },
  'balloon-rise': { particles: ["🎈","🎈","✨"], tint: '#FF9FBA', duration: 5200, shake: false },
  'double-heart': { particles: ["💞","💗","💕"], tint: '#F34E9B', duration: 5200, shake: false },
  'royal-tiger-leap': { particles: ["🐅","👑","🔥"], tint: '#E5B45B', duration: 5200, shake: false },
  'black-panther-smoke': { particles: ["🐆","🌫️","✨"], tint: '#8B83A8', duration: 5200, shake: false },
  'golden-horse': { particles: ["🐎","🌟","✨"], tint: '#D6B15D', duration: 5200, shake: false },
  'dream-car': { particles: ["🏎️","💨","✨"], tint: '#7DD7F2', duration: 5200, shake: false },
  'tiger-family-entrance': { particles: ["🐅","🐯","🐾"], tint: '#D89B52', duration: 5200, shake: false },
  'pearl-yacht': { particles: ["🛥️","🌊","💎"], tint: '#63D7F2', duration: 5200, shake: false },
  'magic-cat-aura': { particles: ["🐈","🔮","✨"], tint: '#C39BFF', duration: 5200, shake: false },
  'crystal-castle': { particles: ["🏰","💎","✨"], tint: '#9AD7F5', duration: 5200, shake: false },
  'light-dragon': { particles: ["🐉","💡","✨"], tint: '#8DE0D0', duration: 7500, shake: false },
  'diamond-fall': { particles: ["💎","💠","✨"], tint: '#8BD8F5', duration: 5200, shake: false },
  'lion-king-roar': { particles: ["🦁","👑","🔥"], tint: '#F5A84C', duration: 5200, shake: true },
  'legendary-tiger-storm': { particles: ["🐅","🌪️","⚡"], tint: '#E7A85B', duration: 5200, shake: true },
  'galaxy-gate': { particles: ["🌌","🌀","✨"], tint: '#A88AF2', duration: 7500, shake: true },
  'cosmic-eclipse': { particles: ["🌑","🌞","✨"], tint: '#9A8CF2', duration: 5200, shake: false },
  'black-king-throne': { particles: ["🦁","🖤","👑"], tint: '#8F86A8', duration: 7500, shake: true },
  'royal-throne': { particles: ["👑","🪑","💫"], tint: '#F5C451', duration: 7500, shake: true },
  'storm-lion-royal-entry': { particles: ["🦁","⛈️","👑"], tint: '#E5A64D', duration: 5200, shake: true },
  'diamond-galaxy-tiger': { particles: ["🐅","💎","🌌"], tint: '#A78BFA', duration: 7500, shake: true },
  'golden-throne-dragon': { particles: ["🐉","👑","✨"], tint: '#F5C451', duration: 7500, shake: true },
  'jungle-emperor-throne': { particles: ["🦁","🌴","👑"], tint: '#D6A45B', duration: 7500, shake: true },
  'yoyo-eternal-galaxy': { particles: ["🌌","🌠","💜"], tint: '#C39BFF', duration: 7500, shake: true },
  'royal-crown': { particles: ["👑","✨","💎"], tint: '#F5C451', duration: 5200, shake: false },
  'royal-king-crown': { particles: ["👑","🦁","✨"], tint: '#D7B15D', duration: 6500, shake: true },
  'ruby-yacht': { particles: ["🛥️","🌊","💎"], tint: '#63D7F2', duration: 5200, shake: false },
  'royal-castle': { particles: ["🏰","✨","🌟"], tint: '#D7A6FF', duration: 5200, shake: false },
  'galaxy-rocket': { particles: ["🚀","☄️","⭐"], tint: '#FF8C62', duration: 7500, shake: true },
  'mega-galaxy-dragon': { particles: ["🐉","🔥","✨"], tint: '#FF6B6B', duration: 7500, shake: true },
  'emperor-throne': { particles: ["🪑","👑","💫"], tint: '#F5C451', duration: 7500, shake: true },
  'golden-yoyo-planet': { particles: ["🌍","🪐","✨"], tint: '#7BE0C3', duration: 5200, shake: false },
  'yoyo-legendary-galaxy': { particles: ["🌌","🌠","💜"], tint: '#C39BFF', duration: 7500, shake: true },
  'yoyo-balloon-rise': { particles: ["🎈","💗","✨"], tint: '#FF9FBA', duration: 4200, shake: false },
  'love-wave-burst': { particles: ["💝","💞","💗"], tint: '#F34E9B', duration: 4800, shake: false },
  'yoyo-race-entry': { particles: ["🏎️","💨","⚡"], tint: '#7DD7F2', duration: 5200, shake: true },
  'golden-horse-gallop': { particles: ["🐎","🌟","👑"], tint: '#D6B15D', duration: 5200, shake: true },
  'crystal-castle-rise': { particles: ["🏰","💎","✨"], tint: '#9AD7F5', duration: 5600, shake: false },
  'fire-dragon-arrival': { particles: ["🐉","🔥","✨"], tint: '#FF6B6B', duration: 7500, shake: true },
  'yoyo-planet-impact': { particles: ["🪐","🌍","🌌"], tint: '#7BE0C3', duration: 6500, shake: true },
  'yoyo-epic-celebration': { particles: ["🎆","🎇","👑"], tint: '#F5C451', duration: 7500, shake: true },
};

function effectFor(gift) {
  if (!gift) return null;
  return GIFT_ANIMATION_EFFECTS[gift.animation_key] || null;
}

export default function LiveGiftPanel({ userId, receiverId, isHost = false, roomName, voiceRoomId, onOpenPackages, profileMode = false, openGiftSignal = 0 }) {
  const [visible, setVisible] = useState(false);
  const [voiceGiftRailOpen, setVoiceGiftRailOpen] = useState(false);
  const [gifts, setGifts] = useState([]);
  const [popularGiftCounts, setPopularGiftCounts] = useState({});
  const [selectedCategory, setSelectedCategory] = useState('top');
  const [selectedGift, setSelectedGift] = useState(null);
  const [quickGiftVisible, setQuickGiftVisible] = useState(false);
  const [quickGiftSentCount, setQuickGiftSentCount] = useState(0);
  const quickGiftHideTimerRef = useRef(null);
  const quickGiftActiveRef = useRef(false);
  const [previewVisible, setPreviewVisible] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [balance, setBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [giftMode, setGiftMode] = useState('fixed');
  const [selectedFreeGift, setSelectedFreeGift] = useState(FREE_GIFTS[0]);
  const giftChannelRef = useRef(null);
  const [giftPanelTab, setGiftPanelTab] = useState('gifts');
  const [luckyInventoryRows, setLuckyInventoryRows] = useState([]);
  const [luckyRewardCatalog, setLuckyRewardCatalog] = useState([]);
  const [luckyInventoryLoading, setLuckyInventoryLoading] = useState(false);
  const [luckyInventoryError, setLuckyInventoryError] = useState('');
  const [luckyGuaranteeRemaining, setLuckyGuaranteeRemaining] = useState(21);
  const [equippingLuckyReward, setEquippingLuckyReward] = useState('');

  const [sendNotice, setSendNotice] = useState('');
  const voiceGiftRequestId = useRef(null);
  // Realtime INSERT/UPDATE can race for lucky gifts; dedupe them into one shared animation.
  const luckyEventIdsRef = useRef(new Set());
  const [giftFeedReady, setGiftFeedReady] = useState(false);
  const [voiceGiftFeedReady, setVoiceGiftFeedReady] = useState(false);
  const giftConnectionReady = voiceRoomId ? voiceGiftFeedReady : giftFeedReady;
  const [incoming, setIncoming] = useState(null);
  const [giftQueue, setGiftQueue] = useState([]);
  const [voiceComboBanners, setVoiceComboBanners] = useState([]);
  const [voiceGiftFeed, setVoiceGiftFeed] = useState([]);
  const voiceComboTimersRef = useRef({});
  const voiceGiftFeedTimersRef = useRef({});
  const [soundEnabled, setSoundEnabled] = useState(true);
  const soundEnabledRef = useRef(true);
  const pulse = useRef(new Animated.Value(0.86)).current;
  const entrance = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0.35)).current;
  const drift = useRef(new Animated.Value(0)).current;
  const shake = useRef(new Animated.Value(0)).current;
  const depthSpin = useRef(new Animated.Value(0)).current;


  useEffect(() => {
    let active = true;
    AsyncStorage.getItem('yoyo_gift_sounds_enabled').then((value) => {
      const enabled = value !== 'false';
      if (active) { soundEnabledRef.current = enabled; setSoundEnabled(enabled); }
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  const toggleGiftSounds = async () => {
    const next = !soundEnabledRef.current;
    soundEnabledRef.current = next;
    setSoundEnabled(next);
    try { await AsyncStorage.setItem('yoyo_gift_sounds_enabled', String(next)); } catch (error) {}
  };

  const refreshBalance = async () => {
    if (!userId) return;
    const { data } = await supabase.from('wallets').select('purchased_coins')
      .eq('user_id', userId).maybeSingle();
    setBalance(Number(data?.purchased_coins || 0));
  };

  const loadLuckyInventory = async () => {
    if (!userId) return;
    setLuckyInventoryLoading(true);
    setLuckyInventoryError('');
    try {
      const [inventoryResult, rewardsResult, statusResult] = await Promise.all([
        supabase.from('yoyo_lucky_inventory')
          .select('reward_id,quantity,updated_at')
          .eq('user_id', userId)
          .order('updated_at', { ascending: false }),
        supabase.from('yoyo_lucky_rewards')
          .select('id,name,emoji,rarity,rarity_label,reward_type,reward_value,weight,active'),
        supabase.rpc('yoyo_lucky_status'),
      ]);
      if (inventoryResult.error) throw inventoryResult.error;
      if (rewardsResult.error) throw rewardsResult.error;
      setLuckyInventoryRows(inventoryResult.data || []);
      setLuckyRewardCatalog(rewardsResult.data || []);
      if (!statusResult.error) setLuckyGuaranteeRemaining(Math.max(0, Number(statusResult.data?.paid_attempts_until_guarantee ?? 21)));
    } catch (error) {
      console.warn('YOYO lucky inventory load failed:', error?.message || error);
      setLuckyInventoryError('تعذر تحميل مخزون المحظوظ. اضغط تحديث وحاول مرة أخرى.');
    } finally {
      setLuckyInventoryLoading(false);
    }
  };

  const equipLuckyReward = async (reward) => {
    if (!reward || equippingLuckyReward) return;
    if (reward.reward_type !== 'profile_frame') {
      Alert.alert('مقتنى محفوظ', 'الجائزة محفوظة في مخزونك، وسيظهر خيار استخدامها عند دعم هذا النوع من المقتنيات.');
      return;
    }
    setEquippingLuckyReward(reward.id);
    try {
      const { error } = await supabase.rpc('yoyo_select_profile_frame', {
        p_frame_code: reward.reward_value,
      });
      if (error) throw error;
      Alert.alert('تم تفعيل الإطار', 'إطارك المحظوظ أصبح ظاهرًا على صورتك الشخصية.');
    } catch (error) {
      Alert.alert('تعذر تفعيل الجائزة', error?.message || 'حاول مرة أخرى.');
    } finally {
      setEquippingLuckyReward('');
    }
  };

  useEffect(() => {
    if (!openGiftSignal) return;
    setGiftMode('fixed');
    setGiftPanelTab('gifts');
    setVisible(true);
  }, [openGiftSignal]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const { data, error } = await supabase.from('gift_catalog')
        .select('id,name,coin_cost,gross_points,category,emoji,description,animation_key,sound_key,sort_order')
        .eq('active', true).order('sort_order', { ascending: true });
      if (!active) return;
      if (error) console.error('YOYO gift catalog:', error);
      setGifts(data || []);
      setSelectedGift((data || [])[0] || null);
      const { data: popularity, error: popularityError } = await supabase.rpc('yoyo_gift_popularity');
      if (!popularityError && popularity) {
        const counts = {};
        popularity.forEach((item) => { counts[item.gift_id] = Number(item.sent_count || 0); });
        setPopularGiftCounts(counts);
      }
      setLoading(false);
      await refreshBalance();
    };
    load();
    return () => { active = false; };
  }, [userId]);

  useEffect(() => {
    if (!userId || !roomName || profileMode || voiceRoomId) return undefined;
    let active = true;
    const channel = supabase.channel('yoyo-room-gifts-' + roomName)
      .on('broadcast', { event: 'free_gift' }, ({ payload }) => {
        if (!active || !payload?.id) return;
        setGiftQueue((current) => [...current, {
          ...payload,
          coinCost: 0,
          quantity: 1,
          free: true,
          soundKey: payload.soundKey || 'soft-chime',
        }].slice(-12));
      })
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'live_gift_events',
        filter: 'room_name=eq.' + roomName,
      }, async (payload) => {
        const row = payload.new;
        const [{ data: gift }, { data: sender }, { data: recipient }] = await Promise.all([
          supabase.from('gift_catalog')
            .select('name,emoji,coin_cost,animation_key,sound_key')
            .eq('id', row.gift_id).maybeSingle(),
          supabase.from('member_public_profiles')
            .select('display_name').eq('id', row.sender_id).maybeSingle(),
          supabase.from('member_public_profiles')
            .select('display_name').eq('id', row.receiver_id).maybeSingle(),
        ]);
        // The UPDATE may arrive while these lookups are running.
        if (luckyEventIdsRef.current.has(String(row.id))) return;
        const receivedGift = {
          id: row.id,
          emoji: gift?.emoji || '🎁',
          name: gift?.name || 'هدية جديدة',
          sender: sender?.display_name || 'أحد المتابعين',
          recipient: recipient?.display_name || 'صاحب البث',
          quantity: row.quantity || 1,
          coinCost: Number(gift?.coin_cost || 0),
          animationKey: gift?.animation_key || '',
          soundKey: gift?.sound_key || 'soft-chime',
        };
        setGiftQueue((current) => [...current, receivedGift].slice(-12));
      })
      .on('postgres_changes', {
        event: 'UPDATE', schema: 'public', table: 'live_gift_events',
        filter: 'room_name=eq.' + roomName,
      }, async ({ new: row }) => {
        if (!row.lucky_reward) return;
        if (luckyEventIdsRef.current.size > 100) luckyEventIdsRef.current.clear();
        luckyEventIdsRef.current.add(String(row.id));
        const [{ data: sender }, { data: recipient }, { data: gift }] = await Promise.all([
          supabase.from('member_public_profiles').select('display_name').eq('id', row.sender_id).maybeSingle(),
          supabase.from('member_public_profiles').select('display_name').eq('id', row.receiver_id).maybeSingle(),
          supabase.from('gift_catalog').select('name,emoji,coin_cost,animation_key,sound_key').eq('id', row.gift_id).maybeSingle(),
        ]);
        const win = {
          id: row.id,
          // Keep the actual sent gift as the main animation; show the lucky prize
          // in its own banner so viewers see both parts of the same transaction.
          emoji: gift?.emoji || '🍀',
          name: gift?.name || 'هدية محظوظة',
          sender: sender?.display_name || 'أحد المتابعين',
          recipient: recipient?.display_name || 'صاحب البث',
          quantity: row.quantity || 1,
          coinCost: Number(gift?.coin_cost || 0),
          animationKey: gift?.animation_key || 'star-sparkle',
          soundKey: gift?.sound_key || 'soft-chime',
          luckyReward: row.lucky_reward,
        };
        // A lucky result supersedes its pending normal-gift animation.
        // The INSERT handler checks luckyEventIdsRef, so it cannot enqueue it again.
        setGiftQueue((currentQueue) => currentQueue.filter((item) => String(item.id) !== String(row.id)));
        setIncoming((currentIncoming) => currentIncoming?.id === row.id
          ? { ...currentIncoming, luckyReward: row.lucky_reward }
          : win);
      })
      .subscribe((status) => {
        if (active) setGiftFeedReady(status === 'SUBSCRIBED');
      });
    giftChannelRef.current = channel;
    return () => {
      active = false;
      setGiftFeedReady(false);
      giftChannelRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [userId, roomName, profileMode, voiceRoomId]);

  useEffect(() => {
    if (!userId || !voiceRoomId || profileMode) return undefined;
    let active = true;
    const channel = supabase.channel('yoyo-voice-gifts-' + voiceRoomId)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'voice_room_gift_events', filter: 'room_id=eq.' + voiceRoomId }, async ({ new: row }) => {
        const [{ data: gift }, { data: sender }] = await Promise.all([
          supabase.from('gift_catalog').select('name,emoji,coin_cost,animation_key,sound_key').eq('id', row.gift_id).maybeSingle(),
          supabase.from('member_public_profiles').select('display_name,avatar_url').eq('id', row.sender_id).maybeSingle(),
        ]);
        if (!active) return;
        const voiceGift = {
          id: row.id, senderId: row.sender_id, giftId: row.gift_id,
          emoji: gift?.emoji || '🎁', name: gift?.name || 'هدية جديدة',
          sender: sender?.display_name || 'أحد أعضاء الغرفة', avatar: sender?.avatar_url || null,
          quantity: Number(row.quantity || 1), coinCost: Number(gift?.coin_cost || 0),
          animationKey: gift?.animation_key || '', soundKey: gift?.sound_key || 'soft-chime',
        };
        setVoiceGiftFeed((current) => [...current, voiceGift].slice(-3));
        if (voiceGiftFeedTimersRef.current[String(row.id)]) clearTimeout(voiceGiftFeedTimersRef.current[String(row.id)]);
        voiceGiftFeedTimersRef.current[String(row.id)] = setTimeout(() => {
          setVoiceGiftFeed((current) => current.filter((item) => String(item.id) !== String(row.id)));
          delete voiceGiftFeedTimersRef.current[String(row.id)];
        }, 5000);
        const comboKey = String(row.sender_id) + ':' + String(row.gift_id);
        setVoiceComboBanners((current) => {
          const existing = current.find((item) => item.comboKey === comboKey);
          if (existing) return current.map((item) => item.comboKey === comboKey
            ? { ...item, ...voiceGift, quantity: Number(item.quantity || 0) + voiceGift.quantity }
            : item).slice(-4);
          return [...current, { ...voiceGift, comboKey }].slice(-4);
        });
        if (voiceComboTimersRef.current[comboKey]) clearTimeout(voiceComboTimersRef.current[comboKey]);
        voiceComboTimersRef.current[comboKey] = setTimeout(() => {
          setVoiceComboBanners((current) => current.filter((item) => item.comboKey !== comboKey));
          delete voiceComboTimersRef.current[comboKey];
        }, 3000);
        // Every received voice-room gift gets a brief queued animation.
        // The queue keeps the display sequential so multiple gifts do not overlap.
        setGiftQueue((current) => [...current, voiceGift].slice(-12));
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'voice_room_gift_events', filter: 'room_id=eq.' + voiceRoomId }, async ({ new: row }) => {
        if (!active || !row.lucky_reward) return;
        const { data: sender } = await supabase.from('member_public_profiles')
          .select('display_name').eq('id', row.sender_id).maybeSingle();
        const luckyWin = {
          id: row.id,
          emoji: row.lucky_reward.emoji || '🍀',
          name: row.lucky_reward.name || 'مكافأة محظوظة',
          sender: sender?.display_name || 'أحد أعضاء الغرفة',
          quantity: 1,
          coinCost: 0,
          animationKey: 'star-sparkle',
          soundKey: 'soft-chime',
          luckyReward: row.lucky_reward,
        };
        setGiftQueue((current) => current.filter((gift) => gift.id !== row.id));
        setIncoming((current) => current?.id === row.id ? { ...current, luckyReward: row.lucky_reward } : luckyWin);
      })
      .subscribe((status) => { if (active) setVoiceGiftFeedReady(status === 'SUBSCRIBED'); });
    return () => { active = false; setVoiceGiftFeedReady(false); Object.values(voiceComboTimersRef.current).forEach(clearTimeout); voiceComboTimersRef.current = {}; Object.values(voiceGiftFeedTimersRef.current).forEach(clearTimeout); voiceGiftFeedTimersRef.current = {}; supabase.removeChannel(channel); };
  }, [userId, voiceRoomId, profileMode]);

  useEffect(() => {
    if (!incoming && giftQueue.length) {
      setIncoming(giftQueue[0]);
      setGiftQueue((current) => current.slice(1));
    }
  }, [incoming, giftQueue]);

  useEffect(() => {
    if (!incoming) return undefined;
    entrance.setValue(0);
    glow.setValue(0.25);
    drift.setValue(0);
    shake.setValue(0);
    depthSpin.setValue(0);
    const effect = effectFor({ animation_key: incoming.animationKey });
    if (soundEnabledRef.current) playGiftSound(incoming.soundKey);
    Vibration.vibrate(incoming.coinCost >= 100000 ? [0, 220, 90, 220, 90, 320] : [0, 100, 70, 100]);
    const animations = [
      Animated.spring(entrance, { toValue: 1, friction: 5, tension: 55, useNativeDriver: true }),
      Animated.loop(Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: 650, useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0.35, duration: 650, useNativeDriver: true }),
      ])),
      Animated.loop(Animated.sequence([
        Animated.timing(drift, { toValue: 1, duration: 1500, useNativeDriver: true }),
        Animated.timing(drift, { toValue: 0, duration: 1500, useNativeDriver: true }),
      ])),
      Animated.loop(Animated.sequence([
        Animated.timing(depthSpin, { toValue: 1, duration: 1800, useNativeDriver: true }),
        Animated.timing(depthSpin, { toValue: 0, duration: 1800, useNativeDriver: true }),
      ])),
    ];
    if (effect?.shake) {
      animations.push(Animated.sequence([
        Animated.timing(shake, { toValue: 1, duration: 65, useNativeDriver: true }),
        Animated.timing(shake, { toValue: -1, duration: 65, useNativeDriver: true }),
        Animated.timing(shake, { toValue: 0, duration: 65, useNativeDriver: true }),
      ]));
    }
    const runner = Animated.parallel(animations);
    runner.start();
    const displayDuration = incoming.coinCost >= 100000 ? 4800 : incoming.coinCost >= 1000 ? 3900 : 3100;
    const timer = setTimeout(() => setIncoming((current) => current?.id === incoming.id ? null : current), Math.min(effect?.duration || displayDuration, displayDuration));
    return () => { runner.stop(); clearTimeout(timer); };
  }, [incoming, entrance, glow, drift, shake, depthSpin]);

  const visibleGifts = useMemo(() => {
    let list = gifts;
    if (['starter', 'popular', 'premium', 'legendary', 'animals'].includes(selectedCategory)) {
      list = gifts.filter((gift) => gift.category === selectedCategory);
    } else if (selectedCategory === 'vip') {
      list = gifts.filter((gift) => Number(gift.coin_cost) >= 1000);
    }
    if (selectedCategory === 'top') {
      return [...list].sort((a, b) =>
        (popularGiftCounts[b.id] || 0) - (popularGiftCounts[a.id] || 0) ||
        Number(b.coin_cost) - Number(a.coin_cost));
    }
    if (selectedCategory === 'new') return [...list].sort((a, b) => String(b.created_at || b.id).localeCompare(String(a.created_at || a.id)));
    return [...list].sort((a, b) => Number(a.coin_cost) - Number(b.coin_cost));
  }, [gifts, selectedCategory, popularGiftCounts]);

  const sendFreeGift = async () => {
    if (!selectedFreeGift || !userId || !roomName || !giftChannelRef.current || sending) return;
    if (!giftConnectionReady) {
      Alert.alert('جارٍ الاتصال', 'انتظر لحظة حتى يكتمل الاتصال بغرفة الهدايا.');
      return;
    }
    setSending(true);
    try {
      const [{ data: sender }, { data: recipient }] = await Promise.all([
        supabase.from('member_public_profiles').select('display_name').eq('id', userId).maybeSingle(),
        receiverId
          ? supabase.from('member_public_profiles').select('display_name').eq('id', receiverId).maybeSingle()
          : Promise.resolve({ data: null }),
      ]);
      const freeGiftEvent = {
        id: 'free-' + String(userId) + '-' + String(Date.now()),
        emoji: selectedFreeGift.emoji,
        name: selectedFreeGift.name,
        animationKey: selectedFreeGift.animationKey,
        soundKey: 'soft-chime',
        sender: sender?.display_name || 'أحد أعضاء YOYO',
        recipient: recipient?.display_name || 'صاحب البث',
        free: true,
      };
      const result = await giftChannelRef.current.send({
        type: 'broadcast',
        event: 'free_gift',
        payload: freeGiftEvent,
      });
      if (result !== 'ok') throw new Error('لم يتم تأكيد إرسال الهدية. حاول مرة أخرى.');
      // Broadcast channels do not echo to the sender, so show the same effect locally.
      setGiftQueue((current) => [...current, { ...freeGiftEvent, coinCost: 0, quantity: 1 }].slice(-12));
      setVisible(false);
      setSendNotice('تم إرسال ' + selectedFreeGift.name + ' مجانًا ✨');
      setTimeout(() => setSendNotice(''), 2200);
    } catch (error) {
      Alert.alert('تعذر إرسال الهدية المجانية', error?.message || 'حاول مرة أخرى.');
    } finally {
      setSending(false);
    }
  };

  const sendGift = async () => {
    if (!selectedGift || !receiverId || (!profileMode && !roomName && !voiceRoomId) || sending) return;
    if (!profileMode && !giftConnectionReady) {
      Alert.alert('جارٍ الاتصال', 'انتظر لحظة حتى يكتمل الاتصال بغرفة الهدايا.');
      return;
    }
    const total = Number(selectedGift.coin_cost) * quantity;
    if (balance < total) {
      Alert.alert('رصيدك غير كافٍ', 'افتح باقات العملات واختر الباقة المناسبة.', [
        { text: 'لاحقًا', style: 'cancel' },
        ...(onOpenPackages ? [{ text: 'عرض الباقات', onPress: onOpenPackages }] : []),
      ]);
      return;
    }
    setSending(true);
    let error = null;
    let luckyReward = null;
    let luckyGuaranteed = false;
    if (voiceRoomId && giftMode === 'lucky') {
      const result = await supabase.rpc('send_voice_room_lucky_gift', {
        p_room_id: voiceRoomId,
        p_gift_id: selectedGift.id,
        p_quantity: quantity,
        p_receiver_id: receiverId,
        p_request_id: voiceGiftRequestId.current || (voiceGiftRequestId.current = makeGiftRequestId()),
      });
      error = result.error;
      luckyReward = result.data?.reward || null;
      luckyGuaranteed = Boolean(result.data?.guaranteed || result.data?.reward?.guaranteed);
    } else if (voiceRoomId) {
      const result = await supabase.rpc('send_voice_room_gift', {
        p_room_id: voiceRoomId,
        p_gift_id: selectedGift.id,
        p_quantity: quantity,
        p_receiver_id: receiverId,
        p_request_id: voiceGiftRequestId.current || (voiceGiftRequestId.current = makeGiftRequestId()),
      });
      error = result.error;
    } else if (profileMode) {
      const result = await supabase.rpc('send_profile_gift', {
        p_receiver_id: receiverId,
        p_gift_id: selectedGift.id,
        p_quantity: quantity,
      });
      error = result.error;
    } else if (giftMode === 'lucky') {
      const result = await supabase.rpc('send_live_lucky_gift', {
        p_receiver_id: receiverId,
        p_gift_id: selectedGift.id,
        p_quantity: quantity,
        p_room_name: roomName,
      });
      error = result.error;
      luckyReward = result.data?.reward || null;
      luckyGuaranteed = Boolean(result.data?.guaranteed || result.data?.reward?.guaranteed);
    } else {
      const result = await supabase.rpc('send_live_gift', {
        p_receiver_id: receiverId,
        p_gift_id: selectedGift.id,
        p_quantity: quantity,
        p_room_name: roomName,
      });
      error = result.error;
    }
    setSending(false);
    if (error) {
      Alert.alert('تعذر إرسال الهدية', error.message || 'حاول مرة أخرى.');
      return;
    }
    voiceGiftRequestId.current = null;
    await refreshBalance();
    setVisible(false);
    // In a live room the realtime gift event renders the actual gift animation for everyone;
    // avoid a blocking system alert over the video. Profile gifts get a small inline confirmation.
    if (quickGiftActiveRef.current) setQuickGiftSentCount((count) => count + quantity);
    if (profileMode) setSendNotice('تم إرسال ' + selectedGift.name + ' بنجاح 🎁');
    if (giftMode === 'lucky' && luckyReward) {
      setSendNotice(luckyGuaranteed
        ? '👑 مبروك! وصلت لك الجائزة الكبرى المضمونة: ' + (luckyReward.emoji || '✨') + ' ' + luckyReward.name
        : '🎉 مبروك! كسبت ' + (luckyReward.emoji || '✨') + ' ' + luckyReward.name + ' — اتضافت لمخزونك');
      await loadLuckyInventory();
    }
  };


  const scheduleQuickGiftHide = () => {
    if (quickGiftHideTimerRef.current) clearTimeout(quickGiftHideTimerRef.current);
    quickGiftHideTimerRef.current = setTimeout(() => {
      quickGiftActiveRef.current = false;
      setQuickGiftVisible(false);
      setQuickGiftSentCount(0);
      quickGiftHideTimerRef.current = null;
    }, 4500);
  };

  const dismissQuickGift = () => {
    if (quickGiftHideTimerRef.current) clearTimeout(quickGiftHideTimerRef.current);
    quickGiftHideTimerRef.current = null;
    quickGiftActiveRef.current = false;
    setQuickGiftVisible(false);
    setQuickGiftSentCount(0);
  };

  useEffect(() => () => {
    if (quickGiftHideTimerRef.current) clearTimeout(quickGiftHideTimerRef.current);
  }, []);

  const sendQuickGift = () => {
    if (!quickGiftActiveRef.current || sending || !selectedGift) return;
    scheduleQuickGiftHide();
    sendGift();
  };

  const effect = incoming ? effectFor({ animation_key: incoming.animationKey }) : null;
  const tint = effect?.tint || COLORS.gold;
  const particles = effect?.particles || (incoming ? [incoming.emoji, '✨', '💗'] : []);
  const translateY = drift.interpolate({ inputRange: [0, 1], outputRange: [8, -14] });
  const shakeX = shake.interpolate({ inputRange: [-1, 0, 1], outputRange: [-5, 0, 5] });
  const rotateY = depthSpin.interpolate({ inputRange: [0, 1], outputRange: ['-16deg', '16deg'] });
  const rotateX = depthSpin.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['7deg', '-7deg', '7deg'] });
  const liveSoundToggle = (
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={soundEnabled ? 'كتم صوت الهدايا' : 'تشغيل صوت الهدايا'} style={[styles.liveSoundToggle, voiceRoomId && styles.voiceLiveSoundToggle]} onPress={toggleGiftSounds}>
      <Text style={styles.soundToggleText}>{soundEnabled ? '🔊' : '🔇'}</Text>
    </TouchableOpacity>
  );
  const voiceGiftFeedLayer = voiceRoomId && voiceGiftFeed.length ? (
    <View pointerEvents="none" style={styles.voiceGiftFeedLayer}>
      {voiceGiftFeed.map((item) => (
        <View key={String(item.id)} style={styles.voiceGiftFeedItem}>
          {item.avatar ? <Image source={{ uri: item.avatar }} style={styles.voiceGiftFeedAvatar} /> : <View style={styles.voiceGiftFeedAvatarFallback}><Text>👤</Text></View>}
          <Text numberOfLines={1} style={styles.voiceGiftFeedSender}>{item.sender}</Text>
          <Text numberOfLines={1} style={styles.voiceGiftFeedName}>{item.name} {item.emoji}</Text>
          <Text style={styles.voiceGiftFeedQty}>x{Number(item.quantity || 1).toLocaleString('en-US')}</Text>
        </View>
      ))}
    </View>
  ) : null;
  const voiceComboLayer = voiceRoomId && voiceComboBanners.length ? (
    <View pointerEvents="none" style={styles.voiceComboStack}>
      {voiceComboBanners.map((banner, index) => (
        <View key={banner.comboKey} style={[styles.voiceComboBanner, { marginTop: index ? 7 : 0 }]}>
          {banner.avatar ? <Image source={{ uri: banner.avatar }} style={styles.voiceComboAvatar} /> : <View style={styles.voiceComboAvatarFallback}><Text>👤</Text></View>}
          <View style={styles.voiceComboText}>
            <Text numberOfLines={1} style={styles.voiceComboSender}>{banner.sender}</Text>
            <Text numberOfLines={1} style={styles.voiceComboGift}>إهداء {banner.name} {banner.emoji}</Text>
          </View>
          <Text style={styles.voiceComboCount}>x{Number(banner.quantity || 1).toLocaleString('en-US')}</Text>
        </View>
      ))}
    </View>
  ) : null;
  const incomingEffect = incoming ? (
    <View pointerEvents="none" style={styles.effectLayer}>
      <Animated.View style={[styles.effectGlow, {
        borderColor: tint, opacity: glow,
        transform: [{ scale: entrance.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1.18] }) }],
      }]} />
      <Animated.View style={[styles.effectCard, {
        borderColor: tint,
        opacity: entrance,
        transform: [{ perspective: 900 }, { rotateY }, { rotateX }, { scale: entrance }, { translateY }, { translateX: shakeX }],
        shadowColor: tint,
      }]}>
        <View style={styles.particleRow}>
          {particles.map((particle, index) => (
            <Text key={index} style={[styles.particle, { transform: [{ translateY: index % 2 ? -12 : 8 }] }]}>{particle}</Text>
          ))}
        </View>
        <Text style={styles.megaLabel}>{incoming.coinCost >= 100000 ? 'هدية أسطورية وصلت!' : 'هدية وصلت!'}</Text>
        <Animated.View style={{ transform: [{ perspective: 700 }, { rotateY }, { rotateX }, { scale: entrance.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1.08] }) }] }}>
          <View style={{ width: incoming.coinCost >= 100000 ? 86 : 70, height: incoming.coinCost >= 100000 ? 86 : 70, alignItems: "center", justifyContent: "center", marginVertical: 0 }}><Text style={{ fontSize: incoming.coinCost >= 100000 ? 66 : 54 }}>{incoming.emoji || "🎁"}</Text></View>
        </Animated.View>
        <Text style={[styles.effectTitle, { color: tint }]}>{incoming.name}</Text>
        <Text style={styles.effectSubtitle}>
          {incoming.luckyReward ? '🍀 ' + incoming.sender + ' أرسل ' + incoming.name + ' إلى ' + (incoming.recipient || 'صاحب البث') + ' وفتح جائزة!' : incoming.sender + ' أرسل إلى ' + (incoming.recipient || 'صاحب البث') + ' • ' + incoming.name + (incoming.quantity > 1 ? ' × ' + incoming.quantity : '')}
        </Text>
        {incoming.luckyReward ? (
          <View style={styles.luckyWinBanner}>
            <Text style={styles.luckyWinTitle}>🎉 مبروك! المحظوظ كسب</Text>
            {incoming.luckyReward.guaranteed ? <Text style={styles.luckyGuaranteedLabel}>👑 الجائزة الكبرى المضمونة</Text> : null}
            <Text style={styles.luckyWinReward}>{incoming.luckyReward.emoji || '✨'} {incoming.luckyReward.name}</Text>
            <Text style={styles.luckyWinRarity}>{incoming.luckyReward.rarity_label || incoming.luckyReward.rarity || 'جائزة مميزة'}</Text>
          </View>
        ) : null}
        {incoming.coinCost >= 100000 ? (
          <Text style={[styles.valueLabel, { color: tint }]}> {incoming.coinCost.toLocaleString('ar-EG')} عملة </Text>
        ) : null}
      </Animated.View>
    </View>
  ) : null;

  return (
    <>
      {liveSoundToggle}
      {voiceGiftFeedLayer}
      {voiceComboLayer}
      {incomingEffect}
      {!profileMode && (voiceRoomId || roomName) ? (
        <View style={styles.voiceGiftSideRail}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={voiceGiftRailOpen ? 'إغلاق قائمة الهدايا والمخزون' : 'فتح قائمة الهدايا والمخزون'}
            onPress={() => setVoiceGiftRailOpen((open) => !open)}
            activeOpacity={0.88}
            style={styles.voiceGiftRailToggle}
          >
            <Text style={styles.voiceGiftRailArrow}>{voiceGiftRailOpen ? '›' : '‹'}</Text>
            <Text style={styles.voiceGiftRailIcon}>🎁</Text>
            <Text style={styles.voiceGiftRailLabel}>القائمة</Text>
          </TouchableOpacity>
          {voiceGiftRailOpen ? (
            <View style={styles.voiceGiftSideOptions}>
              <TouchableOpacity
                disabled={!receiverId && !isHost}
                accessibilityRole="button"
                onPress={() => {
                  setGiftMode('fixed');
                  setGiftPanelTab('gifts');
                  setSelectedGift(null);
                  setVisible(true);
                  setVoiceGiftRailOpen(false);
                }}
                style={[styles.voiceGiftSideButton, !receiverId && !isHost && { opacity: 0.45 }]}
              >
                <Text style={styles.voiceGiftSideButtonIcon}>🎁</Text>
                <Text style={styles.voiceGiftSideButtonText}>الهدايا</Text>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => {
                  setGiftPanelTab('inventory');
                  loadLuckyInventory();
                  setVisible(true);
                  setVoiceGiftRailOpen(false);
                }}
                style={[styles.voiceGiftSideButton, styles.voiceInventorySideButton]}
              >
                <Text style={styles.voiceGiftSideButtonIcon}>🎒</Text>
                <Text style={styles.voiceGiftSideButtonText}>مخزوني</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
      ) : (
        <View style={styles.giftActionRow}>
          <TouchableOpacity disabled={!receiverId && !isHost} style={[styles.openButton, !receiverId && !isHost && { opacity: 0.45 }]} onPress={() => { const nextTab = isHost ? 'inventory' : 'gifts'; setGiftMode('fixed'); setGiftPanelTab(nextTab); if (nextTab === 'inventory') loadLuckyInventory(); setVisible(true); }}>
            <Text style={styles.openButtonText}>{isHost ? '🎒 مخزوني' : profileMode ? '🎁 إرسال هدية' : '🎁 الهدايا'}</Text>
          </TouchableOpacity>
          {!profileMode && roomName ? (
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="فتح الهدايا المحظوظة" style={styles.luckyGameButton} onPress={() => { setGiftMode('lucky'); setGiftPanelTab('gifts'); setSelectedCategory('all'); setSelectedGift(gifts[0] || null); loadLuckyInventory(); setVisible(true); }} activeOpacity={0.88}>
              <Text style={styles.openButtonText}>🍀 الهدايا المحظوظة</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      )}
      {!profileMode && (voiceRoomId || roomName) && quickGiftVisible && selectedGift ? (
        <View style={styles.quickGiftDock} pointerEvents="box-none">
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={'إرسال هدية ' + selectedGift.name}
            onPress={sendQuickGift}
            disabled={sending || !giftConnectionReady}
            activeOpacity={0.78}
            style={[styles.quickGiftCircle, (sending || !giftConnectionReady) && { opacity: 0.65 }]}
          >
            <Text style={styles.quickGiftEmoji}>{selectedGift.emoji || '🎁'}</Text>
            {quickGiftSentCount > 0 ? (
              <View style={styles.quickGiftCombo}><Text style={styles.quickGiftComboText}>×{quickGiftSentCount}</Text></View>
            ) : null}
            {sending ? <ActivityIndicator color="#FFFFFF" size="small" style={styles.quickGiftSpinner} /> : null}
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="إغلاق دائرة إرسال الهدية" onPress={dismissQuickGift} style={styles.quickGiftClose}>
            <Text style={styles.quickGiftCloseText}>×</Text>
          </TouchableOpacity>
        </View>
      ) : null}
      {sendNotice ? <View style={styles.sendNotice}><Text style={styles.sendNoticeText}>{sendNotice}</Text></View> : null}
      {visible ? <View style={styles.modalOverlay}>
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{giftPanelTab === 'inventory' ? '🎒 مخزون المحظوظ' : 'هدايا YOYO LIVE ✨'}</Text>
              <View style={styles.sheetHeaderActions}>
                <TouchableOpacity onPress={toggleGiftSounds} style={styles.soundHeaderButton} accessibilityLabel={soundEnabled ? 'كتم أصوات الهدايا' : 'تشغيل أصوات الهدايا'}><Text style={styles.soundHeaderText}>{soundEnabled ? '🔊' : '🔇'}</Text></TouchableOpacity>
                <TouchableOpacity onPress={() => setVisible(false)}><Text style={styles.close}>إغلاق ✕</Text></TouchableOpacity>
              </View>
            </View>
            <View style={styles.giftSectionTabs}>
              {!isHost ? (
                <TouchableOpacity onPress={() => setGiftPanelTab('gifts')} style={[styles.giftSectionTab, giftPanelTab === 'gifts' && styles.giftSectionTabActive]}>
                  <Text style={styles.giftSectionTabText}>🎁 الهدايا</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity onPress={() => { setGiftPanelTab('inventory'); loadLuckyInventory(); }} style={[styles.giftSectionTab, giftPanelTab === 'inventory' && styles.giftSectionTabActive]}>
                <Text style={styles.giftSectionTabText}>🎒 مخزون المحظوظ</Text>
              </TouchableOpacity>
            </View>
            {giftPanelTab === 'inventory' ? (
              <View style={styles.inventoryArea}>
                <Text style={styles.inventoryIntro}>الجوائز التي كسبتها من الهدايا المحظوظة محفوظة هنا. لا تمنح كوينز أو نقاط سحب نقدي.</Text>
                {luckyInventoryLoading ? <ActivityIndicator color={COLORS.gold} size="large" style={{ marginTop: 20 }} /> : (
                  <>
                    {!!luckyInventoryError && <TouchableOpacity onPress={loadLuckyInventory} style={styles.inventoryError}><Text style={styles.inventoryErrorText}>{luckyInventoryError} • إعادة المحاولة</Text></TouchableOpacity>}
                    <ScrollView style={styles.inventoryScroll} showsVerticalScrollIndicator={false}>
                      {luckyInventoryRows.map((row) => {
                        const reward = luckyRewardCatalog.find((item) => item.id === row.reward_id);
                        if (!reward) return null;
                        return (
                          <View key={row.reward_id} style={styles.inventoryItem}>
                            <Text style={styles.inventoryEmoji}>{reward.emoji || '🎁'}</Text>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.inventoryName}>{reward.name}</Text>
                              <Text style={styles.inventoryMeta}>{reward.rarity_label || reward.rarity || 'جائزة'} • الكمية: {Number(row.quantity || 0).toLocaleString('ar-EG')}</Text>
                            </View>
                            {reward.reward_type === 'profile_frame' ? (
                              <TouchableOpacity disabled={!!equippingLuckyReward} onPress={() => equipLuckyReward(reward)} style={styles.inventoryUse}>
                                {equippingLuckyReward === reward.id ? <ActivityIndicator color={COLORS.white} size="small" /> : <Text style={styles.inventoryUseText}>استخدام</Text>}
                              </TouchableOpacity>
                            ) : <Text style={styles.inventoryOwned}>مملوك ✓</Text>}
                          </View>
                        );
                      })}
                      {!luckyInventoryRows.length && <Text style={styles.inventoryEmpty}>لسه مفيش جوائز في المخزون. اختار «هدية محظوظة» عند إرسال هدية أثناء البث أو الغرفة الصوتية.</Text>}
                    </ScrollView>
                  </>
                )}
              </View>
            ) : (
              <>
            <Text style={styles.balance}>رصيدك: 🪙 <Text style={styles.balanceValue}>{Number(balance).toLocaleString('en-US')}</Text></Text>
            <Text style={styles.catalogHint}>اختار هديتك، وحدد العدد، وشوف إجمالي الكوينز قبل الإرسال.</Text>
            {!profileMode && (roomName || voiceRoomId) ? (
              <>
              <View style={styles.giftModeRow}>
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => { setGiftMode('free'); setSelectedFreeGift(FREE_GIFTS[0]); setSelectedGift(null); }}
                  style={[styles.giftModeButton, giftMode === 'free' && styles.giftModeButtonActive]}
                >
                  <Text style={styles.giftModeText}>✨ الهدايا المجانية</Text>
                  <Text style={styles.giftModeHint}>تأثيرات بدون نقاط</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => { setGiftMode('fixed'); setSelectedGift(null); }}
                  style={[styles.giftModeButton, giftMode === 'fixed' && styles.giftModeButtonActive]}
                >
                  <Text style={styles.giftModeText}>🎁 الهدايا الثابتة</Text>
                  <Text style={styles.giftModeHint}>سعر محدد قبل الإرسال</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => { setGiftMode('lucky'); setSelectedGift(null); }}
                  style={[styles.giftModeButton, giftMode === 'lucky' && styles.giftModeLuckyActive]}
                >
                  <Text style={styles.giftModeText}>🍀 الهدايا المحظوظة</Text>
                  <Text style={styles.giftModeHint}>محاولة وجائزة محتملة</Text>
                </TouchableOpacity>
              </View>
              {giftMode !== 'free' ? <Text style={[styles.giftModeSectionTitle, giftMode === 'lucky' && styles.giftModeLuckyTitle]}>
                {giftMode === 'lucky' ? '🍀 قسم الهدايا المحظوظة' : '🎁 قسم الهدايا الثابتة'}
              </Text> : <Text style={styles.giftModeSectionTitle}>✨ اختار تأثيرًا مجانيًا يظهر لكل الموجودين في البث</Text>}
              </>
            ) : null}
            {!profileMode && (roomName || voiceRoomId) && giftMode === 'lucky' ? (
              <>
                <View style={styles.luckySafetyNote}>
                  <Text style={styles.luckySafetyLine}>اختار أي هدية من الكتالوج؛ كل اختيار يصبح محاولة محظوظة بنفس سعر الهدية.</Text>
                  <Text style={styles.luckySafetyLine}>المضيف يحصل على 70% كالمعتاد، ومكافأتك تجميلية فقط وليست كوينز أو نقاط سحب.</Text>
                  <Text style={styles.luckySafetyLine}>لو جربت 20 مرة مدفوعة ومجتش الجائزة الكبرى، المحاولة رقم 21 مضمونة. المتبقي {Number(luckyGuaranteeRemaining).toLocaleString('en-US')} محاولة.</Text>
                </View>
                {luckyRewardCatalog.filter((reward) => reward.active && Number(reward.weight) > 0).length ? (
                  <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false} style={{ maxHeight: 112 }} contentContainerStyle={{ backgroundColor: COLORS.card, borderRadius: 12, borderWidth: 1, borderColor: '#46624A', padding: 8, marginBottom: 6, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 7 }}>
                    <Text style={{ color: '#A9DDB2', fontSize: 11, fontWeight: '900', textAlign: 'right', marginBottom: 6 }}>🎯 فرص الجوائز قبل الإرسال</Text>
                    <Text style={styles.oddsDisclaimer}>الفرصة بتتغير كل مرة، ومش معناها إنك هتاخد كل الجوائز دي.</Text>
                    {luckyRewardCatalog.filter((reward) => reward.active && Number(reward.weight) > 0).sort((a, b) => Number(b.weight) - Number(a.weight)).map((reward) => {
                      const activeRewards = luckyRewardCatalog.filter((item) => item.active && Number(item.weight) > 0);
                      const totalWeight = activeRewards.reduce((sum, item) => sum + Number(item.weight || 0), 0);
                      const chance = totalWeight ? (Number(reward.weight) * 100 / totalWeight) : 0;
                      return (
                        <View key={reward.id} style={styles.luckyRewardCard}>
                          <Text style={styles.luckyRewardName}>{reward.emoji || '🎁'} {reward.name}</Text>
                          <Text style={styles.luckyRewardChance}>{chance.toFixed(chance % 1 ? 1 : 0)}% فرصة</Text>
                        </View>
                      );
                    })}
                  </ScrollView>
                ) : null}
              </>
            ) : null}
            {giftMode === 'free' ? (
              <View style={styles.freeGiftGrid}>
                {FREE_GIFTS.map((gift) => (
                  <TouchableOpacity key={gift.id} style={[styles.gift, styles.freeGiftCard, selectedFreeGift.id === gift.id && styles.giftSelected]} onPress={() => setSelectedFreeGift(gift)}>
                    <Text style={styles.giftEmoji}>{gift.emoji}</Text>
                    <Text style={styles.giftName}>{gift.name}</Text>
                    <Text style={styles.freeGiftPrice}>مجاني</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : (
            <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
              {CATEGORIES.map((item) => (
                <TouchableOpacity key={item.id}
                  style={[styles.tab, selectedCategory === item.id && styles.tabActive]}
                  onPress={() => { setSelectedCategory(item.id); setSelectedGift(null); }}>
                  <Text style={[styles.tabText, selectedCategory === item.id && styles.tabTextActive]}>{item.label}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            {loading ? <ActivityIndicator color={COLORS.pink} /> : (
              <ScrollView style={styles.giftScroll} showsVerticalScrollIndicator={false}>
                <View style={styles.grid}>
                  {visibleGifts.map((gift) => (
                    <TouchableOpacity key={gift.id}
                      style={[styles.gift, selectedGift?.id === gift.id && styles.giftSelected,
                        Number(gift.coin_cost) >= 100000 && styles.megaGift]}
                      onPress={() => {
                        setSelectedGift(gift);
                        setQuantity(1);
                        if (voiceRoomId || roomName) {
                          setQuickGiftSentCount(0);
                          quickGiftActiveRef.current = true;
                          setQuickGiftVisible(true);
                          setVisible(false);
                          scheduleQuickGiftHide();
                        }
                      }}>
                      <Text style={styles.giftEmoji}>{gift.emoji}</Text>
                      <Text style={styles.giftName} numberOfLines={2}>{gift.name}</Text>
                      <Text style={styles.giftPrice}>🪙 {Number(gift.coin_cost).toLocaleString('ar-EG')}</Text>
                      {selectedCategory === 'top' && popularGiftCounts[gift.id] ? <Text style={styles.popularTag}>🔥 {Number(popularGiftCounts[gift.id]).toLocaleString('ar-EG')} إرسال</Text> : null}
                      {Number(gift.coin_cost) >= 100000 ? <Text style={styles.megaTag}>فائقة الندرة</Text> : Number(gift.coin_cost) >= 1000 ? <Text style={styles.megaTag}>VIP</Text> : null}
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>
            )}
            {!!selectedGift && giftMode !== 'free' && (
              <View style={styles.footer}>
                <View style={styles.selectedGiftPreview}>
                  <View style={styles.previewWrap}>
                    <View style={styles.previewStage}>
                      <Text style={styles.previewEmojiLarge}>{selectedGift.emoji || "🎁"}</Text>
                    </View>
                    <TouchableOpacity accessibilityRole="button" onPress={() => setPreviewVisible(true)} style={styles.previewCaptionButton}><Text style={styles.previewCaption}>معاينة الهدية</Text></TouchableOpacity>
                  </View>
                </View>
                <View style={styles.quantityRow}>
                  {[1, 5, 10, 50, 99].map((value) => (
                    <TouchableOpacity key={value} style={[styles.quantity, quantity === value && styles.quantityActive]}
                      onPress={() => setQuantity(value)}>
                      <Text style={styles.quantityText}>×{value}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <Text style={styles.totalCost}>الإجمالي: {(Number(selectedGift.coin_cost) * quantity).toLocaleString('ar-EG')} كوينز</Text>
                {!profileMode && (roomName || voiceRoomId) && giftMode === 'lucky' ?
                  <Text style={styles.luckySafetyNote}>لن يتم خصم أي كوينز إضافية مقابل المحظوظ.</Text> : null}
                <TouchableOpacity style={[styles.sendButton, (sending || !receiverId || (!profileMode && !giftConnectionReady)) && { opacity: 0.6 }]}
                  onPress={sendGift} disabled={sending || (!profileMode && !giftConnectionReady)}>
                  {sending ? <ActivityIndicator color="#fff" /> : !receiverId ? <Text style={styles.sendText}>اختر مستلمًا أولًا</Text> : (!profileMode && !giftConnectionReady) ?
                    <Text style={styles.sendText}>جاري الاتصال بغرفة الهدايا...</Text> :
                    <Text style={styles.sendText}>إرسال {selectedGift.emoji} — {(Number(selectedGift.coin_cost) * quantity).toLocaleString('ar-EG')} عملة</Text>}
                </TouchableOpacity>
              </View>
            )}
            </>
            )}
            {giftMode === 'free' ? (
              <View style={styles.freeGiftFooter}>
                <Text style={styles.freeGiftNote}>هدية بصرية فقط • لا تخصم نقاطًا ولا تضيف أرباحًا</Text>
                <TouchableOpacity style={[styles.sendButton, (!giftConnectionReady || sending) && { opacity: 0.6 }]} onPress={sendFreeGift} disabled={!giftConnectionReady || sending}>
                  {sending ? <ActivityIndicator color="#fff" /> : <Text style={styles.sendText}>إرسال {selectedFreeGift.emoji} مجانًا</Text>}
                </TouchableOpacity>
              </View>
            ) : null}
            </>
          </View>
        </View>
        {previewVisible && selectedGift ? (
          <View style={styles.previewModalOverlay}>
            <View style={styles.previewModalCard}>
              <Text style={styles.previewModalEmoji}>{selectedGift.emoji || '🎁'}</Text>
              <Text style={styles.previewModalName}>{selectedGift.name}</Text>
              <Text style={styles.previewModalPrice}>🪙 {Number(selectedGift.coin_cost).toLocaleString('ar-EG')} كوينز</Text>
              <TouchableOpacity onPress={() => setPreviewVisible(false)} style={styles.previewModalClose}><Text style={styles.previewModalCloseText}>إغلاق</Text></TouchableOpacity>
            </View>
          </View>
        ) : null}
      </View> : null}
    </>
  );
}

const styles = StyleSheet.create({
  hostSoundToggle: { position: 'absolute', top: 12, right: 12, zIndex: 100, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 16, backgroundColor: 'rgba(20,14,30,0.92)', borderWidth: 1, borderColor: '#6C557D' },
  liveSoundToggle: { position: 'absolute', left: 14, right: undefined, top: undefined, bottom: 276, zIndex: 125, elevation: 38, width: 48, height: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(48,38,68,0.98)', borderWidth: 1.5, borderColor: '#B79AFF' },
  voiceLiveSoundToggle: { top: 118, bottom: undefined, left: undefined, right: 16, minHeight: 48, width: 48, height: 48, paddingVertical: 8, paddingHorizontal: 8 },
  voiceOpenButton: { bottom: 134, left: undefined, right: 16, paddingVertical: 10, paddingHorizontal: 16, minHeight: 42 },
  soundSetting: { alignSelf: 'center', paddingVertical: 7, paddingHorizontal: 10, borderRadius: 10, backgroundColor: COLORS.card2, marginTop: 0, marginBottom: 0 },
  sheetHeaderActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  soundHeaderButton: { width: 36, height: 34, borderRadius: 10, backgroundColor: COLORS.card2, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#67527D' },
  soundHeaderText: { color: COLORS.white, fontSize: 17 },
  oddsDisclaimer: { color: '#C8BED2', fontSize: 10, lineHeight: 16, textAlign: 'right', marginBottom: 6 },
  soundToggleText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  giftActionRow: { position: 'absolute', left: 14, right: 14, bottom: 222, zIndex: 110, elevation: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14 },
  voiceGiftSideRail: { position: 'absolute', right: 8, bottom: 124, zIndex: 140, elevation: 55, flexDirection: 'row-reverse', alignItems: 'center', gap: 7 },
  quickGiftDock: { position: 'absolute', left: 16, bottom: 190, zIndex: 175, elevation: 70, alignItems: 'center', justifyContent: 'center' },
  quickGiftCircle: { width: 62, height: 62, borderRadius: 31, backgroundColor: 'rgba(45,29,66,0.97)', borderWidth: 2, borderColor: '#F5C451', alignItems: 'center', justifyContent: 'center', shadowColor: '#F5C451', shadowOpacity: 0.55, shadowRadius: 10, elevation: 12 },
  quickGiftEmoji: { fontSize: 32, textAlign: 'center' },
  quickGiftCombo: { position: 'absolute', top: -13, right: -12, minWidth: 34, height: 25, paddingHorizontal: 6, borderRadius: 13, backgroundColor: '#F5C451', borderWidth: 1, borderColor: '#FFF0B8', alignItems: 'center', justifyContent: 'center' },
  quickGiftComboText: { color: '#26172F', fontSize: 12, fontWeight: '900' },
  quickGiftSpinner: { position: 'absolute', bottom: -22 },
  quickGiftClose: { position: 'absolute', top: -8, left: -8, width: 22, height: 22, borderRadius: 11, backgroundColor: '#31243F', borderWidth: 1, borderColor: '#D5C5EA', alignItems: 'center', justifyContent: 'center' },
  quickGiftCloseText: { color: '#FFFFFF', fontSize: 17, lineHeight: 19, fontWeight: '900' },
  voiceGiftRailToggle: { width: 42, minHeight: 88, borderRadius: 15, paddingVertical: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(47,31,70,0.97)', borderWidth: 1.5, borderColor: '#B99AFF', shadowColor: '#A78BFA', shadowOpacity: 0.45, shadowRadius: 9, elevation: 9 },
  voiceGiftRailArrow: { color: '#FFFFFF', fontSize: 23, fontWeight: '900', lineHeight: 25 },
  voiceGiftRailIcon: { fontSize: 20, marginTop: 2 },
  voiceGiftRailLabel: { color: '#E9DFFF', fontSize: 9, fontWeight: '900', marginTop: 3 },
  voiceGiftSideOptions: { width: 112, gap: 8, padding: 7, borderRadius: 15, backgroundColor: 'rgba(17,12,27,0.97)', borderWidth: 1, borderColor: '#7652A8' },
  voiceGiftSideButton: { minHeight: 47, borderRadius: 11, backgroundColor: '#68418C', borderWidth: 1, borderColor: '#C39BFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 5 },
  voiceInventorySideButton: { backgroundColor: '#3B315A', borderColor: '#E4BD69' },
  voiceGiftSideButtonIcon: { fontSize: 16 },
  voiceGiftSideButtonText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  openButton: { flex: 1, minHeight: 42, backgroundColor: '#B84F91', borderWidth: 1, borderColor: '#F7B4DA', borderRadius: 12, paddingVertical: 6, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  luckyGameButton: { flex: 1, minHeight: 42, backgroundColor: '#347B55', borderWidth: 1, borderColor: '#A8F0BE', borderRadius: 12, paddingVertical: 6, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  voiceLuckyGameButton: { bottom: undefined, right: undefined },
  openButtonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 11, textAlign: 'center' },
  sendNotice: { position: 'absolute', right: 16, bottom: 296, backgroundColor: 'rgba(25,20,36,0.94)', borderWidth: 1, borderColor: '#4D3A65', borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12, zIndex: 30 },
  sendNoticeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  modalOverlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 1000, elevation: 30 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.42)', justifyContent: 'flex-end', paddingHorizontal: 8, paddingBottom: 38 },
  sheet: { backgroundColor: COLORS.bg, borderRadius: 22, paddingHorizontal: 12, paddingTop: 12, paddingBottom: 10, maxHeight: '76%', borderWidth: 1, borderColor: '#45375B' },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  sheetTitle: { color: COLORS.white, fontSize: 18, fontWeight: '900', flex: 1, marginRight: 12, textAlign: 'right' },
  close: { color: COLORS.muted, fontSize: 13 },
  balance: { color: COLORS.gold, textAlign: 'right', marginBottom: 6, fontWeight: 'bold', fontSize: 14 },
  balanceValue: { color: COLORS.gold, writingDirection: 'ltr', textAlign: 'left', fontVariant: ['tabular-nums'] },
  catalogHint: { color: COLORS.muted, fontSize: 11, textAlign: 'right', marginBottom: 8 },
  giftModeRow: { flexDirection: 'row', gap: 7, justifyContent: 'center', marginBottom: 8 },
  freeGiftGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, paddingVertical: 10 },
  freeGiftCard: { width: '31%', minHeight: 105, borderColor: '#5B4382' },
  freeGiftPrice: { color: '#A9DDB2', fontSize: 11, fontWeight: '900', marginTop: 3 },
  freeGiftFooter: { paddingTop: 8, gap: 8 },
  freeGiftNote: { color: '#A9DDB2', fontSize: 11, fontWeight: '800', textAlign: 'center' },
  giftSectionTabs: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  giftSectionTab: { flex: 1, paddingVertical: 10, borderRadius: 12, backgroundColor: COLORS.card2, alignItems: 'center', borderWidth: 1, borderColor: '#45375B' },
  giftSectionTabActive: { backgroundColor: '#49305E', borderColor: COLORS.pink },
  giftSectionTabText: { color: COLORS.white, fontWeight: '900', fontSize: 12 },
  inventoryArea: { minHeight: 150, maxHeight: 300 },
  inventoryIntro: { color: COLORS.muted, fontSize: 11, lineHeight: 18, textAlign: 'right', marginBottom: 10 },
  inventoryScroll: { maxHeight: 240 },
  inventoryItem: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 11, marginBottom: 8, borderRadius: 13, backgroundColor: COLORS.card, borderWidth: 1, borderColor: '#45375B' },
  inventoryEmoji: { fontSize: 27, width: 38, textAlign: 'center' },
  inventoryName: { color: COLORS.white, fontWeight: '900', textAlign: 'right' },
  inventoryMeta: { color: COLORS.muted, fontSize: 10, textAlign: 'right', marginTop: 4 },
  inventoryUse: { backgroundColor: '#4A315F', borderRadius: 10, paddingVertical: 9, paddingHorizontal: 12, borderWidth: 1, borderColor: COLORS.gold },
  inventoryUseText: { color: COLORS.gold, fontWeight: '900', fontSize: 11 },
  inventoryOwned: { color: '#9FE0B8', fontSize: 10, fontWeight: '900' },
  inventoryEmpty: { color: COLORS.muted, textAlign: 'center', lineHeight: 22, padding: 20, backgroundColor: COLORS.card, borderRadius: 12 },
  inventoryError: { padding: 10, borderRadius: 10, backgroundColor: '#482336', marginBottom: 8 },
  inventoryErrorText: { color: '#FFD3DE', textAlign: 'center', fontSize: 11, fontWeight: '800' },
  giftModeButton: { flex: 1, minWidth: 0, minHeight: 58, paddingVertical: 8, paddingHorizontal: 6, borderRadius: 14, backgroundColor: COLORS.card2, borderWidth: 1, borderColor: '#45375B', alignItems: 'center', justifyContent: 'center', gap: 3 },
  giftModeButtonActive: { backgroundColor: '#4A3B65', borderColor: COLORS.gold },
  giftModeLuckyActive: { backgroundColor: '#3C3150', borderColor: '#8EDB9B' },
  giftModeText: { color: COLORS.white, fontWeight: '900', fontSize: 12, textAlign: 'center' },
  giftModeHint: { color: '#C8BED2', fontSize: 9, textAlign: 'center', fontWeight: '700' },
  giftModeSectionTitle: { color: '#E6D9FF', fontSize: 12, fontWeight: '900', textAlign: 'right', marginBottom: 5 },
  giftModeLuckyTitle: { color: '#A9DDB2' },
  luckySafetyNote: { color: '#BCE8C4', fontSize: 10, lineHeight: 15, textAlign: 'center', paddingHorizontal: 8, paddingVertical: 5, marginVertical: 3, backgroundColor: 'rgba(34,72,49,0.22)', borderRadius: 9, gap: 2 },
  luckySafetyLine: { color: '#BCE8C4', fontSize: 12, lineHeight: 19, textAlign: 'center' },
  totalCost: { color: COLORS.gold, textAlign: 'center', fontSize: 13, fontWeight: '900' },
  popularTag: { color: '#FFB86B', fontSize: 9, fontWeight: '900', marginTop: 3 },
  tabs: { gap: 8, paddingBottom: 12 },
  tab: { backgroundColor: COLORS.card2, borderRadius: 16, paddingHorizontal: 15, paddingVertical: 9 },
  tabActive: { backgroundColor: COLORS.pink },
  tabText: { color: COLORS.muted, fontWeight: 'bold' },
  tabTextActive: { color: '#fff' },
  giftScroll: { maxHeight: 164, flexShrink: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, paddingBottom: 14 },
  gift: { width: '23.5%', minHeight: 88, backgroundColor: COLORS.card, borderRadius: 11, padding: 4, paddingBottom: 5, alignItems: 'center', borderWidth: 1, borderColor: COLORS.card2, marginBottom: 3 },
  giftSelected: { borderColor: COLORS.gold, backgroundColor: '#30243A' },
  megaGift: { borderColor: '#A783D5', backgroundColor: '#211832' },
  megaTag: { color: '#D6B4FF', fontSize: 9, fontWeight: '900', marginTop: 4 },
  giftEmoji: { fontSize: 26, lineHeight: 30, marginBottom: 2 },
  giftName: { color: COLORS.white, fontSize: 12, lineHeight: 16, minHeight: 32, fontWeight: '900', textAlign: 'center', width: '100%' },
  giftPrice: { color: COLORS.gold, fontSize: 11, marginTop: 4 },
  footer: { marginTop: 6, paddingBottom: 2, gap: 5 },
  selectedGiftPreview: { alignItems: 'center', justifyContent: 'center', minHeight: 48, marginBottom: 0, overflow: 'visible' },
  previewWrap: { alignItems: 'center', justifyContent: 'center', gap: 3 },
  previewStage: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#241B35', borderWidth: 1.5, borderColor: '#8A5BEA', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', shadowColor: '#B78BFF', shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 },
  previewEmojiLarge: { fontSize: 26, textAlign: 'center', includeFontPadding: false },
  selectedPreviewEmoji: { fontSize: 44, textShadowColor: '#F5C451', textShadowRadius: 10 },
  previewEmoji: { fontSize: 36, textShadowColor: '#F5C451', textShadowRadius: 8 },
  previewCaptionButton: { paddingVertical: 7, paddingHorizontal: 14, borderRadius: 11, borderWidth: 1, borderColor: '#B79AFF', backgroundColor: '#34254A', marginTop: 2 },
  previewCaption: { color: '#FFFFFF', fontSize: 12, fontWeight: '900', textAlign: 'center' },
  previewModalOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 2200, elevation: 2200, backgroundColor: 'rgba(5,3,10,0.88)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  previewModalCard: { width: '100%', maxWidth: 300, backgroundColor: COLORS.card, borderWidth: 1.5, borderColor: COLORS.gold, borderRadius: 22, padding: 22, alignItems: 'center', gap: 10 },
  previewModalEmoji: { fontSize: 52, textAlign: 'center' },
  previewModalName: { color: COLORS.white, fontSize: 17, fontWeight: '900', textAlign: 'center' },
  previewModalPrice: { color: COLORS.gold, fontSize: 13, fontWeight: '900' },
  previewModalClose: { backgroundColor: COLORS.pink, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 26, marginTop: 5 },
  previewModalCloseText: { color: COLORS.white, fontWeight: '900' },
  quantityRow: { flexDirection: 'row', direction: 'ltr', justifyContent: 'space-between', alignItems: 'center', gap: 9, paddingHorizontal: 2, marginVertical: 2 },
  quantity: { flex: 1, maxWidth: 58, minHeight: 32, paddingVertical: 5, paddingHorizontal: 4, borderRadius: 10, backgroundColor: COLORS.card2, alignItems: 'center', justifyContent: 'center' },
  quantityActive: { backgroundColor: '#704078' },
  quantityText: { color: '#fff', fontWeight: 'bold' },
  sendButton: { backgroundColor: COLORS.pink, borderRadius: 12, padding: 10, minHeight: 44, alignItems: 'center', justifyContent: 'center', marginBottom: 0, marginTop: 2 },
  sendText: { color: '#fff', fontWeight: '900' },
  voiceGiftFeedLayer: { position: 'absolute', left: 12, right: 72, top: 88, zIndex: 91, elevation: 22, flexDirection: 'row', alignItems: 'center', gap: 5 },
  voiceGiftFeedItem: { flex: 1, minWidth: 0, minHeight: 36, borderRadius: 12, paddingHorizontal: 5, paddingVertical: 4, backgroundColor: 'rgba(29,20,46,0.92)', borderWidth: 1, borderColor: '#8964C2', flexDirection: 'row', alignItems: 'center', gap: 3 },
  voiceGiftFeedAvatar: { width: 22, height: 22, borderRadius: 11, borderWidth: 1, borderColor: '#F5C451' },
  voiceGiftFeedAvatarFallback: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#49345F', alignItems: 'center', justifyContent: 'center' },
  voiceGiftFeedSender: { color: '#FFFFFF', fontSize: 8, fontWeight: '900', maxWidth: 48 },
  voiceGiftFeedName: { color: '#E6D9FF', fontSize: 8, fontWeight: '800', flex: 1, minWidth: 0 },
  voiceGiftFeedQty: { color: '#8FE0A8', fontSize: 9, fontWeight: '900' },
  voiceComboStack: { position: 'absolute', left: 12, right: 12, bottom: 126, zIndex: 92, elevation: 24, alignItems: 'stretch' },
  voiceComboBanner: { minHeight: 62, borderRadius: 18, borderWidth: 1.5, borderColor: '#FFD36A', backgroundColor: '#D97819', paddingHorizontal: 10, paddingVertical: 7, flexDirection: 'row', alignItems: 'center', gap: 8, shadowColor: '#FFB52E', shadowOpacity: 0.65, shadowRadius: 12, elevation: 10 },
  voiceComboAvatar: { width: 40, height: 40, borderRadius: 20, borderWidth: 2, borderColor: '#FFF1B8', backgroundColor: '#3B2758' },
  voiceComboAvatarFallback: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#4B326A', alignItems: 'center', justifyContent: 'center' },
  voiceComboText: { flex: 1, minWidth: 0, alignItems: 'flex-end' },
  voiceComboSender: { color: '#FFF9E8', fontSize: 14, fontWeight: '900', textAlign: 'right' },
  voiceComboGift: { color: '#FFF0C2', fontSize: 11, fontWeight: '800', textAlign: 'right', marginTop: 2 },
  voiceComboCount: { color: '#2E8B57', fontSize: 28, fontWeight: '900', textShadowColor: '#FFF4B7', textShadowRadius: 5 },
  effectLayer: { position: 'absolute', left: 12, right: 12, top: '38%', bottom: undefined, zIndex: 80, alignItems: 'center', justifyContent: 'center' },
  effectGlow: { position: 'absolute', width: 142, height: 142, borderWidth: 3, borderRadius: 71, backgroundColor: 'rgba(170,120,255,0.06)' },
  effectCard: { width: 224, maxWidth: '78%', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(13,8,23,0.78)', borderWidth: 1.5, borderRadius: 20, paddingVertical: 8, paddingHorizontal: 12, elevation: 12, shadowOpacity: 0.5, shadowRadius: 14, shadowOffset: { width: 0, height: 0 } },
  particleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 18, marginBottom: 4 },
  particle: { fontSize: 27 },
  megaLabel: { color: '#FFFFFF', fontSize: 10, fontWeight: '900', letterSpacing: 0.6, marginBottom: 2 },
  effectEmoji: { fontSize: 56 },
  megaEmoji: { fontSize: 78 },
  effectTitle: { fontSize: 16, fontWeight: '900', marginTop: 2, textAlign: 'center' },
  effectSubtitle: { color: '#FFFFFF', fontSize: 10, marginTop: 3, textAlign: 'center' },
  luckyRewardCard: { width: '48%', minHeight: 62, padding: 8, borderRadius: 10, backgroundColor: '#211B2D', borderWidth: 1, borderColor: '#51416A', alignItems: 'center', justifyContent: 'center' },
  luckyRewardName: { color: COLORS.white, fontSize: 11, fontWeight: '800', textAlign: 'center' },
  luckyRewardChance: { color: COLORS.gold, fontSize: 10, fontWeight: '900', marginTop: 4 },
  luckyWinBanner: { width: '100%', marginTop: 9, paddingVertical: 8, paddingHorizontal: 9, borderRadius: 12, backgroundColor: 'rgba(87,61,25,0.76)', borderWidth: 1, borderColor: '#F5C451', alignItems: 'center' },
  luckyWinTitle: { color: '#FFE6A6', fontSize: 11, fontWeight: '900' },
  luckyGuaranteedLabel: { color: '#F5C451', fontSize: 12, fontWeight: '900', marginTop: 3 },
  luckyWinReward: { color: '#FFFFFF', fontSize: 16, fontWeight: '900', marginTop: 3, textAlign: 'center' },
  luckyWinRarity: { color: '#F5C451', fontSize: 10, fontWeight: '800', marginTop: 2 },
  valueLabel: { fontSize: 17, fontWeight: '900', marginTop: 10 },
});
