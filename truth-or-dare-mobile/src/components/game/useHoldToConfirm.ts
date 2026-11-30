import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { TABLE_TIMING } from '@/shared/utils/motionTokens';

/**
 * Press and hold to confirm. A press from assistive technology (no touch down first)
 * confirms right away, as on the web.
 */
export const useHoldToConfirm = (onConfirm: () => void, enabled = true, ms: number = TABLE_TIMING.holdToConfirm) => {
  const [holding, setHolding] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pressedRef = useRef(false);
  const onConfirmRef = useRef(onConfirm);
  useLayoutEffect(() => { onConfirmRef.current = onConfirm; });

  const cancel = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
    setHolding(false);
  };
  const start = () => {
    if (!enabled || timerRef.current) return;
    pressedRef.current = true;
    setHolding(true);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      setHolding(false);
      onConfirmRef.current();
    }, ms);
  };

  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);

  return {
    holding,
    holdProps: {
      onPressIn: start,
      onPressOut: cancel,
      onPress: () => {
        const pressed = pressedRef.current;
        pressedRef.current = false;
        if (enabled && !pressed) onConfirmRef.current();
      },
      onAccessibilityAction: (event: { nativeEvent: { actionName: string } }) => {
        if (enabled && event.nativeEvent.actionName === 'activate') onConfirmRef.current();
      },
      accessibilityActions: [{ name: 'activate' as const }],
    },
  };
};
