import type { IDatetimeRange } from "../interface"
import type { CoordinateInputList, CoordinateLabel, DataArray } from "./DataArray"
import { HourlyDatetimeCoordinate } from "./HourlyDatetimeCoordinate"


export const DATA_SET_ERRORS = {
    DATETIME_NOT_HOURLY: "DataSet requires a dimension named datetime to be an HourlyDatetimeCoordinate. It is not in array: ",
    DATETIME_NOT_ALIGNED: "DataSet requires the datetime coordinate to align with its datetime range.  You can use .align() on array: ",
    ARRAY_NOT_FOUND: "DataSet has no array named: ",
}


interface DataSetArgs
{
    datetime_range: IDatetimeRange
    arrays: readonly DataArray<unknown, CoordinateInputList>[]
}


// A set of arrays which share one datetime range. Arrays are prepared before they are added, e.g. with DataArray.shift.
// Errors with DATETIME_NOT_HOURLY when an array has a dimension named datetime which is not an HourlyDatetimeCoordinate.
// Errors with DATETIME_NOT_ALIGNED when that coordinate does not align with the datetime range.
export class DataSet
{
    readonly datetime_range: IDatetimeRange
    readonly arrays: readonly DataArray<unknown, CoordinateInputList>[]
    private readonly arrays_by_name: ReadonlyMap<string, DataArray<unknown, CoordinateInputList>>

    constructor(args: DataSetArgs)
    {
        for (const array of args.arrays)
        {
            if (!array.dims.includes("datetime")) continue

            const coord = array.coords.datetime
            if (!(coord instanceof HourlyDatetimeCoordinate))
            {
                throw new Error(DATA_SET_ERRORS.DATETIME_NOT_HOURLY + array.name)
            }
            const { aligned, message } = coord.aligns_with(args.datetime_range)
            if (!aligned)
            {
                throw new Error(DATA_SET_ERRORS.DATETIME_NOT_ALIGNED + array.name + ". " + message)
            }
        }

        this.datetime_range = args.datetime_range
        this.arrays = args.arrays
        this.arrays_by_name = new Map(args.arrays.map(array => [array.name, array] as const))
    }

    // All labels of one dimension of the named array, e.g. the h3_cell_id labels of wind_capacity_factor.
    get_labels(name: string, dim: string): readonly CoordinateLabel[]
    {
        return this.get_array(name).coords[dim]!.labels
    }

    // Values of the named array matching the given labels in row-major order.
    // Dimensions which are left out match every label, e.g. { datetime: "2018-01-01 01:00" } gives every cell at that datetime.
    get_values(name: string, labels: Partial<Record<string, CoordinateLabel>>): unknown[]
    {
        return this.get_array(name).get(labels)
    }

    private get_array(name: string): DataArray<unknown, CoordinateInputList>
    {
        const array = this.arrays_by_name.get(name)
        if (!array) throw new Error(DATA_SET_ERRORS.ARRAY_NOT_FOUND + name)
        return array
    }
}
