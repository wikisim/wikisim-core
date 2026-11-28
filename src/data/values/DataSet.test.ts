import { expect } from "chai"

import { Coordinate, DataArray } from "./DataArray"
import { DATA_SET_ERRORS, DataSet } from "./DataSet"
import { DatetimeRange } from "./DatetimeRange"
import { HourlyDatetimeCoordinate } from "./HourlyDatetimeCoordinate"


describe("DataSet", () =>
{
    // Has the hours 2018-01-01 00:00 and 2018-01-01 01:00 as the
    // DatetimeRange.end_inc is inclusive.
    const datetime_range = new DatetimeRange({
        start: new Date("2018-01-01T00:00:00Z"),
        end_inc: new Date("2018-01-01T01:00:00Z"),
        repeat_every: "hour",
    })

    const demand = new DataArray({
        name: "demand",
        units: "GW",
        coords: [new HourlyDatetimeCoordinate(["2018-01-01 00:00", "2018-01-01 01:00"])],
        values: [50, 40]
    })

    const wind_capacity_factor = new DataArray({
        name: "wind_capacity_factor",
        units: "%",
        coords: [
            new HourlyDatetimeCoordinate(["2020-04-04 00:00", "2020-04-04 01:00"]),
            { name: "h3_cell_id", labels: ["810e7f", "812a7f", "813bbf", "814cff"] },
        ],
        values: [[30, 31, 32, 33], [40, 41, 42, 43]]
    })

    const aligned_wind_capacity_factor = wind_capacity_factor.align({ to_start: datetime_range.start })


    it("should accept arrays whose datetime coordinate aligns with the datetime range", () =>
    {
        expect(() => new DataSet({ datetime_range, arrays: [demand, aligned_wind_capacity_factor] })).not.throw()
    })


    it("should error when a datetime coordinate does not align with the datetime range", () =>
    {
        expect(() => new DataSet({ datetime_range, arrays: [demand, wind_capacity_factor] }))
            .throw(DATA_SET_ERRORS.DATETIME_NOT_ALIGNED + "wind_capacity_factor. Datetime coordinate does not align with datetime range: start is 2020-04-04T00:00:00.000Z but should be 2018-01-01T00:00:00.000Z; end_inc is 2020-04-04T01:00:00.000Z but should be 2018-01-01T01:00:00.000Z")
    })


    it("should error when a dimension named datetime is not an HourlyDatetimeCoordinate", () =>
    {
        const population = new DataArray({
            name: "population",
            units: "",
            coords: [new Coordinate("datetime", ["2018-01-01 00:00", "2018-01-01 01:00"])],
            values: [65_000_000, 65_000_111]
        })

        expect(() => new DataSet({ datetime_range, arrays: [demand, population] }))
            .throw(DATA_SET_ERRORS.DATETIME_NOT_HOURLY + "population")
    })


    it("should be able to get data for rendering capacity factors i.e. get the labels and values of wind_capacity_factor across all cells at a specific datetime", () =>
    {
        const data_set = new DataSet({ datetime_range, arrays: [demand, aligned_wind_capacity_factor] })

        expect(data_set.get_labels("wind_capacity_factor", "h3_cell_id")).deep.equals(["810e7f", "812a7f", "813bbf", "814cff"])
        expect(data_set.get_values("wind_capacity_factor", { datetime: "2018-01-01 01:00" })).deep.equals([40, 41, 42, 43])
    })


    describe("partial h3_cell_id", () =>
    {
        it("should allow for partial h3_cell_id labels and values", () =>
        {
            const solar_capacity_factor = new DataArray({
                name: "solar_capacity_factor",
                units: "%",
                coords: [
                    new HourlyDatetimeCoordinate(["2020-04-04 00:00", "2020-04-04 01:00"]),
                    { name: "h3_cell_id", labels: ["812a7f", "813bbf"] },
                ],
                values: [[11, 12], [21, 22]]
            })

            const aligned_solar_capacity_factor = solar_capacity_factor.align({ to_start: datetime_range.start })

            const data_set = new DataSet({ datetime_range, arrays: [demand, aligned_wind_capacity_factor, aligned_solar_capacity_factor] })

            expect(data_set.get_labels("solar_capacity_factor", "h3_cell_id")).deep.equals(["812a7f", "813bbf"])
            expect(data_set.get_values("solar_capacity_factor", { datetime: "2018-01-01 01:00" })).deep.equals([21, 22])
        })
    })
})
