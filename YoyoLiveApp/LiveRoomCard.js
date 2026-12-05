import React from 'react';
import { ImageBackground, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

const FLAGS = {
  egypt: '🇪🇬', مصر: '🇪🇬', eg: '🇪🇬',
  uae: '🇦🇪', 'united arab emirates': '🇦🇪', الامارات: '🇦🇪', الإمارات: '🇦🇪', ae: '🇦🇪',
  usa: '🇺🇸', 'united states': '🇺🇸', امريكا: '🇺🇸', أمريكا: '🇺🇸', us: '🇺🇸',
};

function countryFlag(country) {
  const key = String(country || '').trim().toLowerCase();
  return FLAGS[key] || '🌍';
}

function formatViewers(value) {
  const count = Math.max(0, Number(value) || 0);
  if (count < 1000) return String(count);
  return (count / 1000).toFixed(count >= 10000 ? 1 : 1).replace(/\.0$/, '') + 'K';
}

const RANK_STYLES = {
  1: { backgroundColor: '#F28A21', label: '👑 TOP 1 🔥' },
  2: { backgroundColor: '#8A43E8', label: '👑 TOP 2' },
  3: { backgroundColor: '#168FEA', label: '👑 TOP 3' },
};

export default function LiveRoomCard({ room, onPress }) {
  if (!room?.is_live) return null;
  const rank = RANK_STYLES[room.rank];
  const image = room.cover_image ? { uri: room.cover_image } : null;

  return (
    <TouchableOpacity activeOpacity={0.88} onPress={onPress} style={styles.card}>
      <ImageBackground
        source={image}
        style={styles.image}
        imageStyle={styles.imageRadius}
        resizeMode="cover"
      >
        {!image ? <View style={styles.imageFallback}><Text style={styles.fallbackText}>YOYO LIVE</Text></View> : null}
        <View style={styles.flag}><Text style={styles.flagText}>{countryFlag(room.country)}</Text></View>
        {rank ? <View style={[styles.rank, { backgroundColor: rank.backgroundColor }]}><Text style={styles.rankText}>{rank.label}</Text></View> : null}
        <View style={styles.viewers}><Text style={styles.viewerText}>👁 {formatViewers(room.viewer_count)} 🔥</Text></View>
        <View style={styles.footer}>
          <Text numberOfLines={1} ellipsizeMode="tail" style={styles.hostName}>{room.host_name || 'مذيع YOYO LIVE'}</Text>
          <Text numberOfLines={1} ellipsizeMode="tail" style={styles.title}>{room.title || 'البث المباشر...'}</Text>
        </View>
      </ImageBackground>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: { width: '48%', aspectRatio: 1 / 1.4, borderRadius: 12, overflow: 'hidden', backgroundColor: '#191424', borderWidth: 1, borderColor: '#382644' },
  image: { flex: 1, justifyContent: 'space-between' },
  imageRadius: { borderRadius: 11 },
  imageFallback: { ...StyleSheet.absoluteFillObject, backgroundColor: '#241B35', alignItems: 'center', justifyContent: 'center' },
  fallbackText: { color: '#B78CFF', fontSize: 18, fontWeight: '900', letterSpacing: 2 },
  flag: { position: 'absolute', top: 10, left: 10, width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(0,0,0,0.58)', alignItems: 'center', justifyContent: 'center' },
  flagText: { fontSize: 18, lineHeight: 22 },
  rank: { position: 'absolute', top: 10, right: 8, paddingHorizontal: 9, paddingVertical: 6, borderRadius: 10 },
  rankText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  viewers: { position: 'absolute', left: 8, bottom: 70, backgroundColor: 'rgba(0,0,0,0.72)', borderRadius: 15, paddingHorizontal: 9, paddingVertical: 6 },
  viewerText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, minHeight: 62, justifyContent: 'center', paddingHorizontal: 11, paddingVertical: 8, backgroundColor: 'rgba(112,0,24,0.88)', borderTopWidth: 1, borderTopColor: 'rgba(255,60,95,0.75)' },
  hostName: { color: '#FFFFFF', fontSize: 15, fontWeight: '900', textAlign: 'left' },
  title: { color: '#F4DCE3', fontSize: 11, marginTop: 3, textAlign: 'left' },
});
