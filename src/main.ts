// Polyfill to make this work in apps script too
if (typeof UrlFetchApp !== "undefined") {
    (globalThis as any).fetch = async (url: string, init: any = {}) => {
        const res = UrlFetchApp.fetch(url, {
            method: (init.method ?? "GET").toLowerCase(),
            headers: init.headers,
            payload: init.body,
            muteHttpExceptions: true,
        });
        const status = res.getResponseCode();
        const all = res.getAllHeaders() as Record<string, string | string[]>;
        const key = Object.keys(all).find(k => k.toLowerCase() === "set-cookie");
        const cookies = key ? [all[key]].flat() : [];
        return {
            ok: status >= 200 && status < 300,
            status,
            headers: { getSetCookie: () => cookies },
            text: async () => res.getContentText(),
            json: async () => JSON.parse(res.getContentText()),
        };
    };

    (globalThis as any).Buffer = {
        from: (s: string) => ({
            toString: () => Utilities.newBlob(Utilities.base64Decode(s)).getDataAsString("UTF-8"),
        }),
    };
}

function onOpen() {
  let ui = SpreadsheetApp.getUi();
  ui.createMenu('Fetching Data')
    .addItem('Fetch Data', 'append_row')
    .addToUi();
}

function onCron() {
    let now = new Date();

    // If between 4pm and 6pm, every minute
    let hour = now.getHours();
    if (hour >= 16 && hour < 18) {
        append_row();
    }
}

async function append_row() {
  let sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Data");
  if (!sheet) throw new Error("Sheet not found");
  
  let data = await get_vehicles()
  console.log(data)
  for (const row of data) {
    sheet.appendRow([new Date(), ...row])
  }
}

async function get_session(): Promise<{ cookie: string, token: string }> {
    const response = await fetch("https://myride.burlingtontransit.ca/RouteMap", { method: "GET" });
    if (!response.ok)
        throw new Error(`Failed to load page: ${response.status}`);

    const cookie = response.headers.getSetCookie()
        .map(c => c.split(";")[0])
        .join("; ");
    if (!cookie)
        throw new Error("Failed to get cookie");

    const page_text = await response.text()

    const match = page_text.match(/RouteMap\.init\(\s*routeMapOptions\s*,\s*[\w$]+\s*,\s*"([^"]+)"/);
    if (!match)
        throw new Error("Failed to find token in page");
    const token = Buffer.from(match[1], "base64").toString("utf8");

    return { cookie, token };
}

async function get_routes(cookie: string, token: string) {
    const response = await fetch("https://myride.burlingtontransit.ca/RouteMap/GetPatternPaths/", {
        "credentials": "include",
        "headers": {
            "Cookie": cookie,
            "RequestVerificationToken": token,
            "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
            "X-Requested-With": "XMLHttpRequest",
        },
        "referrer": "https://myride.burlingtontransit.ca/RouteMap",
        "body": "routeKeys%5B%5D=45aca8a6-1b2c-4329-8faa-04c3f796ae86",
        "method": "POST",
        "mode": "cors"
    });

    return await response.json()
}

// const { cookie, token } = {
//     cookie: '.MyRide.RequestVerificationToken=A7k-BxTFAPV_KCVujNipVgVPjh614j0Kwifusow0TriYJzZDtJnElD81agUS43wh40MW0qy7TEYdu2UWpnNT5Mjujxw9n24Z5xJlzKruxfY1; cookiesession1=678A3E0ECA40DFB47077C144FC714C0F',
//     token: 'GczOd1y7czDWk8iQw_rCCcwTSp8PMd_40LTkq4pNjfQBUYrLpl1SyLcrqclRRE5v4nSKB6cCejWiDWdhkYCtW3Y0jJDGIOypp166FjY6c2E1:QOlFFx_lTA00FMY39Doy5qedc5lXDrlAm89VgYkHIEEO3o-YYSFlF62nHA-vbozuSaJA0TlsCHy3FbClCTtq8AodMEGFWbES9BLG51RVYz81'
// };

async function get_vehicles(): Promise<Array<[string, number]>> {
    const { cookie, token } = await get_session();
    console.log({cookie, token})
    const data: any = await get_routes(cookie, token);

    let points: Array<[number, number]> = data[0].patternPaths[0].patternPoints.map((point: any) => [point.latitude, point.longitude])
    const direction: string = data[0].patternPaths[0].directionKey;
    const vehicles: Array<[string, number, number]> = data[0].vehiclesByDirections.filter((v: any) => v.directionKey === direction)[0].vehicles.map((v: any) => [v.key, v.location.latitude, v.location.longitude]);
    console.log(vehicles)

    // Interpolate points
    points = points.flatMap((p, i) => {
        if (i >= points.length - 1) return [p];
        const next = points[i + 1];
        const mid: [number, number] = [(p[0] + next[0]) / 2, (p[1] + next[1]) / 2];
        return [p, mid];
    });
    points = points.flatMap((p, i) => {
        if (i >= points.length - 1) return [p];
        const next = points[i + 1];
        const mid: [number, number] = [(p[0] + next[0]) / 2, (p[1] + next[1]) / 2];
        return [p, mid];
    });
    console.log(JSON.stringify(points))

    const closestPoints: Array<[string, number]> = vehicles.map(([vKey, vLat, vLng]: [string, number, number]) => {
        return [vKey, points.reduce(([minDist, minIndex]: [number, number], [pLat, pLng]: [number, number], i: number) => {
            const dLat = vLat - pLat;
            const dLng = vLng - pLng;
            const dist = Math.sqrt(dLat * dLat + dLng * dLng);
            if (dist < minDist) {
                return [dist, i];
            }
            return [minDist, minIndex];
        }, [Infinity, -1])[1]];
    });

    const distAlong: Array<[string, number]> = closestPoints.map(([key, index]: [string, number]) => {
        if (index === -1) throw new Error(`No closest point found for vehicle ${key}`);
        return [key, points.slice(0, index + 1).reduce((acc, [pLat, pLng], i) => {
            if (i === 0) return 0;
            const [prevLat, prevLng] = points[i - 1];
            const dLat = pLat - prevLat;
            const dLng = pLng - prevLng;
            return acc + Math.sqrt(dLat * dLat + dLng * dLng);
        }, 0)];
    });

    const pathLength = points.slice(1).reduce((acc, [pLat, pLng], i) => {
        const [prevLat, prevLng] = points[i];
        const dLat = pLat - prevLat;
        const dLng = pLng - prevLng;
        return acc + Math.sqrt(dLat * dLat + dLng * dLng);
    }, 0);

    const completionPercentages: Array<[string, number]> = distAlong.map(([key, d]) => [key, d / pathLength]);

    return completionPercentages;
}
get_vehicles().then(data => {
    for (const row of data) {
        console.log(`Vehicle ${row[0]} completion: ${row[1] * 100}%`);
    }
})
