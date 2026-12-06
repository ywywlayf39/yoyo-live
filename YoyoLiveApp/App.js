
import React, { useState, useEffect, useRef } from 'react';
import AuthScreen from './AuthScreen';
import ProfileScreen from './ProfileScreen';
import WalletScreen from './WalletScreen';
import FrameStoreScreen from './FrameStoreScreen';
import PackagesScreen from './PackagesScreen';
import VIPScreen from './VIPScreen';
import ProfileFrame from './ProfileFrame';
import TitleBadge from './TitleBadge';
import AccountScreen from './AccountScreen';
import MyReportsScreen from './MyReportsScreen';
import AdminScreen from './AdminScreen';
import ChatScreen from './ChatScreen';
import InboxScreen from './InboxScreen';
import NotificationsScreen from './NotificationsScreen';
import FollowScreen from './FollowScreen';
import LiveGiftPanel from './LiveGiftPanel';
import LuckyFortuneScreen from './LuckyFortuneScreen';
import ReelsScreen from './ReelsScreen';
import ReferralScreen from './ReferralScreen';
import LiveRoomScreen from './LiveRoomScreen';
import LiveSwipeFeed from './LiveSwipeFeed';
import LiveRoomCard from './LiveRoomCard';
import VoiceRoomsScreen from './VoiceRoomsScreen';
import { supabase } from './supabase';
import {
  Alert,
  AppState,
  Linking,
  Modal,
  View,
    Text,
      StyleSheet,
        ScrollView,
          TouchableOpacity,
            SafeAreaView,
              StatusBar,
              Platform,
              Image,
              } from 'react-native';

              const C = {
                bg: '#0B0912',
                  card: '#191424',
                    card2: '#241B35',
                      purple: '#8655F5',
                        pink: '#F34E9B',
                          white: '#FFFFFF',
  
                          muted: '#AAA1B8',
                              gold: '#F5C451',
                              };

function MemberReportModal({ member, onClose, onSubmit }) {
  const reasons = ['محتوى غير لائق', 'تحرش أو إساءة', 'رسائل مزعجة أو احتيال'];
  return (
    <Modal visible={!!member} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={{flex:1,backgroundColor:'rgba(0,0,0,0.78)',justifyContent:'center',padding:24}}>
        <View style={{backgroundColor:'#171222',borderRadius:22,borderWidth:1,borderColor:'#7950A5',padding:20}}>
          <Text style={{color:'#FFFFFF',fontSize:19,fontWeight:'900',textAlign:'right'}}>إبلاغ عن العضو</Text>
          <Text style={{color:'#AAA1B8',fontSize:12,textAlign:'right',marginTop:8,lineHeight:20}}>{member?.display_name ? 'اختار سبب الإبلاغ عن '+member.display_name : 'اختار سبب الإبلاغ. لن يتم إرسال البلاغ قبل اختيار السبب.'}</Text>
          {reasons.map(reason => (
            <TouchableOpacity key={reason} onPress={()=>onSubmit(reason)} activeOpacity={0.85} style={{marginTop:11,padding:14,borderRadius:12,backgroundColor:'#251B35',borderWidth:1,borderColor:'#49365F'}}>
              <Text style={{color:'#FFFFFF',fontWeight:'800',textAlign:'right'}}>{reason}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity onPress={onClose} activeOpacity={0.85} style={{marginTop:14,padding:14,borderRadius:12,backgroundColor:'#392B45',alignItems:'center',borderWidth:1,borderColor:'#8B6BA6'}}>
            <Text style={{color:'#FFFFFF',fontWeight:'900'}}>إلغاء والرجوع</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}
export default function App() {
  // Protect member photos, private files, and all authenticated app screens from screenshots and recordings.
                                                const [selectedLive, setSelectedLive] = useState(null);
  const [selectedMainTab, setSelectedMainTab] = useState(0);
  const [session, setSession] = useState(null);
  const [passwordRecovery, setPasswordRecovery] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [profileReady, setProfileReady] = useState(false);
  const [currentProfile, setCurrentProfile] = useState(null);
  const [members, setMembers] = useState([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [membersError, setMembersError] = useState('');
  const [profileLoading, setProfileLoading] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutMessage, setLogoutMessage] = useState('');
  const [showWallet, setShowWallet] = useState(false);
  const [showFrameStore, setShowFrameStore] = useState(false);
  const [showPackages, setShowPackages] = useState(false);
  const [showVIP, setShowVIP] = useState(false);
  const [showLuckyFortune, setShowLuckyFortune] = useState(false);
  const [showAccount, setShowAccount] = useState(false);
  const [showMyReports, setShowMyReports] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  // Refresh stale JWT app_metadata once per signed-in user so a newly granted
  // admin role appears without requiring the user to sign out and back in.
  useEffect(() => {
    let active = true;
    const refreshAdminRole = async () => {
      if (!session?.user?.id) {
        if (active) setIsAdmin(false);
        return;
      }
      let currentSession = session;
      if (currentSession.user?.app_metadata?.role !== 'admin' || typeof currentSession.user?.app_metadata?.is_owner !== 'boolean') {
        const { data, error } = await supabase.auth.refreshSession();
        if (!error && data?.session) {
          currentSession = data.session;
          if (active) setSession(data.session);
        }
      }
      if (active) setIsAdmin(currentSession.user?.app_metadata?.role === 'admin');
    };
    refreshAdminRole();
    return () => { active = false; };
  }, [session?.user?.id]);
  const [selectedMember, setSelectedMember] = useState(null);
  const [reportingMember, setReportingMember] = useState(null);
  const [chatMember, setChatMember] = useState(null);
  const [showInbox, setShowInbox] = useState(false);
  const [notificationRows, setNotificationRows] = useState([]);
  const [showNotificationModal, setShowNotificationModal] = useState(false);
  const [showNotificationsScreen, setShowNotificationsScreen] = useState(false);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const lastRealtimeNotificationRef = useRef({ key: '', at: 0 });
  const [showFollowScreen, setShowFollowScreen] = useState(false);
  const [followedSelectedMember, setFollowedSelectedMember] = useState(false);
  const [followCounts, setFollowCounts] = useState({ followers: 0, following: 0 });
  const [followBusy, setFollowBusy] = useState(false);
  const [unreadMessageCount, setUnreadMessageCount] = useState(0);
  const [liveRooms, setLiveRooms] = useState([]);
  const [activeBattles, setActiveBattles] = useState([]);
  const [showDiscover, setShowDiscover] = useState(false);
  const [startingLive, setStartingLive] = useState(false);
  const [showVoiceRooms, setShowVoiceRooms] = useState(false);
  const [showReels, setShowReels] = useState(false);
  const [showReferrals, setShowReferrals] = useState(false);
  const [pendingReferralCode, setPendingReferralCode] = useState('');
  const [selectedCall, setSelectedCall] = useState(null);
  const [incomingCall, setIncomingCall] = useState(null);


  useEffect(() => {
    if (!session?.user?.id) {
      setLiveRooms([]);
      return;
    }

    let active = true;
    let refreshing = false;
    let lastCleanupAt = 0;
    const refreshLiveRooms = async () => {
      if (!active || refreshing) return;
      refreshing = true;
      try {
        // Expire abandoned rooms periodically, while refreshing the feed more often
        // so a missed Realtime event never hides an active broadcaster from viewers.
        if (Date.now() - lastCleanupAt >= 30000) {
          lastCleanupAt = Date.now();
          const { error: cleanupError } = await supabase.rpc('yoyo_expire_stale_live_rooms');
          if (cleanupError) console.warn('YOYO LIVE stale room cleanup:', cleanupError.message);
        }
        const { data, error } = await supabase
          .from('live_rooms')
          .select('id, room_name, host_id, host_name, title, created_at, started_at')
          .eq('status', 'live')
          .gt('last_heartbeat_at', new Date(Date.now() - 45000).toISOString())
          .order('created_at', { ascending: false });
        if (!error && active) {
          const { data: blockRows, error: blockError } = await supabase
            .from('user_blocks')
            .select('blocker_id, blocked_id')
            .or(`blocker_id.eq.${session.user.id},blocked_id.eq.${session.user.id}`);
          const hiddenIds = new Set((blockRows || []).map((row) =>
            row.blocker_id === session.user.id ? row.blocked_id : row.blocker_id
          ));
          const visibleRooms = (data || []).filter((room) => !hiddenIds.has(room.host_id));
          const roomNames = visibleRooms.map((room) => room.room_name);
          const hostIds = [...new Set(visibleRooms.map((room) => room.host_id))];
          if (!visibleRooms.length) {
            setLiveRooms([]);
          } else {
            const activeSince = new Date(Date.now() - 45000).toISOString();
            const [profileResult, viewerResult, giftResult] = await Promise.all([
              supabase.from('member_public_profiles')
                .select('id, display_name, avatar_url, country')
                .in('id', hostIds),
              supabase.from('live_room_viewers')
                .select('room_name, user_id, last_seen_at')
                .in('room_name', roomNames)
                .gte('last_seen_at', activeSince),
              supabase.from('live_gift_events')
                .select('room_name, quantity, created_at')
                .in('room_name', roomNames),
            ]);
            if (!active) return;
            if (blockError) console.warn('YOYO LIVE block list failed:', blockError.message);
            if (profileResult.error) console.warn('YOYO LIVE host cards profiles:', profileResult.error.message);
            if (viewerResult.error) console.warn('YOYO LIVE viewer counts:', viewerResult.error.message);
            if (giftResult.error) console.warn('YOYO LIVE gift ranking:', giftResult.error.message);
            const profilesById = new Map((profileResult.data || []).map((profile) => [profile.id, profile]));
            const viewerCounts = new Map();
            (viewerResult.data || []).forEach((viewer) => {
              const room = visibleRooms.find((item) => item.room_name === viewer.room_name);
              if (!room || viewer.user_id === room.host_id) return;
              if (!viewerCounts.has(viewer.room_name)) viewerCounts.set(viewer.room_name, new Set());
              viewerCounts.get(viewer.room_name).add(viewer.user_id);
            });
            const giftTotals = new Map();
            (giftResult.data || []).forEach((gift) => {
              const room = visibleRooms.find((item) => item.room_name === gift.room_name);
              if (!room || new Date(gift.created_at).getTime() < new Date(room.started_at || room.created_at).getTime()) return;
              giftTotals.set(gift.room_name, (giftTotals.get(gift.room_name) || 0) + Number(gift.quantity || 1));
            });
            const rankedRooms = [...visibleRooms]
              .filter((room) => (giftTotals.get(room.room_name) || 0) > 0)
              .sort((a, b) => (giftTotals.get(b.room_name) || 0) - (giftTotals.get(a.room_name) || 0));
            const rankByRoom = new Map(rankedRooms.slice(0, 3).map((room, index) => [room.room_name, index + 1]));
            setLiveRooms(visibleRooms.map((room) => {
              const profile = profilesById.get(room.host_id) || {};
              return {
                ...room,
                host_name: room.host_name || profile.display_name || 'مذيع YOYO LIVE',
                cover_image: profile.avatar_url || null,
                country: profile.country || '',
                viewer_count: viewerCounts.get(room.room_name)?.size || 0,
                rank: rankByRoom.get(room.room_name) || null,
                is_live: room.status === 'live',
              };
            }));
          }
        }
        if (error) console.error('YOYO LIVE live rooms failed:', error);
      } catch (refreshError) {
        console.error('YOYO LIVE live rooms refresh crashed:', refreshError);
      } finally {
        refreshing = false;
      }
    };

    refreshLiveRooms();
    // Poll as a fallback for devices where the Realtime websocket sleeps or drops.
    const poll = setInterval(refreshLiveRooms, 8000);
    const channel = supabase
      .channel('live-rooms-feed-' + session.user.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'live_rooms' }, refreshLiveRooms)
      .subscribe();

    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshLiveRooms();
    });

    return () => {
      active = false;
      clearInterval(poll);
      appStateSubscription?.remove?.();
      supabase.removeChannel(channel);
    };
  }, [session?.user?.id]);


  useEffect(() => {
    if (!session?.user?.id) {
      setIncomingCall(null);
      return;
    }

    const loadPendingCall = async () => {
      const since = new Date(Date.now() - 45000).toISOString();
      const { data, error } = await supabase.from('live_calls')
        .select('id, room_name, caller_id, receiver_id, call_type, status, created_at')
        .eq('receiver_id', session.user.id)
        .eq('status', 'ringing')
        .gte('created_at', since)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!error && data) {
        setIncomingCall((current) => current?.id === data.id ? current : data);
      }
    };

    loadPendingCall();
    const channel = supabase
      .channel('incoming-calls-' + session.user.id)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'live_calls',
        filter: 'receiver_id=eq.' + session.user.id,
      }, (payload) => {
        if (payload.new?.status === 'ringing') {
          setIncomingCall((current) => current?.id === payload.new.id ? current : payload.new);
        }
      })
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'live_calls',
        filter: 'receiver_id=eq.' + session.user.id,
      }, (payload) => {
        if (payload.new?.status !== 'ringing') {
          setIncomingCall((current) => current?.id === payload.new.id ? null : current);
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [session?.user?.id]);

  useEffect(() => {
    if (!session?.user?.id) {
      setActiveBattles([]);
      return;
    }
    let active = true;
    let loadingBattles = false;
    const refreshActiveBattles = async () => {
      if (loadingBattles) return;
      loadingBattles = true;
      try {
        const { data, error } = await supabase
          .from('yoyo_battles')
          .select('id,host_a_id,host_b_id,room_a,room_b,host_a_name,host_b_name,score_a,score_b,ends_at')
          .eq('status', 'active')
          .gt('ends_at', new Date().toISOString())
          .order('starts_at', { ascending: false })
          .limit(12);
        if (error) throw error;
        const rows = data || [];
        const hostIds = [...new Set(rows.flatMap((battle) => [battle.host_a_id, battle.host_b_id]))];
        let profilesById = new Map();
        if (hostIds.length) {
          const { data: profiles, error: profileError } = await supabase
            .from('member_public_profiles')
            .select('id,display_name,avatar_url')
            .in('id', hostIds);
          if (!profileError) profilesById = new Map((profiles || []).map((profile) => [profile.id, profile]));
        }
        if (active) {
          setActiveBattles(rows.map((battle) => ({
            ...battle,
            host_a_name: battle.host_a_name || profilesById.get(battle.host_a_id)?.display_name || 'المتسابق الأول',
            host_b_name: battle.host_b_name || profilesById.get(battle.host_b_id)?.display_name || 'المتسابق الثاني',
            host_a_avatar: profilesById.get(battle.host_a_id)?.avatar_url || null,
            host_b_avatar: profilesById.get(battle.host_b_id)?.avatar_url || null,
          })));
        }
      } catch (error) {
        console.warn('YOYO LIVE active PK feed:', error?.message || error);
      } finally {
        loadingBattles = false;
      }
    };
    refreshActiveBattles();
    const poll = setInterval(refreshActiveBattles, 8000);
    const channel = supabase.channel('yoyo-active-battles-' + session.user.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'yoyo_battles' }, refreshActiveBattles)
      .subscribe();
    return () => {
      active = false;
      clearInterval(poll);
      supabase.removeChannel(channel);
    };
  }, [session?.user?.id]);

  useEffect(() => {
    if (!incomingCall || !session?.user?.id) return;

    if (selectedCall || selectedLive) {
      supabase.from('live_calls')
        .update({ status: 'rejected' })
        .eq('id', incomingCall.id)
        .eq('receiver_id', session.user.id)
        .eq('status', 'ringing');
      setIncomingCall(null);
      return;
    }

    const callLabel = incomingCall.call_type === 'video' ? 'مكالمة فيديو واردة' : 'مكالمة صوتية واردة';
    Alert.alert(callLabel, 'هناك عضو يحاول الاتصال بك على YOYO LIVE.', [
      {
        text: 'رفض',
        style: 'cancel',
        onPress: async () => {
          const { error } = await supabase.from('live_calls')
            .update({ status: 'rejected' })
            .eq('id', incomingCall.id)
            .eq('receiver_id', session.user.id)
            .eq('status', 'ringing');
          if (error) Alert.alert('تعذر رفض المكالمة', 'حاول مرة أخرى.');
          setIncomingCall(null);
        },
      },
      {
        text: 'قبول',
        onPress: async () => {
          const { data, error } = await supabase.from('live_calls')
            .update({ status: 'accepted' })
            .eq('id', incomingCall.id)
            .eq('receiver_id', session.user.id)
            .eq('status', 'ringing')
            .select('room_name, call_type')
            .maybeSingle();

          if (error || !data) {
            Alert.alert('انتهت المكالمة', 'المكالمة لم تعد متاحة.');
            setIncomingCall(null);
            return;
          }

          setSelectedCall({
            roomName: data.room_name,
            callType: data.call_type,
            name: 'مكالمة YOYO LIVE',
            isCall: true,
          });
          setIncomingCall(null);
        },
      },
    ], { cancelable: false });
  }, [incomingCall, session?.user?.id, selectedCall, selectedLive]);

  useEffect(() => {
    if (!session?.user?.id) {
      setUnreadMessageCount(0);
      return;
    }
    let active = true;
    const refreshUnreadCount = async () => {
      const { count, error } = await supabase
        .from('direct_messages')
        .select('id', { count: 'exact', head: true })
        .eq('recipient_id', session.user.id)
        .is('read_at', null);
      if (!error && active) setUnreadMessageCount(count || 0);
      if (error) console.error('YOYO LIVE unread badge failed:', error);
    };
    refreshUnreadCount();
    const channel = supabase
      .channel('unread-count-' + session.user.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'direct_messages' }, (payload) => {
        if (payload.new?.recipient_id === session.user.id || payload.old?.recipient_id === session.user.id) {
          refreshUnreadCount();
        }
      })
      .subscribe();
    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [session?.user?.id]);
  useEffect(() => {
    let active = true;
    async function loadProfile() {
      if (!session?.user?.id) {
        setProfileReady(false);
        setCurrentProfile(null);
        setProfileLoading(false);
        return;
      }
      setProfileLoading(true);
      const { data, error } = await supabase
        .from('profiles')
         .select('id, display_name, avatar_url, birth_date, selected_frame_code, selected_title')
        .eq('id', session.user.id)
        .maybeSingle();
      if (active && !error && data?.birth_date) {
        const [birthYear, birthMonth, birthDay] = data.birth_date.split('-').map(Number);
        const today = new Date();
        let age = today.getFullYear() - birthYear;
        if (today.getMonth() < birthMonth - 1 || (today.getMonth() === birthMonth - 1 && today.getDate() < birthDay)) age -= 1;
        if (age < 18) {
          await supabase.auth.signOut({ scope: 'local' });
          setSession(null);
          setCurrentProfile(null);
          setProfileReady(false);
          setProfileLoading(false);
          Alert.alert('الخدمة لمن هم 18 عامًا أو أكثر', 'لا يمكن استخدام YOYO LIVE إذا كان عمرك أقل من 18 عامًا.');
          return;
        }
      }
      if (active) {
        setCurrentProfile(!error && data ? data : null);
        setProfileReady(!error && !!data);
        setProfileLoading(false);
      }
    }
    loadProfile();
    return () => { active = false; };
  }, [session]);


  useEffect(() => {
    const referralCode = session?.user?.user_metadata?.referral_code;
    if (!session?.user?.id || !profileReady || !referralCode) return;
    let active = true;
    supabase.rpc('yoyo_apply_referral_code', {
      p_code: String(referralCode).trim().toUpperCase(),
    }).then(({ data, error }) => {
      if (!active) return;
      if (error) {
        console.warn('YOYO LIVE referral attribution failed:', error.message);
      } else if (data === false) {
        Alert.alert('كود الدعوة لم يُحتسب', 'تم حفظ حسابك، لكن كود الدعوة غير صحيح أو سبق ربط حسابك بدعوة أخرى.');
      }
    });
    return () => { active = false; };
  }, [session?.user?.id, profileReady]);

  useEffect(() => {
    let active = true;
    async function loadMembers() {
      if (!session?.user?.id) {
        setMembers([]);
        return;
      }
      setMembersLoading(true);
      setMembersError('');
      const [{ data, error }, { data: blockRows, error: blockError }] = await Promise.all([
        supabase.from('member_public_profiles')
          .select('id, display_name, avatar_url, country, selected_frame_code, selected_title')
          .neq('id', session.user.id)
          .order('display_name', { ascending: true })
          .limit(50),
        supabase.from('user_blocks')
          .select('blocker_id, blocked_id')
          .or(`blocker_id.eq.${session.user.id},blocked_id.eq.${session.user.id}`),
      ]);
      if (!active) return;
      if (error || blockError) {
        console.error('YOYO LIVE member directory failed:', error || blockError);
        setMembersError('تعذر تحميل الأعضاء حاليًا');
        setMembers([]);
      } else {
        const hiddenIds = new Set((blockRows || []).map((row) =>
          row.blocker_id === session.user.id ? row.blocked_id : row.blocker_id
        ));
        setMembers((data || []).filter((member) => !hiddenIds.has(member.id)));
      }
      setMembersLoading(false);
    }
    loadMembers();
    return () => { active = false; };
  }, [session]);

  useEffect(() => {
    let active = true;
    let lastHandledUrl = null;
    let recoveryFlowStarted = false;

    const handleAuthUrl = async (url) => {
      if (!url || url === lastHandledUrl) return;
      lastHandledUrl = url;

      try {
        const parsed = new URL(url);
        const query = new URLSearchParams(parsed.search);
        const hash = new URLSearchParams(parsed.hash.replace(/^#/, ''));
        const params = new URLSearchParams([...query.entries(), ...hash.entries()]);
        const inviteCode = params.get('ref');
        if (parsed.protocol === 'yoyolive:' && parsed.hostname === 'invite' && inviteCode) {
          setPendingReferralCode(inviteCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10));
          setAuthLoading(false);
          return;
        }

        const authError = params.get('error_description') || params.get('error');

        if (authError) {
          Alert.alert('تعذر فتح رابط الاستعادة', decodeURIComponent(authError.replace(/\+/g, ' ')));
          return;
        }

        let sessionData = null;
        const code = params.get('code');
        const isRecoveryLink =
          params.get('flow') === 'recovery' ||
          params.get('type') === 'recovery' ||
          (parsed.protocol === 'yoyolive:' && parsed.hostname === 'auth' && parsed.pathname.startsWith('/callback')) ||
          /yoyolive:\/\/auth\/callback/i.test(url);

        // Mark the recovery flow immediately. On Android the auth callback can
        // race the normal session bootstrap; waiting until exchangeCode/setSession
        // finishes can leave the login screen rendered.
        if (active && isRecoveryLink) {
          // Keep recovery mode active even if code exchange reports an error.
          recoveryFlowStarted = true;
          setPasswordRecovery(true);
          setAuthLoading(false);
        }

        if (code) {
          // Supabase PKCE links contain the authorization code, not the full URL.
          const { data, error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) throw error;
          sessionData = data;
        } else {
          const access_token = params.get('access_token');
          const refresh_token = params.get('refresh_token');
          if (!access_token || !refresh_token) {
            if (isRecoveryLink && active) {
              Alert.alert('رابط الاستعادة غير مكتمل', 'اطلب رسالة استعادة جديدة وافتح أحدث رابط مرة واحدة.');
            }
            return;
          }
          const { data, error } = await supabase.auth.setSession({ access_token, refresh_token });
          if (error) throw error;
          sessionData = data;
        }

        if (active && sessionData?.session && isRecoveryLink) {
          setSession(sessionData.session);
          setPasswordRecovery(true);
        }
      } catch (error) {
        console.error('YOYO LIVE auth deep link failed:', error);
        if (active) {
          // Do not send the user back to login after a recovery callback.
          // Keep the recovery screen visible and explain that a fresh link is needed.
          if (recoveryFlowStarted) {
            setPasswordRecovery(true);
            Alert.alert('تعذر تجهيز الاستعادة', 'وصلنا إلى التطبيق، لكن لم تكتمل جلسة تغيير كلمة المرور. ارجع إلى Gmail واطلب رابط استعادة جديدًا ثم افتحه مرة واحدة.');
          } else {
            Alert.alert('تعذر فتح الرابط', 'حدث خطأ أثناء معالجة الرابط. حاول مرة أخرى.');
          }
        }
      }
    };

    const { data: listener } = supabase.auth.onAuthStateChange((event, newSession) => {
      setSession(newSession);
      if (event === 'PASSWORD_RECOVERY') setPasswordRecovery(true);
    });

    const linkingSubscription = Linking.addEventListener('url', ({ url }) => {
      handleAuthUrl(url);
    });

    // Resolve the launch URL and stored session together so a recovery deep link
    // cannot lose a race against the normal session bootstrap.
    Promise.all([Linking.getInitialURL(), supabase.auth.getSession()]).then(async ([url, result]) => {
      if (!active) return;
      if (url) {
        await handleAuthUrl(url);
        return;
      }
      if (result.error) console.error('YOYO LIVE session restore failed:', result.error);
      if (!recoveryFlowStarted) {
        setSession(result.data?.session || null);
        setAuthLoading(false);
      }
    }).catch((error) => {
      console.error('YOYO LIVE auth bootstrap failed:', error);
      if (active && !recoveryFlowStarted) setAuthLoading(false);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
      linkingSubscription.remove();
    };
  }, []);

  useEffect(() => {
    if (!session?.user?.id) {
      setUnreadNotificationCount(0);
      return;
    }
    let active = true;
    const refreshUnreadNotifications = async () => {
      const [notificationsResult, messagesResult] = await Promise.all([
        supabase.from('user_notifications')
          .select('actor_id,notification_type')
          .eq('recipient_id', session.user.id)
          .is('read_at', null),
        supabase.from('direct_messages')
          .select('id')
          .eq('recipient_id', session.user.id)
          .is('read_at', null),
      ]);
      if (active && !notificationsResult.error && !messagesResult.error) {
        const unreadRows = notificationsResult.data || [];
        const uniqueFollowers = new Set(unreadRows
          .filter(item => item.notification_type === 'new_follower')
          .map(item => item.actor_id || 'unknown-follower'));
        const otherUnread = unreadRows.filter(item => item.notification_type !== 'new_follower').length;
        setUnreadNotificationCount(uniqueFollowers.size + otherUnread + (messagesResult.data || []).length);
      }
      if (notificationsResult.error || messagesResult.error) {
        console.warn('YOYO LIVE notification badge:', notificationsResult.error?.message || messagesResult.error?.message);
      }
    };
    refreshUnreadNotifications();
    const channel = supabase.channel('yoyo-notifications-' + session.user.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_notifications', filter: 'recipient_id=eq.' + session.user.id }, refreshUnreadNotifications)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'direct_messages', filter: 'recipient_id=eq.' + session.user.id }, refreshUnreadNotifications)
      .subscribe();
    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [session?.user?.id]);

  useEffect(() => {
    let active = true;
    const loadSelectedFollow = async () => {
      if (!selectedMember?.id || !session?.user?.id) return;
      const [status, counts] = await Promise.all([
        supabase.from('user_follows').select('follower_id').eq('follower_id', session.user.id).eq('following_id', selectedMember.id).maybeSingle(),
        supabase.rpc('get_follow_counts', { p_user_id: selectedMember.id }),
      ]);
      if (active) {
        setFollowedSelectedMember(!!status.data);
        const totals = counts.data?.[0] || {};
        setFollowCounts({ followers: Number(totals.followers_count || 0), following: Number(totals.following_count || 0) });
      }
    };
    loadSelectedFollow();
    return () => { active = false; };
  }, [selectedMember?.id, session?.user?.id]);

  const toggleSelectedFollow = async () => {
    if (!selectedMember?.id || !session?.user?.id || followBusy) return;
    setFollowBusy(true);
    const result = followedSelectedMember
      ? await supabase.from('user_follows').delete().eq('follower_id', session.user.id).eq('following_id', selectedMember.id)
      : await supabase.from('user_follows').insert({ follower_id: session.user.id, following_id: selectedMember.id });
    setFollowBusy(false);
    if (result.error) {
      Alert.alert('تعذر تحديث المتابعة', 'قد يكون بينكما حظر أو حدث خطأ. حاول مرة أخرى.');
      return;
    }
    setFollowedSelectedMember(!followedSelectedMember);
    setFollowCounts((current) => ({ ...current, followers: Math.max(0, current.followers + (followedSelectedMember ? -1 : 1)) }));
  };

  const openNotifications = () => {
    setShowNotificationsScreen(true);
  };

  const openLiveFromNotification = (payload = {}) => {
    const roomName = payload.roomName || payload.roomA;
    if (!roomName) {
      Alert.alert('البث غير متاح', 'انتهى البث أو لم يعد متاحًا.');
      setShowNotificationsScreen(false);
      return;
    }
    setShowNotificationsScreen(false);
    setShowNotificationModal(false);
    setSelectedLive({
      roomName,
      isHost: false,
      hostId: payload.hostId || payload.hostAId || null,
      name: payload.hostName || payload.hostAName || 'بث مباشر',
      isSwipeFeed: true,
    });
  };

  const reportMember = (member) => {
    if (!member?.id || member.id === session?.user?.id) return;
    setReportingMember(member);
  };

  const submitMemberReport = async (member, reason) => {
    // اربط البلاغ بغرفة البث النشطة وقت الإبلاغ إن كان العضو يبث الآن.
    const { data: liveRoom } = await supabase.from('live_rooms')
      .select('id')
      .eq('host_id', member.id)
      .eq('status', 'live')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    const { error } = await supabase.from('user_reports').insert({
      reporter_id: session.user.id,
      reported_user_id: member.id,
      live_room_id: liveRoom?.id || null,
      reason,
      status: 'pending',
    });
    if (error) Alert.alert('تعذر إرسال البلاغ', 'حاول مرة أخرى لاحقًا.');
    else Alert.alert('تم استلام البلاغ', liveRoom?.id
      ? 'تم ربط البلاغ بالبث الجاري وإرساله للمراجعة.'
      : 'سنراجع البلاغ ونتخذ الإجراء المناسب.');
  };

  const blockMember = (member) => {
    if (!member?.id || member.id === session?.user?.id) return;
    Alert.alert('حظر العضو', 'لن تتمكن أنت وهذا العضو من إرسال رسائل خاصة لبعضكما، وسيختفي من قائمة الأعضاء والبثوث لديك.', [
      { text: 'إلغاء', style: 'cancel' },
      {
        text: 'حظر',
        style: 'destructive',
        onPress: async () => {
          const { error } = await supabase.from('user_blocks').upsert({
            blocker_id: session.user.id,
            blocked_id: member.id,
          }, { onConflict: 'blocker_id,blocked_id', ignoreDuplicates: true });
          if (error) {
            Alert.alert('تعذر حظر العضو', 'حاول مرة أخرى.');
            return;
          }
          setMembers((current) => current.filter((item) => item.id !== member.id));
          setLiveRooms((current) => current.filter((room) => room.host_id !== member.id));
          if (selectedMember?.id === member.id) setSelectedMember(null);
          if (chatMember?.id === member.id) setChatMember(null);
          Alert.alert('تم الحظر', 'تم حظر العضو بنجاح.');
        },
      },
    ]);
  };

  // Always restore the home screen after leaving a live broadcast.
  // Clear every full-screen route so stale modal/navigation state cannot
  // leave the app rendering an empty screen after LiveKit unmounts.
  const returnHomeAfterLive = () => {
    setSelectedLive(null);
    setSelectedCall(null);
    setShowDiscover(false);
    setShowVoiceRooms(false);
    setShowPackages(false);
    setShowVIP(false);
    setShowLuckyFortune(false);
    setShowWallet(false);
    setShowAccount(false);
    setShowAdmin(false);
    setShowInbox(false);
    setShowFollowScreen(false);
    setShowReels(false);
    setShowReferrals(false);
    setSelectedMember(null);
    setChatMember(null);
  };

  // Close every previously opened full-screen section before navigating.
  const navigateMainTab = (tabIndex) => {
    setSelectedMainTab(tabIndex);
    setSelectedLive(null);
    setSelectedCall(null);
    setSelectedMember(null);
    setChatMember(null);
    setShowWallet(false);
    setShowPackages(false);
    setShowVIP(false);
    setShowLuckyFortune(false);
    setShowAccount(false);
    setShowAdmin(false);
    setShowInbox(false);
    setShowFollowScreen(false);
    setShowDiscover(false);
    setShowVoiceRooms(false);
    setShowReels(false);
    setShowReferrals(false);

    if (tabIndex === 1) setShowReels(true);
    else if (tabIndex === 2) startLive();
    else if (tabIndex === 3) setShowDiscover(true);
    else if (tabIndex === 4) setShowAccount(true);
  };

  const handleLogout = async () => {
    if (loggingOut) return;

    setLoggingOut(true);
    setLogoutMessage('');

    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      setSession(null);
    } catch (error) {
      console.error('YOYO LIVE logout failed:', error);
      setLogoutMessage('تعذر الخروج، حاول مرة أخرى');
    } finally {
      setLoggingOut(false);
    }
  };

  // Always show the password reset screen before the normal auth loading screen.
  if (passwordRecovery) {
    return <AuthScreen recoveryMode onPasswordUpdated={() => setPasswordRecovery(false)} />;
  }

  if (authLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor={C.bg} />
        <Text style={{ color: C.white, textAlign: 'center', marginTop: 100 }}>
          YOYO LIVE
        </Text>
      </SafeAreaView>
    );
  }

  if (!session) {
    return (
      <AuthScreen
        onLogin={(newSession) => { setSession(newSession); setPendingReferralCode(''); }}
        initialReferralCode={pendingReferralCode}
      />
    );
  }

  if (profileLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={{ color: C.white, textAlign: 'center', marginTop: 100 }}>
          YOYO LIVE
        </Text>
      </SafeAreaView>
    );
  }

  if (!profileReady) {
    return (
      <ProfileScreen
        userId={session.user.id}
        onComplete={() => setProfileReady(true)}
      />
    );
  }


  // Keep the LiveKit tree mounted while opening coin packages over the live room.
  // Returning from the package sheet must not disconnect the broadcaster/viewer.
  if (selectedLive) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        {selectedLive.isSwipeFeed ? (
          <LiveSwipeFeed
            rooms={liveRooms}
            initialRoomId={selectedLive.roomId}
            userId={session.user.id}
            onOpenPackages={() => setShowPackages(true)}
            onClose={returnHomeAfterLive}
          />
        ) : (
          <LiveRoomScreen
            roomName={selectedLive.roomName}
            isHost={selectedLive.isHost}
            hostName={selectedLive.name}
            userId={session.user.id}
            receiverId={selectedLive.hostId}
            onOpenPackages={() => setShowPackages(true)}
            onClose={returnHomeAfterLive}
          />
        )}
        <Modal
          visible={showPackages}
          animationType="slide"
          presentationStyle="fullScreen"
          onRequestClose={() => setShowPackages(false)}
        >
          <PackagesScreen
            userId={session.user.id}
            onBack={() => setShowPackages(false)}
          />
        </Modal>
      </View>
    );
  }

  if (showReferrals) {
    return <ReferralScreen userId={session.user.id} onBack={() => setShowReferrals(false)} />;
  }

  if (showAdmin && isAdmin) {
    return <AdminScreen onBack={() => setShowAdmin(false)} isOwner={session?.user?.app_metadata?.is_owner === true} ownerUserId={session?.user?.id} />;
  }

  if (showMyReports) {
    return <MyReportsScreen userId={session.user.id} onBack={() => setShowMyReports(false)} />;
  }

  if (showAccount) {
    return (
      <AccountScreen
        userId={session.user.id}
        email={session.user.email}
        onAvatarChanged={(avatarUrl) => setCurrentProfile(current => current ? { ...current, avatar_url: avatarUrl } : current)}
        onFrameChanged={(frameCode) => {
          setCurrentProfile(current => current ? { ...current, selected_frame_code: frameCode === 'classic' ? null : frameCode } : current);
          setMembers(current => current.map(member => member.id === session.user.id ? { ...member, selected_frame_code: frameCode === 'classic' ? null : frameCode } : member));
          setSelectedMember(current => current ? { ...current, selected_frame_code: frameCode === 'classic' ? null : frameCode } : current);
        }}
        onBack={() => setShowAccount(false)}
        onOpenMyReports={() => { setShowAccount(false); setShowMyReports(true); }}
      />
    );
  }

  if (showPackages) {
    return <PackagesScreen userId={session.user.id} onBack={() => setShowPackages(false)} />;
  }

  if (showVIP) {
    return <VIPScreen userId={session.user.id} onBack={() => setShowVIP(false)} />;
  }

  if (showLuckyFortune) {
    return <LuckyFortuneScreen userId={session.user.id} onBack={() => setShowLuckyFortune(false)} onOpenPackages={() => { setShowLuckyFortune(false); setShowPackages(true); }} />;
  }

  if (showFrameStore) {
    return <FrameStoreScreen
      userId={session.user.id}
      onBack={() => setShowFrameStore(false)}
      onOpenPackages={() => { setShowFrameStore(false); setShowPackages(true); }}
      onFrameChanged={(frameCode) => {
        const value = frameCode === 'classic' ? null : frameCode;
        setCurrentProfile(current => current ? { ...current, selected_frame_code: value } : current);
        setMembers(current => current.map(member => member.id === session.user.id ? { ...member, selected_frame_code: value } : member));
        setSelectedMember(current => current ? { ...current, selected_frame_code: value } : current);
      }}
      onTitleChanged={(titleCode) => {
        setCurrentProfile(current => current ? { ...current, selected_title: titleCode || null } : current);
        setMembers(current => current.map(member => member.id === session.user.id ? { ...member, selected_title: titleCode || null } : member));
        setSelectedMember(current => current?.id === session.user.id ? { ...current, selected_title: titleCode || null } : current);
      }}
    />;
  }

  if (showWallet) {
    return (
      <WalletScreen
        userId={session.user.id}
        onBack={() => setShowWallet(false)}
        onOpenPackages={() => { setShowWallet(false); setShowPackages(true); }}
      />
    );
  }

  if (showReels) {
    return <ReelsScreen userId={session.user.id} onBack={() => setShowReels(false)} />;
  }

  if (showVoiceRooms) {
    return <VoiceRoomsScreen userId={session.user.id} onBack={() => setShowVoiceRooms(false)} onOpenPackages={() => setShowPackages(true)} />;
  }

  if (showDiscover) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor={C.bg} />
        <View style={[styles.header, { alignItems: 'center' }]}>
          <TouchableOpacity onPress={() => setShowDiscover(false)} style={{ padding: 10 }}>
            <Text style={{ color: C.pink, fontWeight: 'bold', fontSize: 15 }}>رجوع ←</Text>
          </TouchableOpacity>
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            <Text style={styles.logo}>اكتشف ✨</Text>
            <Text style={styles.subtitle}>بثوث YOYO LIVE النشطة الآن</Text>
          </View>
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 28 }}>
          <TouchableOpacity onPress={() => setShowVoiceRooms(true)} style={{ backgroundColor: '#241B35', borderWidth: 1, borderColor: '#8655F5', borderRadius: 16, padding: 17, marginTop: 14, marginBottom: 8 }}>
            <Text style={{ color: C.white, fontWeight: 'bold', fontSize: 17, textAlign: 'right' }}>🎙️ غرف YOYO الصوتية</Text>
            <Text style={{ color: C.muted, textAlign: 'right', marginTop: 6 }}>افتح غرفة جماعية واتكلم مع أصحابك بالصوت المباشر</Text>
            <Text style={{ color: C.pink, fontWeight: 'bold', textAlign: 'right', marginTop: 10 }}>استكشف الغرف الصوتية ←</Text>
          </TouchableOpacity>
          {liveRooms.length === 0 ? (
            <View style={{ backgroundColor: C.card, borderRadius: 16, padding: 22, marginTop: 18 }}>
              <Text style={{ color: C.white, fontSize: 17, fontWeight: 'bold', textAlign: 'center' }}>مفيش بث مباشر حاليًا 🔴</Text>
              <Text style={{ color: C.muted, textAlign: 'center', marginTop: 9, lineHeight: 22 }}>ارجع بعد شوية أو ابدأ بثك وخلي جمهور YOYO LIVE ينضم ليك.</Text>
              <TouchableOpacity disabled={startingLive} onPress={startLive} style={{ backgroundColor: C.pink, borderRadius: 12, padding: 13, marginTop: 16, alignItems: 'center', opacity: startingLive ? 0.7 : 1 }}>
                <Text style={{ color: C.white, fontWeight: 'bold' }}>{startingLive ? 'جارٍ تجهيز البث...' : '＋ ابدأ بثك'}</Text>
              </TouchableOpacity>
            </View>
          ) : liveRooms.map((room) => (
            <TouchableOpacity
              key={room.id}
              onPress={() => {
                setShowDiscover(false);
                setSelectedLive({ roomName: room.room_name, isHost: room.host_id === session?.user?.id, hostId: room.host_id, name: room.host_name, isSwipeFeed: true, roomId: room.id });
              }}
              activeOpacity={0.85}
              style={{ backgroundColor: C.card, borderWidth: 1, borderColor: '#E53965', borderRadius: 16, padding: 16, marginTop: 12 }}
            >
              <Text style={{ color: '#FF718B', fontWeight: 'bold' }}>● LIVE الآن</Text>
              <Text style={{ color: C.white, fontSize: 17, fontWeight: 'bold', marginTop: 7 }}>{room.host_name || 'مذيع YOYO LIVE'}</Text>
              <Text style={{ color: C.muted, marginTop: 5 }}>{room.title || 'بث مباشر'}</Text>
              <Text style={{ color: C.pink, fontWeight: 'bold', marginTop: 12 }}>ادخل البث ←</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (selectedCall) {
    return (
      <LiveRoomScreen
        roomName={selectedCall.roomName}
        isHost={false}
        isCall={true}
        callType={selectedCall.callType}
        hostName={selectedCall.name}
        onClose={() => setSelectedCall(null)}
      />
    );
  }

  if (chatMember) {
    return (
      <>
        <ChatScreen
          userId={session.user.id}
          member={chatMember}
          onBack={() => setChatMember(null)}
          onStartCall={(call) => setSelectedCall(call)}
          onReport={() => reportMember(chatMember)}
          onBlock={() => blockMember(chatMember)}
        />
        <MemberReportModal member={reportingMember} onClose={() => setReportingMember(null)}
          onSubmit={(reason) => { const target = reportingMember; setReportingMember(null); submitMemberReport(target, reason); }} />
      </>
    );
  }

  if (showFollowScreen) {
    return <FollowScreen userId={session.user.id} onBack={() => setShowFollowScreen(false)} onOpenMember={(member) => { setShowFollowScreen(false); setSelectedMember(member); }} />;
  }

  if (showNotificationsScreen) {
    return <NotificationsScreen
      userId={session.user.id}
      onBack={() => setShowNotificationsScreen(false)}
      onUnreadCountChange={setUnreadNotificationCount}
      onOpenLive={openLiveFromNotification}
    />;
  }

  if (showInbox) {
    return (
      <InboxScreen
        userId={session.user.id}
        onBack={() => setShowInbox(false)}
        onOpenChat={(member) => setChatMember(member)}
      />
    );
  }

  if (selectedMember) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor={C.bg} />
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 34 }}>
          <TouchableOpacity onPress={() => setSelectedMember(null)} style={{ alignSelf: 'flex-start', paddingVertical: 12, paddingHorizontal: 8 }}>
            <Text style={{ color: C.pink, fontSize: 16, fontWeight: 'bold' }}>→ رجوع للأعضاء</Text>
          </TouchableOpacity>
          <View style={{ backgroundColor: '#151020', borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: '#6D3E8D', marginTop: 8 }}>
            <View style={{ height: 126, backgroundColor: '#2B1645', justifyContent: 'flex-end', padding: 14 }}>
              <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#25153B' }} />
              <Text style={{ color: '#E8D8FF', fontSize: 12, fontWeight: '800', letterSpacing: 2 }}>YOYO LIVE • COMMUNITY</Text>
            </View>
            <View style={{ paddingHorizontal: 16, paddingBottom: 18 }}>
              <View style={{ flexDirection: 'row-reverse', alignItems: 'flex-end', marginTop: -42, gap: 12 }}>
                <ProfileFrame frameCode={selectedMember.selected_frame_code} size={104}>
                  {selectedMember.avatar_url ? <Image source={{ uri: selectedMember.avatar_url }} style={{ width: '100%', height: '100%' }} resizeMode="cover" /> : <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: C.white, fontSize: 42 }}>👤</Text></View>}
                </ProfileFrame>
                <View style={{ flex: 1, paddingBottom: 7, alignItems: 'flex-end' }}>
                  {!!selectedMember.selected_frame_code && <Text style={{ color: C.gold, fontSize: 11, fontWeight: '900', marginBottom: 5 }}>✦ VIP MEMBER</Text>}
                  <Text style={{ color: C.white, fontSize: 21, fontWeight: '900', textAlign: 'right' }}>{selectedMember.display_name || 'عضو YOYO LIVE'}</Text>
                  <TitleBadge code={selectedMember.selected_title} />
                  {!!selectedMember.country && <Text style={{ color: C.muted, fontSize: 13, marginTop: 5 }}>🌍 {selectedMember.country}</Text>}
                  <Text style={{ color: '#48D597', fontSize: 11, marginTop: 5 }}>● عضو في مجتمع YOYO LIVE</Text>
                </View>
              </View>
              <Text style={{ color: '#D5CADD', fontSize: 13, lineHeight: 22, textAlign: 'right', marginTop: 18 }}>أهلاً بيك في عالم YOYO LIVE. تعرّف على الأعضاء وشاركهم اللحظات الجميلة.</Text>
              <View style={{ flexDirection: 'row', backgroundColor: '#0D0A15', borderRadius: 15, paddingVertical: 15, marginTop: 16, borderWidth: 1, borderColor: '#30263E' }}>
                <TouchableOpacity onPress={() => setShowFollowScreen(true)} style={{ flex: 1, alignItems: 'center' }}>
                  <Text style={{ color: C.white, fontWeight: '900', fontSize: 19 }}>{followCounts.followers}</Text>
                  <Text style={{ color: C.muted, fontSize: 11, marginTop: 4 }}>المتابعون</Text>
                </TouchableOpacity>
                <View style={{ width: 1, backgroundColor: '#40344F' }} />
                <TouchableOpacity onPress={() => setShowFollowScreen(true)} style={{ flex: 1, alignItems: 'center' }}>
                  <Text style={{ color: C.white, fontWeight: '900', fontSize: 19 }}>{followCounts.following}</Text>
                  <Text style={{ color: C.muted, fontSize: 11, marginTop: 4 }}>يتابع</Text>
                </TouchableOpacity>
              </View>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
                <TouchableOpacity disabled={followBusy} onPress={toggleSelectedFollow} style={{ flex: 1, backgroundColor: followedSelectedMember ? C.card2 : C.pink, paddingVertical: 13, borderRadius: 13, alignItems: 'center', borderWidth: followedSelectedMember ? 1 : 0, borderColor: C.pink }}>
                  <Text style={{ color: C.white, fontWeight: '900', fontSize: 13 }}>{followBusy ? 'جارٍ التحديث...' : followedSelectedMember ? '✓ تتابعه' : '＋ متابعة'}</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setChatMember(selectedMember)} style={{ flex: 1, backgroundColor: '#28203B', paddingVertical: 13, borderRadius: 13, alignItems: 'center', borderWidth: 1, borderColor: '#594273' }}>
                  <Text style={{ color: C.white, fontWeight: '900', fontSize: 13 }}>✉ مراسلة</Text>
                </TouchableOpacity>
              </View>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
                <TouchableOpacity onPress={() => reportMember(selectedMember)} style={{ flex: 1, backgroundColor: '#211B2D', padding: 11, borderRadius: 11, alignItems: 'center' }}><Text style={{ color: C.muted, fontWeight: '800' }}>⚑ إبلاغ</Text></TouchableOpacity>
                <TouchableOpacity onPress={() => blockMember(selectedMember)} style={{ flex: 1, backgroundColor: '#492334', padding: 11, borderRadius: 11, alignItems: 'center' }}><Text style={{ color: C.white, fontWeight: '800' }}>حظر العضو</Text></TouchableOpacity>
              </View>
            </View>
          </View>
          <View style={{ marginTop: 18, marginBottom: 8 }}>
            <Text style={{ color: C.white, fontSize: 17, fontWeight: '900', textAlign: 'right' }}>الهدايا والتفاعل</Text>
            <Text style={{ color: C.muted, fontSize: 11, textAlign: 'right', marginTop: 4 }}>ادعم العضو بهدية من YOYO LIVE</Text>
          </View>
        </ScrollView>
        <LiveGiftPanel userId={session.user.id} receiverId={selectedMember.id} profileMode onOpenPackages={() => setShowPackages(true)} />
        <MemberReportModal member={reportingMember} onClose={() => setReportingMember(null)}
          onSubmit={(reason) => { const target = reportingMember; setReportingMember(null); submitMemberReport(target, reason); }} />
      </SafeAreaView>
    );
  }

  async function startLive() {
    const userId = session?.user?.id;
    if (!userId) {
      Alert.alert('تسجيل الدخول مطلوب', 'سجّل الدخول أولاً لبدء البث.');
      return;
    }
    if (startingLive) return;

    setStartingLive(true);
    try {
      // Check the database, not only the Discover feed: the feed intentionally
      // hides rooms whose heartbeat has expired, but the host has a unique
      // active-room constraint that must be cleared before creating a new room.
      const { data: existingRoom, error: lookupError } = await supabase
        .from('live_rooms')
        .select('id, room_name, host_id, host_name, last_heartbeat_at')
        .eq('host_id', userId)
        .eq('status', 'live')
        .maybeSingle();
      if (lookupError) throw lookupError;

      let roomToOpen = existingRoom;
      const heartbeatIsFresh = existingRoom?.last_heartbeat_at &&
        Date.now() - new Date(existingRoom.last_heartbeat_at).getTime() < 45000;

      if (existingRoom && !heartbeatIsFresh) {
        const { error: expireError } = await supabase
          .from('live_rooms')
          .update({ status: 'ended', ended_at: new Date().toISOString() })
          .eq('id', existingRoom.id)
          .eq('host_id', userId)
          .eq('status', 'live');
        if (expireError) throw expireError;
        roomToOpen = null;
      }

      if (!roomToOpen) {
        const hostName = (currentProfile?.display_name || 'عضو YOYO LIVE').trim().slice(0, 80);
        const roomName = `yoyo_${userId.replace(/-/g, '').slice(0, 12)}_${Date.now()}`;
        const { data: createdRoom, error: createError } = await supabase
          .from('live_rooms')
          .insert({
            room_name: roomName,
            host_id: userId,
            host_name: hostName,
            title: 'بث مباشر',
            status: 'live',
          })
          .select('id, room_name, host_id, host_name')
          .single();
        if (createError) throw createError;
        roomToOpen = createdRoom;
      }

      if (!roomToOpen?.room_name) throw new Error('لم يتم استلام بيانات غرفة البث من الخادم.');
      setShowDiscover(false);
      setSelectedLive({
        roomName: roomToOpen.room_name,
        isHost: true,
        hostId: userId,
        name: roomToOpen.host_name || currentProfile?.display_name || 'عضو YOYO LIVE',
      });
    } catch (error) {
      console.error('YOYO LIVE start live failed:', error);
      Alert.alert(
        'تعذر بدء البث',
        error?.message || 'لم نتمكن من تجهيز غرفة البث. حاول مرة أخرى.'
      );
    } finally {
      setStartingLive(false);
    }
  }

                                                                                                                                                                                                                                                                                                                                                    return (
                                                                                                                                                                                                                                                                                                                                                        <SafeAreaView style={[styles.container, Platform.OS === 'android' && { paddingTop: StatusBar.currentHeight || 24 }]}>
                                                                                                                                                                                                                                                                                                                                                              <StatusBar barStyle="light-content" backgroundColor={C.bg} />

                                                                                                                                                                                                                                                                                                                                                                    <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 28 }}
        showsVerticalScrollIndicator={false}
      >
                                                                                                                                                                                                                                                                                                                                                                            <View style={styles.header}>
                                                                                                                                                                                                                                                                                                                                                                                      <View>
                                                                                                                                                                                                                                                                                                                                                                                                  <Text style={styles.logo}>
                                                                                                                                                                                                                                                                                                                                                                                                                YOYO <Text style={{ color: C.pink }}>LIVE</Text>
                                                                                                                                                                                                                                                                                                                                                                                                                            </Text>
                                                                                                                                                                                                                                                                                                                                                                                                                                        <Text style={styles.subtitle}>
                                                                                                                                                                                                                                                                                                                                                                                                                                                      عالمك .. لحظتك .. جمهورك
                                                                                                                                                                                                                                                                                                                                                                                                                                                                  </Text>
        <TouchableOpacity style={styles.currentUser} onPress={() => setShowAccount(true)}>
          <ProfileFrame frameCode={currentProfile?.selected_frame_code} size={58}>
            {currentProfile?.avatar_url ? <Image source={{ uri: currentProfile.avatar_url }} style={{ width: '100%', height: '100%' }} /> : <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Text style={styles.currentUserFallbackText}>👤</Text></View>}
          </ProfileFrame>
          <Text style={styles.currentUserName} numberOfLines={1}>
            {currentProfile?.display_name || 'حسابي'}
          </Text>
          <Text style={styles.currentUserHint}>عرض الحساب ←</Text>
        </TouchableOpacity>
                                                                                                                                                                                                                                                                                                                                                                                                                                                                            </View>
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      <View style={styles.headerIcons}>
          {isAdmin && <TouchableOpacity style={styles.headerMenuItem} onPress={() => setShowAdmin(true)}><Text style={styles.coins}>🛡️ الإدارة</Text></TouchableOpacity>}
          <TouchableOpacity style={styles.headerMenuItem} onPress={() => setShowPackages(true)}><Text style={styles.coins}>🎁 العملات</Text></TouchableOpacity>
          <TouchableOpacity style={styles.headerMenuItem} onPress={() => setShowVIP(true)}><Text style={styles.coins}>👑 VIP</Text></TouchableOpacity>
          <TouchableOpacity style={styles.headerMenuItem} onPress={() => setShowLuckyFortune(true)}><Text style={styles.coins}>🍀 المحظوظة</Text></TouchableOpacity>
          <TouchableOpacity style={styles.headerMenuItem} onPress={() => setShowWallet(true)}><Text style={styles.coins}>🪙 المحفظة</Text></TouchableOpacity>
          <TouchableOpacity style={styles.headerMenuItem} onPress={() => setShowFrameStore(true)}><Text style={styles.coins}>💎 إطارات 3D</Text></TouchableOpacity>
          <TouchableOpacity style={styles.headerMenuItem} onPress={() => setShowFollowScreen(true)}><Text style={styles.coins}>👥 المتابعة</Text></TouchableOpacity>
          <TouchableOpacity style={styles.headerMenuItem} onPress={() => setShowDiscover(true)}><Text style={styles.coins}>🔴 البثوث</Text></TouchableOpacity>
          <TouchableOpacity style={styles.headerMenuItem} disabled={loggingOut} onPress={() => Alert.alert('تسجيل الخروج', 'هل تريد تسجيل الخروج من YOYO LIVE؟', [{ text: 'إلغاء', style: 'cancel' }, { text: 'خروج', style: 'destructive', onPress: handleLogout }])}><Text style={styles.coins}>{loggingOut ? 'جارٍ الخروج…' : '🚪 خروج'}</Text></TouchableOpacity>
          <TouchableOpacity style={styles.headerNotification} onPress={openNotifications}>
            <Text style={styles.notification}>🔔</Text>
            {unreadNotificationCount > 0 && <View style={{ position: 'absolute', top: -3, right: -5, minWidth: 17, height: 17, borderRadius: 9, backgroundColor: '#F34E9B', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3, borderWidth: 1, borderColor: '#0B0912' }}>
              <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '900' }}>{unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}</Text>
            </View>}
          </TouchableOpacity>
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        </View>
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                </View>
        <TouchableOpacity
          onPress={() => setShowReferrals(true)}
          activeOpacity={0.88}
          style={{ marginHorizontal: 18, marginTop: 14, backgroundColor: '#21101F', borderWidth: 1, borderColor: '#9D2865', borderRadius: 18, padding: 16, overflow: 'hidden' }}
        >
          <Text style={{ color: C.pink, fontWeight: '900', textAlign: 'right', fontSize: 17 }}>🎁 كود دعوتك</Text>
          <Text style={{ color: C.white, textAlign: 'right', marginTop: 6, lineHeight: 22, fontSize: 13 }}>ادعُ أصحابك إلى YOYO LIVE واكسب نقاطًا عند انضمامهم.</Text>
          <View style={{ alignSelf: 'flex-end', marginTop: 12, backgroundColor: C.pink, borderRadius: 11, paddingVertical: 9, paddingHorizontal: 16 }}>
            <Text style={{ color: C.white, fontWeight: '900' }}>اعرض كود الدعوة ←</Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setShowReels(true)}
          activeOpacity={0.88}
          style={{ marginHorizontal: 18, marginTop: 12, backgroundColor: '#17152B', borderWidth: 1, borderColor: '#7652C8', borderRadius: 18, padding: 16, overflow: 'hidden' }}
        >
          <Text style={{ color: '#B99AFF', fontWeight: '900', textAlign: 'right', fontSize: 17 }}>🎬 ريلز YOYO LIVE</Text>
          <Text style={{ color: C.white, textAlign: 'right', marginTop: 6, lineHeight: 22, fontSize: 13 }}>شاهد الفيديوهات القصيرة وشارك لحظاتك مع مجتمع YOYO LIVE.</Text>
          <View style={{ alignSelf: 'flex-end', marginTop: 12, backgroundColor: '#7652C8', borderRadius: 11, paddingVertical: 9, paddingHorizontal: 16 }}>
            <Text style={{ color: C.white, fontWeight: '900' }}>افتح الريلز ←</Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setShowVoiceRooms(true)}
          activeOpacity={0.88}
          style={{ marginHorizontal: 18, marginTop: 12, backgroundColor: '#171F2B', borderWidth: 1, borderColor: '#35BFA4', borderRadius: 18, padding: 16, overflow: 'hidden' }}
        >
          <Text style={{ color: '#72E2CB', fontWeight: '900', textAlign: 'right', fontSize: 17 }}>🎙️ غرف YOYO الصوتية</Text>
          <Text style={{ color: C.white, textAlign: 'right', marginTop: 6, lineHeight: 22, fontSize: 13 }}>ادخل غرف صوتية مباشرة واتكلم مع أصحابك وشارك في النقاشات.</Text>
          <View style={{ alignSelf: 'flex-end', marginTop: 12, backgroundColor: '#238D7C', borderRadius: 11, paddingVertical: 9, paddingHorizontal: 16 }}>
            <Text style={{ color: C.white, fontWeight: '900' }}>استكشف الغرف الصوتية ←</Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity onPress={startLive} activeOpacity={0.9} style={{ marginHorizontal: 18, marginTop: 18, backgroundColor: '#D92F83', borderWidth: 1, borderColor: '#FF8AC3', borderRadius: 30, minHeight: 62, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 10, elevation: 5 }}>
          <Text style={{ color: '#FFFFFF', fontSize: 19, fontWeight: '900' }}>🔴  ابدأ البث المباشر</Text>
        </TouchableOpacity>
        <Text style={{ color: C.muted, textAlign: 'center', marginTop: 8, marginBottom: 8, fontSize: 12 }}>شارك لحظاتك .. وكون نجمًا</Text>


                                                                                                                                                                                                                                                                               <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>الأعضاء المميزون</Text>
              <Text style={styles.more}>أعضاء YOYO LIVE ({members.length})</Text>
            </View>

            {membersLoading ? (
              <Text style={styles.memberStatus}>جارٍ تحميل الأعضاء...</Text>
            ) : membersError ? (
              <Text style={styles.memberStatus}>{membersError}</Text>
            ) : members.length === 0 ? (
              <Text style={styles.memberStatus}>لا يوجد أعضاء آخرون مسجلون حتى الآن</Text>
            ) : (
              <>
                <Text style={styles.memberStatus}>اكتشف الأعضاء وتعرّف عليهم • {members.length} عضو</Text>
                <View style={styles.memberList}>
                {members.map((member) => (
                  <TouchableOpacity key={member.id} style={styles.memberListCard} activeOpacity={0.86} onPress={() => setSelectedMember(member)}>
                    <View style={styles.memberListInfo}>
                      <View style={styles.memberAvatarCard}>
                        <ProfileFrame frameCode={member.selected_frame_code} size={54}>
                          {member.avatar_url ? <Image source={{ uri: member.avatar_url }} style={{ width: '100%', height: '100%' }} resizeMode="cover" /> : <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Text style={styles.memberListInitial}>{String(member.display_name || '?').trim().charAt(0)}</Text></View>}
                        </ProfileFrame>
                      </View>
                      <View style={styles.memberListDetails}>
                        <Text style={styles.memberListName} numberOfLines={1}>{member.display_name || 'عضو YOYO'}</Text>
                        <TitleBadge compact code={member.selected_title} />
                        <Text style={styles.memberListMeta}>● عضو في مجتمع YOYO LIVE</Text>
                        {!!member.country && <Text style={styles.memberListCountry}>{member.country}</Text>}
                      </View>
                    </View>
                    <View style={styles.memberFollowButton}><Text style={styles.memberFollowText}>عرض الملف</Text></View>
                  </TouchableOpacity>
                ))}
                </View>
              </>
            )}

                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      
<View style={{ marginHorizontal: 18, marginTop: 18, marginBottom: 4 }}>
  <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
    <Text style={{ color: C.white, fontSize: 19, fontWeight: '900' }}>🏆 YOYO ARENA • المنافسات المباشرة</Text>
    <Text style={{ color: C.pink, fontSize: 12, fontWeight: '800' }}>{activeBattles.length} مباشر</Text>
  </View>
  {activeBattles.length === 0 ? (
    <View style={{ backgroundColor: C.card, borderRadius: 16, borderWidth: 1, borderColor: '#3C2A53', padding: 15 }}>
      <Text style={{ color: C.muted, textAlign: 'center', lineHeight: 22 }}>لا توجد منافسات PK الآن. أول ما يبدأ تحدٍ جديد هيظهر هنا تلقائيًا.</Text>
    </View>
  ) : activeBattles.map((battle) => (
    <TouchableOpacity
      key={battle.id}
      activeOpacity={0.88}
      onPress={() => setSelectedLive({
        roomName: battle.room_a,
        isHost: false,
        hostId: battle.host_a_id,
        name: battle.host_a_name,
        isSwipeFeed: true,
      })}
      style={{ backgroundColor: '#211632', borderRadius: 18, borderWidth: 1, borderColor: '#8655F5', padding: 13, marginBottom: 11 }}
    >
      <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flex: 1, alignItems: 'center' }}>
          {battle.host_a_avatar ? <Image source={{ uri: battle.host_a_avatar }} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: C.card2 }} /> : <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: C.card2, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 22 }}>👤</Text></View>}
          <Text numberOfLines={1} style={{ color: C.white, fontWeight: '900', marginTop: 6, maxWidth: 110 }}>{battle.host_a_name}</Text>
          <Text style={{ color: C.gold, fontWeight: '900', marginTop: 3 }}>{Number(battle.score_a || 0).toLocaleString('ar-EG')} نقطة</Text>
        </View>
        <View style={{ alignItems: 'center', paddingHorizontal: 10 }}>
          <Text style={{ color: C.pink, fontWeight: '900', fontSize: 22 }}>VS</Text>
          <Text style={{ color: '#FF7DAB', fontSize: 10, fontWeight: '900', marginTop: 4 }}>● LIVE</Text>
        </View>
        <View style={{ flex: 1, alignItems: 'center' }}>
          {battle.host_b_avatar ? <Image source={{ uri: battle.host_b_avatar }} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: C.card2 }} /> : <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: C.card2, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 22 }}>👤</Text></View>}
          <Text numberOfLines={1} style={{ color: C.white, fontWeight: '900', marginTop: 6, maxWidth: 110 }}>{battle.host_b_name}</Text>
          <Text style={{ color: C.gold, fontWeight: '900', marginTop: 3 }}>{Number(battle.score_b || 0).toLocaleString('ar-EG')} نقطة</Text>
        </View>
      </View>
      <Text style={{ color: '#DCCDF0', textAlign: 'center', marginTop: 12, fontWeight: '800' }}>شاهد المنافسة الآن ←</Text>
    </TouchableOpacity>
  ))}
</View>

<View style={{ marginTop: 22, marginHorizontal: 18 }}>
  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
    <Text style={styles.sectionTitle}>البث المباشر</Text>
    <TouchableOpacity
      onPress={startLive}
      style={{ backgroundColor: C.pink, borderRadius: 12, paddingVertical: 9, paddingHorizontal: 14 }}
      activeOpacity={0.85}
    >
      <Text style={{ color: C.white, fontWeight: 'bold', fontSize: 13 }}>＋ ابدأ بثك</Text>
    </TouchableOpacity>
  </View>
  {liveRooms.length === 0 ? (
    <Text style={styles.memberStatus}>لا توجد بثوث مباشرة الآن. ابدأ أول بث في YOYO LIVE.</Text>
  ) : (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 }}>
      {liveRooms.filter((room) => room.is_live).map((room) => (
        <LiveRoomCard
          key={room.id}
          room={room}
          onPress={() => setSelectedLive({
            roomName: room.room_name,
            isHost: room.host_id === session?.user?.id,
            hostId: room.host_id,
            name: room.host_name,
            isSwipeFeed: true,
            roomId: room.id,
          })}
        />
      ))}
    </View>
  )}
</View>


                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    <View style={styles.sectionHeader}>
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              <TouchableOpacity onPress={() => setShowReels(true)}><Text style={styles.more}>عرض الريلز ←</Text></TouchableOpacity>
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        <Text style={styles.sectionTitle}>اكتشف الفيديوهات ✨</Text>
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                </View>

                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        <View style={{ backgroundColor: C.card, borderRadius: 16, padding: 22, marginBottom: 18 }}>
  <Text style={{ color: C.muted, textAlign: 'center', lineHeight: 24 }}>لسه مفيش فيديوهات منشورة. أول ما الأعضاء ينشروا فيديوهات حقيقية هتظهر هنا.</Text>
</View>
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        </ScrollView>

                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              <View style={styles.bottomNav}>
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      {['الرئيسية', 'ريلز', 'بث مباشر', 'اكتشف', 'حسابي'].map((item, i) => (
<TouchableOpacity key={i} style={styles.navItem} accessibilityRole="button" accessibilityLabel={item} onPress={() => navigateMainTab(i)} hitSlop={10} activeOpacity={0.7}>
<Text style={[styles.navIcon, selectedMainTab === i ? styles.navIconActive : null]}>{['🏠', '🎬', '🔴', '🧭', '👤'][i]}</Text>
<Text style={[styles.navText, selectedMainTab === i ? styles.navTextActive : null]}>{item}</Text>
</TouchableOpacity>
))}
</View>
<View style={styles.bottomNavSystemInset} />
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       
</SafeAreaView>
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                );
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                }

                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                

const styles = StyleSheet.create({
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  container: {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      flex: 1,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          backgroundColor: C.bg,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              header: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10, flexDirection: 'column', alignItems: 'stretch', gap: 12 },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  logo: {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      color: C.white,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          fontSize: 27,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              fontWeight: '900',
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  subtitle: { color: '#E7DDF2', marginTop: 7, fontSize: 14, fontWeight: '700' },
  currentUser: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', marginTop: 12, paddingVertical: 6, paddingHorizontal: 9, borderRadius: 22, backgroundColor: C.card, maxWidth: 230 },
  currentUserAvatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.card2 },
  currentUserFallback: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.card2, alignItems: 'center', justifyContent: 'center' },
  currentUserFallbackText: { fontSize: 18 },
  currentUserName: { color: C.white, fontWeight: 'bold', marginHorizontal: 8, maxWidth: 90 },
  currentUserHint: { color: C.pink, fontSize: 10 },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  headerIcons: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignContent: 'flex-start', alignItems: 'stretch', gap: 7, paddingTop: 3 },
  headerMenuItem: { width: '31%', minHeight: 38, paddingHorizontal: 5, paddingVertical: 7, borderRadius: 10, backgroundColor: C.card, borderWidth: 1, borderColor: '#382B4B', alignItems: 'center', justifyContent: 'center' },
  headerNotification: { width: '31%', minHeight: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: C.card },
  coins: { color: C.gold, fontWeight: 'bold', fontSize: 11, textAlign: 'center' },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          notification: {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              color: C.white,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  fontSize: 21,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      sectionHeader: {
 paddingHorizontal: 16,
 marginTop: 14,
 marginBottom: 8,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      flexDirection: 'row',
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          justifyContent: 'space-between',
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              sectionTitle: {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  color: C.white,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      fontSize: 18,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          fontWeight: 'bold',
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              more: {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  color: C.pink,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      memberList: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 16, gap: 10, width: '100%' },
  memberListCard: { width: '100%', minHeight: 104, backgroundColor: '#111018', borderRadius: 18, borderWidth: 1, borderColor: '#49345E', paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 },
  memberListInfo: { flexDirection: 'row-reverse', alignItems: 'center', flex: 1, minWidth: 0, gap: 12 },
  memberAvatarCard: { width: 70, height: 78, borderRadius: 13, overflow: 'hidden', borderWidth: 1.5, borderColor: C.pink, backgroundColor: '#24202D' },
  memberListImage: { width: '100%', height: '100%', borderRadius: 11, backgroundColor: '#24202D' },
  memberListFallback: { flex: 1, backgroundColor: '#30202A', alignItems: 'center', justifyContent: 'center' },
  memberVipTag: { position: 'absolute', top: 3, right: 3, backgroundColor: C.gold, borderRadius: 5, paddingHorizontal: 5, paddingVertical: 2 },
  memberVipText: { color: '#21172D', fontSize: 8, fontWeight: '900' },
  memberListCountry: { color: C.muted, fontSize: 10, marginTop: 3, textAlign: 'right' },
  memberListInitial: { color: C.white, fontSize: 25, fontWeight: '900' },
  memberListDetails: { flex: 1, minWidth: 0, alignItems: 'flex-end' },
  memberListName: { color: C.white, fontWeight: '900', fontSize: 15, maxWidth: '100%', textAlign: 'right' },
  memberListMeta: { color: '#AAA1B8', fontSize: 11, marginTop: 5, textAlign: 'right' },
  memberFollowButton: { backgroundColor: C.pink, borderRadius: 9, paddingVertical: 7, paddingHorizontal: 14, marginTop: 9, minWidth: 94, alignItems: 'center' },
  memberFollowText: { color: C.white, fontSize: 11, fontWeight: '800' },
  story: { width: 88, alignItems: 'center', marginHorizontal: 8, paddingVertical: 8 },
  memberCircle: {
width: 68,
height: 68,
borderRadius: 34,
borderWidth: 1,
borderColor: '#45375B',
backgroundColor: C.card2,
alignItems: 'center',
justifyContent: 'center',
overflow: 'hidden',
},
memberAvatar: {
width: '100%',
height: '100%',
borderRadius: 34,
},
memberCountry: {
color: C.muted,
fontSize: 11,
marginTop: 3,
maxWidth: 82,
},
memberStatus: {
 color: C.muted,
 textAlign: 'center',
 paddingVertical: 10,
 paddingHorizontal: 12,
 lineHeight: 20,
},
storyCircle: {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          width: 68,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              height: 68,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  borderRadius: 34,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      borderWidth: 3,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          borderColor: C.pink,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              backgroundColor: C.card2,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  alignItems: 'center',
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      justifyContent: 'center',
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          storyEmoji: {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              fontSize: 35,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  storyName: {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      color: C.white,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          marginTop: 7,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              live: {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  color: C.pink,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      fontSize: 12,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          fontWeight: 'bold',
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              marginTop: 3,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  arena: {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      backgroundColor: C.card2,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          margin: 16,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              padding: 20,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  borderRadius: 18,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      alignItems: 'center',
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          borderWidth: 1,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              borderColor: C.purple,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  arenaEmoji: {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      fontSize: 35,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          arenaTitle: {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              color: C.gold,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  fontSize: 22,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      fontWeight: '900',
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          marginTop: 8,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              arenaDesc: {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  color: C.white,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      marginTop: 8,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          arenaLink: {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              color: C.pink,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  marginTop: 12,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      fontWeight: 'bold',
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          videoCard: {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              backgroundColor: C.card,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  marginHorizontal: 16,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      marginBottom: 12,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          padding: 15,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              borderRadius: 15,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  flexDirection: 'row',
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      alignItems: 'center',
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          videoEmoji: {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              fontSize: 42,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  marginRight: 15,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      videoInfo: {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          flex: 1,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              videoName: {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  color: C.white,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      fontWeight: 'bold',
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          fontSize: 16,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              videoDesc: {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  color: C.muted,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      marginTop: 5,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          views: {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              color: C.pink,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  marginTop: 7,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      fontSize: 12,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          bottomNav: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', backgroundColor: '#080610', paddingHorizontal: 5, paddingTop: 7, paddingBottom: 8, marginBottom: 0, height: 90, minHeight: 90, width: '100%', flexShrink: 0, zIndex: 100, elevation: 20, borderTopWidth: 1, borderTopColor: '#6D3E8D' },
  bottomNavSystemInset: { width: '100%', height: Platform.OS === 'android' ? 32 : 0, backgroundColor: '#080610', flexShrink: 0 },
  navItem: {
    flex: 1,
    minWidth: 0,
    minHeight: 64,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 0,
    paddingVertical: 5,
  },
  navIcon: { color: '#D8CDE4', fontSize: 28, lineHeight: 36, textAlign: 'center', includeFontPadding: false, fontWeight: '700' },
  navIconActive: { color: C.pink },
  navText: { color: '#E0D8EA', fontSize: 12, lineHeight: 18, marginTop: 3, textAlign: 'center', includeFontPadding: false, fontWeight: '700' },
  navTextActive: { color: C.pink, fontWeight: '900' },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            });

                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            Object.assign(styles, {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              roomHeader: {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  flexDirection: 'row',
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      justifyContent: 'space-between',
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          padding: 18,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              alignItems: 'center',
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  back: {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      color: C.white,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          fontSize: 16,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              room: {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  flex: 1,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      justifyContent: 'center',
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          alignItems: 'center',
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              backgroundColor: C.card,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  margin: 15,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      borderRadius: 22,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          roomEmoji: {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              fontSize: 100,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  roomName: {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      color: C.white,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          fontSize: 28,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              fontWeight: 'bold',
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  marginTop: 15,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      roomDesc: {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          color: C.muted,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              marginTop: 12,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  roomViewers: {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      color: C.gold,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          marginTop: 20,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              demo: {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  color: C.pink,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      marginTop: 35,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          roomActions: {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              flexDirection: 'row',
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  justifyContent: 'space-around',
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      padding: 15,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          marginBottom: 10,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              action: {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  backgroundColor: C.card2,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      padding: 13,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          borderRadius: 15,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              actionText: {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  color: C.white,
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      fontWeight: 'bold',
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        });

                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        
// Dedicated in-app notification center is implemented in NotificationsScreen.
