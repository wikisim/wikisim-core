import { expect } from "chai"

import { CELL_ID_COORDINATE_ERRORS, CellIdCoordinate } from "./CellIdCoordinate"


describe("CellIdCoordinate", () =>
{
    const h3_labels = ["810e7f", "812a7f", "813bbf", "814cff"]
    const ivea7h_z7_labels = ["0360556", "0365602", "0365604", "0365623"]

    it("should create a coordinate from sorted labels", () =>
    {
        const h3_coord = new CellIdCoordinate("h3_cell_id", h3_labels)

        expect(h3_coord.name).equal("h3_cell_id")
        expect(h3_coord.labels).deep.equal(h3_labels)
        expect(h3_coord.size()).equal(4)

        const ivea7h_z7_coord = new CellIdCoordinate("ivea7h_z7_cell_id", ivea7h_z7_labels)

        expect(ivea7h_z7_coord.name).equal("ivea7h_z7_cell_id")
        expect(ivea7h_z7_coord.labels).deep.equal(ivea7h_z7_labels)
        expect(ivea7h_z7_coord.size()).equal(4)
    })


    it("should find the index of a label, including the first and last", () =>
    {
        const coord = new CellIdCoordinate("h3_cell_id", h3_labels)

        expect(coord.index_of("810e7f")).equal(0)
        expect(coord.index_of("813bbf")).equal(2)
        expect(coord.index_of("814cff")).equal(3)
        expect(coord.index_of("811111")).equal(undefined)
        expect(coord.index_of("ffffff")).equal(undefined)
    })


    it("should error when the labels are not in alphabetical order", () =>
    {
        expect(() => new CellIdCoordinate("h3_cell_id", ["812a7f", "810e7f"])).throw(CELL_ID_COORDINATE_ERRORS.NOT_SORTED + "812a7f and 810e7f")
    })


    it("should error when a label is repeated", () =>
    {
        expect(() => new CellIdCoordinate("h3_cell_id", ["810e7f", "810e7f"])).throw(CELL_ID_COORDINATE_ERRORS.DUPLICATE_LABELS + "810e7f and 810e7f")
    })
})
