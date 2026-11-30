import { processData, getCurrentVehicleData } from "./process-data";
import { stationsToSegments } from "./utils";

async function fetchBase() {
    console.log("Fetching base data...");

    const res = await fetch("https://myride.burlingtontransit.ca/RouteMap/GetBaseData/", {
        "credentials": "include",
        "headers": {
            "User-Agent": "Mozilla/5.0 (X11; Linux x86_64; rv:145.0) Gecko/20100101 Firefox/145.0",
            "Accept": "application/json, text/javascript, */*; q=0.01",
            "Accept-Language": "en-US,en;q=0.5",
            "RequestVerificationToken": "XVgm2ZQuxwFjLNiLNpJTLoId3W_c3tQ7gVdT5FzudQcT_y7cJDwBgMaUgYrk-h0jzooQQ7dh6ncr2zRLvjTAerB5qUpcFw0DrZuNpQk_2ns1:1nM_j7IHikIGnJo7THWa6BVlDivJMF7PqDldqHyZ-yvNrGSqOMdOVE1TelOjRm987I5n7pvSV_HylM2OYCBt3iyJK3nUJbXe1t40B5NiSwo1",
            "X-Requested-With": "XMLHttpRequest",
            "Sec-GPC": "1",
            "Sec-Fetch-Dest": "empty",
            "Sec-Fetch-Mode": "cors",
            "Sec-Fetch-Site": "same-origin",
            "Pragma": "no-cache",
            "Cache-Control": "no-cache"
        },
        "referrer": "https://myride.burlingtontransit.ca/RouteMap",
        "method": "POST",
        "mode": "cors"
    });
    return await res.json()
}

async function fetchRoutes(routeKeys) {
    console.log("Fetching route data...");

    const res = await fetch("https://myride.burlingtontransit.ca/RouteMap/GetPatternPaths/", {
        "credentials": "include",
        "headers": {
            "User-Agent": "Mozilla/5.0 (X11; Linux x86_64; rv:145.0) Gecko/20100101 Firefox/145.0",
            "Accept": "application/json, text/javascript, */*; q=0.01",
            "Accept-Language": "en-US,en;q=0.5",
            "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
            "RequestVerificationToken": "XVgm2ZQuxwFjLNiLNpJTLoId3W_c3tQ7gVdT5FzudQcT_y7cJDwBgMaUgYrk-h0jzooQQ7dh6ncr2zRLvjTAerB5qUpcFw0DrZuNpQk_2ns1:1nM_j7IHikIGnJo7THWa6BVlDivJMF7PqDldqHyZ-yvNrGSqOMdOVE1TelOjRm987I5n7pvSV_HylM2OYCBt3iyJK3nUJbXe1t40B5NiSwo1",
            "X-Requested-With": "XMLHttpRequest",
            "Sec-GPC": "1",
            "Sec-Fetch-Dest": "empty",
            "Sec-Fetch-Mode": "cors",
            "Sec-Fetch-Site": "same-origin",
            "Pragma": "no-cache",
            "Cache-Control": "no-cache"
        },
        "referrer": "https://myride.burlingtontransit.ca/RouteMap",
        "body": routeKeys.map(key => `routeKeys%5B%5D=${key}`).join('&'),
        "method": "POST",
        "mode": "cors"
    });
    return await res.json()
}

async function fetchVehicles(routeKeys) {
    console.log("Fetching vehicle data...");

    const res = await fetch("https://myride.burlingtontransit.ca/RouteMap/GetVehicles/", {
        "credentials": "include",
        "headers": {
            "User-Agent": "Mozilla/5.0 (X11; Linux x86_64; rv:145.0) Gecko/20100101 Firefox/145.0",
            "Accept": "application/json, text/javascript, */*; q=0.01",
            "Accept-Language": "en-US,en;q=0.5",
            "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
            "RequestVerificationToken": "XVgm2ZQuxwFjLNiLNpJTLoId3W_c3tQ7gVdT5FzudQcT_y7cJDwBgMaUgYrk-h0jzooQQ7dh6ncr2zRLvjTAerB5qUpcFw0DrZuNpQk_2ns1:1nM_j7IHikIGnJo7THWa6BVlDivJMF7PqDldqHyZ-yvNrGSqOMdOVE1TelOjRm987I5n7pvSV_HylM2OYCBt3iyJK3nUJbXe1t40B5NiSwo1",
            "X-Requested-With": "XMLHttpRequest",
            "Sec-GPC": "1",
            "Sec-Fetch-Dest": "empty",
            "Sec-Fetch-Mode": "cors",
            "Sec-Fetch-Site": "same-origin"
        },
        "referrer": "https://myride.burlingtontransit.ca/RouteMap",
        "body": routeKeys.map(key => `routeKeys%5B%5D=${key}`).join('&'),
        "method": "POST",
        "mode": "cors"
    });
    return await res.json()
}

let routeData = null
let stationData = null
let vehicles = {}
async function getLocation(isWest = true) {
    if (!routeData) {
        routeData = await fetchBase()
    }
    const destination = isWest ? 'BURLINGTON GO STATION' : 'APPLEBY GO STATION'
    const busNumber = '1'
    const routeKey = routeData.routes.find(d => d.shortName === busNumber).key
    const directionKey = routeData.routes.find(d => d.shortName === busNumber).directionList.find(d => d.destination === destination).direction.key
    if (!stationData) {
        stationData = await fetchRoutes([routeKey])
    }

    let vehicleData = await fetchVehicles([routeKey])
    let vehiclesInDirection = vehicleData.find(v => v.routeKey === routeKey).vehiclesByDirections.find(d => d.directionKey === directionKey).vehicles.map(v => ({
        key: v.key,
        latitude: v.location.latitude,
        longitude: v.location.longitude
    }))

    let routeStations = stationData.find(s => s.routeKey === routeKey).patternPaths.find(p => p.directionKey === directionKey).patternPoints
    let routeSegments = stationsToSegments(routeStations)

    processData(vehiclesInDirection, routeSegments)

    return getCurrentVehicleData(vehiclesInDirection, routeSegments);
}


export async function getWestLocation() {
    return await getLocation(true);
}

export async function getEastLocation() {
    return await getLocation(false);
}
