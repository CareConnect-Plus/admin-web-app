"use client";

import * as React from "react";
import {
    AttributionControl,
    Map,
    Marker,
    type MapRef,
} from "@vis.gl/react-maplibre";
import { MinusIcon, PlusIcon } from "lucide-react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

import { buildMapStyle } from "@/features/visits/components/map/mapStyle";
import { VisitPin } from "@/features/visits/components/map/VisitPin";
import type { LiveVisit } from "@/features/visits/stubs/visits";

// MapLibre 6 needs its worker's address before the first map is made.
maplibregl.setWorkerUrl(
    new URL(
        "maplibre-gl/dist/maplibre-gl-worker.mjs",
        import.meta.url,
    ).toString(),
);

/** Ikeja, as the Figma frames it; used when there is no visit to fit. */
const HOME_VIEW = { longitude: 3.3538, latitude: 6.6006, zoom: 14 };

/** Room for the pins, their labels and the map's own controls. */
const FIT = {
    padding: { top: 90, right: 110, bottom: 70, left: 90 },
    maxZoom: 15,
};

/** A label this wide must fit right of its pin, or it goes above. */
const LABEL_ROOM = 185;
/** Below this zoom the labels would cover each other. */
const LABEL_MIN_ZOOM = 13;
/** How long the streets may take before the map says so. */
const SLOW_STREETS_MS = 10_000;

function boundsOf(visits: readonly LiveVisit[]) {
    const lngs = visits.map(v => v.live.position.longitude);
    const lats = visits.map(v => v.live.position.latitude);
    return [
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
    ] as [[number, number], [number, number]];
}

function readToken(name: string) {
    return getComputedStyle(document.documentElement)
        .getPropertyValue(name)
        .trim();
}

/**
 * The street map with a pin per visit (spec 0017). Browser only: load it
 * through `next/dynamic` with `ssr: false`.
 */
export default function VisitMap({
    visits,
    selectedRef,
    onSelect,
}: {
    visits: readonly LiveVisit[];
    selectedRef: string | null;
    onSelect: (ref: string) => void;
}) {
    const mapRef = React.useRef<MapRef>(null);
    const [mapStyle] = React.useState(() => buildMapStyle(readToken));
    const [labels, setLabels] = React.useState<{
        above: readonly string[];
        compact: boolean;
    }>({ above: [], compact: false });

    const [streets, setStreets] = React.useState<"loading" | "ready" | "late">(
        "loading",
    );
    const streetsLate = () =>
        setStreets(now => (now === "ready" ? now : "late"));
    const streetsTooSlow = React.useEffectEvent(streetsLate);
    React.useEffect(() => {
        const id = setTimeout(() => streetsTooSlow(), SLOW_STREETS_MS);
        return () => clearTimeout(id);
    }, []);

    const placeLabels = () => {
        const map = mapRef.current;
        if (!map) return;
        const edge = map.getContainer().clientWidth - LABEL_ROOM;
        setLabels({
            above: visits
                .filter(visit => {
                    const { longitude, latitude } = visit.live.position;
                    return map.project([longitude, latitude]).x > edge;
                })
                .map(visit => visit.ref),
            compact: map.getZoom() < LABEL_MIN_ZOOM,
        });
    };

    // Refit only when the set of visits changes, never on a plain refresh.
    const shown = visits.map(visit => visit.ref).join();
    const fit = React.useEffectEvent(() => {
        if (visits.length > 0) mapRef.current?.fitBounds(boundsOf(visits), FIT);
    });
    React.useEffect(() => fit(), [shown]);

    return (
        <Map
            ref={mapRef}
            mapLib={maplibregl}
            mapStyle={mapStyle}
            initialViewState={
                visits.length > 0
                    ? { bounds: boundsOf(visits), fitBoundsOptions: FIT }
                    : HOME_VIEW
            }
            attributionControl={false}
            dragRotate={false}
            touchPitch={false}
            // The page scrolls past the map; ctrl or cmd and scroll zooms it.
            cooperativeGestures
            // The style is ready before the tiles, which can be slow or fail.
            onStyleData={placeLabels}
            // Not `onLoad`: that fires even when the tiles failed.
            onSourceData={event => {
                if (event.tile) setStreets("ready");
            }}
            onError={streetsLate}
            onMoveEnd={placeLabels}
            onResize={placeLabels}
        >
            {visits.map(visit => {
                const selected = visit.ref === selectedRef;
                return (
                    <Marker
                        key={visit.ref}
                        longitude={visit.live.position.longitude}
                        latitude={visit.live.position.latitude}
                        anchor="bottom"
                        // The pin's tip sits 2px above its box.
                        offset={[0, 2]}
                        // MapLibre's stylesheet sets Helvetica on everything inside.
                        className="font-sans focus-within:z-20 hover:z-20"
                        style={{ zIndex: selected ? 10 : undefined }}
                    >
                        <VisitPin
                            visit={visit}
                            selected={selected}
                            side={
                                labels.above.includes(visit.ref)
                                    ? "above"
                                    : "right"
                            }
                            compact={labels.compact}
                            onSelect={() => onSelect(visit.ref)}
                        />
                    </Marker>
                );
            })}
            {streets === "late" && (
                <p
                    role="status"
                    className="border-border bg-card text-muted-foreground absolute bottom-3.5 left-3.5 rounded-sm border p-2.5 font-sans text-xs"
                >
                    The street map is not loading. The pins still work.
                </p>
            )}
            <AttributionControl position="bottom-right" compact={false} />
            <div
                role="group"
                aria-label="Map zoom"
                className="border-border bg-card absolute right-3.5 bottom-12 flex flex-col overflow-hidden rounded-sm border"
            >
                <ZoomButton
                    label="Zoom in"
                    onClick={() => mapRef.current?.zoomIn()}
                >
                    <PlusIcon aria-hidden="true" className="size-5" />
                </ZoomButton>
                <ZoomButton
                    label="Zoom out"
                    onClick={() => mapRef.current?.zoomOut()}
                >
                    <MinusIcon aria-hidden="true" className="size-5" />
                </ZoomButton>
            </div>
        </Map>
    );
}

function ZoomButton({
    label,
    onClick,
    children,
}: {
    label: string;
    onClick: () => void;
    children: React.ReactNode;
}) {
    return (
        <button
            type="button"
            aria-label={label}
            onClick={onClick}
            className="text-foreground hover:bg-muted active:bg-pressed focus-ring-inset flex size-10 cursor-pointer items-center justify-center transition-colors"
        >
            {children}
        </button>
    );
}
