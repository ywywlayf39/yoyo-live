import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, Easing, SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { supabase } from './supabase';

const C = { bg:'#0B0912', card:'#191424', card2:'#241B35', purple:'#8655F5', pink:'#F34E9B', gold:'#F5C451', white:'#FFFFFF', muted:'#AAA1B8', border:'#3B304B' };
const PAID_COST = 20;
const COLORS = ['#8655F5','#F34E9B','#55B9F2','#F5C451','#45C99A'];
const fmt = n => Number(n || 0).toLocaleString('ar-EG');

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
  const rotation = useRef(new Animated.Value(0)).current;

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
      setError('تعذر تحميل بيانات المحظوظة. حاول تحديث الصفحة.');
      console.warn('YOYO lucky load:',e?.message || e);
    } finally { setLoading(false); }
  },[userId]);

  useEffect(()=>{load();},[load]);

  const totalWeight = rewards.reduce((sum,item)=>sum+Number(item.weight||0),0);
  const odds = item => totalWeight ? (Number(item.weight||0)*100/totalWeight) : 0;
  const ownedCount = inventory.reduce((sum,item)=>sum+Number(item.quantity||0),0);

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
    setSpinning(true); setLastReward(null); rotation.setValue(0);
    Animated.timing(rotation,{toValue:1,duration:2600,easing:Easing.out(Easing.cubic),useNativeDriver:true}).start();
    try {
      const {data,error:spinError}=await supabase.rpc('yoyo_lucky_spin',{p_paid:paid});
      if(spinError) throw spinError;
      if(!data?.success || !data?.reward) throw new Error(data?.message || 'لم تكتمل المحاولة.');
      setLastReward(data.reward);
      await load();
      Alert.alert('مبروك! 🎉','كسبت '+(data.reward.emoji||'🎁')+' '+(data.reward.name||'جائزة جديدة')+'. تم حفظها في مقتنياتك.');
    } catch(e) {
      Alert.alert('تعذر تشغيل المحظوظة',e?.message||'حاول مرة أخرى بعد قليل.');
      await load();
    } finally { rotation.stopAnimation(); setSpinning(false); }
  };

  const equip = async reward => {
    if(reward.reward_type==='profile_frame') {
      Alert.alert('تفعيل الإطار','هل تريد تفعيل '+reward.name+' على صورتك الشخصية؟',[
        {text:'إلغاء',style:'cancel'},
        {text:'تفعيل',onPress:async()=>{
          const {error:e}=await supabase.rpc('yoyo_select_profile_frame',{p_frame_code:reward.reward_value});
          if(e) Alert.alert('تعذر التفعيل',e.message);
          else Alert.alert('تم التفعيل','الإطار أصبح محددًا لملفك الشخصي.');
        }}
      ]);
      return;
    }
    if(reward.reward_type==='title') {
      Alert.alert('اللقب محفوظ','لقب نجم الحظ محفوظ في مقتنياتك. ربط تفعيله بواجهة الألقاب ما زال ضمن خطوة التطوير التالية.');
      return;
    }
    Alert.alert('الجائزة محفوظة','هذه الجائزة موجودة في مقتنياتك. تجهيز عرض الشارات والملصقات على الملف الشخصي يحتاج ربط واجهة العرض.');
  };

  const spinTransform={transform:[{rotate:rotation.interpolate({inputRange:[0,1],outputRange:['0deg','1440deg']})}]};

  return <SafeAreaView style={s.safe}>
    <View style={s.header}>
      <TouchableOpacity onPress={onBack} style={s.back}><Text style={s.backText}>رجوع ←</Text></TouchableOpacity>
      <Text style={s.title}>المحظوظة ✨</Text>
    </View>
    <View style={s.tabs}>
      <TouchableOpacity onPress={()=>setTab('play')} style={[s.tab,tab==='play'&&s.tabActive]}><Text style={s.tabText}>🍀 العب واكسب</Text></TouchableOpacity>
      <TouchableOpacity onPress={()=>setTab('bag')} style={[s.tab,tab==='bag'&&s.tabActive]}><Text style={s.tabText}>🎒 مقتنياتي ({fmt(ownedCount)})</Text></TouchableOpacity>
    </View>
    {loading ? <ActivityIndicator color={C.pink} size="large" style={{marginTop:28}}/> : null}
    {!!error && <View style={s.notice}><Text style={s.noticeText}>{error}</Text><TouchableOpacity onPress={load}><Text style={s.retry}>إعادة المحاولة</Text></TouchableOpacity></View>}
    {tab==='play' ? <ScrollView contentContainerStyle={s.content}>
      <View style={s.hero}>
        <Text style={s.eyebrow}>YOYO LIVE • LUCKY CLUB</Text>
        <Text style={s.heroTitle}>الحظ ممكن يبتسم لك النهارده! 🍀</Text>
        <Text style={s.heroText}>جوائز تجميلية تميز حسابك. كل الاحتمالات محسوبة من أوزان الجوائز الفعلية على الخادم.</Text>
        <View style={s.wheelWrap}>
          <Animated.View style={[s.wheel,spinTransform]}>
            {rewards.map((item,index)=>{
              const angle=(360/rewards.length)*index;
              return <View key={item.id} style={[s.wheelPrize,{transform:[{rotate:angle+'deg'},{translateY:-61}]}]}>
                <Text style={s.wheelEmoji}>{item.emoji||'🎁'}</Text>
              </View>;
            })}
            <View style={s.wheelCenter}><Text style={s.centerEmoji}>🍀</Text><Text style={s.centerText}>YOYO</Text></View>
          </Animated.View>
          <View style={s.pointer}><Text style={{fontSize:22}}>▼</Text></View>
        </View>
        <Text style={s.balance}>رصيدك: 🪙 {fmt(status?.coins_balance)} كوينز</Text>
        <View style={s.actions}>
          <TouchableOpacity disabled={loading||spinning||Number(status?.free_attempts_remaining||0)<1} onPress={()=>spin(false)} style={[s.freeButton,(loading||spinning||Number(status?.free_attempts_remaining||0)<1)&&s.disabled]}>
            <Text style={s.buttonText}>{spinning?'جارٍ تدوير الحظ...':'🎯 المحاولة المجانية'}</Text>
            <Text style={s.buttonSub}>المتبقي اليوم: {fmt(status?.free_attempts_remaining)}</Text>
          </TouchableOpacity>
          <TouchableOpacity disabled={loading||spinning} onPress={()=>spin(true)} style={[s.paidButton,(loading||spinning)&&s.disabled]}>
            <Text style={s.buttonText}>✨ محاولة إضافية</Text><Text style={s.buttonSub}>🪙 {PAID_COST} كوينز</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity onPress={onOpenPackages} style={s.recharge}><Text style={s.rechargeText}>شحن الكوينز ←</Text></TouchableOpacity>
      </View>
      {lastReward&&<View style={s.winCard}><Text style={s.winTitle}>آخر جائزة فزت بها</Text><Text style={s.winEmoji}>{lastReward.emoji||'🎁'}</Text><Text style={s.winName}>{lastReward.name}</Text><Text style={s.winRarity}>{lastReward.rarity_label||lastReward.rarity||'جائزة'}</Text></View>}
      <Text style={s.sectionTitle}>الجوائز واحتمالات الفوز</Text>
      <View style={s.card}>
        {rewards.map((item,index)=><View key={item.id} style={s.rewardRow}>
          <View style={[s.rewardIcon,{backgroundColor:COLORS[index%COLORS.length]+'22'}]}><Text style={{fontSize:22}}>{item.emoji||'🎁'}</Text></View>
          <View style={{flex:1}}><Text style={s.rewardName}>{item.name}</Text><Text style={s.rewardMeta}>{item.rarity_label||item.rarity} • {item.reward_type==='profile_frame'?'إطار صورة':item.reward_type==='title'?'لقب':'عنصر تجميلي'}</Text></View>
          <Text style={s.odds}>{odds(item).toFixed(odds(item)%1?2:0)}%</Text>
        </View>)}
        <Text style={s.disclaimer}>الاحتمالات محسوبة مباشرة من أوزان الجوائز النشطة على الخادم، وتتغير إذا تغيرت الأوزان. المحاولة الإضافية تكلف 20 كوينز. الجوائز لا تمنح كوينز أو نقاط سحب نقدي.</Text>
      </View>
      <Text style={s.sectionTitle}>آخر الجوائز</Text>
      {history.length?history.map((item,index)=><View key={String(item.id||index)} style={s.historyRow}><Text style={s.historyDate}>{item.created_at?new Date(item.created_at).toLocaleDateString('ar-EG'):''}</Text><Text style={s.historyName}>{item.emoji||'🎁'} {item.name||'جائزة'}</Text></View>):<Text style={s.empty}>لسه مفيش جوائز. جرب المحاولة المجانية!</Text>}
    </ScrollView>:<ScrollView contentContainerStyle={s.content}>
      <View style={s.bagHero}><Text style={s.bagTitle}>🎒 حقيبة مقتنياتك</Text><Text style={s.bagSub}>كل جائزة كسبتها محفوظة هنا، والإطارات يمكن تفعيلها على صورتك الشخصية.</Text></View>
      {inventory.length?inventory.map(item=>{
        const reward=rewards.find(r=>r.id===item.reward_id);
        if(!reward) return null;
        return <View key={item.reward_id} style={s.inventoryRow}>
          <View style={s.rewardIcon}><Text style={{fontSize:26}}>{reward.emoji||'🎁'}</Text></View>
          <View style={{flex:1}}><Text style={s.rewardName}>{reward.name}</Text><Text style={s.rewardMeta}>{reward.rarity_label} • الكمية: {fmt(item.quantity)}</Text></View>
          <TouchableOpacity onPress={()=>equip(reward)} style={s.equipButton}><Text style={s.equipText}>{reward.reward_type==='profile_frame'?'تفعيل':'عرض'}</Text></TouchableOpacity>
        </View>;
      }):<Text style={s.empty}>حقيبتك لسه فاضية. الجوائز اللي تكسبها هتظهر هنا.</Text>}
    </ScrollView>}
  </SafeAreaView>;
}

const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:C.bg},header:{paddingHorizontal:18,paddingVertical:14,flexDirection:'row',justifyContent:'space-between',alignItems:'center',borderBottomWidth:1,borderBottomColor:C.border},title:{color:C.white,fontSize:21,fontWeight:'900'},back:{padding:8},backText:{color:C.pink,fontWeight:'bold'},
 tabs:{flexDirection:'row',paddingHorizontal:14,paddingTop:12,gap:8},tab:{flex:1,padding:11,borderRadius:12,backgroundColor:C.card,alignItems:'center'},tabActive:{backgroundColor:'#39234F',borderWidth:1,borderColor:C.purple},tabText:{color:C.white,fontWeight:'900',fontSize:12},
 content:{padding:15,paddingBottom:36,gap:12},hero:{backgroundColor:'#21152F',borderRadius:22,borderWidth:1,borderColor:'#8050A8',padding:17,alignItems:'center',overflow:'hidden'},eyebrow:{color:C.gold,fontSize:10,fontWeight:'900',letterSpacing:2},heroTitle:{color:C.white,fontSize:21,fontWeight:'900',textAlign:'center',marginTop:10},heroText:{color:'#D5C9E4',fontSize:12,lineHeight:20,textAlign:'center',marginTop:6},
 wheelWrap:{width:190,height:190,alignItems:'center',justifyContent:'center',marginTop:16,marginBottom:8},wheel:{width:166,height:166,borderRadius:83,borderWidth:7,borderColor:C.gold,backgroundColor:'#302044',alignItems:'center',justifyContent:'center',shadowColor:C.pink,shadowOpacity:.65,shadowRadius:18,elevation:12},wheelPrize:{position:'absolute',top:'50%',left:'50%',marginLeft:-17,marginTop:-17,width:34,height:34,borderRadius:17,alignItems:'center',justifyContent:'center',backgroundColor:'#191424',borderWidth:1,borderColor:'#8D70AA'},wheelEmoji:{fontSize:20},wheelCenter:{width:68,height:68,borderRadius:34,backgroundColor:'#171020',borderWidth:2,borderColor:C.gold,alignItems:'center',justifyContent:'center'},centerEmoji:{fontSize:25},centerText:{color:C.gold,fontSize:9,fontWeight:'900'},pointer:{position:'absolute',top:-4,zIndex:4},balance:{color:C.gold,fontWeight:'900',marginTop:5,fontSize:15},
 actions:{width:'100%',gap:9,marginTop:14},freeButton:{backgroundColor:C.purple,borderRadius:14,padding:13,alignItems:'center'},paidButton:{backgroundColor:C.pink,borderRadius:14,padding:13,alignItems:'center'},disabled:{opacity:.45},buttonText:{color:C.white,fontWeight:'900',fontSize:14},buttonSub:{color:'#F6EFFF',fontSize:11,marginTop:4,fontWeight:'700'},recharge:{padding:9},rechargeText:{color:C.gold,fontWeight:'900'},
 sectionTitle:{color:C.white,fontSize:17,fontWeight:'900',textAlign:'right',marginTop:10},card:{backgroundColor:C.card,borderRadius:16,padding:13,borderWidth:1,borderColor:C.border,gap:8},rewardRow:{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:7,borderBottomWidth:1,borderBottomColor:'#30263D'},rewardIcon:{width:42,height:42,borderRadius:13,alignItems:'center',justifyContent:'center',backgroundColor:C.card2},rewardName:{color:C.white,fontWeight:'900',textAlign:'right'},rewardMeta:{color:C.muted,fontSize:10,textAlign:'right',marginTop:3},odds:{color:C.gold,fontWeight:'900',fontSize:14,minWidth:54,textAlign:'left'},disclaimer:{color:C.muted,fontSize:10,lineHeight:18,textAlign:'right',marginTop:5},
 winCard:{backgroundColor:'#30203E',borderRadius:18,borderWidth:1,borderColor:C.gold,padding:17,alignItems:'center'},winTitle:{color:C.gold,fontWeight:'900'},winEmoji:{fontSize:46,marginTop:6},winName:{color:C.white,fontSize:19,fontWeight:'900',marginTop:4},winRarity:{color:C.gold,marginTop:3,fontWeight:'800'},historyRow:{backgroundColor:C.card,borderRadius:12,padding:12,flexDirection:'row',justifyContent:'space-between',alignItems:'center'},historyName:{color:C.white,textAlign:'right',fontWeight:'900'},historyDate:{color:C.muted,fontSize:10},empty:{color:C.muted,textAlign:'center',backgroundColor:C.card,padding:17,borderRadius:13},
 bagHero:{backgroundColor:'#21152F',borderRadius:16,padding:16,borderWidth:1,borderColor:'#8050A8'},bagTitle:{color:C.white,fontSize:18,fontWeight:'900',textAlign:'right'},bagSub:{color:C.muted,fontSize:12,lineHeight:20,textAlign:'right',marginTop:6},inventoryRow:{backgroundColor:C.card,borderRadius:15,padding:12,flexDirection:'row',alignItems:'center',gap:10,borderWidth:1,borderColor:C.border},equipButton:{backgroundColor:C.purple,paddingHorizontal:14,paddingVertical:9,borderRadius:10},equipText:{color:C.white,fontWeight:'900',fontSize:11},
 notice:{margin:14,backgroundColor:C.card,borderWidth:1,borderColor:'#8E455D',padding:14,borderRadius:14,gap:8},noticeText:{color:'#F5C4CF',textAlign:'right',lineHeight:21},retry:{color:C.gold,fontWeight:'900',textAlign:'right'}
});
