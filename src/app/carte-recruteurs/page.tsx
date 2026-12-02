import React, { Suspense } from "react";
import { MapExplorer } from "@/components/MapExplorer";

export default function CarteRecruteursPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-500">Chargement de la carte...</div>}>
      <MapExplorer mode="recruiters" />
    </Suspense>
  );
}
