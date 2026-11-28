import { H3CellIdCoordinate } from "./H3CellIdCoordinate"
import { HourlyDatetimeCoordinate } from "./HourlyDatetimeCoordinate"

export const NAMED_ARRAY_ERRORS = {
    DUPLICATE_LABEL: "Coordinate labels must be unique. Duplicate label: ",
    SHAPE_MISMATCH: "DataArray values do not match the coordinate sizes. Expected shape: ",
    LABEL_NOT_FOUND: "DataArray label not found in coordinate: ",
    DUPLICATE_DIM: "DataArray dimension names must be unique. Duplicate dimension: ",
    VALUE_NOT_ARRAY: "Expected an array of values but got: ",
    ALIGN_REQUIRES_HOURLY_DATETIME: "DataArray.align requires an HourlyDatetimeCoordinate called datetime.",
}


export type CoordinateLabel = string | number | Date



export interface ICoordinate<L extends CoordinateLabel = CoordinateLabel>
{
    name: string
    labels: readonly L[]
    size(): number
    index_of(label: L): number | undefined
}


export class Coordinate<L extends CoordinateLabel = CoordinateLabel> implements ICoordinate<L>
{
    name: string
    labels: readonly L[]
    private index_by_key: Map<string | number, number>

    constructor(name: string, labels: readonly L[])
    {
        this.name = name
        this.labels = Object.freeze([...labels])

        this.index_by_key = new Map()
        this.labels.forEach((label, index) =>
        {
            const key = label_key(label)
            if (this.index_by_key.has(key)) throw new Error(NAMED_ARRAY_ERRORS.DUPLICATE_LABEL + String(label))
            this.index_by_key.set(key, index)
        })
    }

    size(): number
    {
        return this.labels.length
    }

    index_of(label: L): number | undefined
    {
        return this.index_by_key.get(label_key(label))
    }
}


function label_key(label: CoordinateLabel): string | number
{
    return label instanceof Date ? label.getTime() : label
}


// Ordered list of named coordinates. List order defines the dimension order (row-major, last dimension varies fastest).
// Each entry is either a name with its labels, or an existing coordinate such as an HourlyDatetimeCoordinate which is stored as it is.
export interface ICoordinateInput<L extends CoordinateLabel = CoordinateLabel>
{
    name: string
    labels: readonly L[]
}
export type CoordinateInputList = readonly ICoordinateInput[]
export type CoordinateSet = Record<string, ICoordinate<CoordinateLabel>>

// Name-to-coordinate map keyed by literal dimension names, e.g. { day_of_week: ICoordinate }.
// Existing coordinates keep their own type, e.g. { datetime: HourlyDatetimeCoordinate }.
// Labels are not checked against the values given, so any label of the coordinate's label type is accepted.
type CoordinateSetOf<CI extends CoordinateInputList> = { [I in CI[number] as I["name"]]: I extends ICoordinate ? I : ICoordinate }

type LabelOf<C> = C extends ICoordinate<infer L extends CoordinateLabel> ? L : never

export type LabelsOf<C extends CoordinateSet> = { [D in keyof C]: LabelOf<C[D]> }
export type NestedValues<V> = V | readonly NestedValues<V>[]


export class DataArray<V, const CI extends CoordinateInputList = CoordinateInputList>
{
    readonly name: string
    readonly units: string
    readonly coords: CoordinateSetOf<CI>
    readonly dims: readonly (keyof CoordinateSetOf<CI> & string)[]
    readonly values: ArrayLike<V>
    private strides: number[]

    constructor(args: { name: string, units: string, coords: CI, values: NestedValues<V> })
    {
        this.name = args.name
        this.units = args.units
        this.coords = store_coords(args.coords) as CoordinateSetOf<CI>
        this.dims = args.coords.map(coord => coord.name) as (keyof CoordinateSetOf<CI> & string)[]
        const sizes = this.dims.map(dim => this.coord_for(dim).size())
        this.values = flatten_to_shape(args.values, sizes)

        const expected_length = sizes.reduce((product, size) => product * size, 1)
        if (this.values.length !== expected_length)
        {
            throw shape_mismatch_error(sizes, shape_of(args.values))
        }

        this.strides = strides_of(sizes)
    }

    // Labelling every dimension returns one value. Leaving any dimension out returns the matching values in row-major order.
    get(labels: LabelsOf<CoordinateSetOf<CI>>): V
    get(labels: Partial<LabelsOf<CoordinateSetOf<CI>>>): V[]
    get(labels: Partial<LabelsOf<CoordinateSetOf<CI>>>): V | V[]
    {
        const every_dim_labelled = this.dims.every(dim => labels[dim] !== undefined)
        if (every_dim_labelled) return this.value_at(labels)

        return this.flat_indices_matching(labels).map(index => this.values[index]!)
    }

    // Position of a label along one dimension, so repeated reads can use get_at_index
    index_of(dim: string, label: CoordinateLabel): number | undefined
    {
        return this.coord_for(dim).index_of(label)
    }

    // Reads by position along each dimension, in dims order, without label lookups
    get_at_index(positions: readonly number[]): V
    {
        let flat_index = 0
        positions.forEach((index, axis) => flat_index += index * this.strides[axis]!)
        return this.values[flat_index]!
    }

    // Returns a new array whose datetime dimension is aligned to start at to_start, see HourlyDatetimeCoordinate.align.
    // The values are trimmed to match the labels kept, or an exception is thrown if there are not enough labels.
    align(args: { to_start: Date, to_end_inc?: Date, from_start?: Date }): DataArray<V, CI>
    {
        let coord
        if ("datetime" in this.coords)
        {
            coord = this.coords["datetime"]
        }

        if (!(coord instanceof HourlyDatetimeCoordinate)) throw new Error(NAMED_ARRAY_ERRORS.ALIGN_REQUIRES_HOURLY_DATETIME)

        const { coord: aligned_coord, first_index } = coord.align(args)
        const coords = this.dims.map(coord_dim => coord_dim === "datetime" ? aligned_coord : this.coords[coord_dim]!)
        const sizes = this.dims.map(dim => this.coord_for(dim).size())
        const axis = this.dims.findIndex(dim => dim === "datetime")
        const values = slice_axis(this.values, sizes, axis, first_index, aligned_coord.size())
        return new DataArray<V, CI>({ name: this.name, units: this.units, coords: coords as unknown as CI, values })
    }

    private coord_for(dim: string): ICoordinate
    {
        return (this.coords as CoordinateSet)[dim]!
    }

    // Fast path for when every dimension is labelled: one index lookup per dimension and no intermediate arrays.
    private value_at(labels: Partial<LabelsOf<CoordinateSetOf<CI>>>): V
    {
        let flat_index = 0
        for (let axis = 0; axis < this.dims.length; ++axis)
        {
            const dim = this.dims[axis]!
            const label: CoordinateLabel = labels[dim]!
            const index = this.coord_for(dim).index_of(label)
            if (index === undefined) throw new Error(NAMED_ARRAY_ERRORS.LABEL_NOT_FOUND + `${dim}=${String(label)}`)

            flat_index += index * this.strides[axis]!
        }
        return this.values[flat_index]!
    }

    private flat_indices_matching(labels: Partial<LabelsOf<CoordinateSetOf<CI>>>): number[]
    {
        let flat_indices = [0]
        this.dims.forEach((dim, axis) =>
        {
            const label: CoordinateLabel | undefined = labels[dim]
            const coord = this.coord_for(dim)
            const indices = label === undefined
                ? coord.labels.map((_, index) => index)
                : [coord.index_of(label)]

            flat_indices = flat_indices.flatMap(base => indices.map(index =>
            {
                if (index === undefined) throw new Error(NAMED_ARRAY_ERRORS.LABEL_NOT_FOUND + `${dim}=${String(label)}`)
                return base + index * this.strides[axis]!
            }))
        })
        return flat_indices
    }
}


function store_coords(inputs: CoordinateInputList): CoordinateSet
{
    const stored: CoordinateSet = {}
    for (const input of inputs)
    {
        if (Object.prototype.hasOwnProperty.call(stored, input.name)) throw new Error(NAMED_ARRAY_ERRORS.DUPLICATE_DIM + input.name)
        stored[input.name] = is_coordinate(input) ? input : create_coordinate(input.name, input.labels)
    }
    return Object.freeze(stored)
}


// Dimension names with a known meaning get a coordinate which validates their labels.
// The labels are cast because those coordinates validate that they are strings.
function create_coordinate(name: string, labels: readonly CoordinateLabel[]): ICoordinate
{
    if (name === "datetime") return new HourlyDatetimeCoordinate(labels as readonly string[])
    if (name === "h3_cell_id") return new H3CellIdCoordinate(name, labels as readonly string[])
    return new Coordinate(name, labels)
}


function strides_of(sizes: number[]): number[]
{
    const strides = new Array<number>(sizes.length)
    let stride = 1
    for (let axis = sizes.length - 1; axis >= 0; --axis)
    {
        strides[axis] = stride
        stride *= sizes[axis]!
    }
    return strides
}


// Keeps count labels starting at first along the axis of row-major values.
function slice_axis<V>(values: ArrayLike<V>, sizes: readonly number[], axis: number, first: number, count: number): V[]
{
    const outer = sizes.slice(0, axis).reduce((product, size) => product * size, 1)
    const inner = sizes.slice(axis + 1).reduce((product, size) => product * size, 1)
    const axis_size = sizes[axis]!

    const sliced: V[] = []
    for (let outer_index = 0; outer_index < outer; ++outer_index)
    {
        for (let index = first; index < first + count; ++index)
        {
            for (let inner_index = 0; inner_index < inner; ++inner_index)
            {
                sliced.push(values[(outer_index * axis_size + index) * inner + inner_index]!)
            }
        }
    }
    return sliced
}


function is_coordinate(input: ICoordinateInput): input is ICoordinate
{
    const coord = input as Partial<ICoordinate>
    return typeof coord.size === "function" && typeof coord.index_of === "function"
}


// The expected and actual shapes are those of the whole input, so recursive calls pass them down unchanged.
function flatten_to_shape<V>(
    value: NestedValues<V>,
    shape: readonly number[],
    expected_shape: readonly number[] = shape,
    actual_shape: readonly number[] = shape_of(value),
): V[]
{
    if (!Array.isArray(value))
    {
        throw new Error(NAMED_ARRAY_ERRORS.VALUE_NOT_ARRAY + JSON.stringify(value))
    }

    const items = value as readonly NestedValues<V>[]
    if (items.every(item => !Array.isArray(item)))
    {
        const total = shape.reduce((product, size) => product * size, 1)
        if (items.length !== total)
        {
            throw shape_mismatch_error(expected_shape, actual_shape)
        }

        return [...(items as V[])]
    }

    if (shape.length === 0 || items.length !== shape[0])
    {
        throw shape_mismatch_error(expected_shape, actual_shape)
    }

    return value.flatMap(item => flatten_to_shape(item, shape.slice(1), expected_shape, actual_shape))
}


// Length of each level, following the first item at each level, so a ragged input reports the shape of its first row.
function shape_of<V>(value: NestedValues<V>): number[]
{
    const shape: number[] = []
    let current: unknown = value
    while (Array.isArray(current))
    {
        shape.push(current.length)
        current = current[0]
    }
    return shape
}


function shape_mismatch_error(expected: readonly number[], actual: readonly number[]): Error
{
    return new Error(NAMED_ARRAY_ERRORS.SHAPE_MISMATCH + `[${expected.join(", ")}], got shape [${actual.join(", ")}]`)
}
