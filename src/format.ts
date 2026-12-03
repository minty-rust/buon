// Display formatting. Dates are local calendar days stored as YYYY-MM-DD, so they are
// parsed and formatted in UTC to avoid shifting by the device's time zone.
const money = new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD' })
const day = new Intl.DateTimeFormat('en-AU', { dateStyle: 'medium', timeZone: 'UTC' })
const month = new Intl.DateTimeFormat('en-AU', { month: 'long', year: 'numeric', timeZone: 'UTC' })

export const formatMoney = (amount: number) => money.format(amount)
export const formatDay = (date: string) => day.format(new Date(date))
export const formatMonth = (yearMonth: string) => month.format(new Date(`${yearMonth}-01`))
export const wearLabel = (count: number) => count === 1 ? '1 wear' : `${count} wears`
export const pieceLabel = (count: number) => count === 1 ? '1 piece' : `${count} pieces`
