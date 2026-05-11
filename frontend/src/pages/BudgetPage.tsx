import { useState, useEffect } from 'react'
import { useHousehold } from '@/contexts/HouseholdContext'
import { budgetService } from '@/services/budgetService'
import styles from './BudgetPage.module.css'

export function BudgetPage() {
  const { currentHousehold } = useHousehold()
  const [summary, setSummary] = useState<Awaited<ReturnType<typeof budgetService.getSummary>> | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (!currentHousehold) return
    const fetch = async () => {
      setIsLoading(true)
      try {
        const data = await budgetService.getSummary(currentHousehold.id)
        setSummary(data)
      } finally {
        setIsLoading(false)
      }
    }
    fetch()
  }, [currentHousehold])

  if (isLoading) return <div className={styles.loading}>Loading budget...</div>
  if (!summary) return <div className={styles.empty}>No budget data available</div>

  const percentUsed = summary.percent_used || 0

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1>Budget Overview</h1>
        <p className={styles.subtitle}>{summary.year} - {summary.month}</p>
      </div>

      <div className={styles.summaryCards}>
        <div className={styles.summaryCard}>
          <span className={styles.cardLabel}>Total Budget</span>
          <span className={styles.cardValue}>${parseFloat(summary.total_budget || '0').toFixed(2)}</span>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.cardLabel}>Total Spending</span>
          <span className={`${styles.cardValue} ${styles.spending}`}>${parseFloat(summary.total_spending || '0').toFixed(2)}</span>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.cardLabel}>Remaining</span>
          <span className={`${styles.cardValue} ${parseFloat(summary.remaining || '0') < 0 ? styles.negative : styles.positive}`}>
            ${parseFloat(summary.remaining || '0').toFixed(2)}
          </span>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.cardLabel}>% Used</span>
          <span className={`${styles.cardValue} ${percentUsed > 90 ? styles.danger : percentUsed > 70 ? styles.warning : styles.success}`}>{percentUsed.toFixed(1)}%</span>
        </div>
      </div>

      <div className={styles.progressSection}>
        <h2>Monthly Progress</h2>
        <div className={styles.progressBar}>
          <div className={styles.progressFill} style={{ width: `${Math.min(percentUsed, 100)}%`, background: percentUsed > 90 ? 'var(--color-error)' : percentUsed > 70 ? 'var(--color-warning)' : 'var(--color-success)' }} />
        </div>
        <div className={styles.progressLabels}>
          <span>$0</span>
          <span>${parseFloat(summary.total_budget || '0').toFixed(2)}</span>
        </div>
      </div>

      <div className={styles.categoriesSection}>
        <div className={styles.sectionHeader}>
          <h2>Category Breakdown</h2>
        </div>
        {summary.category_breakdown.length === 0 ? (
          <div className={styles.emptyState}>No budget categories. Create one to start tracking!</div>
        ) : (
          <div className={styles.categories}>
            {summary.category_breakdown.map(cat => {
              const catPercent = parseFloat(cat.monthly_limit) > 0 ? (parseFloat(cat.current_spending || '0') / parseFloat(cat.monthly_limit.toString())) * 100 : 0
              return (
                <div key={cat.id} className={styles.categoryCard}>
                  <div className={styles.categoryHeader}>
                    <span className={styles.categoryDot} style={{ background: cat.color }} />
                    <span className={styles.categoryName}>{cat.name}</span>
                    <span className={styles.categoryPercent}>{catPercent.toFixed(0)}%</span>
                  </div>
                  <div className={styles.categoryProgress}>
                    <div className={styles.categoryFill} style={{ width: `${Math.min(catPercent, 100)}%`, background: catPercent > 90 ? 'var(--color-error)' : catPercent > 70 ? 'var(--color-warning)' : cat.color }} />
                  </div>
                  <div className={styles.categoryAmounts}>
                    <span>${parseFloat(cat.current_spending || '0').toFixed(2)} spent</span>
                    <span>${parseFloat(cat.monthly_limit.toString() || '0').toFixed(2)} budget</span>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}