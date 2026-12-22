// =====================================
// 1. INDIA MAP
// =====================================

var map = L.map('map').setView([22.9734, 78.6569], 5);
var currentLocationMarker = null;
var currentLatitude = null;
var currentLongitude = null;

// RED LIVE LOCATION ICON

var redIcon = L.icon({
    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
});


// =====================================
// 2. OPEN STREET MAP
// =====================================

// =====================================
// 2. MAP LAYERS - NORMAL + SATELLITE
// =====================================

// Normal OpenStreetMap
var osmLayer = L.tileLayer(
    'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19
    }
);
// Nearby location markers
var nearbyLayer = L.layerGroup().addTo(map);

// Satellite Map
var satelliteLayer = L.tileLayer(
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    {
        attribution: 'Tiles &copy; Esri',
        maxZoom: 19
    }
);

// Default map
osmLayer.addTo(map);

// Map switching control
var baseMaps = {
    "Normal Map": osmLayer,
    "Satellite Map": satelliteLayer
};

L.control.layers(baseMaps).addTo(map);


// =====================================
// 3. SELECTED LOCATIONS
// =====================================

var startLocation = null;
var destinationLocation = null;

var selectedTransport = {
    name: "Car",
    icon: "🚗",
    costing: "auto"
};

var startMarker = null;
var destinationMarker = null;

var searchTimers = {};
var routeLayers = [];


// =====================================
// 4. ALL INDIA LOCATION SEARCH API
// =====================================

async function searchPlaces(query, boxId) {

    const box = document.getElementById(boxId);

    box.innerHTML =
        '<div class="suggestion-message">Searching India locations...</div>';

    box.style.display = "block";

    try {

        const url =
            "https://photon.komoot.io/api/?" +
            "q=" + encodeURIComponent(query) +
            "&limit=10" +
            "&lang=en";

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("Location Search API Error");
        }

        const data = await response.json();

        box.innerHTML = "";

        if (!data.features || data.features.length === 0) {

            box.innerHTML =
                '<div class="suggestion-message">No location found.</div>';

            return;
        }

        // Show Indian locations only

        const indiaLocations = data.features.filter(function(feature) {

            const properties = feature.properties;

            return (
                properties.country === "India" ||
                properties.countrycode === "IN"
            );

        });

        if (indiaLocations.length === 0) {

            box.innerHTML =
                '<div class="suggestion-message">No matching Indian location found.</div>';

            return;
        }

        indiaLocations.forEach(function(feature) {

            const properties = feature.properties;

            const coordinates = feature.geometry.coordinates;

            const name =
                properties.name || "Unnamed Location";

            const address = [
                properties.city,
                properties.state,
                properties.country
            ].filter(Boolean).join(", ");

            const displayName = address
                ? name + ", " + address
                : name;

            const item = document.createElement("div");

            item.className = "suggestion-item";

            item.textContent = "📍 " + displayName;

            item.addEventListener("click", function() {

                selectLocation(boxId, {
                    name: displayName,
                    lat: coordinates[1],
                    lon: coordinates[0]
                });

            });

            box.appendChild(item);

        });

    } catch (error) {

        console.log("Location Search Error:", error);

        box.innerHTML =
            '<div class="suggestion-message">Search failed. Try again.</div>';

    }
}


// =====================================
// 5. LOCATION AUTOCOMPLETE
// =====================================

function setupAutocomplete(inputId, boxId) {

    const input = document.getElementById(inputId);
    const box = document.getElementById(boxId);

    input.addEventListener("input", function() {

        const query = input.value.trim();

        if (inputId === "start") {

            startLocation = null;

            if (startMarker) {
                map.removeLayer(startMarker);
                startMarker = null;
            }

        } else {

            destinationLocation = null;

            if (destinationMarker) {
                map.removeLayer(destinationMarker);
                destinationMarker = null;
            }
        }

        clearTimeout(searchTimers[inputId]);

        if (query.length < 3) {
            box.style.display = "none";
            return;
        }

        searchTimers[inputId] = setTimeout(function() {
            searchPlaces(query, boxId);
        }, 600);

    });
}


// =====================================
// 6. SELECT LOCATION ON MAP
// =====================================

function selectLocation(boxId, location) {

    const inputId =
        boxId === "startSuggestions" ? "start" : "destination";

    document.getElementById(inputId).value = location.name;

    document.getElementById(boxId).style.display = "none";

    const position = [location.lat, location.lon];

    if (inputId === "start") {

        if (currentLocationMarker) {
            map.removeLayer(currentLocationMarker);
            currentLocationMarker = null;
        }
    
        startLocation = location;
    
        if (startMarker) {
            map.removeLayer(startMarker);
        }

        startMarker = L.marker(position)
            .addTo(map)
            .bindPopup("<b>Starting Location</b><br>" + location.name)
            .openPopup();

    } else {

        destinationLocation = location;

        if (destinationMarker) {
            map.removeLayer(destinationMarker);
        }

        destinationMarker = L.marker(position)
            .addTo(map)
            .bindPopup("<b>Destination</b><br>" + location.name)
            .openPopup();
    }

    if (startLocation && destinationLocation) {

        const bounds = L.latLngBounds(
            [startLocation.lat, startLocation.lon],
            [destinationLocation.lat, destinationLocation.lon]
        );

        map.fitBounds(bounds, {
            padding: [50, 50]
        });

    } else {

        map.setView(position, 17);
    }
}


// =====================================
// 7. ENABLE BOTH SEARCH BOXES
// =====================================

setupAutocomplete("start", "startSuggestions");

setupAutocomplete("destination", "destinationSuggestions");

// =====================================
// 7.2 REVERSE GEOCODING
// GET CURRENT LOCATION NAME
// =====================================

async function getLocationName(lat, lon) {

    try {

        var url =
            "https://photon.komoot.io/reverse?lat=" +
            lat + "&lon=" + lon;

        var response = await fetch(url);

        if (!response.ok) {
            throw new Error("Location name API error");
        }

        var data = await response.json();

        if (data.features && data.features.length > 0) {

            var p = data.features[0].properties;

            var placeName =
                p.name ||
                p.locality ||
                p.suburb ||
                p.district ||
                p.city ||
                "My Current Location";

            var details = [
                p.city,
                p.state
            ].filter(Boolean);

            var fullName = placeName;

            details.forEach(function(item) {
                if (!fullName.includes(item)) {
                    fullName += ", " + item;
                }
            });

            return fullName;
        }

        return "My Current Location";

    } catch (error) {

        console.log("Reverse Geocoding Error:", error);

        return "My Current Location";
    }
}


// =====================================
// 7.3 FIND NEARBY LOCATIONS
// OPENSTREETMAP OVERPASS API
// =====================================

async function findNearbyPlaces(lat, lon) {

    var nearbyBox =
        document.getElementById("nearbyPlaces");

    nearbyBox.innerHTML =
        "<h3>Nearby Locations</h3><p>Searching nearby places...</p>";

    try {

        var query = `
        [out:json][timeout:25];

        (
          nwr(around:2000,${lat},${lon})["name"]["amenity"];
          nwr(around:2000,${lat},${lon})["name"]["shop"];
          nwr(around:2000,${lat},${lon})["name"]["tourism"];
          nwr(around:2000,${lat},${lon})["name"]["leisure"];
          nwr(around:2000,${lat},${lon})["name"]["healthcare"];
          nwr(around:2000,${lat},${lon})["name"]["public_transport"];
        );

        out center tags;
        `;

        var response = await fetch(
            "https://overpass-api.de/api/interpreter",
            {
                method: "POST",
                body: "data=" + encodeURIComponent(query)
            }
        );

        if (!response.ok) {
            throw new Error("Nearby Places API Error");
        }

        var data = await response.json();

        nearbyLayer.clearLayers();

        nearbyBox.innerHTML =
            "<h3>Nearby Locations (2 KM)</h3>";

        var places = data.elements || [];

        if (places.length === 0) {

            nearbyBox.innerHTML +=
                "<p>No nearby places found.</p>";

            return;
        }

        var count = 0;

        places.forEach(function(place) {

            var pLat = place.lat ??
                (place.center && place.center.lat);

            var pLon = place.lon ??
                (place.center && place.center.lon);

            if (pLat === undefined || pLon === undefined) {
                return;
            }

            var name =
                place.tags.name || "Unnamed Place";

            var category =
                place.tags.amenity ||
                place.tags.shop ||
                place.tags.tourism ||
                place.tags.leisure ||
                place.tags.healthcare ||
                place.tags.public_transport ||
                "Nearby Place";

            
// Add small location name directly on map

var marker = L.marker([pLat, pLon], {

    icon: L.divIcon({

        className: "nearby-place-label",

        html: escapeHTML(name),

        iconSize: null,

        iconAnchor: [0, 0]

    }),

    interactive: true

});

nearbyLayer.addLayer(marker);

            // Add place name in sidebar
            var item = document.createElement("div");

            item.className = "nearby-item";

            item.textContent =
                "📍 " + name + " (" + category + ")";

            item.addEventListener("click", function() {

                map.setView([pLat, pLon], 17);

                marker.openPopup();

            });

            nearbyBox.appendChild(item);

            count++;

        });

        if (count === 0) {

            nearbyBox.innerHTML +=
                "<p>No nearby places found.</p>";

        }

    } catch (error) {

        console.log("Nearby Places Error:", error);

        nearbyBox.innerHTML =
            "<h3>Nearby Locations</h3>" +
            "<p>Unable to load nearby places. Please try again.</p>";
    }
}


// =====================================
// 7.4 HTML TEXT SAFETY
// =====================================

function escapeHTML(value) {

    return String(value).replace(/[&<>"']/g, function(char) {

        var entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };

        return entities[char];

    });
}

// =====================================
// CURRENT LOCATION FUNCTION
// =====================================

function getCurrentLocation() {

    if (!navigator.geolocation) {
        alert("Your browser does not support location.");
        return;
    }

    navigator.geolocation.getCurrentPosition(

        function(position) {

            var lat = position.coords.latitude;
            var lon = position.coords.longitude;

          
        // Save GPS coordinates
startLocation = {
    name: "My Current Location",
    lat: lat,
    lon: lon
};

            // Remove previous starting marker
            if (startMarker) {
                map.removeLayer(startMarker);
            }

            // Remove old current location marker
            if (currentLocationMarker) {
                map.removeLayer(currentLocationMarker);
            }

            // Show current location on map
            currentLocationMarker = L.marker([lat, lon], {
                icon: redIcon
            })
                .addTo(map)
                .bindPopup("📍 My Current Location")
                .openPopup();

            // Fill starting location input
            document.getElementById("start").value =
                "My Current Location";

            // Hide suggestions
            document.getElementById("startSuggestions")
                .style.display = "none";

            // Zoom map to current location
            map.setView([lat, lon], 16);
             
            // Get actual location name
getLocationName(lat, lon).then(function(placeName) {

    startLocation.name = placeName;

    document.getElementById("start").value =
        placeName;

    currentLocationMarker
        .bindPopup("📍 " + placeName)
        .openPopup();

});

// Find nearby locations
findNearbyPlaces(lat, lon);

        },

        function(error) {

            alert(
                "Unable to get your location. Please allow location permission."
            );

            console.log("Location Error:", error);

        },

        {
            enableHighAccuracy: true,
            timeout: 15000,
            maximumAge: 0
        }

    );
}

// =====================================
// 7.1 TRANSPORT MODE SELECTION
// =====================================

document.querySelectorAll(
    'input[name="transport"]'
).forEach(function(option) {

    option.addEventListener("change", function() {

        var transportModes = {

            pedestrian: {
                name: "Walking",
                icon: "🚶",
                costing: "pedestrian"
            },

            motorcycle: {
                name: "Bike",
                icon: "🏍️",
                costing: "motorcycle"
            },

            auto: {
                name: "Car",
                icon: "🚗",
                costing: "auto"
            },

            bus: {
                name: "Bus",
                icon: "🚌",
                costing: "bus"
            }

        };

        selectedTransport = transportModes[this.value];

    });

});


// =====================================
// 8. MULTIPLE ALTERNATIVE ROUTES
// VALHALLA ROUTING API
// =====================================

var routeLayers = [];

var routeResults = document.createElement("div");

routeResults.id = "routeResults";

routeResults.style.marginTop = "20px";

document.querySelector(".sidebar").appendChild(routeResults);


// =====================================
// 8.1 CLEAR OLD ROUTES
// =====================================

function clearRoutes() {

    routeLayers.forEach(function(line) {
        map.removeLayer(line);
    });

    routeLayers = [];

    routeResults.innerHTML = "";
}


// =====================================
// 8.2 FORMAT TRAVEL TIME
// =====================================

function formatTime(seconds) {

    var totalMinutes = Math.ceil(seconds / 60);

    var hours = Math.floor(totalMinutes / 60);

    var minutes = totalMinutes % 60;

    return hours > 0
        ? hours + " hr " + minutes + " min"
        : minutes + " min";
}


// =====================================
// 8.3 CALCULATE ALTERNATIVE ROUTES
// =====================================

async function calculateRoutes() {

    if (!startLocation || !destinationLocation) {

        alert("Please select both locations from suggestions!");

        return;
    }

    clearRoutes();

    routeResults.innerHTML =
        "<h3>Finding Alternative Routes...</h3>";


    // Starting location coordinates

    var start = {
        lat: startLocation.lat,
        lon: startLocation.lon
    };


    // Destination coordinates

    var end = {
        lat: destinationLocation.lat,
        lon: destinationLocation.lon
    };


    // Valhalla API URL

    var url = "https://valhalla1.openstreetmap.de/route";


    // API request data

    var requestData = {

        locations: [
            start,
            end
        ],

        costing: selectedTransport.costing,

        alternates: 3,

        format: "osrm",

        shape_format: "geojson",

        units: "kilometers"

    };


    try {

        // Send API request

        var response = await fetch(url, {

            method: "POST",

            headers: {
                "Content-Type": "application/json",
                "X-Client-Id": "porbandar-traffic-student-project"
            },

            body: JSON.stringify(requestData)

        });


        if (!response.ok) {

            throw new Error(
                "Routing API error: " + response.status
            );

        }


        // Get API response

        var data = await response.json();


        // Read alternative routes

        var routes = data.routes || [];


        if (!routes.length) {

            throw new Error("No alternative routes returned");

        }


        // Sort routes by estimated duration

        routes.sort(function(a, b) {

            return a.duration - b.duration;

        });


        // Display route heading

        routeResults.innerHTML = `

            <h3>
                ${selectedTransport.icon}
                ${selectedTransport.name} Routes
            </h3>

            <p>
                Available routes: ${routes.length}
            </p>

            <p style="font-size:12px;color:#555;">

                Colors show relative estimated travel time,
                not verified live traffic.

            </p>

        `;


        // =====================================
        // 8.4 DRAW ALL ROUTES
        // =====================================

        routes.forEach(function(route, index) {


            // Route distance

            var distance =
                Number(route.distance).toFixed(2);


            // Route travel time

            var timeText =
                formatTime(route.duration);


            // =====================================
            // CURRENT DEPARTURE TIME
            // =====================================

            var departureTime = new Date().toLocaleTimeString(
                "en-IN",
                {
                    timeZone: "Asia/Kolkata",
                    hour: "2-digit",
                    minute: "2-digit",
                    hour12: true
                }
            );


            // =====================================
            // EXPECTED ARRIVAL TIME
            // =====================================

            var arrivalDate = new Date(
                Date.now() + route.duration * 1000
            );


            var arrivalTime = arrivalDate.toLocaleTimeString(
                "en-IN",
                {
                    timeZone: "Asia/Kolkata",
                    hour: "2-digit",
                    minute: "2-digit",
                    hour12: true
                }
            );


            var arrivalDateText =
                arrivalDate.toLocaleDateString(
                    "en-IN",
                    {
                        timeZone: "Asia/Kolkata",
                        day: "2-digit",
                        month: "short",
                        year: "numeric"
                    }
                );


            // =====================================
            // 8.5 ROUTE COLORS
            // =====================================

            var total = routes.length;

            var color;

            var trafficText;


            if (total === 1) {

                color = "#2563eb";

                trafficText = "Only available route";

            } else if (index === 0) {

                color = "#2563eb";

                trafficText = "Fastest estimated route";

            } else if (index === total - 1) {

                color = "#ef4444";

                trafficText = "Slowest estimated route";

            } else {

                color = "#eab308";

                trafficText = "Intermediate estimated route";

            }


            // =====================================
            // 8.6 ROUTE COORDINATES
            // =====================================

            var coordinates =
                route.geometry.coordinates.map(function(point) {

                    return [point[1], point[0]];

                });


            // =====================================
            // 8.7 DRAW ROUTE LINE ON MAP
            // =====================================

            var routeLine = L.polyline(
                coordinates,
                {
                    color: color,
                    weight: 7,
                    opacity: 0.9
                }
            ).addTo(map);


            // Store route line

            routeLayers.push(routeLine);


            // =====================================
            // 8.8 SHOW TIME ON ROUTE LINE
            // =====================================

            routeLine.bindTooltip(
                "(" + timeText + ")",
                {
                    permanent: true,
                    direction: "center",
                    className: "route-time-label",
                    opacity: 1
                }
            ).openTooltip();


            // =====================================
            // 8.9 ROUTE INFORMATION CARD
            // =====================================

            var card = document.createElement("div");


            card.style.cssText = `

                background:#f8fafc;

                padding:12px;

                margin-top:12px;

                border-radius:8px;

                border-left:6px solid ${color};

                cursor:pointer;

                font-size:14px;

            `;


            card.innerHTML = `

                <b>Route ${index + 1}</b>

                <p>
                    Transport:
                    ${selectedTransport.icon}
                    ${selectedTransport.name}
                </p>

                <p>
                    Distance: ${distance} km
                </p>

                <p>
                    Travel Duration: ${timeText}
                </p>

                <p>
                    Departure Time (IST): ${departureTime}
                </p>

                <p>
                    Expected Arrival (IST): ${arrivalTime}
                </p>

                <p>
                    Arrival Date: ${arrivalDateText}
                </p>

                <p style="color:${color};font-weight:bold;">

                    ${trafficText}

                </p>

                <small>
                    Click to highlight route
                </small>

            `;


            // =====================================
            // 8.10 HIGHLIGHT SELECTED ROUTE
            // =====================================

            card.addEventListener("click", function() {


                // Make all routes lighter

                routeLayers.forEach(function(line) {

                    line.setStyle({
                        weight: 5,
                        opacity: 0.3
                    });

                });


                // Highlight selected route

                routeLine.setStyle({

                    weight: 9,

                    opacity: 1

                });


                routeLine.bringToFront();


                // Zoom selected route

                map.fitBounds(
                    routeLine.getBounds(),
                    {
                        padding: [40, 40]
                    }


                );

            });


            // Add card to sidebar

            routeResults.appendChild(card);


        });


        // =====================================
        // 8.11 FIT MAP TO ALL ROUTES
        // =====================================

        var allCoordinates = [];


        routeLayers.forEach(function(line) {

            allCoordinates.push(...line.getLatLngs());

        });


        if (allCoordinates.length) {

            map.fitBounds(
                L.latLngBounds(allCoordinates),
                {
                    padding: [40, 40]
                }
            );

        }


    } catch (error) {


        // =====================================
        // 8.12 ERROR HANDLING
        // =====================================

        console.log("Route Error:", error);


        routeResults.innerHTML = `

            <h3>Unable to Find Routes</h3>

            <p>${error.message}</p>

            <p>Please refresh and try again.</p>

        `;

    }

}


// =====================================
// 9. SEARCH ROUTE BUTTON
// =====================================

document.getElementById("searchBtn")
    .addEventListener("click", calculateRoutes);
// =====================================
// CURRENT LOCATION BUTTON EVENT
// =====================================

document.getElementById("currentLocationBtn")
    .addEventListener("click", getCurrentLocation);

// =====================================
// 10. CLOSE SUGGESTIONS
// =====================================

document.addEventListener("click", function(event) {

    if (!event.target.closest(".search-box")) {

        document.getElementById("startSuggestions")
            .style.display = "none";

        document.getElementById("destinationSuggestions")
            .style.display = "none";

    }

});