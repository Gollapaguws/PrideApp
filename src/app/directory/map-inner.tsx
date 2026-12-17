"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import Link from "next/link";
import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import type { MapPoint } from "./map";

const COLOURS: Record<string, string> = {
  VERIFIED_OWNED: "#3b28cc",
  VERIFIED_FRIENDLY: "#06a37c",
  COMMUNITY_SUPPORTER: "#ff6b4a",
};

function dot(status: string) {
  return L.divIcon({
    className: "",
    html: `<span style="display:block;width:14px;height:14px;border-radius:9999px;border:2px solid white;box-shadow:0 1px 3px rgba(0,0,0,.4);background:${
      COLOURS[status] ?? "#6b6880"
    }"></span>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
  });
}

export default function DirectoryMapInner({ points }: { points: MapPoint[] }) {
  const centre: [number, number] = [points[0].lat, points[0].lng];

  return (
    <div className="h-80 overflow-hidden rounded-lg border border-[var(--line)]">
      <MapContainer center={centre} zoom={11} scrollWheelZoom={false} className="h-full w-full">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {points.map((point) => (
          <Marker key={point.slug} position={[point.lat, point.lng]} icon={dot(point.trustStatus)}>
            <Popup>
              <Link href={`/directory/${point.slug}`} className="font-medium underline">
                {point.name}
              </Link>
              <br />
              <span className="text-xs">{point.address}</span>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
