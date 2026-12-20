import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, type PressableProps } from 'react-native';

const driver = Platform.OS !== 'web';
const easeOut = Easing.bezier(0.22, 0.72, 0.2, 1);

export function useMotionPreference() {
  const [reduced, setReduced] = useState<boolean | null>(null);
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (active) setReduced(value);
    }).catch(() => { if (active) setReduced(true); });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => { active = false; subscription.remove(); };
  }, []);
  return reduced;
}

export function useReducedMotion() {
  return useMotionPreference() ?? true;
}

export function MotionPanel({ children, direction }: { children: ReactNode; direction?: 'forward' | 'back' }) {
  const reduced = useReducedMotion();
  const progress = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (reduced) {
      progress.setValue(1);
      return;
    }
    progress.setValue(0);
    const animation = Animated.timing(progress, { toValue: 1, duration: 230, easing: easeOut, useNativeDriver: driver, isInteraction: false });
    animation.start();
    return () => animation.stop();
  }, [progress, reduced]);

  const transform = direction
    ? [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [direction === 'forward' ? 16 : -16, 0] }) }]
    : [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1] }) }];
  return <Animated.View style={{ opacity: direction ? 1 : progress, transform }}>{children}</Animated.View>;
}

export function PressFeedback({ onPressIn, onPressOut, ...props }: PressableProps) {
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (reduced) {
      scale.stopAnimation();
      scale.setValue(1);
    }
    return () => scale.stopAnimation();
  }, [reduced, scale]);

  function press(toValue: number) {
    if (!reduced) Animated.timing(scale, { toValue, duration: 150, easing: easeOut, useNativeDriver: driver, isInteraction: false }).start();
  }

  return <Animated.View style={{ transform: [{ scale }] }}>
    <Pressable {...props} onPressIn={(event) => { press(0.97); onPressIn?.(event); }}
      onPressOut={(event) => { press(1); onPressOut?.(event); }} />
  </Animated.View>;
}

export function usePasswordFeedback() {
  const reduced = useReducedMotion();
  const translateX = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduced) {
      translateX.stopAnimation();
      translateX.setValue(0);
    }
    return () => translateX.stopAnimation();
  }, [reduced, translateX]);

  function shake() {
    if (reduced) return;
    translateX.setValue(0);
    Animated.sequence([-10, 10, -6, 6, -3, 0].map((toValue) => Animated.timing(translateX, {
      toValue, duration: 60, useNativeDriver: driver, isInteraction: false
    }))).start();
  }

  return { translateX, shake };
}
