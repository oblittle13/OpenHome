import { useState, useEffect, useCallback } from 'react'
import { useHousehold } from '@/contexts/HouseholdContext'
import { budgetService } from '@/services/budgetService'
import type { Account, AccountType } from '@/types'
import toast from 'react-hot-toast'
import styles from './AccountsPage.module.css'

const ACCOUNT_TYPES: { value: AccountType; label: string }[] = [
  { value: 'checking', label: 'Checking' },
  { value: 'savings', label: 'Savings' },
  { value: 'credit_card', label: 'Credit Card' },
  { value: 'cash', label: 'Cash' },
  { value: 'investment', label: 'Investment' },
  { value: 'loan', label: 'Loan' },
  { value: 'mortgage', label: 'Mortgage' },
  { value: 'other', label: 'Other' },
]

const emptyForm = { name: '', account_type: 'checking' as AccountType, balance: '', credit_limit: '', color: '#0F766E', notes: '' }

export function AccountsPage() {
  const { currentHousehold } = useHousehold()
  const [accounts, setAccounts] = useState<Account[]>([])
  const [summary, setSummary] = useState<Awaited<ReturnType<typeof budgetService.getAccountSummary>> | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState(emptyForm)
  const canEdit = currentHousehold?.current_user_role !== 'viewer'

  const loadData = useCallback(async () => {
    if (!currentHousehold) {
      setAccounts([])
      setSummary(null)
      setIsLoading(false)
      return
    }
    setIsLoading(true)
    try {
      const [accData, sumData] = await Promise.all([
        budgetService.getAccounts({ household: currentHousehold.id }),
        budgetService.getAccountSummary(currentHousehold.id),
      ])
      setAccounts(accData.results)
      setSummary(sumData)
    } catch {
      toast.error('Failed to load accounts')
    } finally {
      setIsLoading(false)
    }
  }, [currentHousehold])

  useEffect(() => {
    loadData()
  }, [loadData])

  const openCreate = () => {
    setEditingId(null)
    setForm(emptyForm)
    setShowModal(true)
  }

  const openEdit = (acc: Account) => {
    setEditingId(acc.id)
    setForm({
      name: acc.name,
      account_type: acc.account_type,
      balance: acc.balance,
      credit_limit: acc.credit_limit || '',
      color: acc.color,
      notes: acc.notes || '',
    })
    setShowModal(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentHousehold) return
    try {
      if (editingId) {
        const updated = await budgetService.updateAccount(editingId, { household: currentHousehold.id, ...form, balance: form.balance || '0', credit_limit: form.credit_limit || undefined })
        setAccounts(prev => prev.map(a => a.id === editingId ? updated : a))
        toast.success('Account updated!')
      } else {
        const created = await budgetService.createAccount({ household: currentHousehold.id, ...form, balance: form.balance || '0', credit_limit: form.credit_limit || undefined })
        setAccounts(prev => [...prev, created])
        toast.success('Account created!')
      }
      await loadData()
      setShowModal(false)
      setForm(emptyForm)
      setEditingId(null)
    } catch { toast.error(editingId ? 'Failed to update account' : 'Failed to create account') }
  }

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this account?')) return
    try {
      await budgetService.deleteAccount(id)
      await loadData()
      toast.success('Account deleted!')
    } catch { toast.error('Failed to delete account') }
  }

  if (isLoading) return <div className={styles.loading}>Loading...</div>
  if (!currentHousehold) return <div className={styles.empty}>Create or select a household to manage accounts.</div>

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1>Accounts</h1>
        {canEdit && <button className={styles.createBtn} onClick={openCreate}>+ New Account</button>}
      </div>

      {summary && (
        <div className={styles.summaryCards}>
          <div className={styles.summaryCard}>
            <span className={styles.cardLabel}>Total Balance</span>
            <span className={styles.cardValue}>${parseFloat(summary.total_balance || '0').toFixed(2)}</span>
          </div>
          <div className={styles.summaryCard}>
            <span className={styles.cardLabel}>Assets</span>
            <span className={`${styles.cardValue} ${styles.positive}`}>${parseFloat(summary.total_assets || '0').toFixed(2)}</span>
          </div>
          <div className={styles.summaryCard}>
            <span className={styles.cardLabel}>Liabilities</span>
            <span className={`${styles.cardValue} ${styles.negative}`}>${parseFloat(summary.total_liabilities || '0').toFixed(2)}</span>
          </div>
          <div className={styles.summaryCard}>
            <span className={styles.cardLabel}>Net Worth</span>
            <span className={styles.cardValue}>${parseFloat(summary.net_worth || '0').toFixed(2)}</span>
          </div>
        </div>
      )}

      <div className={styles.accountsSection}>
        <h2>Your Accounts</h2>
        {accounts.length === 0 ? (
          <div className={styles.empty}>No accounts yet. Create one!</div>
        ) : (
          <div className={styles.grid}>
            {accounts.map(acc => (
              <div key={acc.id} className={styles.card}>
                <div className={styles.cardHeader}>
                  <span className={styles.dot} style={{ background: acc.color }} />
                  <h3>{acc.name}</h3>
                  <span className={styles.cardType}>{ACCOUNT_TYPES.find(t => t.value === acc.account_type)?.label}</span>
                  {canEdit && <div className={styles.cardActions}>
                    <button className={styles.editBtn} onClick={() => openEdit(acc)}>Edit</button>
                    <button className={styles.deleteBtn} onClick={() => handleDelete(acc.id)}>Delete</button>
                  </div>}
                </div>
                <div className={styles.balanceLabel}>Balance</div>
                <div className={styles.balance} style={{ color: parseFloat(acc.balance) < 0 ? 'var(--color-error)' : 'inherit' }}>
                  ${parseFloat(acc.balance || '0').toFixed(2)}
                </div>
                {acc.account_type === 'credit_card' && acc.utilization !== null && acc.utilization !== undefined && (
                  <>
                    <div className={styles.utilizationBar}>
                      <div className={styles.utilizationFill} style={{ width: `${Math.min(acc.utilization, 100)}%`, background: acc.utilization > 80 ? 'var(--color-error)' : acc.utilization > 50 ? 'var(--color-warning)' : 'var(--color-success)' }} />
                    </div>
                    <div className={styles.utilizationText}>
                      <span>Credit Utilization</span>
                      <span>{acc.utilization.toFixed(1)}%</span>
                    </div>
                    {acc.available_credit && (
                      <div className={styles.creditInfo}>
                        <span>Available Credit: ${parseFloat(acc.available_credit).toFixed(2)}</span>
                        {acc.credit_limit && <span>Credit Limit: ${parseFloat(acc.credit_limit).toFixed(2)}</span>}
                      </div>
                    )}
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {showModal && (
        <div className={styles.modal}>
          <div className={styles.modalContent}>
            <h2>{editingId ? 'Edit Account' : 'New Account'}</h2>
            <form onSubmit={handleSubmit}>
              <div className={styles.field}>
                <label>Name *</label>
                <input type="text" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} required />
              </div>
              <div className={styles.field}>
                <label>Account Type</label>
                <select value={form.account_type} onChange={e => setForm(p => ({ ...p, account_type: e.target.value as AccountType }))}>
                  {ACCOUNT_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </div>
              <div className={styles.row}>
                <div className={styles.field}>
                  <label>Current Balance</label>
                  <input type="number" value={form.balance} onChange={e => setForm(p => ({ ...p, balance: e.target.value }))} step="0.01" placeholder="0.00" />
                </div>
                {form.account_type === 'credit_card' && (
                  <div className={styles.field}>
                    <label>Credit Limit</label>
                    <input type="number" value={form.credit_limit} onChange={e => setForm(p => ({ ...p, credit_limit: e.target.value }))} step="0.01" placeholder="0.00" />
                  </div>
                )}
              </div>
              <div className={styles.field}>
                <label>Color</label>
                <input type="color" value={form.color} onChange={e => setForm(p => ({ ...p, color: e.target.value }))} className={styles.colorPicker} />
              </div>
              <div className={styles.field}>
                <label>Notes</label>
                <input type="text" value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} />
              </div>
              <div className={styles.actions}>
                <button type="button" className={styles.cancelBtn} onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className={styles.saveBtn}>{editingId ? 'Save' : 'Create'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
