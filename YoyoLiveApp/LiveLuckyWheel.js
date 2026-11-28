import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, Easing, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { supabase } from './supabase';

const C = { bg:'#0B0912', card:'#191424', card2:'#241B35', purple:'#8655F5', pink:'#F34E9B', gold:'#F5C451', white:'#FFFFFF', muted:'#AAA1B8', cyan:'#65D9F2' };
const fmt = value => Number(value || 0).toLocaleString('ar-EG');

export default function LiveLuckyWheel({ userId, roomName, receiverId, onOpenPackages, isHost = false }) {
  const [visible,setVisible] = useState(false);
  const [loading,setLoading] = useState(false);
  const [joining,setJoining] = useState(false);
  const [state,setState] = useState(null);
  const [gifts,setGifts] = useState([]);
  const [selectedGift,setSelectedGift] = useState(null);
  const [quantity,setQuantity] = useState(1);
  const [error,setError] = useState('');
  const rotation = useRef(new Animated.Value(0)).current;
  const lastWinner = useRef(null);

  const refresh = useCallback(async () => {
    if (!roomName || !userId) return;
    setLoading(true);
    const [roundResult,giftResult] = await Promise.all([
      supabase.rpc('yoyo_live_lucky_state',{p_room_name:roomName}),
      supabase.from('gift_catalog').select('id,name,coin_cost,emoji').eq('active',true).order('coin_cost',{ascending:true}).limit(30),
    ]);
    if (roundResult.error) setError(roundResult.error.message || 'تعذر تحميل الجولة.');
    else { setState(roundResult.data || null); setError(''); }
    if (!giftResult.error) {
      setGifts(giftResult.data || []);
      setSelectedGift(current => current || (giftResult.data || [])[0] || null);
    }
    setLoading(false);
  },[roomName,userId]);

  useEffect(() => {
    if (!visible) return undefined;
    refresh();
    const timer = setInterval(refresh,2500);
    return () => clearInterval(timer);
  },[visible,refresh]);

  useEffect(() => {
    const winnerId = state?.round?.winner_id;
    if (!winnerId || winnerId === lastWinner.current) return;
    lastWinner.current = winnerId;
    rotation.setValue(0);
    Animated.timing(rotation,{toValue:1,duration:2200,easing:Easing.out(Easing.cubic),useNativeDriver:true}).start();
  },[state?.round?.winner_id,rotation]);

  const join = async () => {
    if (!selectedGift || joining || !receiverId) return;
    setJoining(true);
    const { data, error:joinError } = await supabase.rpc('yoyo_live_lucky_join',{
      p_room_name:roomName,
      p_gift_id:selectedGift.id,
      p_quantity:quantity,
    });
    setJoining(false);
    if (joinError) {
      const message = joinError.message || 'تعذر دخول الجولة.';
      if (/رصيد العملات غير كافٍ|insufficient/i.test(message)) {
        Alert.alert('رصيدك غير كافٍ','اشحن كوينز للمشاركة في الجولة.',[
          {text:'إلغاء',style:'cancel'},
          ...(onOpenPackages ? [{text:'شحن الكوينز',onPress:()=>{setVisible(false);onOpenPackages();}}] : []),
        ]);
      } else Alert.alert('تعذر المشاركة',message);
      return;
    }
    setQuantity(1);
    await refresh();
    Alert.alert('دخلت الجولة! 🎉','اتضافت هديتك للمضيف وفرصتك ظهرت في قائمة المشاركين.');
  };

  const round = state?.round || null;
  const participants = state?.participants || [];
  const secondsLeft = round?.status === 'running' ? Math.max(0,Math.ceil((new Date(round.ends_at).getTime()-Date.now())/1000)) : 0;
  const spin = rotation.interpolate({inputRange:[0,1],outputRange:['0deg','1080deg']});
  const totalCost = Number(selectedGift?.coin_cost || 0) * quantity;

  return <>
    <TouchableOpacity style={styles.openButton} onPress={()=>setVisible(true)} activeOpacity={0.88}>
      <Text style={styles.openText}>🎡 محظوظة</Text>
    </TouchableOpacity>
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={()=>setVisible(false)}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View><Text style={styles.title}>🎡 YOYO محظوظة</Text><Text style={styles.subtitle}>شارك بهدية… وادخل سحب الغرفة</Text></View>
            <TouchableOpacity onPress={()=>setVisible(false)} style={styles.close}><Text style={styles.closeText}>✕</Text></TouchableOpacity>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
            <View style={styles.wheelArea}>
              <View style={styles.wheelOuter}>
                <Animated.View style={[styles.wheelRing,{transform:[{rotate:spin}]}]}>
                  <Text style={[styles.star,{top:7,left:'46%'}]}>✦</Text><Text style={[styles.star,{bottom:9,right:16}]}>✧</Text><Text style={[styles.star,{bottom:12,left:15}]}>✦</Text>
                </Animated.View>
                <View style={styles.wheelCenter}><Text style={styles.wheelEmoji}>{round?.status==='completed'?'🏆':'🎁'}</Text><Text style={styles.wheelBrand}>YOYO</Text><Text style={styles.wheelCaption}>{round?.status==='completed'?'الفائز':'جولة الحظ'}</Text></View>
              </View>
              {round?.status==='running' ? <Text style={styles.timer}>⏳ باقي {fmt(secondsLeft)} ثانية</Text> : round?.winner_id ? <Text style={styles.winner}>🏆 انتهت الجولة — الفائز حصل على جائزة تجميلية</Text> : <Text style={styles.timer}>ابدأ الجولة بإرسال أول هدية</Text>}
            </View>
            {round?.winner_name ? <View style={styles.winnerCard}><Text style={styles.winnerTitle}>🎉 مبروك {round.winner_name}</Text><Text style={styles.winnerReward}>{round.reward_emoji || '✨'} {round.reward_name || 'مفاجأة YOYO'}</Text></View> : null}
            <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>المشاركون وفرص الفوز الحالية</Text><Text style={styles.count}>{fmt(participants.length)} مشارك</Text></View>
            {participants.length ? participants.map((item,index)=><View key={item.user_id} style={styles.participant}>
              <View style={styles.rank}><Text style={styles.rankText}>{index+1}</Text></View>
              <View style={styles.person}><Text style={styles.personName}>{item.display_name || 'عضو YOYO'}</Text><Text style={styles.personCoins}>🪙 {fmt(item.coins_contributed)} كوينز مشاركة</Text></View>
              <Text style={styles.chance}>{Number(item.chance_pct || 0).toFixed(1)}%</Text>
            </View>) : <Text style={styles.empty}>لسه محدش شارك. كن أول واحد يدخل الجولة!</Text>}
            <Text style={styles.note}>فرصة الفوز بتتغير حسب إجمالي هدايا المشاركين. المضيف يحصل على نقاطه من الهدية حسب نظامه المعتاد (70%)، والجائزة للفائز تجميلية فقط ولا تضيف كوينز أو نقاط سحب.</Text>
            {!isHost ? <>
              <Text style={styles.sectionTitle}>اختار هديتك للمشاركة</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.giftList}>
                {gifts.map(gift=><TouchableOpacity key={gift.id} onPress={()=>setSelectedGift(gift)} style={[styles.gift,selectedGift?.id===gift.id&&styles.giftSelected]}>
                  <Text style={styles.giftEmoji}>{gift.emoji || '🎁'}</Text><Text numberOfLines={1} style={styles.giftName}>{gift.name}</Text><Text style={styles.giftPrice}>{fmt(gift.coin_cost)} 🪙</Text>
                </TouchableOpacity>)}
              </ScrollView>
              <View style={styles.quantityRow}>
                {[1,5,10].map(value=><TouchableOpacity key={value} onPress={()=>setQuantity(value)} style={[styles.quantity,quantity===value&&styles.quantityActive]}><Text style={styles.quantityText}>×{value}</Text></TouchableOpacity>)}
                <Text style={styles.total}>الإجمالي: {fmt(totalCost)} كوينز</Text>
              </View>
              <TouchableOpacity disabled={joining||loading||!selectedGift} onPress={join} style={[styles.joinButton,(joining||loading||!selectedGift)&&{opacity:0.55}]}>
                {joining?<ActivityIndicator color={C.white}/>:<Text style={styles.joinText}>🎁 أرسل الهدية وادخل السحب</Text>}
              </TouchableOpacity>
            </> : <Text style={styles.note}>أنت صاحب البث. تقدر تتابع المشاركين ونتيجة الجولة من هنا، ولا تدخل السحب بهدايا من حسابك.</Text>}
            {loading?<ActivityIndicator color={C.pink} style={{marginTop:10}}/>:null}
            {error?<Text style={styles.error}>{error}</Text>:null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  </>;
}

const styles=StyleSheet.create({
 openButton:{position:'absolute',left:16,bottom:116,zIndex:24,elevation:9,backgroundColor:'#3A285A',borderColor:C.gold,borderWidth:1,borderRadius:24,paddingVertical:12,paddingHorizontal:16},
 openText:{color:C.white,fontSize:14,fontWeight:'900'},
 overlay:{flex:1,backgroundColor:'rgba(0,0,0,0.78)',justifyContent:'flex-end'},
 sheet:{maxHeight:'88%',backgroundColor:C.bg,borderTopLeftRadius:24,borderTopRightRadius:24,borderWidth:1,borderColor:'#7650A4',paddingTop:15,paddingHorizontal:15,paddingBottom:25},
 header:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:10},
 title:{color:C.white,fontSize:20,fontWeight:'900',textAlign:'right'},subtitle:{color:C.muted,fontSize:11,marginTop:3,textAlign:'right'},
 close:{width:34,height:34,borderRadius:17,backgroundColor:C.card2,alignItems:'center',justifyContent:'center'},closeText:{color:C.white,fontSize:17},
 content:{paddingBottom:16,gap:10},wheelArea:{alignItems:'center',paddingVertical:10,backgroundColor:'#171020',borderRadius:20,borderWidth:1,borderColor:'#49345F'},
 wheelOuter:{width:178,height:178,borderRadius:89,borderWidth:5,borderColor:C.gold,alignItems:'center',justifyContent:'center',backgroundColor:'#2A1742',shadowColor:C.pink,shadowOpacity:0.5,shadowRadius:15,elevation:12},
 wheelRing:{position:'absolute',width:160,height:160,borderRadius:80,borderWidth:3,borderStyle:'dashed',borderColor:'#C28CFF'},
 star:{position:'absolute',color:C.gold,fontSize:20},
 wheelCenter:{width:126,height:126,borderRadius:63,backgroundColor:'#100B20',borderWidth:2,borderColor:C.purple,alignItems:'center',justifyContent:'center'},
 wheelEmoji:{fontSize:46},wheelBrand:{color:C.gold,fontSize:16,fontWeight:'900',letterSpacing:3},wheelCaption:{color:'#D8C4F4',fontSize:10,fontWeight:'800'},
 timer:{color:C.cyan,fontSize:13,fontWeight:'900',marginTop:10},winner:{color:C.gold,fontWeight:'900',fontSize:12,marginTop:10,textAlign:'center'},
 winnerCard:{backgroundColor:'#30203E',borderColor:C.gold,borderWidth:1,borderRadius:15,padding:12,alignItems:'center'},winnerTitle:{color:C.gold,fontSize:16,fontWeight:'900'},winnerReward:{color:C.white,fontWeight:'800',marginTop:5},
 sectionHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:5},sectionTitle:{color:C.white,fontSize:14,fontWeight:'900',textAlign:'right'},count:{color:C.cyan,fontSize:11,fontWeight:'800'},
 participant:{flexDirection:'row',alignItems:'center',gap:10,backgroundColor:C.card,borderRadius:12,padding:10,borderWidth:1,borderColor:'#342941'},
 rank:{width:26,height:26,borderRadius:13,backgroundColor:'#493078',alignItems:'center',justifyContent:'center'},rankText:{color:C.white,fontWeight:'900'},
 person:{flex:1},personName:{color:C.white,fontWeight:'900',textAlign:'right'},personCoins:{color:C.muted,fontSize:10,textAlign:'right',marginTop:2},chance:{color:C.gold,fontSize:14,fontWeight:'900',minWidth:48,textAlign:'left'},
 empty:{color:C.muted,textAlign:'center',padding:12,backgroundColor:C.card,borderRadius:12},
 note:{color:C.muted,fontSize:10,lineHeight:17,textAlign:'right',backgroundColor:'#171020',padding:10,borderRadius:10},
 giftList:{gap:8,paddingVertical:4},gift:{width:100,backgroundColor:C.card,borderWidth:1,borderColor:'#3B304B',borderRadius:12,padding:9,alignItems:'center'},giftSelected:{borderColor:C.gold,backgroundColor:'#30243A'},giftEmoji:{fontSize:27},giftName:{color:C.white,fontSize:10,fontWeight:'800',marginTop:4},giftPrice:{color:C.gold,fontSize:10,marginTop:3},
 quantityRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:7},quantity:{paddingVertical:8,paddingHorizontal:14,borderRadius:10,backgroundColor:C.card2},quantityActive:{backgroundColor:C.purple},quantityText:{color:C.white,fontWeight:'900'},total:{color:C.gold,fontSize:11,fontWeight:'900',flex:1,textAlign:'right'},
 joinButton:{backgroundColor:C.pink,borderRadius:14,padding:14,alignItems:'center'},joinText:{color:C.white,fontWeight:'900',fontSize:14},error:{color:'#FF9EAD',textAlign:'center',fontSize:11},
});
