import { useState, useEffect, useRef, useCallback } from 'react';
import './IntroOverlay.css';

const INTRO_STORAGE_KEY = 'kavy_intro_played';
const INTRO_FADE_MS = 850;
const REDUCED_FADE_MS = 250;
const LOAD_GRACE_MS = 600;
const START_STALL_MS = 6000;
const PLAY_MAX_MS = 4500;

function markIntroPlayed() {
  try {
    window.sessionStorage.setItem(INTRO_STORAGE_KEY, '1');
  } catch { /* ignore */ }
}

function clearBootFlags() {
  window.__KAVY_INTRO_PENDING__ = false;
  document.documentElement.classList.remove('kavy-intro-lock', 'kavy-intro-boot');
}

function getFadeDurationMs() {
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    return REDUCED_FADE_MS;
  }
  return INTRO_FADE_MS;
}

function getInitialVisibility() {
  if (typeof window === 'undefined') return false;
  if (typeof window.__KAVY_INTRO_PENDING__ === 'boolean') {
    return window.__KAVY_INTRO_PENDING__;
  }
  const path = window.location?.pathname || '/';
  if (path.startsWith('/kavy-admin-x7')) return false;
  try {
    return !window.sessionStorage.getItem(INTRO_STORAGE_KEY);
  } catch {
    return false;
  }
}

export default function IntroOverlay() {
  const [visible, setVisible] = useState(getInitialVisibility);
  const [exiting, setExiting] = useState(false);

  const videoRef = useRef(null);
  const videoEndedRef = useRef(false);
  const pageLoadedRef = useRef(
    typeof document !== 'undefined' && document.readyState === 'complete'
  );
  const exitStartedRef = useRef(false);
  const graceTimerRef = useRef(null);
  const stallTimerRef = useRef(null);
  const playMaxTimerRef = useRef(null);

  const clearPlaybackTimers = useCallback(() => {
    clearTimeout(graceTimerRef.current);
    graceTimerRef.current = null;
    clearTimeout(stallTimerRef.current);
    stallTimerRef.current = null;
    clearTimeout(playMaxTimerRef.current);
    playMaxTimerRef.current = null;
  }, []);

  const startExit = useCallback(() => {
    if (exitStartedRef.current) return;
    exitStartedRef.current = true;
    markIntroPlayed();
    clearPlaybackTimers();
    setExiting(true);
  }, [clearPlaybackTimers]);

  const tryComplete = useCallback(() => {
    if (!videoEndedRef.current) return;
    if (pageLoadedRef.current) {
      startExit();
      return;
    }
    if (!graceTimerRef.current) {
      graceTimerRef.current = setTimeout(() => {
        graceTimerRef.current = null;
        pageLoadedRef.current = true;
        startExit();
      }, LOAD_GRACE_MS);
    }
  }, [startExit]);

  const armPlayMaxTimer = useCallback(() => {
    if (playMaxTimerRef.current || exitStartedRef.current) return;
    playMaxTimerRef.current = setTimeout(() => {
      playMaxTimerRef.current = null;
      videoEndedRef.current = true;
      pageLoadedRef.current = true;
      startExit();
    }, PLAY_MAX_MS);
  }, [startExit]);

  useEffect(() => {
    if (!visible) {
      clearBootFlags();
    }
  }, [visible]);

  useEffect(() => {
    if (!exiting) return undefined;
    const finishTimer = setTimeout(() => {
      clearBootFlags();
      setVisible(false);
    }, getFadeDurationMs());
    return () => clearTimeout(finishTimer);
  }, [exiting]);

  useEffect(() => {
    if (!visible || exiting) return undefined;

    let active = true;
    let playbackInitiated = false;

    // React has mounted the real overlay; remove the pre-mount boot cover
    document.documentElement.classList.remove('kavy-intro-boot');

    const handleWindowLoad = () => {
      pageLoadedRef.current = true;
      tryComplete();
    };

    if (document.readyState === 'complete') {
      pageLoadedRef.current = true;
    } else {
      window.addEventListener('load', handleWindowLoad, { once: true });
    }

    const startPlayback = () => {
      if (!active || playbackInitiated || exitStartedRef.current) return;
      if (document.hidden) return;
      playbackInitiated = true;

      const videoEl = videoRef.current;
      if (!videoEl) {
        videoEndedRef.current = true;
        pageLoadedRef.current = true;
        startExit();
        return;
      }

      videoEl.muted = true;
      videoEl.defaultMuted = true;

      if (!videoEl.paused && !videoEl.ended && videoEl.readyState >= 2) {
        markIntroPlayed();
        armPlayMaxTimer();
        return;
      }

      if (videoEl.paused) {
        const playPromise = videoEl.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch((err) => {
            if (!active || err?.name === 'AbortError') return;
            videoEndedRef.current = true;
            pageLoadedRef.current = true;
            startExit();
          });
        }
      }

      // Abort intro if video fails to begin playing within START_STALL_MS
      if (!stallTimerRef.current) {
        stallTimerRef.current = setTimeout(() => {
          stallTimerRef.current = null;
          if (!active) return;
          videoEndedRef.current = true;
          pageLoadedRef.current = true;
          startExit();
        }, START_STALL_MS);
      }
    };

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        startPlayback();
      }
    };

    if (document.hidden) {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    } else {
      startPlayback();
    }

    return () => {
      active = false;
      window.removeEventListener('load', handleWindowLoad);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearPlaybackTimers();
    };
  }, [visible, exiting, startExit, tryComplete, armPlayMaxTimer, clearPlaybackTimers]);

  const handleVideoPlaying = () => {
    markIntroPlayed();
    clearTimeout(stallTimerRef.current);
    stallTimerRef.current = null;
    armPlayMaxTimer();
  };

  const handleVideoEnded = () => {
    videoEndedRef.current = true;
    tryComplete();
  };

  const handleVideoError = () => {
    videoEndedRef.current = true;
    pageLoadedRef.current = true;
    startExit();
  };

  if (!visible) return null;

  return (
    <div
      className={`intro-overlay${exiting ? ' intro-overlay--exiting' : ''}`}
      aria-hidden="true"
    >
      <video
        ref={videoRef}
        className="intro-overlay__video"
        src="/intro-logo.mp4"
        autoPlay
        muted
        playsInline
        preload="auto"
        disablePictureInPicture
        disableRemotePlayback
        onPlaying={handleVideoPlaying}
        onEnded={handleVideoEnded}
        onError={handleVideoError}
      />
    </div>
  );
}
