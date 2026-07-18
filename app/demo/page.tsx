import { ControlRoom } from "@/components/ControlRoom";

export const metadata = {
  title: "Control room · Atlas",
  description: "Supervised deploy → incident → verified fix → recovery.",
};

export default function DemoPage() {
  return <ControlRoom />;
}
