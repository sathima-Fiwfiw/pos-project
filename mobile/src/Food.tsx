import { useState } from "react";
import { Image } from "react-native";
import { colors } from "./theme/tokens";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";

const soups = [
  colors.noodleSoup,
  colors.clearSoup,
  colors.tomYum,
  colors.pink,
  colors.broth,
  colors.dumplingSoup,
  colors.dry,
  colors.stock,
];
export default function Food({
  id: productId,
  size,
  imageUrl,
  iconId,
  fill,
}: {
  id: number;
  size: number;
  imageUrl?: string | null;
  iconId?: number;
  fill?: boolean;
}) {
  const [failedUrl, setFailedUrl] = useState<string>();
  if (imageUrl && imageUrl !== failedUrl) {
    return (
      <Image
        source={{ uri: imageUrl }}
        onError={() => setFailedUrl(imageUrl)}
        resizeMode="contain"
        style={
          fill
            ? { width: "100%", height: "100%" }
            : {
                width: size,
                height: size,
                borderRadius: Math.min(10, Math.round(size * 0.16)),
              }
        }
      />
    );
  }
  const resolvedId = iconId ?? productId;
  const id =
    resolvedId < 10
      ? resolvedId
      : ([4, 7, 2, 3, 7, 5, 0, 9][resolvedId - 10] ?? 0);
  if (id === 9)
    return (
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Rect x={41} y={5} width={18} height={12} rx={3} fill={colors.cap} />
        <Path
          d="M42 17H58Q58 24 68 32V88Q68 95 61 95H39Q32 95 32 88V32Q42 24 42 17Z"
          fill={colors.bottle}
          stroke={colors.glass}
          strokeWidth={2}
        />
        <Rect x={32} y={43} width={36} height={26} fill={colors.water} />
        <Path d="M50 47Q36 64 50 65Q64 64 50 47" fill={colors.surface} />
      </Svg>
    );
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Circle cx={54} cy={55} r={44} fill={colors.shadowInk} opacity={0.13} />
      <Circle
        cx={49}
        cy={50}
        r={44}
        fill={id === 6 ? colors.bowl : colors.surface}
      />
      {id === 8 ? (
        <G>
          {[0, 60, 120, 180, 240, 300].map((a) => (
            <Path
              key={a}
              transform={`rotate(${a} 49 50)`}
              d="M32 20L61 15L52 44Z"
              fill={colors.fried}
              stroke={colors.friedEdge}
              strokeWidth={2}
            />
          ))}
          <Circle
            cx={49}
            cy={50}
            r={13}
            fill={colors.sauce}
            stroke={colors.plate}
            strokeWidth={3}
          />
        </G>
      ) : (
        <G>
          <Circle cx={49} cy={50} r={37} fill={soups[id]} />
          {id !== 7 &&
            [0, 1, 2, 3, 4, 5].map((i) => (
              <Path
                key={i}
                transform={`rotate(${i * 30} 49 50)`}
                d="M25 37C32 8 63 62 72 35S46 81 27 62Q17 52 41 43"
                fill="none"
                stroke={
                  id === 0 || id === 5 ? colors.eggNoodle : colors.riceNoodle
                }
                strokeWidth={2.5}
              />
            ))}
          {[0, 1, 2].map((i) => (
            <G key={i} transform={`rotate(${i * 39 - 48} 49 50)`}>
              <Circle
                cx={49}
                cy={26}
                r={9}
                fill={
                  id === 0
                    ? colors.pork
                    : id === 5
                      ? colors.wonton
                      : colors.meat
                }
                stroke={id === 0 ? colors.porkEdge : colors.meatEdge}
                strokeWidth={2}
              />
              <Circle
                cx={47}
                cy={24}
                r={2}
                fill={colors.surface}
                opacity={0.55}
              />
            </G>
          ))}
          {[0, 45, 90, 135].map((a) => (
            <Path
              key={a}
              transform={`rotate(${a} 34 62)`}
              d="M34 62Q13 48 34 46Q44 52 34 62"
              fill={a % 2 ? colors.leaf : colors.herb}
            />
          ))}
          {id === 2 && (
            <Path
              d="M46 65A17 17 0 0 0 78 55Z"
              fill={colors.lime}
              stroke={colors.limeEdge}
              strokeWidth={3}
            />
          )}
          {id === 6 && (
            <G>
              <Circle cx={58} cy={54} r={17} fill={colors.surface} />
              <Circle cx={59} cy={54} r={9} fill={colors.yolk} />
            </G>
          )}
          {(id === 0 || id === 6) && (
            <Path
              d="M55 62L93 8M61 65L99 14"
              stroke={colors.chopsticks}
              strokeWidth={3}
              strokeLinecap="round"
            />
          )}
        </G>
      )}
    </Svg>
  );
}
