import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, Easing, SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { supabase } from './supabase';

const C = { bg:'#0B0912', card:'#191424', card2:'#241B35', purple:'#8655F5', pink:'#F34E9B', gold:'#F5C451', white:'#FFFFFF', muted:'#AAA1B8', border:'#3B304B', cyan:'#65D9F2' };
const PAID_COST = 20;
const fmt = n => Number(n || 0).toLocaleString('ar-EG');

function PortalVisual({ opening }) {
  const breathe = useRef(new Animated.Value(1)).current;
  const rotate = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const pulse = Animated.loop(Animated.sequence([
      Animated.timing(breathe,{toValue:1.07,duration:1150,easing:Easing.inOut(Easing.sin),useNativeDriver:true}),
      Animated.timing(breathe,{toValue:1,duration:1150,easing:Easing.inOut(Easing.sin),useNativeDriver:true}),
    ]));
    const spin = Animated.loop(Animated.timing(rotate,{toValue:1,duration:9000,easing:Easing.linear,useNativeDriver:true}));
    pulse.start(); spin.start();
    return () => { pulse.stop(); spin.stop(); };
  },[breathe,rotate]);
  const ringRotation = rotate.interpolate({inputRange:[0,1],outputRange:['0deg','360deg']});
  return <View style={p.visual}>
    <View style={p.orbitBack}/>
    <Animated.View style={[p.orbit,{transform:[{rotate:ringRotation},{scale:breathe}]}]}>
      <View style={[p.orbitDot,{top:8,left:'48%'}]}/>
      <View style={[p.orbitDot,{bottom:16,right:18,backgroundColor:C.pink}]}/>
      <View style={[p.orbitDot,{bottom:22,left:17,backgroundColor:C.cyan}]}/>
    </Animated.View>
    <Animated.View style={[p.portal,{transform:[{scale:opening?1.08:breathe}]}]}>
      <View style={p.portalInner}>
        <Text style={p.portalSpark}>✦</Text>
        <Text style={p.portalIcon}>{opening?'✨':'✧'}</Text>
        <Text style={p.portalWord}>YOYO</Text>
        <Text style={p.portalSub}>GATE OF SURPRISES</Text>
      </View>
    </Animated.View>
    <View style={p.portalBase}><Text style={p.baseText}>بوابة المفاجآت</Text></View>
  </View>;
}

export default function LuckyFortuneScreen({ userId, onBack, onOpenPackages }) {
  const [status,setStatus] = useState(null);
  const [rewards,setRewards] = useState([]);
  const [inventory,setInventory] = useState([]);
  const [history,setHistory] = useState([]);
  const [loading,setLoading] = useState(true);
  const [spinning,setSpinning] = useState(false);
  const [lastReward,setLastReward] = useState(null);
  const [error,setError] = useState('');
  const [tab,setTab] = useState('play');
  const [portalOpening,setPortalOpening] = useState(false);
  const reveal = useRef(new Animated.Value(0)).current;

  const load = useCallback(async () => {
    if (!userId) return;
    setError('');
    try {
      const [s,r,i] = await Promise.all([
        supabase.rpc('yoyo_lucky_status'),
        supabase.from('yoyo_lucky_rewards').select('id,name,emoji,rarity,rarity_label,reward_type,reward_value,weight').eq('active',true).order('id'),
        supabase.from('yoyo_lucky_inventory').select('reward_id,quantity,updated_at').eq('user_id',userId).order('updated_at',{ascending:false})
      ]);
      if (s.error) throw s.error;
      if (r.error) throw r.error;
      if (i.error) throw i.error;
      setStatus(s.data || null);
      setRewards(r.data || []);
      setInventory(i.data || []);
      setHistory(Array.isArray(s.data?.recent_rewards) ? s.data.recent_rewards : []);
    } catch(e) {
      setError('تعذر تحميل بيانات بوابة الحظ. حاول تحديث الصفحة.');
      console.warn('YOYO portal load:',e?.message || e);
    } finally { setLoading(false); }
  },[userId]);

  useEffect(()=>{load();},[load]);

  const totalWeight = rewards.reduce((sum,item)=>sum+Number(item.weight||0),0);
  const odds = item => totalWeight ? (Number(item.weight||0)*100/totalWeight) : 0;
  const ownedCount = inventory.reduce((sum,item)=>sum+Number(item.quantity||0),0);

  const revealReward = () => new Promise(resolve => {
    Animated.timing(reveal,{toValue:1,duration:650,easing:Easing.out(Easing.back(1.4)),useNativeDriver:true}).start(() => resolve());
  });

  const spin = async paid => {
    if (spinning || loading) return;
    if (paid && Number(status?.coins_balance||0)<PAID_COST) {
      Alert.alert('رصيد الكوينز غير كافٍ','اشحن كوينز أولًا لإضافة محاولة جديدة.',[
        {text:'لاحقًا',style:'cancel'},{text:'شحن الكوينز',onPress:onOpenPackages}
      ]);
      return;
    }
    if (!paid && Number(status?.free_attempts_remaining||0)<1) {
      Alert.alert('المحاولة المجانية انتهت','ارجع بكرة للمحاولة المجانية التالية.');
      return;
    }
    setSpinning(true); setLastReward(null); setPortalOpening(true); reveal.setValue(0);
    try {
      const [result] = await Promise.all([
        supabase.rpc('yoyo_lucky_spin',{p_paid:paid}),
        new Promise(resolve => setTimeout(resolve,2100)),
      ]);
      if(result.error) throw result.error;
      if(!result.data?.success || !result.data?.reward) throw new Error(result.data?.message || 'لم تكتمل المحاولة.');
      setLastReward({ ...result.data.reward, guaranteed: Boolean(result.data.guaranteed) });
      setPortalOpening(false);
      await revealReward();
      await load();
    } catch(e) {
      setPortalOpening(false);
      Alert.alert('تعذر فتح البوابة',e?.message||'حاول مرة أخرى بعد قليل.');
      await load();
    } finally { setPortalOpening(false); setSpinning(false); }
  };

  const revealStyle={opacity:reveal.interpolate({inputRange:[0,1],outputRange:[0,1]}),transform:[{scale:reveal.interpolate({inputRange:[0,1],outputRange:[0.72,1]})}]};

  return <SafeAreaView style={s.safe}>
    <View style={s.header}>
      <TouchableOpacity onPress={onBack} style={s.back}><Text style={s.backText}>رجوع ←</Text></TouchableOpacity>
      <Text style={s.title}>بوابة الحظ ✨</Text>
    </View>
    <View style={s.tabs}>
      <TouchableOpacity onPress={()=>setTab('play')} style={[s.tab,tab==='play'&&s.tabActive]}><Text style={s.tabText}>🌌 اكتشف المفاجأة</Text></TouchableOpacity>
      <TouchableOpacity onPress={()=>setTab('bag')} style={[s.tab,tab==='bag'&&s.tabActive]}><Text style={s.tabText}>🎒 مقتنياتي ({fmt(ownedCount)})</Text></TouchableOpacity>
    </View>
    {loading ? <ActivityIndicator color={C.pink} size="large" style={{marginTop:28}}/> : null}
    {!!error && <View style={s.notice}><Text style={s.noticeText}>{error}</Text><TouchableOpacity onPress={load}><Text style={s.retry}>إعادة المحاولة</Text></TouchableOpacity></View>}
    {tab==='play' ? <ScrollView contentContainerStyle={s.content}>
      <View style={s.hero}>
        <Text style={s.eyebrow}>YOYO LIVE ORIGINAL EXPERIENCE</Text>
        <Text style={s.heroTitle}>وراء البوابة… مفاجأة باسمك! ✨</Text>
        <Text style={s.heroText}>افتح بوابة YOYO واكتشف قطعة جديدة تميز حضورك. كل الجوائز تجميلية وتُحفظ في مقتنياتك.</Text>
        <PortalVisual opening={portalOpening}/>
        <Text style={s.portalHint}>{portalOpening?'البوابة بتفتح… استعد لمفاجأتك':'كل مرة… حكاية ومفاجأة جديدة'}</Text>
        <View style={s.balance}><Text style={s.balanceText}>رصيدك</Text><Text style={s.balanceValue}>🪙 {fmt(status?.coins_balance)} كوينز</Text></View>
        <View style={s.guaranteeBox}>
          <Text style={s.guaranteeText}>👑 لو جربت 20 مرة مدفوعة ومجتش الجائزة الكبرى، المحاولة رقم 21 مضمونة</Text>
          <Text style={s.guaranteeSub}>متبقي {fmt(status?.paid_attempts_until_guarantee ?? 21)} محاولة مدفوعة لضمانها</Text>
          <Text style={s.guaranteeScope}>العداد مشترك بين البوابة والهدايا المحظوظة في البث والغرف الصوتية</Text>
          <View style={s.guaranteeTrack}><View style={[s.guaranteeFill,{width:`${Math.min(100,Math.max(0,(21-Number(status?.paid_attempts_until_guarantee ?? 21))/21*100))}%`}]}/></View>
        </View>
        <View style={s.actions}>
          <TouchableOpacity disabled={loading||spinning||Number(status?.free_attempts_remaining||0)<1} onPress={()=>spin(false)} style={[s.freeButton,(loading||spinning||Number(status?.free_attempts_remaining||0)<1)&&s.disabled]}>
            <Text style={s.buttonText}>{spinning?'البوابة بتفتح…':'افتحها مجانًا'}</Text>
            <Text style={s.buttonSub}>المحاولة المجانية المتبقية اليوم: {fmt(status?.free_attempts_remaining)}</Text>
          </TouchableOpacity>
          <TouchableOpacity disabled={loading||spinning} onPress={()=>spin(true)} style={[s.paidButton,(loading||spinning)&&s.disabled]}>
            <Text style={s.buttonText}>افتح مفاجأة إضافية ✦</Text><Text style={s.buttonSub}>🪙 {PAID_COST} كوينز</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity onPress={onOpenPackages} style={s.recharge}><Text style={s.rechargeText}>تحتاج كوينز؟ اشحن من هنا ←</Text></TouchableOpacity>
      </View>
      {lastReward&&<Animated.View style={[s.winCard,revealStyle]}>
        <Text style={s.winEyebrow}>YOYO SURPRISE UNLOCKED</Text>
        <Text style={s.winTitle}>دي مفاجأتك! 🎉</Text>
        <View style={s.winHalo}><Text style={s.winEmoji}>{lastReward.emoji||'🎁'}</Text></View>
        <Text style={s.winName}>{lastReward.name}</Text>
        <Text style={s.winRarity}>{lastReward.rarity_label||lastReward.rarity||'جائزة مميزة'}</Text>
        {lastReward.guaranteed ? <Text style={s.guaranteedWin}>👑 دي الجائزة الكبرى المضمونة!</Text> : null}
        <Text style={s.winNote}>اتضافت تلقائيًا إلى حقيبة مقتنياتك</Text>
      </Animated.View>}
      <Text style={s.sectionTitle}>اكتشف مجموعات YOYO</Text>
      <View style={s.collectionGrid}>
        <View style={s.collectionCard}><Text style={s.collectionEmoji}>👑</Text><Text style={s.collectionTitle}>الهيبة</Text><Text style={s.collectionDesc}>إطارات ولمسات ملكية</Text></View>
        <View style={s.collectionCard}><Text style={s.collectionEmoji}>🌠</Text><Text style={s.collectionTitle}>البريق</Text><Text style={s.collectionDesc}>تأثيرات وشارات نادرة</Text></View>
        <View style={s.collectionCard}><Text style={s.collectionEmoji}>💫</Text><Text style={s.collectionTitle}>الحضور</Text><Text style={s.collectionDesc}>تميّز يظهر مع اسمك</Text></View>
      </View>
      <Text style={s.sectionTitle}>المفاجآت واحتمالاتها</Text>
      <View style={s.card}>
        <Text style={{color:C.muted,fontSize:11,lineHeight:18,textAlign:'right',marginBottom:8}}>الفرصة بتتغير كل مرة، ومش معناها إنك هتاخد كل الجوائز دي.</Text>
        {[...rewards].sort((a,b)=>odds(b)-odds(a)).map((item,index)=><View key={item.id} style={s.rewardRow}>
          <View style={s.rewardIcon}><Text style={{fontSize:22}}>{item.emoji||'🎁'}</Text></View>
          <View style={{flex:1}}><Text style={s.rewardName}>{item.name}</Text><Text style={s.rewardMeta}>{item.rarity_label||item.rarity} • {item.reward_type==='profile_frame'?'إطار صورة':item.reward_type==='title'?'لقب':'عنصر تجميلي'}</Text></View>
          <Text style={s.odds}>{odds(item).toFixed(odds(item)%1?2:0)}%</Text>
        </View>)}
        <Text style={s.disclaimer}>الاحتمالات محسوبة من أوزان الجوائز النشطة. المحاولة المدفوعة تكلف 20 كوينز، والجائزة الكبرى مضمونة في المحاولة رقم 21 بعد 20 محاولة مدفوعة بدون فوز. المحاولات المجانية لا تدخل في عداد الضمان. الجوائز تجميلية فقط ولا تمنح كوينز أو نقاط سحب نقدي.</Text>
      </View>
      <Text style={s.sectionTitle}>آخر المفاجآت</Text>
      {history.length?history.map((item,index)=><View key={String(item.id||index)} style={s.historyRow}><Text style={s.historyDate}>{item.created_at?new Date(item.created_at).toLocaleDateString('ar-EG'):''}</Text><Text style={s.historyName}>{item.emoji||'🎁'} {item.name||'جائزة'}</Text></View>):<Text style={s.empty}>لسه مفيش مفاجآت. افتح البوابة واكتشف أول واحدة!</Text>}
    </ScrollView>:<ScrollView contentContainerStyle={s.content}>
      <View style={s.bagHero}><Text style={s.bagTitle}>🎒 خزانة مقتنيات YOYO</Text><Text style={s.bagSub}>كل قطعة تفتحها بتفضل محفوظة في حسابك. المقتنيات هنا للتميّز والشكل فقط.</Text></View>
      {inventory.length?inventory.map(item=>{
        const reward=rewards.find(r=>r.id===item.reward_id);
        if(!reward) return null;
        return <View key={item.reward_id} style={s.inventoryRow}>
          <View style={s.rewardIcon}><Text style={{fontSize:26}}>{reward.emoji||'🎁'}</Text></View>
          <View style={{flex:1}}><Text style={s.rewardName}>{reward.name}</Text><Text style={s.rewardMeta}>{reward.rarity_label||reward.rarity} • الكمية: {fmt(item.quantity)}</Text></View>
          <View style={s.ownedPill}><Text style={s.ownedText}>مملوك ✓</Text></View>
        </View>;
      }):<Text style={s.empty}>خزانتك لسه فاضية. أول مفاجأة هتستناك هنا.</Text>}
    </ScrollView>}
  </SafeAreaView>;
}

const p=StyleSheet.create({
 visual:{width:270,height:260,alignItems:'center',justifyContent:'center',marginTop:10},
 orbitBack:{position:'absolute',width:228,height:228,borderRadius:114,borderWidth:1,borderColor:'#7650A455'},
 orbit:{position:'absolute',width:226,height:226,borderRadius:113,borderWidth:2,borderColor:'#A77AFF',borderStyle:'dashed'},
 orbitDot:{position:'absolute',width:13,height:13,borderRadius:7,backgroundColor:C.gold,shadowColor:C.gold,shadowOpacity:1,shadowRadius:8,elevation:6},
 portal:{width:172,height:192,borderRadius:88,borderWidth:3,borderColor:C.gold,padding:7,backgroundColor:'#4A277A',shadowColor:C.pink,shadowOpacity:.9,shadowRadius:25,elevation:20},
 portalInner:{flex:1,borderRadius:82,backgroundColor:'#100B20',borderWidth:2,borderColor:'#C18BFF',alignItems:'center',justifyContent:'center',overflow:'hidden'},
 portalSpark:{position:'absolute',top:18,right:25,color:C.gold,fontSize:26},portalIcon:{fontSize:61,color:C.white,textShadowColor:C.pink,textShadowRadius:18},portalWord:{color:C.gold,fontSize:19,fontWeight:'900',letterSpacing:4,marginTop:2},portalSub:{color:'#D8C4F4',fontSize:7,fontWeight:'900',letterSpacing:2,marginTop:3},
 portalBase:{position:'absolute',bottom:1,backgroundColor:'#302044',borderColor:C.gold,borderWidth:1,borderRadius:20,paddingHorizontal:17,paddingVertical:5},baseText:{color:C.white,fontWeight:'900',fontSize:11}
});

const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:C.bg},header:{paddingHorizontal:18,paddingVertical:14,flexDirection:'row',justifyContent:'space-between',alignItems:'center',borderBottomWidth:1,borderBottomColor:C.border},title:{color:C.white,fontSize:21,fontWeight:'900'},back:{padding:8},backText:{color:C.pink,fontWeight:'bold'},
 tabs:{flexDirection:'row',paddingHorizontal:14,paddingTop:12,gap:8},tab:{flex:1,padding:11,borderRadius:12,backgroundColor:C.card,alignItems:'center'},tabActive:{backgroundColor:'#39234F',borderWidth:1,borderColor:C.purple},tabText:{color:C.white,fontWeight:'900',fontSize:12},
 content:{padding:15,paddingBottom:36,gap:12},hero:{backgroundColor:'#21152F',borderRadius:22,borderWidth:1,borderColor:'#8050A8',padding:17,alignItems:'center',overflow:'hidden'},eyebrow:{color:C.gold,fontSize:9,fontWeight:'900',letterSpacing:1.5},heroTitle:{color:C.white,fontSize:21,fontWeight:'900',textAlign:'center',marginTop:10},heroText:{color:'#D5C9E4',fontSize:12,lineHeight:20,textAlign:'center',marginTop:6},
 portalHint:{color:C.cyan,fontSize:12,fontWeight:'900',marginTop:0,marginBottom:10},balance:{width:'100%',backgroundColor:'#171020',borderWidth:1,borderColor:'#4A3860',borderRadius:13,padding:10,alignItems:'center',gap:3},balanceText:{color:C.muted,fontSize:10},balanceValue:{color:C.gold,fontWeight:'900',fontSize:15},
 guaranteeBox:{width:'100%',backgroundColor:'#171020',borderWidth:1,borderColor:'#A77AFF',borderRadius:13,padding:11,marginTop:10,gap:6},guaranteeText:{color:C.gold,fontWeight:'900',fontSize:12,textAlign:'center'},guaranteeSub:{color:C.white,fontSize:11,fontWeight:'800',textAlign:'center'},guaranteeScope:{color:C.muted,fontSize:10,textAlign:'center',lineHeight:15},
 guaranteeTrack:{height:7,backgroundColor:'#3B304B',borderRadius:8,overflow:'hidden'},guaranteeFill:{height:7,backgroundColor:C.pink,borderRadius:8},
 actions:{width:'100%',gap:9,marginTop:13},freeButton:{backgroundColor:C.purple,borderRadius:14,padding:14,alignItems:'center',borderWidth:1,borderColor:'#B99AFF'},paidButton:{backgroundColor:C.pink,borderRadius:14,padding:14,alignItems:'center'},disabled:{opacity:.45},buttonText:{color:C.white,fontWeight:'900',fontSize:14},buttonSub:{color:'#F6EFFF',fontSize:11,marginTop:4,fontWeight:'700'},recharge:{padding:9},rechargeText:{color:C.gold,fontWeight:'900'},
 sectionTitle:{color:C.white,fontSize:17,fontWeight:'900',textAlign:'right',marginTop:10},card:{backgroundColor:C.card,borderRadius:16,padding:13,borderWidth:1,borderColor:C.border,gap:8},rewardRow:{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:7,borderBottomWidth:1,borderBottomColor:'#30263D'},rewardIcon:{width:42,height:42,borderRadius:13,alignItems:'center',justifyContent:'center',backgroundColor:C.card2},rewardName:{color:C.white,fontWeight:'900',textAlign:'right'},rewardMeta:{color:C.muted,fontSize:10,textAlign:'right',marginTop:3},odds:{color:C.gold,fontWeight:'900',fontSize:14,minWidth:54,textAlign:'left'},disclaimer:{color:C.muted,fontSize:10,lineHeight:18,textAlign:'right',marginTop:5},
 guaranteedWin:{color:C.gold,fontSize:14,fontWeight:'900',marginTop:8,textAlign:'center'},
 winCard:{backgroundColor:'#30203E',borderRadius:20,borderWidth:1,borderColor:C.gold,padding:20,alignItems:'center',shadowColor:C.pink,shadowOpacity:.45,shadowRadius:16,elevation:12},winEyebrow:{color:C.cyan,fontSize:9,fontWeight:'900',letterSpacing:2},winTitle:{color:C.gold,fontWeight:'900',fontSize:20,marginTop:6},winHalo:{width:88,height:88,borderRadius:44,backgroundColor:'#21152F',borderWidth:2,borderColor:C.gold,alignItems:'center',justifyContent:'center',marginTop:12},winEmoji:{fontSize:48},winName:{color:C.white,fontSize:21,fontWeight:'900',marginTop:10},winRarity:{color:C.gold,marginTop:4,fontWeight:'800'},winNote:{color:C.muted,fontSize:10,marginTop:8},
 collectionGrid:{flexDirection:'row',gap:8},collectionCard:{flex:1,backgroundColor:C.card,borderRadius:14,borderWidth:1,borderColor:C.border,padding:10,alignItems:'center'},collectionEmoji:{fontSize:25},collectionTitle:{color:C.white,fontWeight:'900',fontSize:12,marginTop:5},collectionDesc:{color:C.muted,fontSize:9,textAlign:'center',marginTop:4},
 historyRow:{backgroundColor:C.card,borderRadius:12,padding:12,flexDirection:'row',justifyContent:'space-between',alignItems:'center'},historyName:{color:C.white,textAlign:'right',fontWeight:'900'},historyDate:{color:C.muted,fontSize:10},empty:{color:C.muted,textAlign:'center',backgroundColor:C.card,padding:17,borderRadius:13},
 bagHero:{backgroundColor:'#21152F',borderRadius:16,padding:16,borderWidth:1,borderColor:'#8050A8'},bagTitle:{color:C.white,fontSize:18,fontWeight:'900',textAlign:'right'},bagSub:{color:C.muted,fontSize:12,lineHeight:20,textAlign:'right',marginTop:6},inventoryRow:{backgroundColor:C.card,borderRadius:15,padding:12,flexDirection:'row',alignItems:'center',gap:10,borderWidth:1,borderColor:C.border},ownedPill:{backgroundColor:'#233B39',paddingHorizontal:12,paddingVertical:8,borderRadius:10},ownedText:{color:'#80E0BC',fontWeight:'900',fontSize:10},
 notice:{margin:14,backgroundColor:C.card,borderWidth:1,borderColor:'#8E455D',padding:14,borderRadius:14,gap:8},noticeText:{color:'#F5C4CF',textAlign:'right',lineHeight:21},retry:{color:C.gold,fontWeight:'900',textAlign:'right'}
});
