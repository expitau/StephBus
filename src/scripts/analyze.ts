import fs from 'fs';
import { loadFromFile } from '../utils';

const filename = './data/updates.json';

let data = loadFromFile();

let segmentSamples: Record<string, number[]> = {}
for (let [vehicleId, trips] of Object.entries(Object.groupBy(data.updates, u => u.vehicle))) {
    // console.log(`${vehicleId}:`)
    for (let [segment, updates] of Object.entries(Object.groupBy(trips, u => u.segment))) {
        // console.log(`  ${segment}: ${updates.length}`);
        if (updates.length <= 1) continue;

        for (let i = 0; i < updates.length - 1; i++) {
            let start = updates[i];
            let end = updates[i + 1];
            let timeDiff = (end.timestamp - start.timestamp) / 1000;
            let progressDiff = end.percent - start.percent;
            if (start.percent == 1 && end.percent == 1) continue;
            if (start.percent == 0 && end.percent == 0) continue;
            if (timeDiff <= 0) continue;
            let speed = progressDiff / timeDiff;
            segmentSamples[segment] ??= []
            segmentSamples[segment].push(speed);
        }
    }
}
let averageTimes = Object.fromEntries(Object.entries(segmentSamples).map(([segment, speeds]) => {
    let avgSpeed = speeds.sort()[Math.floor(speeds.length / 2)];
    return [segment, 1 / avgSpeed];
}));
console.log(averageTimes)
