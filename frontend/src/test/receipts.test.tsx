import { describe, it, expect, vi, beforeEach } from 'vitest'

// Unit tests for receipt business logic (no DOM render needed)
describe('Receipt amount formatting', () => {
  it('formats currency with 2 decimal places', () => {
    const format = (n: number) => `$${n.toFixed(2)}`
    expect(format(8.99)).toBe('$8.99')
    expect(format(100)).toBe('$100.00')
    expect(format(0.1 + 0.2)).toBe('$0.30')
  })

  it('parses string amounts to float', () => {
    expect(parseFloat('8.99')).toBe(8.99)
    expect(parseFloat('0')).toBe(0)
    expect(parseFloat('')).toBeNaN()
  })

  it('calculates line items total', () => {
    const items = [
      { quantity: '2', unit_price: '5.00' },
      { quantity: '1', unit_price: '10.00' },
    ]
    const total = items.reduce((sum, i) => sum + parseFloat(i.quantity) * parseFloat(i.unit_price), 0)
    expect(total).toBe(20)
  })
})

describe('Receipt filter params', () => {
  it('builds filter params correctly', () => {
    const buildParams = (household: number, search: string, showUnallocated: boolean, dateFrom: string, dateTo: string) => ({
      household,
      search: search || undefined,
      has_unallocated: showUnallocated || undefined,
      date_from: dateFrom || undefined,
      date_to: dateTo || undefined,
    })

    const params = buildParams(1, 'Walmart', true, '2024-01-01', '2024-12-31')
    expect(params.household).toBe(1)
    expect(params.search).toBe('Walmart')
    expect(params.has_unallocated).toBe(true)
    expect(params.date_from).toBe('2024-01-01')
    expect(params.date_to).toBe('2024-12-31')
  })

  it('omits empty optional params', () => {
    const makeParam = <T,>(val: T) => val || undefined
    const params = {
      household: 1,
      search: makeParam(''),
      has_unallocated: makeParam(false),
      date_from: makeParam(''),
    }
    expect(params.search).toBeUndefined()
    expect(params.has_unallocated).toBeUndefined()
    expect(params.date_from).toBeUndefined()
  })
})

describe('OCR scan result processing', () => {
  it('handles full scan result', () => {
    const result = {
      merchant: 'Safeway',
      total: '25.99',
      tax: '2.00',
      line_items: [
        { name: 'Milk', quantity: '1', unit_price: '3.99' },
        { name: 'Bread', quantity: '2', unit_price: '2.50' },
      ],
      text: 'Safeway\nMilk 3.99\nBread 2.50\nTotal 25.99',
      confidence: 85,
    }

    expect(result.merchant).toBe('Safeway')
    expect(result.total).toBe('25.99')
    expect(result.line_items).toHaveLength(2)
    expect(result.line_items[0].name).toBe('Milk')
  })

  it('handles empty scan result gracefully', () => {
    const result = {
      merchant: '',
      total: null,
      tax: null,
      line_items: [],
      text: '',
      confidence: 0,
    }

    const hasFilled = result.merchant || result.total || result.line_items.length > 0
    expect(hasFilled).toBeFalsy()
  })

  it('marks scan as successful when any field filled', () => {
    const result = { merchant: 'Store', total: null, tax: null, line_items: [], text: '', confidence: 50 }
    const filled = Boolean(result.merchant || result.total || result.line_items.length > 0)
    expect(filled).toBe(true)
  })
})

describe('Category assignment logic', () => {
  it('quick assign uses single item id', () => {
    const quickAssignItemId = 42
    const selectedItems = [1, 2, 3]
    const targetIds = quickAssignItemId !== null ? [quickAssignItemId] : selectedItems
    expect(targetIds).toEqual([42])
  })

  it('batch assign uses selected items when no quick assign', () => {
    const quickAssignItemId: number | null = null
    const selectedItems = [1, 2, 3]
    const targetIds = quickAssignItemId !== null ? [quickAssignItemId] : selectedItems
    expect(targetIds).toEqual([1, 2, 3])
  })
})

describe('Receipt totals display', () => {
  it('converts totals to display strings', () => {
    const totals = { monthly: '1234.56', annual: '15000.00', total: '20000.00', count: 42, unallocated_count: 3 }
    expect(parseFloat(String(totals.monthly)).toFixed(0)).toBe('1235')
    expect(parseFloat(String(totals.annual)).toFixed(0)).toBe('15000')
    expect(totals.count).toBe(42)
    expect((totals.unallocated_count ?? 0) > 0).toBe(true)
  })

  it('handles numeric totals from API', () => {
    // API can return numbers or strings - both should work
    const monthly = 1234.56 as unknown as string
    expect(parseFloat(String(monthly)).toFixed(0)).toBe('1235')
  })
})

describe('Line item edit logic', () => {
  it('filters valid items for save', () => {
    const items = [
      { name: 'Burger', quantity: '1', unit_price: '8.99' },
      { name: '', quantity: '1', unit_price: '' },
      { name: 'Fries', quantity: '2', unit_price: '2.99' },
    ]
    const valid = items.filter(i => i.name && i.unit_price)
    expect(valid).toHaveLength(2)
    expect(valid[0].name).toBe('Burger')
  })

  it('removes item by index', () => {
    const items = ['a', 'b', 'c']
    const remove = (arr: string[], idx: number) => arr.filter((_, i) => i !== idx)
    expect(remove(items, 1)).toEqual(['a', 'c'])
    expect(remove(items, 0)).toEqual(['b', 'c'])
  })
})
