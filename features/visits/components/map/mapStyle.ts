import type {
    ExpressionSpecification,
    FilterSpecification,
    LayerSpecification,
    StyleSpecification,
} from "maplibre-gl";

/**
 * Where the map tiles come from: any TileJSON in the OpenMapTiles schema.
 * OpenFreeMap needs no key but gives no uptime guarantee (spec 0017).
 */
const TILES_URL =
    process.env.NEXT_PUBLIC_MAP_TILES_URL ||
    "https://tiles.openfreemap.org/planet";

/** The fonts for street and place names, drawn on the map canvas. */
const GLYPHS_URL =
    "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf";

const NAME: ExpressionSpecification = [
    "coalesce",
    ["get", "name_en"],
    ["get", "name"],
];

const classIn = (...classes: string[]): FilterSpecification => [
    "in",
    ["get", "class"],
    ["literal", classes],
];

const MAIN_ROADS = classIn(
    "motorway",
    "trunk",
    "primary",
    "secondary",
    "tertiary",
);
const STREETS = classIn("minor", "service");

/** Line widths in pixels at zoom 11, 14 and 18. */
const width = (z11: number, z14: number, z18: number) =>
    [
        "interpolate",
        ["exponential", 1.5],
        ["zoom"],
        11,
        z11,
        14,
        z14,
        18,
        z18,
    ] satisfies ExpressionSpecification;

/**
 * The Figma's quiet street map: pale land, white streets, cream main roads.
 * MapLibre paints on a canvas and cannot read CSS variables, so `token`
 * looks each colour up from `app/globals.css`.
 */
export function buildMapStyle(
    token: (name: string) => string,
): StyleSpecification {
    const road = (
        id: string,
        filter: FilterSpecification,
        color: string,
        lineWidth: ExpressionSpecification,
    ): LayerSpecification => ({
        id,
        type: "line",
        source: "map",
        "source-layer": "transportation",
        filter,
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": token(color), "line-width": lineWidth },
    });
    const text = {
        "text-color": token("--map-label"),
        "text-halo-color": token("--map-land"),
        "text-halo-width": 1.5,
    };

    return {
        version: 8,
        glyphs: GLYPHS_URL,
        sources: { map: { type: "vector", url: TILES_URL } },
        layers: [
            {
                id: "land",
                type: "background",
                paint: { "background-color": token("--map-land") },
            },
            {
                id: "green",
                type: "fill",
                source: "map",
                "source-layer": "landcover",
                filter: classIn("grass", "wood"),
                paint: { "fill-color": token("--map-green") },
            },
            {
                id: "park",
                type: "fill",
                source: "map",
                "source-layer": "park",
                paint: { "fill-color": token("--map-green") },
            },
            {
                id: "water",
                type: "fill",
                source: "map",
                "source-layer": "water",
                paint: { "fill-color": token("--map-water") },
            },
            road(
                "street-edge",
                STREETS,
                "--map-street-edge",
                width(0.5, 5, 22),
            ),
            road("street", STREETS, "--map-street", width(0.25, 3.5, 19)),
            road("main-edge", MAIN_ROADS, "--map-road-edge", width(2, 11, 34)),
            road("main", MAIN_ROADS, "--map-road", width(1.25, 9, 31)),
            {
                id: "street-name",
                type: "symbol",
                source: "map",
                "source-layer": "transportation_name",
                minzoom: 13,
                layout: {
                    "symbol-placement": "line",
                    "symbol-spacing": 400,
                    "text-field": NAME,
                    "text-font": ["Noto Sans Regular"],
                    "text-size": 11,
                },
                paint: text,
            },
            {
                id: "place-name",
                type: "symbol",
                source: "map",
                "source-layer": "place",
                filter: classIn(
                    "city",
                    "town",
                    "village",
                    "suburb",
                    "quarter",
                    "neighbourhood",
                ),
                layout: {
                    "text-field": NAME,
                    "text-font": ["Noto Sans Regular"],
                    "text-size": 14,
                    "text-max-width": 8,
                },
                paint: text,
            },
        ],
    };
}
