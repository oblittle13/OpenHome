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

  const fetchHouseholds = useCallback(async () => {
    setIsLoading(true)
    try {
      const data = await householdService.getAll()
      setHouseholds(data.results)
      if (data.results.length > 0 && !currentHousehold) {
        setCurrentHouseholdState(data.results[0])
      }
    } finally {
      setIsLoading(false)
    }
  }, [currentHousehold])

  const fetchMembers = useCallback(async (householdId: number) => {
    try {
      const data = await householdService.getMembers(householdId)
      setMembers(data)
    } catch {}
  }, [])

  const setCurrentHousehold = useCallback((household: Household | null) => {
    setCurrentHouseholdState(household)
    if (household) {
      fetchMembers(household.id)
    } else {
      setMembers([])
    }
  }, [fetchMembers])

  const createHousehold = useCallback(async (data: { name: string; description?: string; color?: string }) => {
    const household = await householdService.create(data)
    setHouseholds(prev => [household, ...prev])
    return household
  }, [])

  const updateHousehold = useCallback(async (id: number, data: Partial<Household>) => {
    const updated = await householdService.update(id, data)
    setHouseholds(prev => prev.map(h => h.id === id ? updated : h))
    if (currentHousehold?.id === id) {
      setCurrentHouseholdState(updated)
    }
  }, [currentHousehold])

  const deleteHousehold = useCallback(async (id: number) => {
    await householdService.delete(id)
    setHouseholds(prev => prev.filter(h => h.id !== id))
    if (currentHousehold?.id === id) {
      setCurrentHousehold(null)
    }
  }, [currentHousehold])

  const inviteMember = useCallback(async (id: number, email: string, role: string) => {
    const data = await householdService.invite(id, { email, role })
    return data.token
  }, [])

  const leaveHousehold = useCallback(async (id: number) => {
    await householdService.leave(id)
    setHouseholds(prev => prev.filter(h => h.id !== id))
    if (currentHousehold?.id === id) {
      setCurrentHousehold(null)
    }
  }, [currentHousehold])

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