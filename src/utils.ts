import { Point, Segment, SegmentKey, Station, Update } from "./types";
import fs from 'fs'

const filename = 'data/updates.json';
export function loadFromFile(): { updates: Update[]; segments: Segment[] } {
    let result: { updates: Update[]; segments: Segment[] } = { updates: [], segments: [] };
    try {
        const data = fs.readFileSync(filename, 'utf-8');
        const parsedData = JSON.parse(data);
        if (parsedData) {
            result = parsedData;
            result.updates ??= []
            result.segments ??= []
        } else {
            throw new Error("No data");
        }
    } catch (e) {
        console.warn("Could not read data file, starting fresh.");
    }
    return result;
}

export function writeToFile(data: { updates: Update[]; segments: Segment[] }) {
    fs.writeFileSync(filename, JSON.stringify(data, null, 2), 'utf-8');
}

export function distBetween(a: Point, b: Point): number {
    const latDiff = a.latitude - b.latitude;
    const lonDiff = a.longitude - b.longitude;
    return Math.sqrt(latDiff * latDiff + lonDiff * lonDiff);
}

export function segmentLength(segment: Segment): number {
    let distance = 0;
    let points = [segment.from, ...segment.through, segment.to];
    for (let i = 0; i < points.length - 1; i++) {
        distance += distBetween(points[i], points[i + 1]);
    }
    return distance;
}

export function isOnSegment(point: Point, segment: Segment): boolean {
    let points = [segment.from, ...segment.through, segment.to];
    for (let i = 0; i < points.length - 1; i++) {
        const stationA = points[i];
        const stationB = points[i + 1];

        const latDiff = stationB.latitude - stationA.latitude;
        const lonDiff = stationB.longitude - stationA.longitude;
        const distToSegment = Math.abs(lonDiff * (point.latitude - stationA.latitude) - latDiff * (point.longitude - stationA.longitude)) / Math.sqrt(latDiff * latDiff + lonDiff * lonDiff);
        if (distToSegment < 0.001) {
            return true;
        }
    }
    return false;
}

export function progressOnLine(point: Point, lineStart: Point, lineEnd: Point): number | null {
    let x0 = lineStart.latitude;
    let y0 = lineStart.longitude;
    let x1 = lineEnd.latitude;
    let y1 = lineEnd.longitude;
    let x2 = point.latitude;
    let y2 = point.longitude;

    const dx = x1 - x0;
    const dy = y1 - y0;
    const lengthSquared = dx * dx + dy * dy;

    if (lengthSquared === 0) {
        return null;
    }

    const t = ((x2 - x0) * dx + (y2 - y0) * dy) / lengthSquared;

    const distanceToLine = Math.abs(dy * (x2 - x0) - dx * (y2 - y0)) / Math.sqrt(lengthSquared);

    if (distanceToLine > 0.0001) {
        return null;
    }

    return Math.min(Math.max(t, 0), 1);
}

export function progressOnSegment(point: Point, segment: Segment): number | null {
    let points = [segment.from, ...segment.through, segment.to];
    let reachedCurrent = false;
    let totalDistance = 0
    for (let i = 0; i < points.length - 1; i++) {
        const thisDistance = distBetween(points[i], points[i + 1]);
        const progress = progressOnLine(point, points[i], points[i + 1]);
        if (progress === null) {
            if (!reachedCurrent) {
                totalDistance += thisDistance;
            } else {
                break;
            }
        } else {
            totalDistance += thisDistance * progress;
            reachedCurrent = true;
        }
    }
    if (reachedCurrent) {
        return totalDistance / segmentLength(segment);
    }
    return null;
}

export function stationsToSegments(stations: Station[]): Segment[] {
    const segments: Segment[] = []
    let currentStation: Station | null = null
    let currentPoints: Point[] = []
    for (let i = 1; i < stations.length; i++) {
        const stationA = stations[i - 1];
        const stationB = stations[i];

        if (currentStation === null && stationA.stop) {
            currentStation = stationA;
        }

        if (stationB.stop) {
            segments.push({
                key: `${currentStation.key}-${stationB.key}` as SegmentKey,
                from: currentStation,
                to: stations[i],
                through: currentPoints
            });
            currentStation = stationB;
            currentPoints = []
        } else {
            currentPoints.push(stationB as Point)
        }
    }
    return segments;
}
