"use client";

import dynamic from "next/dynamic";

export type MapPoint = {
  slug: string;
  name: string;
  lat: number;
  lng: number;
  trustStatus: string;
  address: string | null;
};

// Leaflet touches window, so it loads in the browser only.
const DirectoryMapInner = dynamic(() => import("./map-inner"), {
  ssr: false,
  loading: () => (
    <div className="dir-map-empty">Loading map…</div>
  ),
});

export default function DirectoryMap({ points }: { points: MapPoint[] }) {
  return <DirectoryMapInner points={points} />;
}
