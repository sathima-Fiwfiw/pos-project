import { useState, type ReactNode } from "react";
import {
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Animated, {
  cubicBezier,
  FadeOut,
  LinearTransition,
  useReducedMotion,
} from "react-native-reanimated";
import { colors } from "./theme/tokens";

const Surface = Animated.createAnimatedComponent(Pressable);
const ease = cubicBezier(0.23, 1, 0.32, 1);
type FeedbackProps = Omit<PressableProps, "style"> & {
  style: (state: { pressed: boolean }) => StyleProp<ViewStyle>;
  card?: boolean;
};
export function Feedback({
  style,
  card = false,
  disabled,
  ...props
}: FeedbackProps) {
  const [hover, setHover] = useState(false);
  const [pressed, setPressed] = useState(false);
  const reduce = useReducedMotion();
  const lifted = hover && !disabled && !pressed;
  return (
    <Surface
      {...props}
      disabled={disabled}
      onHoverIn={() => setHover(true)}
      onHoverOut={() => setHover(false)}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={[
        style({ pressed }),
        lifted && { borderColor: colors.primaryBorder },
        {
          transform: [
            { translateY: !reduce && lifted ? (card ? -3 : -1) : 0 },
            { scale: reduce ? 1 : pressed ? 0.97 : lifted ? 1.015 : 1 },
          ],
          transitionProperty: [
            "transform",
            "borderColor",
            "backgroundColor",
            "opacity",
          ],
          transitionDuration: reduce ? 0 : 120,
          transitionTimingFunction: ease,
        },
      ]}
    />
  );
}

export function Entrance({
  children,
  modal = false,
}: {
  children: ReactNode;
  modal?: boolean;
}) {
  const reduce = useReducedMotion();
  return (
    <Animated.View
      style={[
        modal
          ? {
              maxHeight: "100%",
              width: "100%",
              alignItems: "center",
              flexShrink: 1,
            }
          : { flex: 1, minHeight: 0, minWidth: 0 },
        !reduce && {
          animationName: {
            from: {
              opacity: 0,
              transform: [
                { translateY: modal ? 18 : 12 },
                { scale: modal ? 0.96 : 0.995 },
              ],
            },
            to: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] },
          },
          animationDuration: modal ? 280 : 260,
          animationTimingFunction: ease,
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

// Fades content up as it mounts. Change the key to replay it.
// `order` staggers siblings; `move` also animates removal and reflow.
export function Reveal({
  children,
  order = 0,
  move = false,
  style,
}: {
  children: ReactNode;
  order?: number;
  move?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const reduce = useReducedMotion();
  return (
    <Animated.View
      exiting={move && !reduce ? FadeOut.duration(160) : undefined}
      layout={move && !reduce ? LinearTransition.duration(240) : undefined}
      style={[
        style,
        !reduce && {
          animationName: {
            from: { opacity: 0, transform: [{ translateY: 10 }] },
            to: { opacity: 1, transform: [{ translateY: 0 }] },
          },
          animationDuration: 260,
          animationDelay: Math.min(order, 8) * 35,
          animationFillMode: "backwards",
          animationTimingFunction: ease,
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}
