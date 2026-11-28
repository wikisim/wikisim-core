import type { IDatetimeRange } from "../interface"
import type { ICoordinate } from "./DataArray"


export const HOURLY_DATETIME_COORDINATE_ERRORS = {
    NO_LABELS: "HourlyDatetimeCoordinate requires at least one label.",
    INVALID_LABEL: "HourlyDatetimeCoordinate labels must be valid UTC datetimes formatted as YYYY-MM-DD HH:MM. Invalid label: ",
    TIME_STEP_MISMATCH: "HourlyDatetimeCoordinate labels must be one hour apart. Not one hour between: ",
    SHIFT_NOT_WHOLE_HOURS: "HourlyDatetimeCoordinate shift requires a whole number of hours but got: ",
    TO_END_INC_NOT_WHOLE_HOURS: "HourlyDatetimeCoordinate to_end_inc must be a whole number of hours after to_start but got: ",
    TO_END_INC_BEFORE_TO_START: "HourlyDatetimeCoordinate to_end_inc must not be before to_start: ",
    FROM_START_NOT_IN_LABELS: "HourlyDatetimeCoordinate from_start must be one of the labels but got: ",
    NOT_ENOUGH_LABELS: "HourlyDatetimeCoordinate does not have enough labels for the aligned range. Hours needed: ",
    UNIMPLEMENTED_REPEAT_EVERY: "HourlyDatetimeCoordinate can only be compared with a DatetimeRange which repeats every hour but got: ",
}


const HOUR_MS = 1000 * 60 * 60
const LABEL_PATTERN = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/


// A coordinate whose labels are UTC datetimes formatted as YYYY-MM-DD HH:MM and exactly one hour apart.
// The labels are validated on construction and can not be changed afterwards, so every instance is valid.
export class HourlyDatetimeCoordinate implements ICoordinate<string>
{
    readonly name = "datetime"
    #labels: readonly string[]
    #start_ms: number
    #index_by_label: Map<string, number>
    #aligned_by_hours = 0

    constructor(labels: readonly string[])
    {
        if (labels.length === 0) throw new Error(HOURLY_DATETIME_COORDINATE_ERRORS.NO_LABELS)

        const times = labels.map(label =>
        {
            const ms = parse_label_ms(label)
            if (ms === undefined) throw new Error(HOURLY_DATETIME_COORDINATE_ERRORS.INVALID_LABEL + String(label))
            return ms
        })

        for (let index = 1; index < times.length; index++)
        {
            if (times[index]! - times[index - 1]! !== HOUR_MS)
            {
                throw new Error(HOURLY_DATETIME_COORDINATE_ERRORS.TIME_STEP_MISMATCH + `${labels[index - 1]!} and ${labels[index]!}`)
            }
        }

        this.#labels = Object.freeze([...labels])
        this.#start_ms = times[0]!
        this.#index_by_label = new Map(this.#labels.map((label, index): [string, number] => [label, index]))
    }

    get labels(): readonly string[]
    {
        return this.#labels
    }

    get start(): Date
    {
        return new Date(this.#start_ms)
    }

    // Inclusive, i.e. the datetime of the last label. Matches DatetimeRange.end_inc.
    get end_inc(): Date
    {
        return new Date(this.#start_ms + (this.#labels.length - 1) * HOUR_MS)
    }

    // The time step between labels, named to match DatetimeRange.repeat_every.
    get repeat_every(): "hour"
    {
        return "hour"
    }

    // Total hours this coordinate has been moved from the labels it was first created with.
    get aligned_by_hours(): number
    {
        return this.#aligned_by_hours
    }

    size(): number
    {
        return this.#labels.length
    }

    // Labels are unique and exactly one hour apart, so an exact lookup in the map gives the index.
    // Labels not in the coordinate, including other formats of the same datetime, give undefined.
    index_of(label: string): number | undefined
    {
        return this.#index_by_label.get(label)
    }

    // Aligned when this coordinate has the same start and end_inc as the datetime range.
    // The message says which of start and end_inc differ, with the expected (datetime range) and actual (this coordinate) values.
    // Errors with UNIMPLEMENTED_REPEAT_EVERY when the datetime range does not repeat every hour.
    aligns_with(datetime_range: IDatetimeRange): { aligned: boolean, message?: string }
    {
        if (datetime_range.repeat_every !== "hour")
        {
            throw new Error(HOURLY_DATETIME_COORDINATE_ERRORS.UNIMPLEMENTED_REPEAT_EVERY + String(datetime_range.repeat_every))
        }

        const start_aligned = datetime_range.start.getTime() === this.#start_ms
        const end_inc_aligned = datetime_range.end_inc.getTime() === this.end_inc.getTime()
        const aligned = start_aligned && end_inc_aligned

        if (aligned) return { aligned }

        const problems: string[] = []
        if (!start_aligned)
        {
            problems.push(`start is ${format_date(this.start)} but should be ${format_date(datetime_range.start)}`)
        }
        if (!end_inc_aligned)
        {
            problems.push(`end_inc is ${format_date(this.end_inc)} but should be ${format_date(datetime_range.end_inc)}`)
        }

        return { aligned, message: `Datetime coordinate does not align with datetime range: ${problems.join("; ")}` }
    }

    // Returns a new coordinate whose first label is to_start, with the labels from from_start onwards moved by the same number of hours.
    // from_start defaults to the first label. With to_end_inc the labels are trimmed to end there, or error when there are not enough.
    // first_index is the index in this coordinate of the first label kept, so the values can be trimmed to match.
    align(args: { to_start: Date, to_end_inc?: Date, from_start?: Date }): { coord: HourlyDatetimeCoordinate, first_index: number }
    {
        const { to_start, to_end_inc, from_start } = args

        const from_ms = from_start === undefined ? this.#start_ms : from_start.getTime()
        const first_index = (from_ms - this.#start_ms) / HOUR_MS
        if (!Number.isInteger(first_index) || first_index < 0 || first_index >= this.size())
        {
            throw new Error(HOURLY_DATETIME_COORDINATE_ERRORS.FROM_START_NOT_IN_LABELS + String(from_start))
        }

        const to_ms = to_start.getTime()
        const shift_hours = (to_ms - from_ms) / HOUR_MS
        if (!Number.isInteger(shift_hours)) throw new Error(HOURLY_DATETIME_COORDINATE_ERRORS.SHIFT_NOT_WHOLE_HOURS + String(shift_hours))

        const available_hours = this.size() - first_index
        let hours_needed = available_hours
        if (to_end_inc !== undefined)
        {
            const span_hours = (to_end_inc.getTime() - to_ms) / HOUR_MS
            if (!Number.isInteger(span_hours))
            {
                throw new Error(HOURLY_DATETIME_COORDINATE_ERRORS.TO_END_INC_NOT_WHOLE_HOURS + String(span_hours))
            }
            if (span_hours < 0) throw new Error(HOURLY_DATETIME_COORDINATE_ERRORS.TO_END_INC_BEFORE_TO_START + to_end_inc.toISOString())

            // The end is inclusive, so the range has one more hour than the span between its ends.
            hours_needed = span_hours + 1
            if (hours_needed > available_hours)
            {
                throw new Error(HOURLY_DATETIME_COORDINATE_ERRORS.NOT_ENOUGH_LABELS + `${hours_needed}, available: ${available_hours}`)
            }
        }

        const labels = Array.from({ length: hours_needed }, (_, index) => format_label(to_ms + index * HOUR_MS))
        const aligned = new HourlyDatetimeCoordinate(labels)
        aligned.#aligned_by_hours = this.#aligned_by_hours + shift_hours
        return { coord: aligned, first_index }
    }
}


function parse_label_ms(label: unknown): number | undefined
{
    if (typeof label !== "string" || !LABEL_PATTERN.test(label)) return undefined

    const ms = new Date(`${label.replace(" ", "T")}:00Z`).getTime()
    if (Number.isNaN(ms)) return undefined

    // Date parsing can roll impossible datetimes over, e.g. 2020-02-30 becomes 2020-03-01.
    return format_label(ms) === label ? ms : undefined
}


function format_label(ms: number): string
{
    return new Date(ms).toISOString().slice(0, 16).replace("T", " ")
}


// toISOString throws for an invalid Date, so fall back to its string form for messages.
function format_date(date: Date): string
{
    return Number.isNaN(date.getTime()) ? String(date) : date.toISOString()
}
