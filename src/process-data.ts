import { Segment, Station, Update, Vehicle } from './types';
import { loadFromFile, progressOnSegment, writeToFile } from './utils';

export async function processData(vehicles: Vehicle[], segments: Segment[]) {
    console.log("Processing data...")
    let now = Date.now()
    let newUpdates: Update[] = []

    for (let vehicle of vehicles) {
        for (let segment of segments) {
            let segmentProgress = progressOnSegment(vehicle, segment);
            if (segmentProgress !== null) {
                newUpdates.push({
                    timestamp: now,
                    vehicle: vehicle.key,
                    segment: segment.key,
                    percent: segmentProgress
                });
            }
        }
    }

    const existingData = loadFromFile();
    writeToFile({
        ...existingData,
        updates: [...existingData.updates, ...newUpdates],
    });
}

export async function getCurrentVehicleData(vehicles: Vehicle[], segments: Segment[]) {
    return {};
}
//     const data = loadFromFile();

//     let segmentSamples: Record<string, number[]> = {}
//     for (let segmentKey of Object.keys(data.segments)) {
//         segmentSamples[segmentKey] = []
//     }
//     for (let [vehicleId, trips] of Object.entries(Object.groupBy(data.updates, u => u.vehicle))) {
//         for (let [segment, updates] of Object.entries(Object.groupBy(trips, u => u.segment))) {

//             if (updates.length <= 1) continue;

//             for (let i = 0; i < updates.length - 1; i++) {
//                 let start = updates[i];
//                 let end = updates[i + 1];
//                 let timeDiff = (end.timestamp - start.timestamp) / 1000;
//                 let progressDiff = end.percent - start.percent;
//                 if (start.percent == 1 && end.percent == 1) continue;
//                 if (start.percent == 0 && end.percent == 0) continue;
//                 if (timeDiff <= 0) continue;
//                 let speed = progressDiff / timeDiff;
//                 segmentSamples[segment].push(speed);
//             }
//         }
//     }
//     let segmentsWithDistanceAndSpeed = Object.entries(segmentSamples).map(([segment, speeds]) => {
//         if (speeds.length === 0) {
//             return {
//                 id: segment,
//                 distance: data.segments[segment].distance,
//                 name: data.segments[segment].station,
//                 speed: NaN,
//                 speedSamples: 0
//             };
//         }
//         let avgSpeed = speeds.sort()[Math.floor(speeds.length / 2)];
//         return {
//             id: segment,
//             distance: data.segments[segment].distance,
//             name: data.segments[segment].station,
//             speed: avgSpeed,
//             speedSamples: speeds.length
//         };
//     });

//     let collectedSegments = [];
//     let startStation = null
//     for (let i = 1; i < segments.length; i++) {
//         const stationA = segments[i - 1];
//         const stationB = segments[i];
        
//         if (startStation === null && stationA.stop) {
//             startStation = stationA.key;
//         }
//         if (stationB.stop) {
//             collectedSegments.push(`${startStation}-${stationB.key}`);
//             startStation = stationB.key;
//         }
//     }

//     return {
//         vehicles: vehicles.map(vehicle => {
//             const vehicleUpdates = data.updates.filter(update => update.vehicle === vehicle.key).sort((a, b) => b.timestamp - a.timestamp);
//             const currentSegment = vehicleUpdates[0];
//             let percents = []
//             let reachedCurrent = false;
//             for (let i = 0; i < collectedSegments.length; i++) {
//                 if (collectedSegments[i] === currentSegment.segment) {
//                     reachedCurrent = true;
//                     percents.push({
//                         id: collectedSegments[i],
//                         percent: currentSegment.percent
//                     })
//                 } else {
//                     percents.push({
//                         id: collectedSegments[i].key,
//                         percent: reachedCurrent ? 0 : 1
//                     })
//                 }
//             }
//             return {
//                 key: vehicle.key,
//                 direction: vehicle.direction,
//                 segments: percents
//             }
//         }),
//         segments: segmentsWithDistanceAndSpeed
//     }
// }
