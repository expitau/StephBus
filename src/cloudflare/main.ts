const URI = "https://myride.burlingtontransit.ca/RouteMap"


async function get_session(): Promise<{ cookie: string, token: string }> {
    const response = await fetch(`${URI}`, { method: "GET" });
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
    const token = atob(match[1]);

    return { cookie, token };
}

async function get_routes(cookie: string, token: string) {
    const response = await fetch(`${URI}/GetPatternPaths`, {
        "headers": {
            "Cookie": cookie,
            "RequestVerificationToken": token,
            "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
            "X-Requested-With": "XMLHttpRequest",
            "Referer": URI,
        },
        "body": "routeKeys%5B%5D=c60f0980-c818-4971-bc22-3c0fbea89db2",
        "method": "POST",
    });

    return await response.json()
}

function vehicles_to_completion(vehicles: Array<[string, number, number]>, points: Array<[number, number]>) {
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

async function get_vehicles(session?: { cookie: string, token: string }): Promise<Array<[string, number]>> {
    const { cookie, token } = session ?? await get_session();
    console.log({ cookie, token })
    const data: any = await get_routes(cookie, token);

    let pattern = data[0].patternPaths.find((p: any) => p.patternPoints[0].stop.name.includes("APPLEBY"))
    let points: Array<[number, number]> = pattern.patternPoints.map((point: any) => [point.latitude, point.longitude])

    const vehicles: Array<[string, number, number]> = data[0].vehiclesByDirections.filter((v: any) => v.directionKey === pattern.directionKey)[0].vehicles.map((v: any) => [v.key, v.location.latitude, v.location.longitude]);
    console.log(vehicles)

    return vehicles_to_completion(vehicles, points)
}

const expected = {"expected":[[78217339,0],[78217339,0.01],[78217339,0.02],[78276339,0.03],[78277339,0.04],[78336339,0.05],[78336339,0.06],[78337339,0.07],[78395472,0.08],[78397339,0.09],[78456339,0.1],[78457339,0.11],[78457339,0.12],[78517339,0.13],[78517339,0.14],[78517339,0.15],[78517339,0.16],[78518339,0.17],[78518339,0.18],[78577339,0.19],[78577339,0.2],[78637339,0.21],[78647339,0.22],[78755528,0.23],[78757339,0.24],[78757339,0.25],[78817339,0.26],[78817339,0.27],[78817339,0.28],[78817339,0.29],[78817339,0.3],[78887339,0.31],[78887339,0.32],[78937339,0.33],[78937339,0.34],[78947339,0.35],[78997339,0.36],[78999339,0.37],[78999339,0.38],[79057339,0.39],[79065339,0.4],[79065339,0.41],[79117339,0.42],[79117339,0.43],[79175534,0.44],[79177339,0.45],[79235643,0.46],[79235643,0.47],[79247339,0.48],[79247339,0.49],[79295488,0.5],[79358339,0.51],[79358339,0.52],[79427339,0.53],[79476339,0.54],[79476339,0.55],[79487339,0.56],[79487339,0.57],[79547339,0.58],[79547339,0.59],[79597339,0.6],[79657339,0.61],[79657339,0.62],[79657339,0.63],[79717339,0.64],[79717339,0.65],[79717339,0.66],[79777339,0.67],[79833339,0.68],[79838339,0.69],[79959339,0.7],[80078339,0.71],[80138339,0.72],[80138339,0.73],[80138339,0.74],[80197339,0.75],[80197339,0.76],[80253339,0.77],[80257339,0.78],[80257339,0.79],[80257339,0.8],[80257339,0.81],[80257339,0.82],[80257339,0.83],[80318339,0.84],[80318339,0.85],[80373339,0.86],[80437339,0.87],[80498339,0.88],[80557339,0.89],[80617339,0.9],[80617339,0.91],[80673339,0.92],[80679339,0.93],[80679339,0.94]],"expected_low":[[78217339,0],[78217339,0.01],[78217339,0.02],[78217339,0.03],[78275531,0.04],[78278339,0.05],[78278339,0.06],[78336339,0.07],[78336339,0.08],[78395472,0.09],[78396339,0.1],[78398339,0.11],[78456339,0.12],[78456339,0.13],[78515339,0.14],[78515339,0.15],[78515339,0.16],[78517339,0.17],[78517339,0.18],[78575579,0.19],[78576339,0.2],[78636339,0.21],[78636339,0.22],[78697339,0.23],[78698339,0.24],[78756339,0.25],[78757339,0.26],[78757339,0.27],[78757339,0.28],[78816339,0.29],[78816339,0.3],[78816339,0.31],[78873339,0.32],[78876339,0.33],[78876339,0.34],[78893339,0.35],[78893339,0.36],[78937339,0.37],[78937339,0.38],[78993339,0.39],[78997339,0.4],[78997339,0.41],[79056339,0.42],[79056339,0.43],[79118339,0.44],[79118339,0.45],[79177339,0.46],[79177339,0.47],[79177339,0.48],[79177339,0.49],[79236339,0.5],[79237339,0.51],[79237339,0.52],[79355479,0.53],[79414339,0.54],[79414339,0.55],[79418339,0.56],[79473339,0.57],[79477339,0.58],[79534339,0.59],[79534339,0.6],[79537339,0.61],[79537339,0.62],[79537339,0.63],[79653339,0.64],[79667339,0.65],[79667339,0.66],[79727339,0.67],[79727339,0.68],[79727339,0.69],[79895399,0.7],[80016339,0.71],[80035172,0.72],[80035172,0.73],[80075415,0.74],[80075415,0.75],[80135757,0.76],[80135757,0.77],[80135757,0.78],[80135757,0.79],[80135757,0.8],[80195316,0.81],[80195316,0.82],[80195316,0.83],[80195316,0.84],[80195316,0.85],[80257339,0.86],[80258339,0.87],[80317339,0.88],[80317339,0.89],[80377339,0.9],[80377339,0.91],[80435499,0.92],[80435499,0.93],[80435499,0.94]],"expected_high":[[78217339,0],[78217339,0.01],[78277339,0.02],[78277339,0.03],[78278339,0.04],[78337339,0.05],[78337339,0.06],[78395472,0.07],[78397339,0.08],[78457339,0.09],[78457339,0.1],[78457339,0.11],[78517339,0.12],[78518339,0.13],[78518339,0.14],[78518339,0.15],[78577339,0.16],[78577339,0.17],[78577339,0.18],[78637339,0.19],[78637339,0.2],[78697339,0.21],[78701339,0.22],[78759339,0.23],[78817339,0.24],[78817339,0.25],[78876339,0.26],[78876339,0.27],[78876339,0.28],[78878339,0.29],[78878339,0.3],[78937339,0.31],[78937339,0.32],[79056339,0.33],[79056339,0.34],[79056339,0.35],[79056339,0.36],[79117339,0.37],[79117339,0.38],[79117339,0.39],[79135155,0.4],[79135155,0.41],[79176339,0.42],[79178339,0.43],[79178339,0.44],[79356339,0.45],[79357339,0.46],[79357339,0.47],[79357339,0.48],[79357339,0.49],[79417339,0.5],[79477339,0.51],[79477339,0.52],[79537339,0.53],[79537339,0.54],[79537339,0.55],[79598339,0.56],[79598339,0.57],[79657339,0.58],[79657339,0.59],[79717339,0.6],[79717339,0.61],[79717339,0.62],[79717339,0.63],[79777339,0.64],[79777339,0.65],[79777339,0.66],[79838339,0.67],[79841339,0.68],[79902339,0.69],[80077339,0.7],[80137339,0.71],[80197339,0.72],[80197339,0.73],[80197339,0.74],[80258339,0.75],[80258339,0.76],[80317339,0.77],[80317339,0.78],[80317339,0.79],[80317339,0.8],[80378339,0.81],[80378339,0.82],[80378339,0.83],[80378339,0.84],[80437339,0.85],[80437339,0.86],[80557339,0.87],[80557339,0.88],[80617339,0.89],[80673339,0.9],[80677339,0.91],[80679339,0.92],[80739339,0.93],[80739339,0.94]]}
async function get_state(db: any, session?: { cookie: string, token: string }) {
    const { cookie, token } = session ?? await get_session();

    const data: any = await get_routes(cookie, token);

    let pattern = data[0].patternPaths.find((p: any) => p.patternPoints[0].stop.name.includes("APPLEBY"))
    let points: Array<[number, number]> = pattern.patternPoints.map((point: any) => [point.latitude, point.longitude])
    console.log(data[0].patternPaths)

    const vehicles: Array<[string, number, number]> = data[0].vehiclesByDirections.filter((v: any) => v.directionKey === pattern.directionKey)[0].vehicles.map((v: any) => [v.key, v.location.latitude, v.location.longitude]);
    const completions = vehicles_to_completion(vehicles, points)
    // Follow the bus furthest along that isn't done, so a new bus at the start doesn't take over
    const current_vehicle = completions.sort((a, b) => b[1] - a[1]).find(v => v[1] < 0.90)
    let actual = []
    if (current_vehicle) {
        const rows = await db.prepare("SELECT ts, completion FROM vehicles WHERE vehicle_key = ? AND ts >= ? ORDER BY ts ASC").bind(current_vehicle[0], new Date(Date.now() - 3600000).toISOString()).all();
        for (const row of rows.results.map((row: any) => [Date.parse(row.ts), row.completion])) {
            if (row[1] < 0.02) {
                actual = []
            }
            actual.push(row)
        }
        actual.push([Date.now(), current_vehicle[1]])
    }

    return {
        vehicles: vehicles,
        graph: {
            ...expected,
            actual: actual,
        },
        route: points
    }

}

async function append_row(db: any, row: [string, number]) {
    await db.prepare("INSERT INTO vehicles (ts, vehicle_key, completion) VALUES (?, ?, ?)")
        .bind(new Date().toISOString(), row[0], row[1])
        .run();
}

async function get_vehicle_history(db: any, limit?: number): Promise<Array<[string, string, number]>> {
    if (limit === undefined) limit = 100;
    const rows = await db.prepare("SELECT ts, vehicle_key, completion FROM vehicles ORDER BY ts ASC LIMIT ?").bind(limit).all();
    return rows.results.map((row: any) => [row.ts, row.vehicle_key, row.completion]);
}
export default {
    async scheduled(controller: any, env: any, ctx: any) {
        for (const row of await get_vehicles()) {
            await append_row(env.DB, row);
        }
    },
    async fetch(request: Request, env: any) {
        const url = new URL(request.url);
        const cors = {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type, Authorization",
            "Access-Control-Max-Age": "86400",
            "Vary": "Origin",
        }
        if (url.pathname === "/get_state") {
            const state = await get_state(env.DB);
            return new Response(JSON.stringify(state), {
                headers: { ...cors, "Content-Type": "application/json" },
            });
        }
        if (url.pathname === "/vehicles_history") {
            const data = await get_vehicle_history(env.DB, Number(url.searchParams.get("limit")) || 100);
            if (url.searchParams.has("csv")) {
                const csv = data.map(row => row.join(",")).join("\n");
                return new Response(csv, {
                    headers: { ...cors, "Content-Type": "text/plain" },
                });
            }
            return new Response(JSON.stringify(data), {
                headers: { ...cors, "Content-Type": "application/json" },
            });
        }
        return new Response("Not Found", { status: 404 });
    }
}
