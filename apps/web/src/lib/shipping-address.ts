import type { ShippingAddress } from '../api'

export function readShippingAddress(form: HTMLFormElement): ShippingAddress {
  const values = new FormData(form)
  const field = (name: keyof ShippingAddress) => String(values.get(name) ?? '').trim()
  return {
    recipient: field('recipient'), line1: field('line1'), line2: field('line2'), city: field('city'),
    region: field('region'), postalCode: field('postalCode'), countryCode: field('countryCode').toUpperCase(),
  }
}
