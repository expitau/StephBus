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
    const token = atob(match[1]);

    return { cookie, token };
}

async function get_routes(cookie: string, token: string) {
    const response = await fetch("https://myride.burlingtontransit.ca/RouteMap/GetPatternPaths/", {
        "headers": {
            "Cookie": cookie,
            "RequestVerificationToken": token,
            "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
            "X-Requested-With": "XMLHttpRequest",
            "Referer": "https://myride.burlingtontransit.ca/RouteMap",
        },
        "body": "routeKeys%5B%5D=45aca8a6-1b2c-4329-8faa-04c3f796ae86",
        "method": "POST",
    });

    return await response.json()
}

async function get_vehicles(): Promise<Array<[string, number]>> {
    const { cookie, token } = await get_session();
    console.log({ cookie, token })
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

async function append_row(db: any, row: [string, number]) {
    await db.prepare("INSERT INTO vehicles (ts, vehicle_key, completion) VALUES (?, ?, ?)")
        .bind(new Date().toISOString(), row[0], row[1])
        .run();
}

async function get_vehicle_history(db: any, limit?: number): Promise<Array<[string, string, number]>> {
    if (limit === undefined) limit = 100;
    const rows = await db.prepare("SELECT ts, vehicle_key, completion FROM vehicles ORDER BY ts DESC LIMIT ?").bind(limit).all();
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
        if (url.pathname === "/vehicles") {
            const data = await get_vehicles();
            return new Response(JSON.stringify(data), {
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
