import type { ICoordinate } from "./DataArray"


export const H3_CELL_ID_COORDINATE_ERRORS = {
    NOT_SORTED: "H3CellIdCoordinate labels must be unique and in alphabetical order. Out of order: ",
    DUPLICATE_LABELS: "H3CellIdCoordinate labels must be unique and in alphabetical order. Duplicate labels: ",
}


// A coordinate whose labels are h3 cell ids, unique and sorted in alphabetical order.
// The labels are validated on construction and can not be changed afterwards, so every instance is valid.
export class H3CellIdCoordinate<N extends string = string> implements ICoordinate<string>
{
    #name: N
    #labels: readonly string[]
    #index_by_label: Map<string, number>

    constructor(name: N, labels: readonly string[])
    {
        for (let index = 1; index < labels.length; ++index)
        {
            const previous = labels[index - 1]!
            const label = labels[index]!
            if (previous >= label)
            {
                if (previous === label)
                {
                    throw new Error(H3_CELL_ID_COORDINATE_ERRORS.DUPLICATE_LABELS + `${previous} and ${label}`)
                }
                throw new Error(H3_CELL_ID_COORDINATE_ERRORS.NOT_SORTED + `${previous} and ${label}`)
            }
        }

        this.#name = name
        this.#labels = Object.freeze([...labels])
        this.#index_by_label = new Map(this.#labels.map((label, index): [string, number] => [label, index]))
    }

    get name(): N
    {
        return this.#name
    }

    get labels(): readonly string[]
    {
        return this.#labels
    }

    size(): number
    {
        return this.#labels.length
    }

    // Labels are unique, so an exact lookup in the map gives the index with no searching.
    index_of(label: string): number | undefined
    {
        return this.#index_by_label.get(label)
    }
}
