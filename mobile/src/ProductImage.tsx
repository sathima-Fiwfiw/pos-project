import { useContext } from "react";
import { Image, View } from "react-native";
import { Utensils } from "lucide-react-native";
import { Products } from "./useMenu";
import { colors, radii } from "./theme/tokens";

// The back office photo, or its icon colours when there is none.
export default function ProductImage({
  id,
  size,
}: {
  id: string;
  size: number;
}) {
  const product = useContext(Products).find((p) => p.productId === id);
  const frame = { width: size, height: size, borderRadius: radii.lg };
  if (product?.image)
    return <Image source={{ uri: product.image }} style={frame} />;
  return (
    <View
      style={{
        ...frame,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: product?.iconBg ?? colors.thumbBg,
      }}
    >
      <Utensils
        size={size * 0.45}
        color={product?.iconColor ?? colors.shadowInk}
      />
    </View>
  );
}
