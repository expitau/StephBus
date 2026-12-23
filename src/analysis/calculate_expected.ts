import { readFileSync } from 'fs'

const content = readFileSync('src/analysis/history.csv', 'utf-8')

const lines = content.split('\n').filter(line => line.trim() !== '')
const data: [number, string, number][] = lines.map(line => line.split(',')).map(([timestamp, id, value]) => [Date.parse(timestamp), id.trim(), parseFloat(value)])

let all_trips = []

const in_progress: Map<string, [number, number][]> = new Map()
for (const row of data) {
    if (!in_progress.has(row[1])) {
        in_progress.set(row[1], [[row[0], row[2]]])
    } else {
        const last = in_progress.get(row[1])!
        // If the last entry is more than 10 minutes ago, start a new trip
        if (row[0] - last[last.length - 1][0] > 600_000) {
            all_trips.push(last)
            in_progress.set(row[1], [[row[0], row[2]]])
            continue
        }
        // If the last entry is at least 0.2 less than the current value, start a new trip
        if (row[2] < last[last.length - 1][1] - 0.2) {
            all_trips.push(last)
            in_progress.set(row[1], [[row[0], row[2]]])
            continue
        }
        in_progress.get(row[1])!.push([row[0], row[2]])
    }
}

for (const [id, trip] of in_progress) {
    all_trips.push(trip)
}

// Keep only completed trips
let trips = all_trips.filter(trip => trip[trip.length - 1][1] > 0.95 && trip[0][1] < 0.05)
// Keep only trips that contain a value between 0.7 and 0.75 at a time greater than 5:00 and less than 5:30
trips = trips.filter(trip =>
    trip.some(([timestamp, value]) => {
        let time = timestamp % 86_400_000
        return value >= 0.7 && value <= 0.75 && time > 22 * 3_600_000 && time < 22.5 * 3_600_000
    })
)
// Reindex to first timestamp
trips = trips.map(trip => {
    const first_idx = trip.findIndex(([timestamp, value]) => value > 0.01)
    if (first_idx === -1) return trip
    const start = trip[first_idx][0]
    return trip.map(([timestamp, value]) => [timestamp - start, value] as [number, number]).filter(([timestamp, value]) => timestamp >= 0)
})

const low_trip = []
const average_trip = []
const high_trip = []

for (let i = 0; i < 95; i += 1) {
    const times = trips.map(trip => trip.find(([timestamp, value]) => value >= i / 100)?.[0] ?? 0).sort((a, b) => a - b)
    low_trip.push(times[Math.floor(times.length * 0.25)])
    high_trip.push(times[Math.floor(times.length * 0.75)])
    average_trip.push(times[Math.floor(times.length * 0.5)])
}

console.log(trips.length)
console.log(JSON.stringify(average_trip.map((dt, i) => [Math.floor(dt), i * 0.01])))

// Keep only trips that contain a value between 0.7 and 0.75 at a time greater than 5:00 and less than 5:30
trips = all_trips.filter(trip =>
    trip.some(([timestamp, value]) => {
        let time = timestamp % 86_400_000
        return value >= 0.7 && value <= 0.75 && time > 22 * 3_600_000 && time < 22.5 * 3_600_000
    })
)

const average_departure = trips.reduce((sum, trip) => {
    return sum + trip[0][0] % 86_400_000
}, 0) / trips.length

console.log(trips.length)
console.log(Math.floor(average_departure))

console.log(JSON.stringify({
    expected: average_trip.map((dt, i) => [Math.floor(dt + average_departure), i / 100]),
    expected_low: low_trip.map((dt, i) => [Math.floor(dt + average_departure), i / 100]),
    expected_high: high_trip.map((dt, i) => [Math.floor(dt + average_departure), i / 100])
}))
