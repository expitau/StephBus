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

    let points: Array<[number, number]> = data[0].patternPaths[0].patternPoints.map((point: any) => [point.latitude, point.longitude])
    const direction_key = data[0].patternPaths.find((p: any) => p.patternPoints[0].stop.name.includes("APPLEBY")).directionKey

    const vehicles: Array<[string, number, number]> = data[0].vehiclesByDirections.filter((v: any) => v.directionKey === direction_key)[0].vehicles.map((v: any) => [v.key, v.location.latitude, v.location.longitude]);
    console.log(vehicles)

    return vehicles_to_completion(vehicles, points)
}

const expected = { "expected": [[78126846, 0], [78126846, 0.01], [78183846, 0.02], [78185846, 0.03], [78186846, 0.04], [78245846, 0.05], [78245846, 0.06], [78246846, 0.07], [78247846, 0.08], [78306846, 0.09], [78315846, 0.1], [78363846, 0.11], [78366846, 0.12], [78366846, 0.13], [78424846, 0.14], [78425846, 0.15], [78425846, 0.16], [78426846, 0.17], [78426846, 0.18], [78485846, 0.19], [78486846, 0.2], [78546846, 0.21], [78546846, 0.22], [78606846, 0.23], [78607846, 0.24], [78610846, 0.25], [78666846, 0.26], [78666846, 0.27], [78666846, 0.28], [78725846, 0.29], [78725846, 0.3], [78727846, 0.31], [78782846, 0.32], [78786846, 0.33], [78846846, 0.34], [78846846, 0.35], [78846846, 0.36], [78906846, 0.37], [78906846, 0.38], [78906846, 0.39], [78965846, 0.4], [78966846, 0.41], [78969846, 0.42], [78976846, 0.43], [79028846, 0.44], [79085846, 0.45], [79087846, 0.46], [79097846, 0.47], [79145846, 0.48], [79145846, 0.49], [79146846, 0.5], [79206846, 0.51], [79206846, 0.52], [79266846, 0.53], [79325846, 0.54], [79325846, 0.55], [79328846, 0.56], [79383846, 0.57], [79386846, 0.58], [79445846, 0.59], [79448846, 0.6], [79448846, 0.61], [79449846, 0.62], [79449846, 0.63], [79509846, 0.64], [79565846, 0.65], [79565846, 0.66], [79570846, 0.67], [79625846, 0.68], [79626846, 0.69], [79687846, 0.7], [79808846, 0.71], [79810846, 0.72], [79810846, 0.73], [79810846, 0.74], [79866846, 0.75], [79866846, 0.76], [79866846, 0.77], [79869846, 0.78], [79926846, 0.79], [79926846, 0.8], [79926846, 0.81], [79926846, 0.82], [79926846, 0.83], [79928846, 0.84], [79986846, 0.85], [79986846, 0.86], [80106846, 0.87], [80107846, 0.88], [80165846, 0.89], [80227846, 0.9], [80227846, 0.91], [80227846, 0.92], [80287846, 0.93], [80287846, 0.94]], "expected_low": [[78126846, 0], [78126846, 0.01], [78126846, 0.02], [78126846, 0.03], [78185846, 0.04], [78187846, 0.05], [78187846, 0.06], [78245846, 0.07], [78245846, 0.08], [78304846, 0.09], [78306846, 0.1], [78306846, 0.11], [78308846, 0.12], [78365846, 0.13], [78366846, 0.14], [78366846, 0.15], [78366846, 0.16], [78368846, 0.17], [78370846, 0.18], [78426846, 0.19], [78482846, 0.2], [78486846, 0.21], [78487846, 0.22], [78546846, 0.23], [78547846, 0.24], [78550846, 0.25], [78606846, 0.26], [78606846, 0.27], [78606846, 0.28], [78665846, 0.29], [78665846, 0.3], [78667846, 0.31], [78725846, 0.32], [78726846, 0.33], [78785846, 0.34], [78786846, 0.35], [78786846, 0.36], [78845846, 0.37], [78845846, 0.38], [78845846, 0.39], [78847846, 0.4], [78905846, 0.41], [78905846, 0.42], [78906846, 0.43], [78966846, 0.44], [78969846, 0.45], [79026846, 0.46], [79027846, 0.47], [79082846, 0.48], [79082846, 0.49], [79086846, 0.5], [79145846, 0.51], [79145846, 0.52], [79206846, 0.53], [79209846, 0.54], [79265846, 0.55], [79266846, 0.56], [79266846, 0.57], [79326846, 0.58], [79326846, 0.59], [79327846, 0.6], [79385846, 0.61], [79386846, 0.62], [79386846, 0.63], [79446846, 0.64], [79446846, 0.65], [79446846, 0.66], [79469846, 0.67], [79504846, 0.68], [79506846, 0.69], [79506846, 0.7], [79567846, 0.71], [79626846, 0.72], [79626846, 0.73], [79626846, 0.74], [79626846, 0.75], [79626846, 0.76], [79686846, 0.77], [79686846, 0.78], [79687846, 0.79], [79687846, 0.8], [79746846, 0.81], [79746846, 0.82], [79746846, 0.83], [79746846, 0.84], [79803846, 0.85], [79806846, 0.86], [79866846, 0.87], [79925846, 0.88], [79926846, 0.89], [79987846, 0.9], [79987846, 0.91], [79989846, 0.92], [80046846, 0.93], [80047846, 0.94]], "expected_high": [[78126846, 0], [78126846, 0.01], [78186846, 0.02], [78186846, 0.03], [78187846, 0.04], [78247846, 0.05], [78247846, 0.06], [78256846, 0.07], [78306846, 0.08], [78309846, 0.09], [78366846, 0.1], [78366846, 0.11], [78424846, 0.12], [78426846, 0.13], [78426846, 0.14], [78427846, 0.15], [78427846, 0.16], [78485846, 0.17], [78486846, 0.18], [78488846, 0.19], [78546846, 0.2], [78606846, 0.21], [78606846, 0.22], [78666846, 0.23], [78668846, 0.24], [78720846, 0.25], [78726846, 0.26], [78726846, 0.27], [78726846, 0.28], [78780846, 0.29], [78780846, 0.3], [78788846, 0.31], [78846846, 0.32], [78847846, 0.33], [78905846, 0.34], [78908846, 0.35], [78908846, 0.36], [78966846, 0.37], [78966846, 0.38], [78973846, 0.39], [79027846, 0.4], [79027846, 0.41], [79082846, 0.42], [79085846, 0.43], [79090846, 0.44], [79147846, 0.45], [79207846, 0.46], [79207846, 0.47], [79207846, 0.48], [79207846, 0.49], [79266846, 0.5], [79326846, 0.51], [79326846, 0.52], [79443846, 0.53], [79446846, 0.54], [79446846, 0.55], [79505846, 0.56], [79505846, 0.57], [79564846, 0.58], [79564846, 0.59], [79565846, 0.6], [79566846, 0.61], [79566846, 0.62], [79566846, 0.63], [79626846, 0.64], [79627846, 0.65], [79627846, 0.66], [79687846, 0.67], [79747846, 0.68], [79804846, 0.69], [79869846, 0.7], [79987846, 0.71], [80047846, 0.72], [80047846, 0.73], [80047846, 0.74], [80106846, 0.75], [80106846, 0.76], [80162846, 0.77], [80166846, 0.78], [80166846, 0.79], [80166846, 0.8], [80166846, 0.81], [80166846, 0.82], [80166846, 0.83], [80227846, 0.84], [80227846, 0.85], [80282846, 0.86], [80350846, 0.87], [80405846, 0.88], [80466846, 0.89], [80470846, 0.9], [80526846, 0.91], [80529846, 0.92], [80586846, 0.93], [80588846, 0.94]] }
async function get_state(db: any, session?: { cookie: string, token: string }) {
    const { cookie, token } = session ?? await get_session();

    const data: any = await get_routes(cookie, token);

    let points: Array<[number, number]> = data[0].patternPaths[0].patternPoints.map((point: any) => [point.latitude, point.longitude])
    console.log(data[0].patternPaths)
    const direction_key = data[0].patternPaths.find((p: any) => p.patternPoints[0].stop.name.includes("APPLEBY")).directionKey

    const vehicles: Array<[string, number, number]> = data[0].vehiclesByDirections.filter((v: any) => v.directionKey === direction_key)[0].vehicles.map((v: any) => [v.key, v.location.latitude, v.location.longitude]);
    const completions = vehicles_to_completion(vehicles, points)
    const current_vehicle = completions.sort((a, b) => a[1] - b[1]).find(v => v[1] < 0.90)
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
