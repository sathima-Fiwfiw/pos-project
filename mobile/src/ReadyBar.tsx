import { ScrollView } from "react-native";
import { BellRing } from "lucide-react-native";
import { tableLabel, updateTicket } from "./kitchen";
import { spacing } from "./theme/tokens";
import { Btn, T, useTheme } from "./ui";
import { useTickets } from "./useTickets";

// What the kitchen has finished. A tap says it is on the table.
export function ReadyBar() {
  const c = useTheme();
  const { tickets, reload } = useTickets();
  const ready = tickets.filter((ticket) => ticket.doneAt);
  if (!ready.length) return null;
  return (
    <ScrollView
      horizontal
      accessibilityRole="alert"
      style={{ flexGrow: 0, backgroundColor: c.goodBg }}
      contentContainerStyle={{ gap: spacing.sm, padding: spacing.sm, alignItems: "center" }}
    >
      <BellRing size={22} color={c.good} />
      {ready.map((ticket) => (
        <Btn
          key={ticket.id}
          label={"เสิร์ฟแล้ว " + tableLabel(ticket.table)}
          on={() => void updateTicket(ticket.id, { served: true }).then(reload, () => undefined)}
        >
          <T b color={c.good}>
            {tableLabel(ticket.table)} พร้อมเสิร์ฟ · แตะเมื่อเสิร์ฟแล้ว
          </T>
        </Btn>
      ))}
    </ScrollView>
  );
}
