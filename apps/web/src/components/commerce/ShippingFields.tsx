import type { ShippingAddress } from '../../api'

export function ShippingFields({ address }: { address?: ShippingAddress }) {
  return <>
    <label>Recipient name<input name="recipient" autoComplete="shipping name" maxLength={120} required pattern=".*\S.*" defaultValue={address?.recipient} /></label>
    <label>Street address<input name="line1" autoComplete="shipping address-line1" maxLength={200} required pattern=".*\S.*" defaultValue={address?.line1} /></label>
    <label>Apartment or suite (optional)<input name="line2" autoComplete="shipping address-line2" maxLength={200} defaultValue={address?.line2} /></label>
    <label>City<input name="city" autoComplete="shipping address-level2" maxLength={100} required pattern=".*\S.*" defaultValue={address?.city} /></label>
    <label>State or region (optional)<input name="region" autoComplete="shipping address-level1" maxLength={100} defaultValue={address?.region} /></label>
    <label>Postal code<input name="postalCode" autoComplete="shipping postal-code" maxLength={20} required pattern=".*\S.*" defaultValue={address?.postalCode} /></label>
    <label>Two-letter country code<input name="countryCode" autoComplete="shipping country" maxLength={2} required pattern="[A-Za-z]{2}" defaultValue={address?.countryCode} /></label>
  </>
}
