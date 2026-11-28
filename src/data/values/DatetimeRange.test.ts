import { expect } from "chai"
import { describe } from "mocha"

import { DATETIME_RANGE_REPEAT_EVERY, DatetimeRangeRepeatEvery, IDatetimeRange } from "../interface"
import { DATETIME_RANGE_ERRORS, DatetimeRange, get_datetime_as_string } from "./DatetimeRange"


describe("DatetimeRange", () =>
{
    describe("init DatetimeRange instance", () =>
    {
        it("should accept valid fields", () =>
        {
            const start = new Date("2023-01-01T00:00:00Z")
            const end_inc = new Date("2023-01-02T00:00:00Z")
            const repeat_every: DatetimeRangeRepeatEvery = "day"

            const range: IDatetimeRange = new DatetimeRange({ start, end_inc, repeat_every })

            expect(range.start).equals(start)
            expect(range.end_inc).equals(end_inc)
            expect(range.repeat_every).equals(repeat_every)
        })


        it("should reject start coming after end", () =>
        {
            const start = new Date("2023-01-01T00:00:00Z")
            const start_minus_1_second = new Date(start.getTime() - 1000) // 1 second before start
            const repeat_every: DatetimeRangeRepeatEvery = "day"

            expect(() => new DatetimeRange({ start, end_inc: start_minus_1_second, repeat_every }))
                .to.throw(DATETIME_RANGE_ERRORS.START_AFTER_END)
        })


        it("should only accept start and end dates divisible by repeat_every", () =>
        {
            const start = new Date("2023-01-01T00:00:00Z")

            // const test_cases = (["decade"] as DatetimeRangeRepeatEvery[]).map(k =>
            const test_cases = Object.values(DATETIME_RANGE_REPEAT_EVERY).map(k =>
            {
                let seconds = start.getUTCSeconds()
                let minutes = start.getUTCMinutes()
                let hours = start.getUTCHours()
                let days = start.getUTCDate()
                let months = start.getUTCMonth()
                let years = start.getUTCFullYear()

                if (k === "second") seconds += 1
                else if (k === "minute") minutes += 1
                else if (k === "hour") hours += 1
                else if (k === "day") days += 1
                else if (k === "month") months += 1
                else if (k === "year") years += 1
                else if (k === "decade") years += 10
                // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
                else if (k === "century") years += 100
                else throw new Error(`Unhandled repeat_every value: ${k}`)

                const end_inc = new Date(Date.UTC(years, months, days, hours, minutes, seconds))

                return { repeat_every: k, end_inc }
            })

            test_cases.forEach(({ end_inc, repeat_every }) =>
            {
                expect(() => new DatetimeRange({ start, end_inc, repeat_every })).to.not.throw()
                const end_inc_plus_1 = new Date(end_inc.getTime() + 1) // 1 millisecond
                expect(() => new DatetimeRange({ start, end_inc: end_inc_plus_1, repeat_every }))
                    .to.throw(DATETIME_RANGE_ERRORS.NOT_DIVISIBLE_BY_REPEAT_EVERY)
            })
        })
    })

    describe("factory_change_date", () =>
    {
        function apply_change_date(
            repeat_every: DatetimeRangeRepeatEvery,
            change_by_steps: number,
        ): Date
        {
            const date = new Date("2023-01-01T00:00:00Z")
            const change_date = DatetimeRange.factory_change_date(repeat_every, change_by_steps)
            change_date(date)
            return date
        }

        it("should mutate date by seconds", () =>
        {
            expect(apply_change_date("second", 120)).deep.equals(new Date("2023-01-01T00:02:00Z"))
            expect(apply_change_date("second", -120)).deep.equals(new Date("2022-12-31T23:58:00Z"))
        })

        it("should mutate date by minutes", () =>
        {
            expect(apply_change_date("minute", 120)).deep.equals(new Date("2023-01-01T02:00:00Z"))
            expect(apply_change_date("minute", -120)).deep.equals(new Date("2022-12-31T22:00:00Z"))
        })

        it("should mutate date by hours", () =>
        {
            expect(apply_change_date("hour", 120)).deep.equals(new Date("2023-01-06T00:00:00Z"))
            expect(apply_change_date("hour", -120)).deep.equals(new Date("2022-12-27T00:00:00Z"))
        })

        it("should mutate date by days", () =>
        {
            expect(apply_change_date("day", 120)).deep.equals(new Date("2023-05-01T00:00:00.00Z"))
            expect(apply_change_date("day", -120)).deep.equals(new Date("2022-09-03T00:00:00.00Z"))
        })

        it("should mutate date by months", () =>
        {
            expect(apply_change_date("month", 120)).deep.equals(new Date("2033-01-01T00:00:00Z"))
            expect(apply_change_date("month", -120)).deep.equals(new Date("2013-01-01T00:00:00Z"))
        })

        it("should mutate date by years", () =>
        {
            expect(apply_change_date("year", 120)).deep.equals(new Date("2143-01-01T00:00:00Z"))
            expect(apply_change_date("year", -120)).deep.equals(new Date("1903-01-01T00:00:00Z"))
        })

        it("should mutate date by decades", () =>
        {
            expect(apply_change_date("decade", 120)).deep.equals(new Date("3223-01-01T00:00:00Z"))
            expect(apply_change_date("decade", -120)).deep.equals(new Date("0823-01-01T00:00:00Z"))
        })

        it("should mutate date by centurys", () =>
        {
            expect(apply_change_date("century", 20)).deep.equals(new Date("4023-01-01T00:00:00Z"))
            expect(apply_change_date("century", -20)).deep.equals(new Date("0023-01-01T00:00:00Z"))
        })
    })

    describe("get_entries", () =>
    {
        it("should return correct entries for second repeat", () =>
        {
            const start = new Date("2023-01-01T00:00:01Z")
            const end_inc = new Date("2023-01-01T00:00:02Z")

            const range = new DatetimeRange({ start, end_inc, repeat_every: "second" })
            const entries = range.get_entries()

            expect(entries.length).equals(2)
            expect(entries[0]).deep.equals(new Date("2023-01-01T00:00:01Z"))
            expect(entries[1]).deep.equals(new Date("2023-01-01T00:00:02Z"))
        })

        it("should return correct entries for minute repeat", () =>
        {
            const start = new Date("2023-01-01T00:01:00Z")
            const end_inc = new Date("2023-01-01T00:03:00Z")

            const range = new DatetimeRange({ start, end_inc, repeat_every: "minute" })
            const entries = range.get_entries()

            expect(entries.length).equals(3)
            expect(entries[0]).deep.equals(new Date("2023-01-01T00:01:00Z"))
            expect(entries[2]).deep.equals(new Date("2023-01-01T00:03:00Z"))
        })

        it("should return correct entries for hour repeat", () =>
        {
            const start = new Date("2023-01-01T01:00:00Z")
            const end_inc = new Date("2023-01-01T04:00:00Z")

            const range = new DatetimeRange({ start, end_inc, repeat_every: "hour" })
            const entries = range.get_entries()

            expect(entries.length).equals(4)
            expect(entries[0]).deep.equals(new Date("2023-01-01T01:00:00Z"))
            expect(entries[3]).deep.equals(new Date("2023-01-01T04:00:00Z"))
        })

        it("should return correct entries for day repeat", () =>
        {
            const start = new Date("2023-01-01T00:00:00Z")
            const end_inc = new Date("2023-01-05T00:00:00Z")

            const range = new DatetimeRange({ start, end_inc, repeat_every: "day" })
            const entries = range.get_entries()

            expect(entries.length).equals(5)
            expect(entries[0]).deep.equals(new Date("2023-01-01T00:00:00Z"))
            expect(entries[4]).deep.equals(new Date("2023-01-05T00:00:00Z"))
        })

        it("should return correct entries for month repeat", () =>
        {
            const start = new Date("2023-01-01T00:00:00Z")
            const end_inc = new Date("2023-06-01T00:00:00Z")

            const range = new DatetimeRange({ start, end_inc, repeat_every: "month" })
            const entries = range.get_entries()

            expect(entries.length).equals(6)
            expect(entries[0]).deep.equals(new Date("2023-01-01T00:00:00Z"))
            expect(entries[5]).deep.equals(new Date("2023-06-01T00:00:00Z"))
        })

        it("should return correct entries for year repeat", () =>
        {
            const start = new Date("2023-04-05T00:00:00Z")
            const end_inc = new Date("2029-04-05T00:00:00Z")

            const range = new DatetimeRange({ start, end_inc, repeat_every: "year" })
            const entries = range.get_entries()

            expect(entries.length).equals(7)
            expect(entries[0]).deep.equals(new Date("2023-04-05T00:00:00Z"))
            expect(entries[6]).deep.equals(new Date("2029-04-05T00:00:00Z"))
        })

        it("should return correct entries for decade repeat", () =>
        {
            const start = new Date("2023-04-05T00:00:00Z")
            const end_inc = new Date("2033-04-05T00:00:00Z")

            const range = new DatetimeRange({ start, end_inc, repeat_every: "decade" })
            const entries = range.get_entries()

            expect(entries.length).equals(2)
            expect(entries[0]).deep.equals(new Date("2023-04-05T00:00:00Z"))
            expect(entries[1]).deep.equals(new Date("2033-04-05T00:00:00Z"))
        })

        it("should return correct entries for century repeat", () =>
        {
            const start = new Date("2023-04-05T00:00:00Z")
            const end_inc = new Date("2123-04-05T00:00:00Z")

            const range = new DatetimeRange({ start, end_inc, repeat_every: "century" })
            const entries = range.get_entries()

            expect(entries.length).equals(2)
            expect(entries[0]).deep.equals(new Date("2023-04-05T00:00:00Z"))
            expect(entries[1]).deep.equals(new Date("2123-04-05T00:00:00Z"))
        })

        it("should return correct entries around the clock change", () =>
        {
            const start = new Date("2026-03-29T00:00:00Z")
            const end_inc = new Date("2026-03-29T03:00:00Z")

            const range = new DatetimeRange({ start, end_inc, repeat_every: "hour" })
            const entries = range.get_entries()

            expect(entries.length).equal(4)
            expect(entries[0]).deep.equals(new Date("2026-03-29T00:00:00Z"))
            expect(entries[1]).deep.equals(new Date("2026-03-29T01:00:00Z"))
            expect(entries[2]).deep.equals(new Date("2026-03-29T02:00:00Z"))
            expect(entries[3]).deep.equals(new Date("2026-03-29T03:00:00Z"))
        })
    })

    describe("get_datetime_as_string", () =>
    {
        it("should return correct string representation for a date", () =>
        {
            const start = new Date("2023-01-01T00:00:00Z")
            const end_inc = new Date("2023-01-01T01:00:00Z")
            const range = new DatetimeRange({ start, end_inc, repeat_every: "hour" })

            const entries = range.get_entries().map(get_datetime_as_string)
            expect(entries[0]).equals("2023-01-01 00:00")
            expect(entries[1]).equals("2023-01-01 01:00")
        })
    })

    describe("get_index_of", () =>
    {
        it("should return correct index for existing date", () =>
        {
            const start = new Date("2023-01-01T00:00:00Z")
            const end_inc = new Date("2023-01-05T00:00:00Z")
            const range = new DatetimeRange({ start, end_inc, repeat_every: "day" })

            const entries = range.get_time_stamps()
            expect(range.get_index_of(entries[0]!)).equals(0)
            expect(range.get_index_of(entries[2]!)).equals(2)
        })

        it("should throw error for non-existing date", () =>
        {
            const start = new Date("2023-01-01T00:00:00Z")
            const end_inc = new Date("2023-01-05T00:00:00Z")
            const range = new DatetimeRange({ start, end_inc, repeat_every: "day" })

            expect(() => range.get_index_of([][0]!)).to.throw(DATETIME_RANGE_ERRORS.UNDEFINED_DATE_ARG_FOR_GET_INDEX)
            expect(() => range.get_index_of(new Date("2023-01-06T00:00:00Z").getTime())).to.throw(DATETIME_RANGE_ERRORS.DATETIME_NOT_IN_RANGE)
        })
    })
})


// describe("AveragedDatetimeRange", () =>
// {
//     describe("init AveragedDatetimeRange instance", () =>
//     {
//         it("should accept valid fields", () =>
//         {
//             const start = new Date("2023-01-01T00:00:00Z")
//             const end_inc = new Date("2023-03-01T00:00:00Z")
//             const averaged_over: DatetimeRangeRepeatEvery = "month"
//             const repeat_every: DatetimeRangeRepeatEvery = "day"

//             const range: IAveragedDatetimeRange = new AveragedDatetimeRange({ start, end, averaged_over, repeat_every })

//             expect(range.start).equals(start)
//             expect(range.end).equals(end)
//             expect(range.repeat_every).equals(repeat_every)
//         })


//         it("should reject start being equal to or coming after end", () =>
//         {
//             const start = new Date("2023-01-01T00:00:00Z")
//             const start_minus_1_second = new Date(start.getTime() - 1000) // 1 second before start
//             const averaged_over: DatetimeRangeRepeatEvery = "month"
//             const repeat_every: DatetimeRangeRepeatEvery = "day"

//             expect(() => new AveragedDatetimeRange({ start, end: start, averaged_over, repeat_every }))
//                 .to.throw(DATETIME_RANGE_ERRORS.START_AFTER_END)
//             expect(() => new AveragedDatetimeRange({ start, end: start_minus_1_second, averaged_over, repeat_every }))
//                 .to.throw(DATETIME_RANGE_ERRORS.START_AFTER_END)
//         })


//         it("should only accept start and end dates divisible by averaged_over", () =>
//         {
//             const start = new Date("2023-01-01T00:00:00Z")

//             // const test_cases = (["decade"] as DatetimeRangeRepeatEvery[]).map(k =>
//             const test_cases = Object.values(DATETIME_RANGE_REPEAT_EVERY).map(k =>
//             {
//                 let seconds = start.getUTCSeconds()
//                 let minutes = start.getUTCMinutes()
//                 let hours = start.getUTCHours()
//                 let days = start.getUTCDate()
//                 let months = start.getUTCMonth()
//                 let years = start.getUTCFullYear()

//                 if (k === "second") seconds += 1
//                 else if (k === "minute") minutes += 1
//                 else if (k === "hour") hours += 1
//                 else if (k === "day") days += 1
//                 else if (k === "month") months += 1
//                 else if (k === "year") years += 1
//                 else if (k === "decade") years += 10
//                 // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
//                 else if (k === "century") years += 100
//                 else throw new Error(`Unhandled averaged_over value: ${k}`)

//                 const end_inc = new Date(Date.UTC(years, months, days, hours, minutes, seconds))

//                 return { averaged_over: k, end }
//             })

//             test_cases.forEach(({ end, averaged_over }) =>
//             {
//                 const repeat_every = "second"
//                 expect(() => new AveragedDatetimeRange({ start, end, averaged_over, repeat_every })).to.not.throw()
//                 const end_plus_1 = new Date(end.getTime() + 1) // 1 millisecond
//                 expect(() => new AveragedDatetimeRange({ start, end: end_plus_1, averaged_over, repeat_every }))
//                     .to.throw(DATETIME_RANGE_ERRORS.NOT_DIVISIBLE_BY_AVERAGED_OVER)
//             })
//         })
//     })

//     describe("factory_change_date", () =>
//     {
//         function apply_change_date(
//             averaged_over: DatetimeRangeRepeatEvery,
//             repeat_every: DatetimeRangeRepeatEvery,
//             change_by_steps: number,
//         ): Date
//         {
//             const date = new Date("2023-01-01T01:01:01Z")
//             const change_date = AveragedDatetimeRange.factory_change_date({ averaged_over, repeat_every }, change_by_steps)
//             change_date(date)
//             return date
//         }

//         it("should mutate date by hours, jump at a day and increment by a month", () =>
//         {
//             expect(apply_change_date("month", "hour", 12)).deep.equals(new Date("2023-01-01T13:01:01Z"))
//             expect(apply_change_date("month", "hour", 24)).deep.equals(new Date("2023-02-01T01:01:01Z"))
//             expect(apply_change_date("month", "hour", -48)).deep.equals(new Date("2022-11-01T01:01:01Z"))
//         })
//     })

//     describe("get_entries", () =>
//     {
//         it.only("should return correct entries for repeat_every hour with averaged_over month", () =>
//         {
//             const start = new Date("2023-01-01T00:00:00Z")
//             const end_inc = new Date("2024-01-01T00:00:00Z")

//             const range = new AveragedDatetimeRange({ start, end, averaged_over: "month", repeat_every: "hour" })
//             const entries = range.get_entries()

//             expect(entries.length).equals(24 * 12)
//             expect(entries[0]).deep.equals(new Date("2023-01-01T00:00:00Z"))
//             expect(entries[1]).deep.equals(new Date("2023-01-01T01:00:00Z"))
//             expect(entries[24]).deep.equals(new Date("2023-02-01T00:00:00Z"))
//         })
//     })

    // describe("get_index_of", () =>
    // {
    //     it("should return correct index for existing date", () =>
    //     {
    //         const start = new Date("2023-01-01T00:00:00Z")
    //         const end_inc = new Date("2023-01-05T00:00:00Z")
    //         const range = new AveragedDatetimeRange({ start, end, repeat_every: "day" })

    //         const entries = range.get_time_stamps()
    //         expect(range.get_index_of(entries[0]!)).equals(0)
    //         expect(range.get_index_of(entries[2]!)).equals(2)
    //     })

    //     it("should throw error for non-existing date", () =>
    //     {
    //         const start = new Date("2023-01-01T00:00:00Z")
    //         const end_inc = new Date("2023-01-05T00:00:00Z")
    //         const range = new AveragedDatetimeRange({ start, end, repeat_every: "day" })

    //         expect(() => range.get_index_of([][0]!)).to.throw(DATETIME_RANGE_ERRORS.UNDEFINED_DATE_ARG_FOR_GET_INDEX)
    //         expect(() => range.get_index_of(new Date("2023-01-06T00:00:00Z").getTime())).to.throw(DATETIME_RANGE_ERRORS.DATETIME_NOT_IN_RANGE)
    //     })
    // })
// })
