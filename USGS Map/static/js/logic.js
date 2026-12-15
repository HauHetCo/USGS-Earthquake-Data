// Store our JSON API endpoints as queryUrl and platesUrl.
let queryUrl = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_week.geojson";
let platesUrl = "https://raw.githubusercontent.com/fraxen/tectonicplates/master/GeoJSON/PB2002_boundaries.json";

// Create layer for tectonic plates
let tectonicPlates = new L.LayerGroup();

// Perform a GET request to the tectonic plates URL
d3.json(platesUrl).then(function(plates) {
    L.geoJSON(plates, {
        style: function() {
            return {
                color: "orange",
                weight: 2
            };
        }
    }).addTo(tectonicPlates);
}).catch(function(error) {
    console.error("Error loading tectonic plates data:", error);
});

// Retrieve the earthquake GeoJSON data
d3.json(queryUrl).then(function(data) {
    createFeatures(data.features);
}).catch(function(error) {
    console.error("Error loading earthquake data:", error);
});

// CREATING FEATURES FUNCTIONS
function createFeatures(earthquakeData) {

    // Give each feature a popup that describes the place, magnitude, and time of the earthquake
    function onEachFeature(feature, layer) {
        layer.bindPopup(`
            <h3>Magnitude: ${feature.properties.mag} Richter</h3>
            <p>Location: ${feature.properties.place}</p>
            <hr>
            <p>Date & Time: ${new Date(feature.properties.time)}</p>
            <b>Type: ${feature.properties.type}</b><br><hr>
            <b>Status: ${feature.properties.status}</b><br><hr>
            <b>Tsunami: ${feature.properties.tsunami}</b><br><hr>
            <b>USGS Powered By HauHet plc. v1.0.0</b><br><hr>
            <b><a href='${feature.properties.url}' target='_blank'>Data Details</a>.</b>
        `);
    }

    // Determine the radius of the earthquake marker based on its magnitude
    function getRadius(magnitude) {
        return magnitude <= 0 ? 1 : magnitude * 4;
    }

    // Create a GeoJSON layer with CircleMarkers sized by magnitude and colored by depth
    let earthquakes = L.geoJSON(earthquakeData, {
        pointToLayer: function(feature, latlng) {
            return new L.CircleMarker(latlng, {
                opacity: 1,
                fillOpacity: 0.7,
                fillColor: getColor(feature.geometry.coordinates[2]),
                radius: getRadius(feature.properties.mag),
                color: "black",
                stroke: true,
                interactive: true,
                weight: 0.5
            });
        },
        onEachFeature: onEachFeature
    });

    // Send the earthquakes layer to the createMap function
    createMap(earthquakes);
}

// Determine the color of the circle based on the depth of the earthquake
function getColor(depth) {
    if (depth < 10) { return "#387D38"; }
    if (depth < 30) { return "#d4ee00"; }
    if (depth < 50) { return "#eecc00"; }
    if (depth < 70) { return "#ee9c00"; }
    if (depth < 90) { return "#ea822c"; }
    return "#FF0000";
}

// Create a legend control object
let legend = L.control({ position: "bottomright" });

legend.onAdd = function() {
    let div = L.DomUtil.create("div", "info legend");
    let depth = [-10, 10, 30, 50, 70, 90];
    div.innerHTML += "<h3 style='text-align: center'>Depth</h3>";

    for (let i = 0; i < depth.length; i++) {
        div.innerHTML += '<i style="background:' + getColor(depth[i] + 1) + '"></i> ' + depth[i] + (depth[i + 1] ? '&ndash;' + depth[i + 1] + '<br>' : '+');
    }
    return div;
};

// CREATING MAP FUNCTION with layers & objects
function createMap(earthquakes) {

    // Base Map layers
    let street = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: 'Powered By Map Data: &copy; <a href="https://hauhet.co/">HauHet plc.</a>'
    });

    let topo = L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
        attribution: 'Powered By Map Data: &copy; <a href="https://hauhet.co/">HauHet plc.</a> , <a href="http://viewfinderpanoramas.org">SRTM</a>'
    });

    // Global Satellite Imagery + Labels (replaces US-only USGSImageryTopo so Greece & worldwide render properly)
    let satelliteBase = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community'
    });
    let satelliteLabels = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}');
    let satelliteHybrid = L.layerGroup([satelliteBase, satelliteLabels]);

    let Esri = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/NatGeo_World_Map/MapServer/tile/{z}/{y}/{x}', {
        attribution: 'Powered By Map Data: &copy; <a href="https://hauhet.co/">HauHet plc.</a> &copy; <a href="https://www.arcgis.com/index.html">arcGIS</a>'
    });

    // BaseMaps object
    let baseMaps = {
        "Street Map": street,
        "Topographic Map": topo,
        "Esri": Esri,
        "Satellite": satelliteHybrid
    };

    // Overlay object
    let overlayMaps = {
        "Earthquakes": earthquakes,
        "Tectonic Plates": tectonicPlates
    };

    // Create the map centered on Greece
    let myMap = L.map("map", {
        center: [38.2749, 23.8103],
        zoom: 6,
        layers: [topo, earthquakes, tectonicPlates]
    });

    // Add layer control and legend
    L.control.layers(baseMaps, overlayMaps, { collapsed: false }).addTo(myMap);
    legend.addTo(myMap);

    // Watermark control with local relative path & error fallback
    L.Control.Watermark = L.Control.extend({
        onAdd: function(map) {
            const img = L.DomUtil.create('img');
            img.src = 'static/img/logo.png';
            img.alt = 'HauHet plc.';
            img.style.width = '60px';
            img.style.cursor = 'pointer';
            img.onerror = function() { this.style.display = 'none'; };
            img.onclick = function() { window.location.href = 'https://hauhet.co/'; };
            return img;
        },
        onRemove: function(map) {}
    });

    L.control.watermark = function(opts) {
        return new L.Control.Watermark(opts);
    };

    L.control.watermark({ position: 'bottomleft' }).addTo(myMap);
}
