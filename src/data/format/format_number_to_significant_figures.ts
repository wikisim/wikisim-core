import * as mathjs from "mathjs"


export function format_number_to_significant_figures (num: number, significant_figures: number, trim_trailing_zeros = true)
{
    if (num === 0) return "0"

    const magnitude = Math.floor(Math.log10(Math.abs(num)))
    const precision = Math.max(0, significant_figures - magnitude - 1)

    // Round integer digits beyond the significant figures, e.g. 2_710_000 to 2 sf -> 2_700_000
    const digits_to_round = magnitude - significant_figures + 1
    const unit = 10 ** digits_to_round
    const rounded = digits_to_round > 0
        ? Math.sign(num) * Math.round(Math.abs(num) / unit) * unit
        : num

    const str = mathjs.format(rounded, { notation: "fixed", precision })

    return trim_trailing_zeros ? str.replace(/(\.\d*[^0])0+|\.0+$/, "$1") : str
}


export function format_number_to_scientific_notation (num: number, significant_figures: number, trim_trailing_zeros = true)
{
    if (num === 0) return "0"

    const precision = Math.abs(num) < 1
        ? significant_figures
        : Math.max(significant_figures, significant_figures - Math.floor(Math.log10(Math.abs(num))) - 1)

    let str = mathjs.format(num, { notation: "exponential", precision })
        .replace("e+", "e")

    // Optionally remove trailing zeros in mantissa
    return trim_trailing_zeros ? str.replace(/\.?0+(e-?\d+)$/, "$1") : str
}
