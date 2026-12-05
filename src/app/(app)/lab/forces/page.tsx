import type { Metadata } from "next";
import { SectionTitle } from "@/components/ui/card";
import { ForceLab } from "@/components/lab/force-lab";

export const metadata: Metadata = { title: "Force lab" };

export default function ForceLabPage() {
  return (
    <>
      <SectionTitle eyebrow="Physics lab · Newton's Second Law" title="Push it and see">
        Change the push, the mass and friction, then run the cart. Watch how the resultant force and the mass decide the acceleration.
      </SectionTitle>
      <ForceLab />
    </>
  );
}
