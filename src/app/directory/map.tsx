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
    <div className="panel flex h-80 items-center justify-center text-sm muted">
      Loading map…
    </div>
  ),
});

export default function DirectoryMap({ points }: { points: MapPoint[] }) {
  if (points.length === 0) {
    return (
      <p className="panel p-4 text-sm muted">
        No places with a location on this page.
      </p>
    );
  }
  return <DirectoryMapInner points={points} />;
}
