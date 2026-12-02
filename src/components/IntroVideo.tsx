import { useVideoPlayer, VideoView } from 'expo-video';
import React from 'react';
import { StyleSheet } from 'react-native';


/** An uploaded intro video, rather than an older YouTube or Instagram link. */
export const isVideoFile = (url: string) => /\.(mp4|mov|webm)(\?|$)/i.test(url) || /\/videos\//.test(url);

/**
 * A host's intro video, played on the page with the phone's own controls (the website shows a
 * <video controls> in the same place). Nothing plays until the traveller taps play.
 */
export function IntroVideo({ uri, height = 200 }: { uri: string; height?: number }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
  });
  return (
    <VideoView
      player={player}
      nativeControls
      // A TextureView draws inside the normal view tree. The default SurfaceView sits in its own
      // layer and blanked out content scrolled near it inside a ScrollView on Android.
      surfaceType="textureView"
      contentFit="cover"
      style={[styles.video, { height }]}
      testID="host-intro-video"
    />
  );
}

const styles = StyleSheet.create({
  video: { width: '100%', borderRadius: 16, backgroundColor: 'black' /* the video's letterbox: black in both modes, as a <video> is */, overflow: 'hidden' },
});
