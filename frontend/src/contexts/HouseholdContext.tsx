import { createContext, useContext, useState, useCallback, type ReactNode } from 'react'
import { householdService } from '@/services/householdService'
import type { Household, HouseholdMember } from '@/types'

interface HouseholdContextType {
  households: Household[]
  currentHousehold: Household | null
  members: HouseholdMember[]
  isLoading: boolean
  setCurrentHousehold: (household: Household | null) => void
  fetchHouseholds: () => Promise<void>
  fetchMembers: (householdId: number) => Promise<void>
  createHousehold: (data: { name: string; description?: string; color?: string }) => Promise<Household>
  updateHousehold: (id: number, data: Partial<Household>) => Promise<void>
  deleteHousehold: (id: number) => Promise<void>
  inviteMember: (id: number, email: string, role: string) => Promise<string>
  leaveHousehold: (id: number) => Promise<void>
}

const HouseholdContext = createContext<HouseholdContextType | undefined>(undefined)

export function HouseholdProvider({ children }: { children: ReactNode }) {
  const [households, setHouseholds] = useState<Household[]>([])
  const [currentHousehold, setCurrentHouseholdState] = useState<Household | null>(null)
  const [members, setMembers] = useState<HouseholdMember[]>([])
  const [isLoading, setIsLoading] = useState(false)

  const fetchMembers = useCallback(async (householdId: number) => {
    try {
      const data = await householdService.getMembers(householdId)
      setMembers(data)
    } catch {
      setMembers([])
    }
  }, [])

  const setCurrentHousehold = useCallback((household: Household | null) => {
    setCurrentHouseholdState(household)
    if (household) {
      localStorage.setItem('openhome-household-id', String(household.id))
      fetchMembers(household.id)
    } else {
      localStorage.removeItem('openhome-household-id')
      setMembers([])
    }
  }, [fetchMembers])

  const fetchHouseholds = useCallback(async () => {
    setIsLoading(true)
    try {
      const data = await householdService.getAll()
      setHouseholds(data.results)
      const storedId = Number(localStorage.getItem('openhome-household-id'))
      const selected = data.results.find(h => h.id === storedId) || data.results[0] || null
      setCurrentHouseholdState(selected)
      if (selected) {
        localStorage.setItem('openhome-household-id', String(selected.id))
        await fetchMembers(selected.id)
      } else {
        localStorage.removeItem('openhome-household-id')
        setMembers([])
      }
    } finally {
      setIsLoading(false)
    }
  }, [fetchMembers])

  const createHousehold = useCallback(async (data: { name: string; description?: string; color?: string }) => {
    const household = await householdService.create(data)
    setHouseholds(prev => [household, ...prev])
    setCurrentHousehold(household)
    return household
  }, [setCurrentHousehold])

  const updateHousehold = useCallback(async (id: number, data: Partial<Household>) => {
    const updated = await householdService.update(id, data)
    setHouseholds(prev => prev.map(h => h.id === id ? updated : h))
    if (currentHousehold?.id === id) {
      setCurrentHouseholdState(updated)
    }
  }, [currentHousehold])

  const deleteHousehold = useCallback(async (id: number) => {
    await householdService.delete(id)
    const remaining = households.filter(h => h.id !== id)
    setHouseholds(remaining)
    if (currentHousehold?.id === id) {
      setCurrentHousehold(remaining[0] || null)
    }
  }, [currentHousehold, households, setCurrentHousehold])

  const inviteMember = useCallback(async (id: number, email: string, role: string) => {
    const data = await householdService.invite(id, { email, role })
    return data.token
  }, [])

  const leaveHousehold = useCallback(async (id: number) => {
    await householdService.leave(id)
    const remaining = households.filter(h => h.id !== id)
    setHouseholds(remaining)
    if (currentHousehold?.id === id) {
      setCurrentHousehold(remaining[0] || null)
    }
  }, [currentHousehold, households, setCurrentHousehold])

  return (
    <HouseholdContext.Provider value={{
      households, currentHousehold, members, isLoading,
      setCurrentHousehold, fetchHouseholds, fetchMembers,
      createHousehold, updateHousehold, deleteHousehold,
      inviteMember, leaveHousehold
    }}>
      {children}
    </HouseholdContext.Provider>
  )
}

export function useHousehold() {
  const context = useContext(HouseholdContext)
  if (!context) {
    throw new Error('useHousehold must be used within HouseholdProvider')
  }
  return context
}
