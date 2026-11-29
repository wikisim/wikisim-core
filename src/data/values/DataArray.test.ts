import { expect } from "chai"

import { Coordinate, DataArray } from "./DataArray"
import { H3_CELL_ID_COORDINATE_ERRORS, H3CellIdCoordinate } from "./H3CellIdCoordinate"
import { HOURLY_DATETIME_COORDINATE_ERRORS, HourlyDatetimeCoordinate } from "./HourlyDatetimeCoordinate"


describe("Coordinate", () =>
{
    it("should create a Coordinate with correct labels", () =>
    {
        const coord = new Coordinate("day_of_week", ["Mon", "Tue"])
        expect(coord.labels).deep.equal(["Mon", "Tue"])
    })
})


describe("DataArray", () =>
{
    it("should create a DataArray with correct shape and coordinates", () =>
    {
        const array = new DataArray({
            name: "price",
            units: "£",
            coords: [{ name: "day_of_week", labels: ["Mon", "Tue"] }],
            values: [1, 2]
        })
        expect(array.name).equal("price")
        expect(array.units).equal("£")
        expect(array.values).deep.equal([1, 2])
        expect(Object.keys(array.coords)).deep.equal(["day_of_week"])
        expect(array.coords["day_of_week"].labels).deep.equal(["Mon", "Tue"])
    })

    it("should instantiate with multiple coordinates", () =>
    {
        const array = new DataArray({
            name: "price",
            units: "£",
            coords: [{ name: "day_of_week", labels: ["Mon", "Tue"] }, { name: "location", labels: ["London", "Paris"] }],
            values: [1, 2, 3, 4]
        })
        expect(array.dims).deep.equal(["day_of_week", "location"])
        expect(array.coords["day_of_week"].labels).deep.equal(["Mon", "Tue"])
        expect(array.coords["location"].labels).deep.equal(["London", "Paris"])
        expect(array.values).deep.equal([1, 2, 3, 4])
    })

    it("should instantiate nested values", () =>
    {
        const array = new DataArray({
            name: "price",
            units: "£",
            coords: [{ name: "day_of_week", labels: ["Mon", "Tue"] }, { name: "location", labels: ["London", "Paris", "Berlin"] }],
            values: [[1, 2, 3], [4, 5, 6]]
        })
        expect(array.dims).deep.equal(["day_of_week", "location"])
        expect(array.coords["day_of_week"].labels).deep.equal(["Mon", "Tue"])
        expect(array.coords["location"].labels).deep.equal(["London", "Paris", "Berlin"])
        expect(array.values).deep.equal([1, 2, 3, 4, 5, 6])
        expect(array.get({ day_of_week: "Mon", location: "London" })).equal(1)
        expect(array.get({ day_of_week: "Tue", location: "Paris" })).equal(5)
        expect(array.get({ day_of_week: "Tue" })).deep.equal([4, 5, 6])
        expect(array.get({ location: "London" })).deep.equal([1, 4])
    })

    it("should error on duplicate coordinate names", () =>
    {
        expect(() => new DataArray({
            name: "price",
            units: "£",
            coords: [{ name: "day_of_week", labels: ["Mon", "Tue"] }, { name: "day_of_week", labels: ["Wed", "Thu"] }],
            values: [1, 2, 3, 4]
        })).throw("DataArray dimension names must be unique. Duplicate dimension: day_of_week")
    })

    it("should report the expected and actual shape when a flat list of values has the wrong length", () =>
    {
        expect(() => new DataArray({
            name: "price",
            units: "£",
            coords: [{ name: "day_of_week", labels: ["Mon", "Tue"] }, { name: "location", labels: ["London", "Paris"] }],
            values: [1, 2, 3]
        })).throw("DataArray values do not match the coordinate sizes. Expected shape: [2, 2], got shape [3]")
    })

    it("should report the expected and actual shape when nested values have the wrong number of rows", () =>
    {
        expect(() => new DataArray({
            name: "price",
            units: "£",
            coords: [{ name: "day_of_week", labels: ["Mon", "Tue"] }, { name: "location", labels: ["London", "Paris"] }],
            values: [[1, 2], [3, 4], [5, 6]]
        })).throw("DataArray values do not match the coordinate sizes. Expected shape: [2, 2], got shape [3, 2]")
    })

    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore
    function _type_assertions()
    {
        const array = new DataArray({
            name: "days of week",
            units: "",
            coords: [{ name: "day_of_week", labels: ["Mon", "Tue"] }],
            values: [1, 2]
        })

        // None of these should have compile time errors
        array.get({ day_of_week: "Wednesday" })
        array.get({ day_of_week: "something else" })
        // @ts-expect-error should cause a type error when the coordinate name is not supported
        array.get({ something_else: "something else" })
    }

    describe("with an HourlyDatetimeCoordinate", () =>
    {
        const HOUR_MS = 1000 * 60 * 60

        const wind_capacity_factor = new DataArray({
            name: "wind_capacity_factor",
            units: "%",
            coords: [
                new HourlyDatetimeCoordinate(["2020-04-04 00:00", "2020-04-04 01:00"]),
                { name: "h3_cell_id", labels: ["810e7f", "812a7f", "813bbf", "814cff"] },
            ],
            values: [[30, 31, 32, 33], [40, 41, 42, 43]]
        })

        it("should store the coordinate as it is and get values by its labels", () =>
        {
            expect(wind_capacity_factor.dims).deep.equal(["datetime", "h3_cell_id"])
            expect(wind_capacity_factor.coords.datetime).instanceOf(HourlyDatetimeCoordinate)
            expect(wind_capacity_factor.get({ datetime: "2020-04-04 01:00", h3_cell_id: "812a7f" })).equal(41)
            expect(wind_capacity_factor.get({ datetime: "2020-04-04 00:00" })).deep.equal([30, 31, 32, 33])
        })

        it("should get values by their positions and find the position of a label", () =>
        {
            expect(wind_capacity_factor.index_of("h3_cell_id", "813bbf")).equal(2)
            expect(wind_capacity_factor.index_of("h3_cell_id", "unknown")).equal(undefined)
            expect(wind_capacity_factor.get_at_index([1, 2])).equal(42)
        })

        it("should shift every datetime label by the same number of hours", () =>
        {
            const offset_hours = (Date.UTC(2018, 0, 1) - wind_capacity_factor.coords.datetime.start.getTime()) / HOUR_MS
            const aligned = wind_capacity_factor.align({ to_start: new Date("2018-01-01T00:00:00Z") })

            expect(aligned.coords.datetime).instanceOf(HourlyDatetimeCoordinate)
            expect(aligned.coords.datetime.labels).deep.equal(["2018-01-01 00:00", "2018-01-01 01:00"])
            expect(aligned.coords.datetime.aligned_by_hours).equal(offset_hours)
            expect(aligned.coords.h3_cell_id.labels).deep.equal(["810e7f", "812a7f", "813bbf", "814cff"])
            expect(aligned.get({ datetime: "2018-01-01 00:00" })).deep.equal([30, 31, 32, 33])
            expect(aligned.get({ datetime: "2018-01-01 01:00", h3_cell_id: "814cff" })).equal(43)
            expect(() => aligned.get({ datetime: "2020-04-04 00:00" })).throw("DataArray label not found in coordinate: datetime=2020-04-04 00:00")
        })

        it("should not change the array that shift was called on", () =>
        {
            wind_capacity_factor.align({ to_start: new Date("2020-04-05T00:00:00Z") })

            expect(wind_capacity_factor.coords.datetime.labels).deep.equal(["2020-04-04 00:00", "2020-04-04 01:00"])
            expect(wind_capacity_factor.get({ datetime: "2020-04-04 00:00" })).deep.equal([30, 31, 32, 33])
        })

        it("should trim the values to to_end_inc", () =>
        {
            const aligned = wind_capacity_factor.align({
                to_start: new Date("2018-01-01T00:00:00Z"),
                to_end_inc: new Date("2018-01-01T00:00:00Z"),
            })

            expect(aligned.coords.datetime.labels).deep.equal(["2018-01-01 00:00"])
            expect(aligned.values).deep.equal([30, 31, 32, 33])
        })

        it("should start the values from from_start when the datetime dimension is not the first", () =>
        {
            const cell_then_datetime = new DataArray({
                name: "solar_capacity_factor",
                units: "%",
                coords: [
                    { name: "h3_cell_id", labels: ["810e7f", "812a7f"] },
                    new HourlyDatetimeCoordinate(["2020-04-04 00:00", "2020-04-04 01:00", "2020-04-04 02:00"]),
                ],
                values: [[1, 2, 3], [4, 5, 6]]
            })

            const aligned = cell_then_datetime.align({
                from_start: new Date("2020-04-04T01:00:00Z"),
                to_start: new Date("2018-01-01T00:00:00Z"),
                to_end_inc: new Date("2018-01-01T01:00:00Z"),
            })

            expect(aligned.coords.datetime.labels).deep.equal(["2018-01-01 00:00", "2018-01-01 01:00"])
            expect(aligned.values).deep.equal([2, 3, 5, 6])
            expect(aligned.get({ h3_cell_id: "812a7f", datetime: "2018-01-01 01:00" })).equal(6)
        })

        it("should error when shifting a dimension which is not an HourlyDatetimeCoordinate", () =>
        {
            const fruit_count = new DataArray({
                name: "fruit count",
                units: "",
                coords: [
                    { name: "count", labels: ["orange", "apple"] },
                ],
                values: [1, 2]
            })
            expect(
                () => fruit_count.align({ to_start: new Date("2020-01-01T00:00:00Z") }))
                .throw("DataArray.align requires an HourlyDatetimeCoordinate called datetime.")
        })
    })

    describe("with labels for a dimension named datetime", () =>
    {
        it("should convert the labels to an HourlyDatetimeCoordinate", () =>
        {
            const demand = new DataArray({
                name: "demand",
                units: "GW",
                coords: [{ name: "datetime", labels: ["2018-01-01 00:00", "2018-01-01 01:00"] }],
                values: [50, 40]
            })

            expect(demand.coords.datetime).instanceOf(HourlyDatetimeCoordinate)
            expect(demand.get({ datetime: "2018-01-01 01:00" })).equal(40)
            expect(demand.align({ to_start: new Date("2018-01-02T00:00:00Z") }).coords.datetime.labels).deep.equal(["2018-01-02 00:00", "2018-01-02 01:00"])
        })

        it("should error when the labels are not valid hourly datetimes", () =>
        {
            expect(() => new DataArray({
                name: "demand",
                units: "GW",
                coords: [{ name: "datetime", labels: ["2018-01-01 00:00", "2018-01-01 00:30"] }],
                values: [50, 40]
            })).throw(HOURLY_DATETIME_COORDINATE_ERRORS.TIME_STEP_MISMATCH + "2018-01-01 00:00 and 2018-01-01 00:30")
        })
    })

    describe("with labels for a dimension named h3_cell_id", () =>
    {
        it("should convert the labels to an H3CellIdCoordinate", () =>
        {
            const demand = new DataArray({
                name: "demand",
                units: "GW",
                coords: [{ name: "h3_cell_id", labels: ["810e7f", "812a7f"] }],
                values: [50, 40]
            })

            expect(demand.coords.h3_cell_id).instanceOf(H3CellIdCoordinate)
            expect(demand.get({ h3_cell_id: "812a7f" })).equal(40)
        })

        it("should error when the labels are not in alphabetical order", () =>
        {
            expect(() => new DataArray({
                name: "demand",
                units: "GW",
                coords: [{ name: "h3_cell_id", labels: ["812a7f", "810e7f"] }],
                values: [50, 40]
            })).throw(H3_CELL_ID_COORDINATE_ERRORS.NOT_SORTED + "812a7f and 810e7f")
        })
    })

    describe("with 1,000,000 elements", () =>
    {
        const HOUR_MS = 1000 * 60 * 60
        const NUMBER_OF_DATE_TIMES = 1000
        const NUMBER_OF_H3_CELL_IDS = 1000
        // Generous budget for 1,000,000 lookups, so the test only fails on a large regression
        // Note that using direct indices is probably x4 faster as the code that
        // used that to calculate capacity_factor in commit 14be611 completes in 50 ms
        // vs ~85 ms for this test, and it is doing other calculations
        let TIME_BUDGET_MS = 100
        // When on github, increase the time budget to account for slower CI runners
        if (process.env.CI) TIME_BUDGET_MS = 300

        it("should get every value by its labels within the time budget", () =>
        {
            const date_times = Array.from({ length: NUMBER_OF_DATE_TIMES }, (_, hour) =>
                new Date(Date.UTC(2020, 0, 1) + hour * HOUR_MS).toISOString().slice(0, 16).replace("T", " "))
            const h3_cell_ids = Array.from({ length: NUMBER_OF_H3_CELL_IDS }, (_, index) => `h3_${String(index).padStart(3, "0")}`)
            const values = Array.from({ length: NUMBER_OF_DATE_TIMES * NUMBER_OF_H3_CELL_IDS }, (_, index) => index)
            const array = new DataArray({
                name: "wind_capacity_factor",
                units: "%",
                coords: [{ name: "datetime", labels: date_times }, { name: "h3_cell_id", labels: h3_cell_ids }],
                values,
            })

            const start_ms = performance.now()
            for (let date_time_index = 0; date_time_index < NUMBER_OF_DATE_TIMES; ++date_time_index)
            {
                for (let h3_cell_id_index = 0; h3_cell_id_index < NUMBER_OF_H3_CELL_IDS; ++h3_cell_id_index)
                {
                    array.get({ datetime: date_times[date_time_index]!, h3_cell_id: h3_cell_ids[h3_cell_id_index]! })
                }
            }
            const elapsed_ms = performance.now() - start_ms

            console.log(`DataArray.get for ${NUMBER_OF_DATE_TIMES * NUMBER_OF_H3_CELL_IDS} elements took ${elapsed_ms.toFixed(2)} ms`)
            expect(elapsed_ms).lessThan(TIME_BUDGET_MS)
        })
    })
})
