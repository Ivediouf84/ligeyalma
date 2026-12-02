import React, { Suspense } from "react";
import { MapExplorer } from "@/components/MapExplorer";

export default function CarteTalentsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-500">Chargement de la carte...</div>}>
      <MapExplorer mode="talents" />
    </Suspense>
  );
}
