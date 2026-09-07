/**
 * Transport calculator: calculates route price using OpenRouteService
 *
 * - getClientPoints(object): builds an array of route coordinates from the order object
 * - calculateTransportPrice(distances): calculates the price based on the distance matrix
 * - fetchORSMatrix(clientPoints): requests the distance matrix from OpenRouteService
 * - getRouteMatrixAndCalculatePrice(object): main function, returns the route price
 *
 * All errors and logs are output in German.
 */

/**
 * OpenRouteService API Key
 * @type {string}
 */
const ORS_API_KEY = process.env.ORS_API_KEY;

/**
 * Base coordinates (office/warehouse)
 * @type {[number, number]}
 */
const BASE_COORDS = [
    Number(process.env.COMPANY_LON) || 6.779844555473214,
    Number(process.env.COMPANY_LAT) || 51.56523808298011
];
const PRICE_PER_KM = 1.8;

/**
 * Reads the configured OpenRouteService API key.
 * @returns {string} Configured OpenRouteService API key.
 * @throws {Error} When ORS_API_KEY is missing.
 */
function getORSApiKey() {
    if (!ORS_API_KEY) {
        throw new Error('ORS_API_KEY is not configured');
    }
    return ORS_API_KEY;
}

/**
 * Normalizes an address point into OpenRouteService coordinates.
 * @param {Object} point - Address point with coordinates.
 * @returns {[number, number]|null} Longitude/latitude tuple.
 */
function normalizeRoutePoint(point) {
    const lat = Number(point?.coordinates?.lat);
    const lon = Number(point?.coordinates?.lon);

    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    return [lon, lat];
}

/**
 * Builds an array of route points from the order object
 * @param {Object} object - order object with transportFrom, transportVia, transportTo
 * @returns {Array<[number, number]>} array of coordinates
 */
function getClientPoints(object) {
    const clientPoints = [];
    if (object.transportFrom && object.transportFrom.coordinates) {
        const point = normalizeRoutePoint(object.transportFrom);
        if (point) clientPoints.push(point);
    }
    if (Array.isArray(object.transportVia)) {
        object.transportVia.forEach(via => {
            if (via && via.coordinates) {
                const point = normalizeRoutePoint(via);
                if (point) clientPoints.push(point);
            }
        });
    }
    if (object.transportTo && object.transportTo.coordinates) {
        const point = normalizeRoutePoint(object.transportTo);
        if (point) clientPoints.push(point);
    }
    return clientPoints;
}

/**
 * Calculates the route price based on the distance matrix
 * @param {Array<Array<number>>} distances - distance matrix
 * @returns {number} route price
 */
function calculateTransportPrice(distances) {
    let total = 0;
    for (let i = 0; i < distances.length - 1; i++) {
        const segment = distances[i][i + 1];
        total += segment * PRICE_PER_KM;
    }
    return total;
}

/**
 * Converts a route distance into a rounded price.
 * @param {number} distanceKm - Route distance in kilometers.
 * @returns {number} Rounded route price.
 */
function calculateDistancePrice(distanceKm) {
    return Number((Number(distanceKm || 0) * PRICE_PER_KM).toFixed(2));
}

/**
 * Requests the distance matrix from OpenRouteService
 * @param {Array<[number, number]>} clientPoints - array of route coordinates
 * @returns {Promise<Array<Array<number>>>} distance matrix
 * @throws {Error} Navigationsfehler
 */
async function fetchORSMatrixForLocations(locations) {
    try {
        const orsResponse = await fetch('https://api.openrouteservice.org/v2/matrix/driving-car', {
            method: 'POST',
            headers: {
                'Authorization': getORSApiKey(),
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
            locations,
            metrics: ['distance'],
            units: 'km'
            }),
            signal: AbortSignal.timeout(5000)
        });

        const responseBody = await orsResponse.json().catch(() => ({}));

        if (!orsResponse.ok) {
            throw new Error(JSON.stringify(responseBody) || `ORS status ${orsResponse.status}`);
        }
        
        return responseBody.distances;
    } catch (err) {
        console.error('Fehler beim Abrufen der ORS-Matrix:', err.message);
        throw new Error('Navigationsfehler');
    }
}

/**
 * Requests the distance matrix from OpenRouteService for a round trip from the base.
 * @param {Array<[number, number]>} clientPoints - array of route coordinates
 * @returns {Promise<Array<Array<number>>>} distance matrix
 * @throws {Error} Navigationsfehler
 */
async function fetchORSMatrix(clientPoints) {
    const allPoints = [BASE_COORDS, ...clientPoints, BASE_COORDS];
    return fetchORSMatrixForLocations(allPoints);
}

/**
 * Calculates the driving distance from the company base to one address point.
 * @param {Object} point - Address point with coordinates.
 * @returns {Promise<number>} Distance in kilometers.
 */
async function getRouteDistanceFromBaseKm(point) {
	const routePoint = normalizeRoutePoint(point);
	if (!routePoint) {
		throw new Error('Ungueltiger Einsatzort');
	}

	const [distanceKm] = await getRouteDistancesFromBaseKm([point]);

	if (!Number.isFinite(distanceKm)) {
		throw new Error('Navigationsfehler');
	}

	return Number(distanceKm.toFixed(2));
}

/**
 * Calculates driving distances from the company base to multiple address points.
 * @param {Array<Object>} points - Address points with coordinates.
 * @returns {Promise<Array<number>>} Distances in kilometers.
 */
async function getRouteDistancesFromBaseKm(points = []) {
	const routePoints = points.map(normalizeRoutePoint);
	if (!routePoints.length || routePoints.some(point => !point)) {
		throw new Error('Ungueltiger Einsatzort');
	}

	const distances = await fetchORSMatrixForLocations([BASE_COORDS, ...routePoints]);
	const baseDistances = distances?.[0]?.slice(1) || [];

	if (baseDistances.length !== routePoints.length || baseDistances.some(distance => !Number.isFinite(Number(distance)))) {
		throw new Error('Navigationsfehler');
	}

	return baseDistances.map(distance => Number(Number(distance).toFixed(2)));
}

/**
 * Main function: calculates the route price for the order
 * @param {Object} object - order object
 * @returns {Promise<number>} route price
 */
async function getRouteMatrixAndCalculatePrice(object) {
    const clientPoints = getClientPoints(object);
    const distances = await fetchORSMatrix(clientPoints);
    const total = calculateTransportPrice(distances);  
    return Number(total.toFixed(2)); 
}

/**
 * Calculates company travel and optional customer transport with one ORS matrix request.
 * For a regular service, company travel uses the Einsatzort in both directions.
 * For a transport service, arrival ends at the first address and departure starts at the last address.
 * @param {Object} object - Calculation payload with Einsatzort and/or transport points.
 * @param {Object} [options={}] - Route calculation options.
 * @param {boolean} [options.includeCompanyTravel=true] - Whether to price arrival and departure.
 * @param {boolean} [options.includeTransport=true] - Whether to price the route between customer addresses.
 * @returns {Promise<{arrivalPrice: number, departurePrice: number, travelPrice: number, transportPrice: number}>}
 */
async function getRouteCostBreakdown(object = {}, options = {}) {
    const includeCompanyTravel = options.includeCompanyTravel !== false;
    const includeTransport = options.includeTransport !== false;
    const servicePoint = normalizeRoutePoint(object.einsatzort);
    const transportPoints = getClientPoints(object);
    const hasTransportEndpoints = transportPoints.length >= 2;

    const locations = [BASE_COORDS];
    let servicePointIndex = -1;
    if (servicePoint) {
        servicePointIndex = locations.push(servicePoint) - 1;
    }

    const transportStartIndex = locations.length;
    locations.push(...transportPoints);

    if (locations.length < 2) {
        return {
            arrivalPrice: 0,
            departurePrice: 0,
            travelPrice: 0,
            transportPrice: 0
        };
    }

    const distances = await fetchORSMatrixForLocations(locations);
    const arrivalTargetIndex = servicePointIndex >= 0
        ? servicePointIndex
        : transportStartIndex;
    const departureSourceIndex = servicePointIndex >= 0
        ? servicePointIndex
        : transportStartIndex + transportPoints.length - 1;

    const arrivalPrice = includeCompanyTravel
        ? calculateDistancePrice(distances[0][arrivalTargetIndex])
        : 0;
    const departurePrice = includeCompanyTravel
        ? calculateDistancePrice(distances[departureSourceIndex][0])
        : 0;
    let transportPrice = 0;

    if (includeTransport && hasTransportEndpoints) {
        for (let index = 0; index < transportPoints.length - 1; index++) {
            const fromIndex = transportStartIndex + index;
            const toIndex = fromIndex + 1;
            transportPrice += calculateDistancePrice(distances[fromIndex][toIndex]);
        }
        transportPrice = Number(transportPrice.toFixed(2));
    }

    return {
        arrivalPrice,
        departurePrice,
        travelPrice: Number((arrivalPrice + departurePrice).toFixed(2)),
        transportPrice
    };
}

module.exports = {
	getRouteMatrixAndCalculatePrice,
	getRouteCostBreakdown,
	getRouteDistanceFromBaseKm,
	getRouteDistancesFromBaseKm
};
