import { expect } from "chai"

import { DatetimeRange } from "./DatetimeRange"
import { HOURLY_DATETIME_COORDINATE_ERRORS, HourlyDatetimeCoordinate } from "./HourlyDatetimeCoordinate"


describe("HourlyDatetimeCoordinate", () =>
{
    const labels = ["2020-01-01 22:00", "2020-01-01 23:00", "2020-01-02 00:00"]

    it("should create a coordinate from hourly UTC labels", () =>
    {
        const coord = new HourlyDatetimeCoordinate(labels)

        expect(coord.name).equal("datetime")
        expect(coord.labels).deep.equal(labels)
        expect(coord.size()).equal(3)
        expect(coord.start.toISOString()).equal("2020-01-01T22:00:00.000Z")
        expect(coord.end_inc.toISOString()).equal("2020-01-02T00:00:00.000Z")
        expect(coord.aligned_by_hours).equal(0)
    })

    it("should find the index of a label", () =>
    {
        const coord = new HourlyDatetimeCoordinate(labels)

        expect(coord.index_of("2020-01-01 22:00")).equal(0)
        expect(coord.index_of("2020-01-02 00:00")).equal(2)
    })

    it("should not find labels which are outside the range, off the hour or malformed", () =>
    {
        const coord = new HourlyDatetimeCoordinate(labels)

        expect(coord.index_of("2020-01-01 21:00")).equal(undefined)
        expect(coord.index_of("2020-01-02 01:00")).equal(undefined)
        expect(coord.index_of("2020-01-01 22:30")).equal(undefined)
        expect(coord.index_of("2020-01-01T22:00")).equal(undefined)
    })

    it("should not change when the labels it was created from are changed", () =>
    {
        const mutable_labels = [...labels]
        const coord = new HourlyDatetimeCoordinate(mutable_labels)
        mutable_labels[0] = "1999-01-01 00:00"

        expect(coord.labels).deep.equal(labels)
        expect(Object.isFrozen(coord.labels)).equal(true)
    })

    it("should error when there are no labels", () =>
    {
        expect(() => new HourlyDatetimeCoordinate([])).throw(HOURLY_DATETIME_COORDINATE_ERRORS.NO_LABELS)
    })

    it("should error when labels are not formatted as YYYY-MM-DD HH:MM", () =>
    {
        expect(() => new HourlyDatetimeCoordinate(["2020-01-01"])).throw(HOURLY_DATETIME_COORDINATE_ERRORS.INVALID_LABEL + "2020-01-01")
        expect(() => new HourlyDatetimeCoordinate(["2020-01-01T01:00"])).throw(HOURLY_DATETIME_COORDINATE_ERRORS.INVALID_LABEL + "2020-01-01T01:00")
    })

    it("should error when a label is not a real datetime", () =>
    {
        expect(() => new HourlyDatetimeCoordinate(["2020-02-30 00:00"])).throw(HOURLY_DATETIME_COORDINATE_ERRORS.INVALID_LABEL + "2020-02-30 00:00")
        expect(() => new HourlyDatetimeCoordinate(["2020-01-01 24:00"])).throw(HOURLY_DATETIME_COORDINATE_ERRORS.INVALID_LABEL + "2020-01-01 24:00")
    })

    it("should error when labels are not one hour apart", () =>
    {
        const half_hourly = ["2020-01-01 00:00", "2020-01-01 00:30"]
        const with_gap = ["2020-01-01 00:00", "2020-01-01 02:00"]
        const descending = ["2020-01-01 01:00", "2020-01-01 00:00"]
        const duplicated = ["2020-01-01 00:00", "2020-01-01 00:00"]

        for (const invalid_labels of [half_hourly, with_gap, descending, duplicated])
        {
            expect(() => new HourlyDatetimeCoordinate(invalid_labels))
                .throw(HOURLY_DATETIME_COORDINATE_ERRORS.TIME_STEP_MISMATCH + `${invalid_labels[0]!} and ${invalid_labels[1]!}`)
        }
    })

    describe("align", () =>
    {
        it("should move every label so the first label is to_start", () =>
        {
            const coord = new HourlyDatetimeCoordinate(labels)
            const { coord: aligned, first_index } = coord.align({ to_start: new Date("2020-01-02T00:00:00Z") })

            expect(aligned.name).equal("datetime")
            expect(aligned.labels).deep.equal(["2020-01-02 00:00", "2020-01-02 01:00", "2020-01-02 02:00"])
            expect(aligned.aligned_by_hours).equal(2)
            expect(first_index).equal(0)
        })

        it("should not change the coordinate it was called on", () =>
        {
            const coord = new HourlyDatetimeCoordinate(labels)
            coord.align({ to_start: new Date("2020-01-02T00:00:00Z") })

            expect(coord.labels).deep.equal(labels)
            expect(coord.aligned_by_hours).equal(0)
        })

        it("should shift backwards across a leap day", () =>
        {
            const coord = new HourlyDatetimeCoordinate(["2020-03-01 00:00", "2020-03-01 01:00"])

            expect(coord.align({ to_start: new Date("2020-02-29T23:00:00Z") }).coord.labels).deep.equal(["2020-02-29 23:00", "2020-03-01 00:00"])
        })

        it("should record the total hours of repeated shifts", () =>
        {
            const coord = new HourlyDatetimeCoordinate(labels)
            const aligned = coord.align({ to_start: new Date("2020-01-03T22:00:00Z") }).coord.align({ to_start: new Date("2019-12-31T22:00:00Z") }).coord

            expect(aligned.labels).deep.equal(["2019-12-31 22:00", "2019-12-31 23:00", "2020-01-01 00:00"])
            expect(aligned.aligned_by_hours).equal(-24)
        })

        it("should error when not shifting by a whole number of hours", () =>
        {
            const coord = new HourlyDatetimeCoordinate(labels)

            expect(() => coord.align({ to_start: new Date("2020-01-02T00:30:00Z") }))
                .throw(HOURLY_DATETIME_COORDINATE_ERRORS.SHIFT_NOT_WHOLE_HOURS + "2.5")
        })

        it("should trim the labels to end at to_end_inc", () =>
        {
            const coord = new HourlyDatetimeCoordinate(labels)
            const { coord: aligned, first_index } = coord.align({
                to_start: new Date("2020-01-02T00:00:00Z"),
                to_end_inc: new Date("2020-01-02T01:00:00Z"),
            })

            expect(aligned.labels).deep.equal(["2020-01-02 00:00", "2020-01-02 01:00"])
            expect(aligned.aligned_by_hours).equal(2)
            expect(first_index).equal(0)
        })

        it("should error when to_end_inc is more hours than the labels have", () =>
        {
            const coord = new HourlyDatetimeCoordinate(labels)

            expect(() => coord.align({
                to_start: new Date("2020-01-02T00:00:00Z"),
                to_end_inc: new Date("2020-01-02T03:00:00Z"),
            })).throw(HOURLY_DATETIME_COORDINATE_ERRORS.NOT_ENOUGH_LABELS + "4, available: 3")
        })

        it("should error when to_end_inc is not a whole number of hours after to_start", () =>
        {
            const coord = new HourlyDatetimeCoordinate(labels)

            expect(() => coord.align({
                to_start: new Date("2020-01-02T00:00:00Z"),
                to_end_inc: new Date("2020-01-02T00:30:00Z"),
            })).throw(HOURLY_DATETIME_COORDINATE_ERRORS.TO_END_INC_NOT_WHOLE_HOURS + "0.5")
        })

        it("should error when to_end_inc is before to_start", () =>
        {
            const coord = new HourlyDatetimeCoordinate(labels)

            expect(() => coord.align({
                to_start: new Date("2020-01-02T00:00:00Z"),
                to_end_inc: new Date("2019-12-31T23:00:00Z"),
            })).throw(HOURLY_DATETIME_COORDINATE_ERRORS.TO_END_INC_BEFORE_TO_START + "2019-12-31T23:00:00.000Z")
        })

        it("should start from from_start rather than the first label", () =>
        {
            const coord = new HourlyDatetimeCoordinate(labels)
            const { coord: aligned, first_index } = coord.align({
                to_start:   new Date("2020-01-02T00:00:00Z"),
                from_start: new Date("2020-01-01T23:00:00Z"),
            })

            expect(aligned.labels).deep.equal(["2020-01-02 00:00", "2020-01-02 01:00"])
            expect(aligned.aligned_by_hours).equal(1)
            expect(first_index).equal(1)
        })

        it("should error when from_start is not one of the labels", () =>
        {
            const coord = new HourlyDatetimeCoordinate(["2020-01-01 23:00"])
            const to_start = new Date("2026-08-17T19:00:00Z")

            for (const from_start of [new Date("2020-01-01T22:00:00Z"), new Date("2020-01-02T00:00:00Z")])
            {
                expect(() => coord.align({ to_start, from_start })).throw(HOURLY_DATETIME_COORDINATE_ERRORS.FROM_START_NOT_IN_LABELS + String(from_start))
            }
        })

        it("should error when to_end_inc needs more labels than remain after from_start", () =>
        {
            const coord = new HourlyDatetimeCoordinate(["2020-01-01 22:00", "2020-01-01 23:00"])

            expect(() => coord.align({
                to_start:   new Date("2026-08-17T00:00:00Z"),
                to_end_inc: new Date("2026-08-17T11:00:00Z"),
                from_start: new Date("2020-01-01T23:00:00Z"),
            })).throw(HOURLY_DATETIME_COORDINATE_ERRORS.NOT_ENOUGH_LABELS + "12, available: 1")
        })
    })

    describe("aligning with a DatetimeRange", () =>
    {
        const hourly_range = (start: string, end: string) => new DatetimeRange({
            start: new Date(start),
            end_inc: new Date(end),
            repeat_every: "hour",
        })

        // labels are 2020-01-01 22:00, 2020-01-01 23:00 and 2020-01-02 00:00
        const coord = new HourlyDatetimeCoordinate(labels)

        it("should repeat every hour", () =>
        {
            expect(coord.repeat_every).equal("hour")
        })

        it("should align with a datetime range that has the same hours", () =>
        {
            const datetime_range = hourly_range("2020-01-01T22:00:00Z", "2020-01-02T00:00:00Z")

            const result = coord.aligns_with(datetime_range)

            expect(result).deep.equal({ aligned: true })
        })

        it("should explain that only end_inc is wrong when the range ends one hour earlier", () =>
        {
            const datetime_range = hourly_range("2020-01-01T22:00:00Z", "2020-01-01T23:00:00Z")

            const result = coord.aligns_with(datetime_range)

            expect(result).deep.equal({ aligned: false, message:
                "Datetime coordinate does not align with datetime range: end_inc is 2020-01-02T00:00:00.000Z but should be 2020-01-01T23:00:00.000Z",
            })
        })

        it("should explain that only start is wrong when the range starts at a different hour", () =>
        {
            const datetime_range = hourly_range("2020-01-01T23:00:00Z", "2020-01-02T00:00:00Z")

            const result = coord.aligns_with(datetime_range)

            expect(result).deep.equal({ aligned: false, message:
                "Datetime coordinate does not align with datetime range: start is 2020-01-01T22:00:00.000Z but should be 2020-01-01T23:00:00.000Z",
            })
        })

        it("should explain that both start and end_inc are wrong when the range is shifted", () =>
        {
            const datetime_range = hourly_range("2020-01-01T23:00:00Z", "2020-01-02T02:00:00Z")

            const result = coord.aligns_with(datetime_range)

            expect(result).deep.equal({ aligned: false, message:
                "Datetime coordinate does not align with datetime range: "
                + "start is 2020-01-01T22:00:00.000Z but should be 2020-01-01T23:00:00.000Z; "
                + "end_inc is 2020-01-02T00:00:00.000Z but should be 2020-01-02T02:00:00.000Z",
            })
        })

        it("should not align with a datetime range that has more hours", () =>
        {
            const datetime_range = hourly_range("2020-01-01T22:00:00Z", "2020-01-02T02:00:00Z")

            expect(coord.aligns_with(datetime_range)).deep.equal({ aligned: false, message:
                "Datetime coordinate does not align with datetime range: "
                + "end_inc is 2020-01-02T00:00:00.000Z but should be 2020-01-02T02:00:00.000Z",
            })
        })

        it("should align with a later datetime range after being aligned to it", () =>
        {
            const datetime_range = hourly_range("2026-06-01T00:00:00Z", "2026-06-01T02:00:00Z")

            expect(coord.aligns_with(datetime_range)).deep.equal({ aligned: false, message:
                "Datetime coordinate does not align with datetime range: "
                + "start is 2020-01-01T22:00:00.000Z but should be 2026-06-01T00:00:00.000Z; "
                + "end_inc is 2020-01-02T00:00:00.000Z but should be 2026-06-01T02:00:00.000Z",
            })
            expect(coord.align({ to_start: datetime_range.start }).coord.aligns_with(datetime_range)).deep.equal({ aligned: true })
        })

        it("should error for a datetime range that does not repeat every hour", () =>
        {
            const datetime_range = new DatetimeRange({
                start: new Date("2020-01-01T00:00:00Z"),
                end_inc: new Date("2020-01-02T00:00:00Z"),
                repeat_every: "day",
            })

            expect(() => coord.aligns_with(datetime_range)).throw(HOURLY_DATETIME_COORDINATE_ERRORS.UNIMPLEMENTED_REPEAT_EVERY + "day")
        })
    })
})
