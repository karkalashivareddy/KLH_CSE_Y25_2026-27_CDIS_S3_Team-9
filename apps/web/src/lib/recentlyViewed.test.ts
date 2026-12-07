import { beforeEach, expect, it } from 'vitest'
import { clearViewedProducts, readRecentlyViewed, rememberProduct } from './recentlyViewed'

beforeEach(() => localStorage.clear())

it('keeps the eight most recent unique products with the latest visit first', () => {
  for (let index = 1; index <= 10; index++) rememberProduct('guest', `product-${index}`)
  expect(readRecentlyViewed('guest')).toEqual(['product-10', 'product-9', 'product-8', 'product-7', 'product-6', 'product-5', 'product-4', 'product-3'])
  expect(rememberProduct('guest', 'product-7')).toEqual(['product-7', 'product-10', 'product-9', 'product-8', 'product-6', 'product-5', 'product-4', 'product-3'])
})

it('isolates accounts and clears only the active owner history', () => {
  rememberProduct('customer-a', 'product-a')
  rememberProduct('customer-b', 'product-b')
  expect(readRecentlyViewed('guest')).toEqual([])
  expect(readRecentlyViewed('customer-a')).toEqual(['product-a'])
  clearViewedProducts('customer-a')
  expect(readRecentlyViewed('customer-a')).toEqual([])
  expect(readRecentlyViewed('customer-b')).toEqual(['product-b'])
})
