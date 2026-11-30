export type StationKey = string;

export type Station = {
    key: StationKey;
    stop?: {
        name: string;
    }
    latitude: number;
    longitude: number;
}

export type Point = {
    latitude: number;
    longitude: number;
}

export type SegmentKey = string;

export type Segment = {
    key: SegmentKey;
    from: Station;
    to: Station;
    through: Point[]
}

export type VehicleKey = string;

export type Vehicle = {
    key: VehicleKey;
    latitude: number;
    longitude: number;
}

export type Update = {
    timestamp: number;
    vehicle: string;
    segment: string;
    percent: number;
}
