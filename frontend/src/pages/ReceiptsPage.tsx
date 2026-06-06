import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useHousehold } from '@/contexts/HouseholdContext'
import { receiptService } from '@/services/receiptService'
import { format } from 'date-fns'
import styles from './ReceiptsPage.module.css'

export function ReceiptsPage() {
  const { currentHousehold } = useHousehold()
  const navigate = useNavigate()
  const [receipts, setReceipts] = useState<Awaited<ReturnType<typeof receiptService.getAll>>['results']>([])
  const [isLoading, setIsLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showUnallocated, setShowUnallocated] = useState(false)
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [totals, setTotals] = useState<Awaited<ReturnType<typeof receiptService.getTotals>> | null>(null)

  useEffect(() => {
    if (!currentHousehold) return
    const fetch = async () => {
      setIsLoading(true)
      try {
        const params = {
          household: currentHousehold.id,
          search: search || undefined,
          has_unallocated: showUnallocated || undefined,
          date_from: dateFrom || undefined,
          date_to: dateTo || undefined,
        }
        const [data, totalsData] = await Promise.all([
          receiptService.getAll(params),
          receiptService.getTotals(currentHousehold.id),
        ])
        setReceipts(data.results)
        setTotals(totalsData)
      } finally {
        setIsLoading(false)
      }
    }
    fetch()
  }, [currentHousehold, search, showUnallocated, dateFrom, dateTo])

  const clearDates = () => {
    setDateFrom('')
    setDateTo('')
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1>Receipts</h1>
        <button className={styles.createBtn} onClick={() => navigate('/receipts/new')}>+ Add Receipt</button>
      </div>

      {totals && (
        <div className={styles.statsGrid}>
          <div className={styles.stat}>
            <span className={styles.statValue}>${parseFloat(String(totals.monthly) || '0').toFixed(0)}</span>
            <span className={styles.statLabel}>This Month</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statValue}>${parseFloat(String(totals.annual) || '0').toFixed(0)}</span>
            <span className={styles.statLabel}>This Year</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statValue}>{totals.count}</span>
            <span className={styles.statLabel}>Receipts</span>
          </div>
          {(totals.unallocated_count ?? 0) > 0 && (
            <div className={`${styles.stat} ${styles.statWarning}`}>
              <span className={styles.statValue}>{totals.unallocated_count}</span>
              <span className={styles.statLabel}>Unallocated</span>
            </div>
          )}
        </div>
      )}

      <div className={styles.filters}>
        <input
          type="text"
          placeholder="Search receipts..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className={styles.searchInput}
        />
        <div className={styles.dateFilters}>
          <input
            type="date"
            value={dateFrom}
            onChange={e => setDateFrom(e.target.value)}
            className={styles.dateInput}
            title="From date"
          />
          <span className={styles.dateSep}>–</span>
          <input
            type="date"
            value={dateTo}
            onChange={e => setDateTo(e.target.value)}
            className={styles.dateInput}
            title="To date"
          />
          {(dateFrom || dateTo) && (
            <button className={styles.clearDatesBtn} onClick={clearDates} title="Clear dates">✕</button>
          )}
        </div>
        <button
          className={`${styles.filterBtn} ${showUnallocated ? styles.filterBtnActive : ''}`}
          onClick={() => setShowUnallocated(!showUnallocated)}
        >
          {showUnallocated ? 'All' : 'Unallocated'}
        </button>
      </div>

      {isLoading ? (
        <div className={styles.loading}>Loading...</div>
      ) : receipts.length === 0 ? (
        <div className={styles.empty}>
          <p>{showUnallocated ? 'No unallocated receipts.' : 'No receipts found.'}</p>
          <button className={styles.createBtnSmall} onClick={() => navigate('/receipts/new')}>+ Add Receipt</button>
        </div>
      ) : (
        <div className={styles.list}>
          {receipts.map(r => (
            <div key={r.id} className={styles.card} onClick={() => navigate(`/receipts/${r.id}`)}>
              <div className={styles.cardMain}>
                <span className={styles.merchant}>{r.merchant}</span>
                <span className={styles.amount}>${parseFloat(r.total_amount).toFixed(2)}</span>
              </div>
              <div className={styles.cardMeta}>
                <span className={styles.date}>{format(new Date(r.purchase_date), 'MMM d, yyyy')}</span>
                {r.paid_by_name && <span className={styles.paidBy}>· {r.paid_by_name}</span>}
                <span className={styles.items}>{r.line_items_count || 0} items</span>
                {(r.allocation_balance && parseFloat(r.allocation_balance) > 0) && (
                  <span className={styles.unallocatedBadge}>Unallocated</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
