import { useEffect, useRef } from 'react';
import { loadGreetingSettings, playGreetingOnce } from '../../lib/greetingAudio';

/**
 * Plays the reverent "Нараяна, Нараяна" greeting once on app open at medium volume (default 55%).
 * If the mobile browser blocks unmuted autoplay before the first touch, automatically plays
 * smoothly on the very first user gesture (tap / click / keydown).
 */
export function GreetingAudioManager() {
  const playedRef = useRef(false);

  useEffect(() => {
    if (playedRef.current) return;
    const settings = loadGreetingSettings();
    if (!settings.enabled) return;

    let cancelled = false;
    let cleanupAudio: (() => void) | null = null;
    let gestureAttached = false;

    const removeGestureListeners = () => {
      if (!gestureAttached) return;
      gestureAttached = false;
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('touchstart', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
    };

    const onFirstGesture = () => {
      if (cancelled || playedRef.current) {
        removeGestureListeners();
        return;
      }
      const latest = loadGreetingSettings();
      if (!latest.enabled) {
        removeGestureListeners();
        return;
      }
      playedRef.current = true;
      removeGestureListeners();
      void playGreetingOnce(latest.volume).then((res) => {
        if (cancelled) res.cleanup();
        else cleanupAudio = res.cleanup;
      });
    };

    // Wait a tiny beat so initial UI settles cleanly, then try playing immediately
    const timer = window.setTimeout(() => {
      if (cancelled || playedRef.current) return;
      void playGreetingOnce(settings.volume).then((res) => {
        if (cancelled) {
          res.cleanup();
          return;
        }
        if (res.ok) {
          playedRef.current = true;
          cleanupAudio = res.cleanup;
        } else if (res.blocked) {
          gestureAttached = true;
          window.addEventListener('pointerdown', onFirstGesture, { passive: true, once: true });
          window.addEventListener('touchstart', onFirstGesture, { passive: true, once: true });
          window.addEventListener('keydown', onFirstGesture, { passive: true, once: true });
        }
      });
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      removeGestureListeners();
      cleanupAudio?.();
    };
  }, []);

  return null;
}
