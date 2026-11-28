import { expect } from "chai"

import { H3_CELL_ID_COORDINATE_ERRORS, H3CellIdCoordinate } from "./H3CellIdCoordinate"


describe("H3CellIdCoordinate", () =>
{
    const labels = ["810e7f", "812a7f", "813bbf", "814cff"]

    it("should create a coordinate from sorted labels", () =>
    {
        const coord = new H3CellIdCoordinate("h3_cell_id", labels)

        expect(coord.name).equal("h3_cell_id")
        expect(coord.labels).deep.equal(labels)
        expect(coord.size()).equal(4)
    })


    it("should find the index of a label, including the first and last", () =>
    {
        const coord = new H3CellIdCoordinate("h3_cell_id", labels)

        expect(coord.index_of("810e7f")).equal(0)
        expect(coord.index_of("813bbf")).equal(2)
        expect(coord.index_of("814cff")).equal(3)
        expect(coord.index_of("811111")).equal(undefined)
        expect(coord.index_of("ffffff")).equal(undefined)
    })


    it("should error when the labels are not in alphabetical order", () =>
    {
        expect(() => new H3CellIdCoordinate("h3_cell_id", ["812a7f", "810e7f"])).throw(H3_CELL_ID_COORDINATE_ERRORS.NOT_SORTED + "812a7f and 810e7f")
    })


    it("should error when a label is repeated", () =>
    {
        expect(() => new H3CellIdCoordinate("h3_cell_id", ["810e7f", "810e7f"])).throw(H3_CELL_ID_COORDINATE_ERRORS.DUPLICATE_LABELS + "810e7f and 810e7f")
    })
})
