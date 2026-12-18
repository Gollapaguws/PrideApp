"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import Link from "next/link";
import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import type { MapPoint } from "./map";

const COLOURS: Record<string, string> = {
  VERIFIED_OWNED: "#ff2d6f",
  VERIFIED_FRIENDLY: "#c8ff3d",
  COMMUNITY_SUPPORTER: "#f4efe6",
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
    <div className="h-full w-full">
      <MapContainer center={centre} zoom={11} scrollWheelZoom={false} className="h-full w-full">
        {/* tile.openstreetmap.org answers 403 for app traffic, so the map uses
            Esri's keyless dark basemap plus its label layer. */}
        <TileLayer
          attribution='Tiles &copy; <a href="https://www.esri.com/">Esri</a> — Esri, HERE, Garmin, &copy; OpenStreetMap contributors'
          url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"
        />
        <TileLayer url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}" />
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
